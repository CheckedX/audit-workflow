/**
 * 银行存款审计底稿生成器 - 核心类型定义
 * 模块一：数据导入与清洗引擎
 */

// ============================================
// 1. 原始序时账行（Excel 解析后的原始结构）
// ============================================

/**
 * 原始序时账行 - 从 Excel 直接解析的 30 列数据结构
 * 仅映射业务关心的核心字段，其余列在解析时忽略
 */
export interface RawLedgerRow {
  /** 凭证编号（如：记-001） */
  voucherNo: string;
  /** 日期（Excel 中可能是 number 或 string，统一转为 ISO string） */
  date: string;
  /** 摘要 */
  summary: string;
  /** 会计科目编码（如：1002.01） */
  accountCode: string;
  /** 会计科目名称（如：1002 银行存款-工商银行-尾号1234） */
  accountName: string;
  /** 本币借方金额 */
  debit: number;
  /** 本币贷方金额 */
  credit: number;
  /** 币种（人民币/美元等） */
  currency: string;
  /** 行号（用于追溯原始位置） */
  rowIndex: number;
}

// ============================================
// 2. 清洗后的银行存款明细
// ============================================

/**
 * 清洗后的序时账明细行
 * 从 accountName 中智能拆分出 bankAccount 标识
 */
export interface CleanedLedgerRow {
  /** 唯一标识（voucherNo + rowIndex） */
  id: string;
  voucherNo: string;
  date: string;
  summary: string;
  accountCode: string;
  accountName: string;
  /** 银行账户标识（从 accountName 提取，如：工商银行-尾号1234） */
  bankAccount: string;
  debit: number;
  credit: number;
  currency: string;
  rowIndex: number;
}

// ============================================
// 3. 对方科目汇总（模块二输出）
// ============================================

/**
 * 单笔凭证配对结果
 * 一个银行存款明细行与其所在凭证下的对方科目配对
 */
export interface VoucherPairing {
  /** 银行存款明细行 ID */
  bankRowId: string;
  /** 凭证号 */
  voucherNo: string;
  /** 日期 */
  date: string;
  /** 摘要 */
  summary: string;
  /** 银行账户 */
  bankAccount: string;
  /** 银行存款借方发生额 */
  bankDebit: number;
  /** 银行存款贷方发生额 */
  bankCredit: number;
  /** 对方科目名称 */
  counterpartyAccount: string;
  /** 对方科目借方发生额 */
  counterpartyDebit: number;
  /** 对方科目贷方发生额 */
  counterpartyCredit: number;
}

/**
 * 按银行账户 + 对方科目汇总的统计项
 */
export interface CounterpartySummary {
  /** 银行账户标识 */
  bankAccount: string;
  /** 对方科目名称 */
  counterpartyAccount: string;
  /** 借方发生额合计 */
  totalDebit: number;
  /** 贷方发生额合计 */
  totalCredit: number;
  /** 发生笔数 */
  count: number;
  /** 明细行 ID 列表（用于追溯） */
  rowIds: string[];
}

/**
 * 模块二分析结果：按银行账户分组
 */
export interface AnalysisResult {
  /** 银行账户标识 */
  bankAccount: string;
  /** 该账户下所有对方科目汇总 */
  summaries: CounterpartySummary[];
}

// ============================================
// 4. 大额抽凭（模块三）
// ============================================

/**
 * 附件对象（本地预览用）
 */
export interface Attachment {
  /** 附件唯一 ID */
  id: string;
  /** 原始文件名 */
  fileName: string;
  /** 文件类型 */
  fileType: string;
  /** 本地 Blob URL（用于预览） */
  blobUrl: string;
  /** 文件大小（字节） */
  size: number;
}

/**
 * 大额抽凭工作底稿行
 */
export interface SamplingItem {
  /** 关联的明细行 ID */
  rowId: string;
  /** 日期 */
  date: string;
  /** 凭证号 */
  voucherNo: string;
  /** 摘要 */
  summary: string;
  /** 银行账户 */
  bankAccount: string;
  /** 借方发生额 */
  debit: number;
  /** 贷方发生额 */
  credit: number;
  /** 对方科目（逗号分隔多个） */
  counterpartyAccounts: string;
  /** 抽凭说明（用户手动填写） */
  samplingNote: string;
  /** 附件列表 */
  attachments: Attachment[];
}

/**
 * 银行账户大额阈值设置
 */
export interface BankThreshold {
  /** 银行账户标识 */
  bankAccount: string;
  /** 阈值金额（元） */
  threshold: number;
}

// ============================================
// 5. 银行存款审定表（模块四）
// ============================================

/**
 * 审定表行类型
 */
export type AuditRowType = 'total' | 'detail';

/**
 * 银行存款审定表行
 */
export interface AuditTableRow {
  /** 行唯一 ID */
  id: string;
  /** 行类型：total=合计行（固定第一行），detail=明细行 */
  type: AuditRowType;
  /** 银行账户 / 币种说明 */
  description: string;
  /** 未审数 */
  unauditedAmount: number;
  /** 调整金额（可正可负） */
  adjustmentAmount: number;
  /** 审定数（只读，自动计算 = 未审数 + 调整金额） */
  auditedAmount: number;
}

// ============================================
// 6. 应用全局状态
// ============================================

/** 步骤条当前步骤 */
export type StepIndex = 0 | 1 | 2 | 3;

/**
 * 审计底稿全局状态
 */
export interface AuditState {
  // --- 步骤控制 ---
  currentStep: StepIndex;
  setCurrentStep: (step: StepIndex) => void;

  // --- 模块一：原始数据 ---
  rawRows: RawLedgerRow[];
  cleanedRows: CleanedLedgerRow[];
  setRawData: (raw: RawLedgerRow[], cleaned: CleanedLedgerRow[]) => void;

  // --- 模块二：发生额分析 ---
  analysisResult: AnalysisResult[];
  setAnalysisResult: (result: AnalysisResult[]) => void;

  // --- 模块三：大额抽凭 ---
  thresholds: BankThreshold[];
  setThreshold: (bankAccount: string, threshold: number) => void;
  samplingItems: SamplingItem[];
  setSamplingItems: (items: SamplingItem[]) => void;
  updateSamplingNote: (rowId: string, note: string) => void;
  addAttachment: (rowId: string, attachment: Attachment) => void;
  removeAttachment: (rowId: string, attachmentId: string) => void;

  // --- 模块四：审定表 ---
  auditRows: AuditTableRow[];
  setAuditRows: (rows: AuditTableRow[]) => void;
  addAuditRow: () => void;
  updateAuditRow: (id: string, field: 'description' | 'unauditedAmount' | 'adjustmentAmount', value: string | number) => void;
  removeAuditRow: (id: string) => void;

  // --- 重置 ---
  reset: () => void;
}
