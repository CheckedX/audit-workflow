/**
 * Excel 导出引擎
 * 模块六：一键导出标准审计底稿
 *
 * 输出：多 Sheet Excel，含标准审计底稿样式
 * - Sheet 1: 银行存款审定表
 * - Sheet 2: 借贷方发生额分析表
 * - Sheet 3: 大额抽凭底稿
 */

import * as ExcelJS from 'exceljs';
import type { AuditTableRow, AnalysisResult, SamplingItem } from './types';

// ============================================
// 通用样式常量
// ============================================

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const FILL_HEADER: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFD9D9D9' },
};

const FILL_SUBTOTAL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF2F2F2' },
};

const FILL_TOTAL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE6E6E6' },
};

const FONT_HEADER: Partial<ExcelJS.Font> = { bold: true, size: 11, name: '微软雅黑' };
const FONT_NORMAL: Partial<ExcelJS.Font> = { size: 11, name: '微软雅黑' };
const FONT_TOTAL: Partial<ExcelJS.Font> = { bold: true, size: 11, name: '微软雅黑' };
const FONT_AMOUNT: Partial<ExcelJS.Font> = { size: 11, name: 'Courier New' };
const FONT_AMOUNT_BOLD: Partial<ExcelJS.Font> = { bold: true, size: 11, name: 'Courier New' };

const ALIGN_CENTER: Partial<ExcelJS.Alignment> = { horizontal: 'center', vertical: 'middle' };
const ALIGN_LEFT: Partial<ExcelJS.Alignment> = { horizontal: 'left', vertical: 'middle' };
const ALIGN_RIGHT: Partial<ExcelJS.Alignment> = { horizontal: 'right', vertical: 'middle', wrapText: false };

const NUM_FMT_AMOUNT = '#,##0.00';
const NUM_FMT_INT = '#,##0';

// ============================================
// 通用工具函数
// ============================================

/** 为整行应用统一边框 */
function applyBorderToRow(row: ExcelJS.Row, colCount: number, border: Partial<ExcelJS.Borders> = BORDER_THIN) {
  for (let i = 1; i <= colCount; i++) {
    row.getCell(i).border = border as ExcelJS.Borders;
  }
}

/** 设置表头行样式 */
function styleHeaderRow(row: ExcelJS.Row, colCount: number) {
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.fill = FILL_HEADER;
    cell.font = FONT_HEADER;
    cell.alignment = ALIGN_CENTER;
  }
  applyBorderToRow(row, colCount);
  row.height = 24;
}

/** 设置数据行样式 */
function styleDataRow(row: ExcelJS.Row, colCount: number, options?: { bold?: boolean; fill?: ExcelJS.Fill; amountCols?: number[] }) {
  const { bold, fill, amountCols = [] } = options ?? {};
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.border = BORDER_THIN as ExcelJS.Borders;
    cell.alignment = amountCols.includes(i) ? ALIGN_RIGHT : ALIGN_LEFT;
    if (amountCols.includes(i)) {
      cell.font = bold ? FONT_AMOUNT_BOLD : FONT_AMOUNT;
      cell.numFmt = NUM_FMT_AMOUNT;
    } else {
      cell.font = bold ? FONT_TOTAL : FONT_NORMAL;
    }
    if (fill) {
      cell.fill = fill;
    }
  }
  row.height = 20;
}

/** 写入表标题 */
function writeSheetTitle(ws: ExcelJS.Worksheet, title: string, colCount: number) {
  const titleRow = ws.addRow([title]);
  titleRow.getCell(1).font = { bold: true, size: 14, name: '微软雅黑' };
  titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
  titleRow.height = 30;
  ws.mergeCells(1, 1, 1, colCount);
}

// ============================================
// Sheet 1: 银行存款审定表
// ============================================

function buildAuditSheet(workbook: ExcelJS.Workbook, auditRows: AuditTableRow[]) {
  const ws = workbook.addWorksheet('银行存款审定表');
  const colCount = 5;

  // 标题
  writeSheetTitle(ws, '银行存款审定表', colCount);

  // 表头
  const headers = ['序号', '银行账户 / 说明', '未审数', '调整金额', '审定数'];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow, colCount);

  // 列宽
  ws.getColumn(1).width = 8;
  ws.getColumn(2).width = 36;
  ws.getColumn(3).width = 18;
  ws.getColumn(4).width = 18;
  ws.getColumn(5).width = 18;

  const amountCols = [3, 4, 5];

  // 数据行
  const totalRow = auditRows.find((r) => r.type === 'total');
  const detailRows = auditRows.filter((r) => r.type === 'detail');

  // 合计行固定放第一行
  if (totalRow) {
    const row = ws.addRow(['—', totalRow.description, totalRow.unauditedAmount, totalRow.adjustmentAmount, totalRow.auditedAmount]);
    styleDataRow(row, colCount, { bold: true, fill: FILL_TOTAL, amountCols });
    row.getCell(1).alignment = ALIGN_CENTER;
  }

  detailRows.forEach((item, index) => {
    const row = ws.addRow([index + 1, item.description, item.unauditedAmount, item.adjustmentAmount, item.auditedAmount]);
    styleDataRow(row, colCount, { amountCols });
    row.getCell(1).alignment = ALIGN_CENTER;
  });

  // 冻结首行（标题+表头）
  ws.views = [{ state: 'frozen', ySplit: 2 }];
}

