/**
 * Excel 解析引擎
 * 模块一：数据导入与清洗
 *
 * 职责：
 * 1. 读取用户上传的 30 列序时账 Excel
 * 2. 智能识别表头，映射核心字段
 * 3. 数据类型转换（日期、金额）
 * 4. 从 accountName 中拆分提取 bankAccount
 * 5. 输出 RawLedgerRow[] + CleanedLedgerRow[]
 */

import * as XLSX from 'xlsx';
import type { RawLedgerRow, CleanedLedgerRow } from './types';

// ============================================
// 表头识别映射
// ============================================

/** 表头关键字 -> 内部字段名 */
const HEADER_KEYWORDS: Record<string, string> = {
  // 凭证编号
  凭证编号: 'voucherNo',
  凭证号: 'voucherNo',
  记字号: 'voucherNo',
  // 日期
  日期: 'date',
  凭证日期: 'date',
  // 摘要
  摘要: 'summary',
  // 科目编码
  会计科目编码: 'accountCode',
  科目编码: 'accountCode',
  科目代码: 'accountCode',
  // 科目名称
  会计科目名称: 'accountName',
  科目名称: 'accountName',
  科目: 'accountName',
  // 借方
  本币借方: 'debit',
  借方金额: 'debit',
  借方: 'debit',
  借方本币: 'debit',
  // 贷方
  本币贷方: 'credit',
  贷方金额: 'credit',
  贷方: 'credit',
  贷方本币: 'credit',
  // 币种
  币种: 'currency',
  币别: 'currency',
};

/** 必填字段 */
const REQUIRED_FIELDS = ['voucherNo', 'date', 'accountName', 'debit', 'credit'];

// ============================================
// 解析异常
// ============================================

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}

// ============================================
// 辅助函数
// ============================================

/**
 * 识别表头行并建立列索引映射
 * @param rows 原始二维数组（sheet_to_json 输出）
 * @returns { headerIndex: 表头所在行索引, colMap: 字段->列索引映射 }
 */
function detectHeader(
  rows: unknown[][]
): { headerIndex: number; colMap: Record<string, number> } {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;

    const colMap: Record<string, number> = {};
    row.forEach((cell, colIndex) => {
      const cellText = String(cell ?? '')
        .trim()
        .replace(/\s+/g, ''); // 去掉所有空白，提高匹配容错

      for (const [keyword, field] of Object.entries(HEADER_KEYWORDS)) {
        if (cellText.includes(keyword) && colMap[field] === undefined) {
          colMap[field] = colIndex;
          break;
        }
      }
    });

    // 如果识别到至少 4 个核心字段，则认为找到了表头行
    const matchedCount = Object.keys(colMap).length;
    if (matchedCount >= 4) {
      return { headerIndex: i, colMap };
    }
  }

  throw new ParseError(
    '无法识别序时账表头，请确认 Excel 中包含"凭证编号"、"日期"、"科目名称"、"借方"、"贷方"等列。'
  );
}

/**
 * 解析日期字段（兼容 Excel 序列号 / Date 对象 / 字符串）
 */
function parseDate(val: unknown): string {
  if (val instanceof Date) {
    // 排除 Excel 解析时可能出现的 1899-12-30 无效日期
    if (val.getFullYear() < 1900) return '';
    return val.toISOString().split('T')[0];
  }

  if (typeof val === 'number') {
    // Excel 日期序列号 -> JS Date
    // Excel 纪元：1899-12-30（注意 1900 闰年 bug，对现代日期影响可忽略）
    const epoch = new Date(Date.UTC(1899, 11, 30));
    const msPerDay = 24 * 60 * 60 * 1000;
    const date = new Date(epoch.getTime() + val * msPerDay);
    if (date.getFullYear() < 1900) return '';
    return date.toISOString().split('T')[0];
  }

  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/\//g, '-');
    // 匹配 2024-01-15 或 2024-1-15
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(cleaned)) {
      return cleaned;
    }
    // 匹配 2024/01/15 已经在上一步替换为 -
  }

  return '';
}

/**
 * 解析金额字段（兼容数字 / 带千分位字符串 / 货币符号）
 */
function parseAmount(val: unknown): number {
  if (typeof val === 'number') return val;

  if (typeof val === 'string') {
    const cleaned = val
      .replace(/,/g, '')
      .replace(/[¥$￥\s]/g, '')
      .trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }

  return 0;
}

/**
 * 从会计科目名称中智能提取银行账户标识
 *
 * 常见格式：
 *   "1002 银行存款-工商银行-尾号1234" -> "工商银行-尾号1234"
 *   "1002.01 银行存款-工行基本户"     -> "工行基本户"
 *   "银行存款-建设银行"               -> "建设银行"
 *   "1002银行存款"                   -> ""
 *
 * @param accountName 会计科目名称
 * @returns 银行账户标识（非银行存款科目返回空字符串）
 */
export function extractBankAccount(accountName: string): string {
  if (!accountName) return '';

  // 仅处理包含"银行存款"的行
  if (!accountName.includes('银行存款')) return '';

  // 去掉开头的科目编码（如 "1002 "、"1002.01 "、"1002"）
  let result = accountName.replace(/^[\d.]+\s*/, '');

  // 去掉"银行存款"字样
  result = result.replace(/银行存款/g, '');

  // 去掉前导分隔符和空白
  result = result.replace(/^[\s\-—_]+/, '');

  // 去掉末尾的分隔符和空白
  result = result.replace(/[\s\-—_]+$/, '');

  // 兜底：提取结果为空时，说明科目未细分到账户，返回原始名称
  return result || accountName;
}

// ============================================
// 主解析函数
// ============================================

export interface ParseResult {
  /** 原始序时账行（所有行） */
  rawRows: RawLedgerRow[];
  /** 清洗后明细行（所有行，bankAccount 仅对银行存款行有效） */
  cleanedRows: CleanedLedgerRow[];
}

/**
 * 解析序时账 Excel 文件
 * @param buffer 文件 ArrayBuffer
 * @returns ParseResult
 * @throws ParseError 当表头无法识别或缺少必填列时
 */
export function parseLedgerExcel(buffer: ArrayBuffer): ParseResult {
  // 1. 读取 Workbook（启用 cellDates 使日期直接解析为 Date 对象）
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    codepage: 936, // 兼容中文编码
  });

  if (workbook.SheetNames.length === 0) {
    throw new ParseError('Excel 文件中没有工作表。');
  }

  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];

  // 2. 转为二维数组（保留原始类型）
  const rawData = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  }) as unknown[][];

  if (rawData.length < 2) {
    throw new ParseError('Excel 数据行数不足（至少需要表头 + 1 行数据）。');
  }

  // 3. 识别表头
  const { headerIndex, colMap } = detectHeader(rawData);

  // 4. 检查必填列
  const missingFields = REQUIRED_FIELDS.filter((f) => colMap[f] === undefined);
  if (missingFields.length > 0) {
    const fieldNames = missingFields
      .map((f) => {
        const map: Record<string, string> = {
          voucherNo: '凭证编号',
          date: '日期',
          accountName: '会计科目名称',
          debit: '借方金额',
          credit: '贷方金额',
        };
        return map[f] || f;
      })
      .join('、');
    throw new ParseError(`缺少必填列：${fieldNames}`);
  }

  // 5. 解析数据行
  const rawRows: RawLedgerRow[] = [];
  const cleanedRows: CleanedLedgerRow[] = [];

  for (let i = headerIndex + 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!Array.isArray(row) || row.length === 0) continue;

    // 跳过明显为空的行（所有字段都为空）
    const hasData = row.some((cell) => {
      if (cell === '' || cell === null || cell === undefined) return false;
      if (typeof cell === 'number' && cell === 0) return false;
      return true;
    });
    if (!hasData) continue;

    const voucherNo = String(row[colMap.voucherNo] ?? '').trim();
    const date = parseDate(row[colMap.date]);
    const summary = String(row[colMap.summary] ?? '').trim();
    const accountCode = String(row[colMap.accountCode] ?? '').trim();
    const accountName = String(row[colMap.accountName] ?? '').trim();
    const debit = parseAmount(row[colMap.debit]);
    const credit = parseAmount(row[colMap.credit]);
    const currency = colMap.currency !== undefined
      ? String(row[colMap.currency] ?? '人民币').trim()
      : '人民币';

    // 跳过科目名称为空的行（通常是合计行或空行）
    if (!accountName) continue;

    const rawRow: RawLedgerRow = {
      voucherNo,
      date,
      summary,
      accountCode,
      accountName,
      debit,
      credit,
      currency,
      rowIndex: i,
    };

    const bankAccount = extractBankAccount(accountName);

    const cleanedRow: CleanedLedgerRow = {
      id: `${voucherNo}-${i}`,
      voucherNo,
      date,
      summary,
      accountCode,
      accountName,
      bankAccount,
      debit,
      credit,
      currency,
      rowIndex: i,
    };

    rawRows.push(rawRow);
    cleanedRows.push(cleanedRow);
  }

  if (rawRows.length === 0) {
    throw new ParseError('未解析到有效数据行，请检查 Excel 内容。');
  }

  return { rawRows, cleanedRows };
}