// ============================================
// Sheet 2: 借贷方发生额分析表
// ============================================

function buildAnalysisSheet(workbook: ExcelJS.Workbook, analysisResult: AnalysisResult[]) {
  const ws = workbook.addWorksheet('发生额分析');
  const colCount = 5;

  // 标题
  writeSheetTitle(ws, '借贷方发生额分析表（按对方科目汇总）', colCount);

  // 表头
  const headers = ['银行账户', '对方科目', '借方发生额', '贷方发生额', '笔数'];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow, colCount);

  // 列宽
  ws.getColumn(1).width = 28;
  ws.getColumn(2).width = 32;
  ws.getColumn(3).width = 18;
  ws.getColumn(4).width = 18;
  ws.getColumn(5).width = 10;

  const amountCols = [3, 4];

  analysisResult.forEach((accountResult) => {
    const summaries = accountResult.summaries;

    summaries.forEach((summary, idx) => {
      const isFirst = idx === 0;
      const row = ws.addRow([
        isFirst ? accountResult.bankAccount : '',
        summary.counterpartyAccount,
        summary.totalDebit,
        summary.totalCredit,
        summary.count,
      ]);
      styleDataRow(row, colCount, { amountCols });
      row.getCell(5).alignment = ALIGN_CENTER;
      row.getCell(5).font = FONT_NORMAL;
      row.getCell(5).numFmt = NUM_FMT_INT;

      // 银行账户列如果是合并组的首行，加粗显示
      if (isFirst) {
        row.getCell(1).font = { bold: true, size: 11, name: '微软雅黑' };
      }
    });

    // 小计行
    const subtotal = ws.addRow([
      '',
      '小计',
      summaries.reduce((s, r) => s + r.totalDebit, 0),
      summaries.reduce((s, r) => s + r.totalCredit, 0),
      summaries.reduce((s, r) => s + r.count, 0),
    ]);
    styleDataRow(subtotal, colCount, { bold: true, fill: FILL_SUBTOTAL, amountCols });
    subtotal.getCell(2).alignment = ALIGN_CENTER;
    subtotal.getCell(5).alignment = ALIGN_CENTER;
    subtotal.getCell(5).font = FONT_TOTAL;
    subtotal.getCell(5).numFmt = NUM_FMT_INT;
  });

  // 冻结首行
  ws.views = [{ state: 'frozen', ySplit: 2 }];
}

// ============================================
// Sheet 3: 大额抽凭底稿
// ============================================

function buildSamplingSheet(workbook: ExcelJS.Workbook, samplingItems: SamplingItem[]) {
  const ws = workbook.addWorksheet('大额抽凭底稿');
  const colCount = 8;

  // 标题
  writeSheetTitle(ws, '大额抽凭工作底稿', colCount);

  // 表头
  const headers = ['日期', '凭证号', '摘要', '银行账户', '借方发生额', '贷方发生额', '对方科目', '抽凭说明'];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow, colCount);

  // 列宽
  ws.getColumn(1).width = 12;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 28;
  ws.getColumn(4).width = 22;
  ws.getColumn(5).width = 16;
  ws.getColumn(6).width = 16;
  ws.getColumn(7).width = 22;
  ws.getColumn(8).width = 30;

  const amountCols = [5, 6];

  if (samplingItems.length === 0) {
    const row = ws.addRow(['暂无大额抽凭数据', '', '', '', 0, 0, '', '']);
    styleDataRow(row, colCount);
    ws.mergeCells(row.number, 1, row.number, colCount);
    row.getCell(1).alignment = ALIGN_CENTER;
    row.getCell(1).font = { size: 11, name: '微软雅黑', color: { argb: 'FF999999' } };
  } else {
    samplingItems.forEach((item) => {
      const row = ws.addRow([
        item.date,
        item.voucherNo,
        item.summary,
        item.bankAccount,
        item.debit,
        item.credit,
        item.counterpartyAccounts || '',
        item.samplingNote || '',
      ]);
      styleDataRow(row, colCount, { amountCols });
    });
  }

  // 冻结首行
  ws.views = [{ state: 'frozen', ySplit: 2 }];
}

// ============================================
// 主导出函数
// ============================================

export interface ExportData {
  auditRows: AuditTableRow[];
  analysisResult: AnalysisResult[];
  samplingItems: SamplingItem[];
}

/**
 * 导出标准审计底稿 Excel
 * @param data 导出数据
 * @returns Excel Buffer
 */
export async function exportAuditWorkbook(data: ExportData): Promise<ArrayBuffer> {
  const { auditRows, analysisResult, samplingItems } = data;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = '银行存款审计底稿生成器';
  workbook.created = new Date();

  // 按顺序创建三个 Sheet
  buildAuditSheet(workbook, auditRows);
  buildAnalysisSheet(workbook, analysisResult);
  buildSamplingSheet(workbook, samplingItems);

  return (await workbook.xlsx.writeBuffer()) as unknown as ArrayBuffer;
}

/**
 * 触发浏览器下载
 * @param buffer Excel ArrayBuffer
 * @param filename 下载文件名
 */
export function downloadExcel(buffer: ArrayBuffer, filename: string): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