// ============================================
// 辅助：生成模拟数据（开发调试用）
// ============================================

/**
 * 生成测试用的序时账数据（直接在内存中构造，不依赖 Excel 文件）
 */
export function generateMockData(): ParseResult {
  const rawRows: RawLedgerRow[] = [
    {
      voucherNo: '记-001',
      date: '2024-01-05',
      summary: '收到货款',
      accountCode: '1002.01',
      accountName: '1002.01 银行存款-工商银行-尾号1234',
      debit: 500000,
      credit: 0,
      currency: '人民币',
      rowIndex: 1,
    },
    {
      voucherNo: '记-001',
      date: '2024-01-05',
      summary: '收到货款',
      accountCode: '1122',
      accountName: '1122 应收账款',
      debit: 0,
      credit: 500000,
      currency: '人民币',
      rowIndex: 2,
    },
    {
      voucherNo: '记-002',
      date: '2024-01-10',
      summary: '支付供应商',
      accountCode: '1002.02',
      accountName: '1002.02 银行存款-建设银行-尾号5678',
      debit: 0,
      credit: 300000,
      currency: '人民币',
      rowIndex: 3,
    },
    {
      voucherNo: '记-002',
      date: '2024-01-10',
      summary: '支付供应商',
      accountCode: '2202',
      accountName: '2202 应付账款',
      debit: 300000,
      credit: 0,
      currency: '人民币',
      rowIndex: 4,
    },
    {
      voucherNo: '记-003',
      date: '2024-01-15',
      summary: '大额投资款',
      accountCode: '1002.01',
      accountName: '1002.01 银行存款-工商银行-尾号1234',
      debit: 2000000,
      credit: 0,
      currency: '人民币',
      rowIndex: 5,
    },
    {
      voucherNo: '记-003',
      date: '2024-01-15',
      summary: '大额投资款',
      accountCode: '4001',
      accountName: '4001 实收资本',
      debit: 0,
      credit: 2000000,
      currency: '人民币',
      rowIndex: 6,
    },
  ];

  const cleanedRows: CleanedLedgerRow[] = rawRows.map((r) => ({
    id: `${r.voucherNo}-${r.rowIndex}`,
    voucherNo: r.voucherNo,
    date: r.date,
    summary: r.summary,
    accountCode: r.accountCode,
    accountName: r.accountName,
    bankAccount: extractBankAccount(r.accountName),
    debit: r.debit,
    credit: r.credit,
    currency: r.currency,
    rowIndex: r.rowIndex,
  }));

  return { rawRows, cleanedRows };
}
