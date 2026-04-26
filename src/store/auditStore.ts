/**
 * Zustand 全局状态管理
 * 审计底稿生成器 - 状态底座
 */

import { create } from 'zustand';
import type {
  AuditState,
  StepIndex,
  RawLedgerRow,
  CleanedLedgerRow,
  AnalysisResult,
  BankThreshold,
  SamplingItem,
  Attachment,
  AuditTableRow,
} from '@/lib/types';

// ============================================
// 辅助函数
// ============================================

/** 生成唯一 ID */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** 计算审定数 */
function calculateAuditedAmount(unaudited: number, adjustment: number): number {
  return unaudited + adjustment;
}

/** 重新计算合计行 */
function recalcTotalRow(detailRows: AuditTableRow[]): AuditTableRow {
  return {
    id: 'total',
    type: 'total',
    description: '合计',
    unauditedAmount: detailRows.reduce((sum, r) => sum + r.unauditedAmount, 0),
    adjustmentAmount: detailRows.reduce((sum, r) => sum + r.adjustmentAmount, 0),
    auditedAmount: detailRows.reduce((sum, r) => sum + r.auditedAmount, 0),
  };
}

/** 构建默认的审定表（一行合计） */
function buildDefaultAuditRows(): AuditTableRow[] {
  return [
    {
      id: 'total',
      type: 'total',
      description: '合计',
      unauditedAmount: 0,
      adjustmentAmount: 0,
      auditedAmount: 0,
    },
  ];
}

// ============================================
// Store 实现
// ============================================

export const useAuditStore = create<AuditState>((set, get) => ({
  // --- 初始状态 ---
  currentStep: 0,
  rawRows: [],
  cleanedRows: [],
  analysisResult: [],
  thresholds: [],
  samplingItems: [],
  auditRows: buildDefaultAuditRows(),

  // ============================================
  // 步骤控制
  // ============================================

  setCurrentStep: (step: StepIndex) => set({ currentStep: step }),

  // ============================================
  // 模块一：原始数据导入
  // ============================================

  setRawData: (raw: RawLedgerRow[], cleaned: CleanedLedgerRow[]) =>
    set({
      rawRows: raw,
      cleanedRows: cleaned,
      // 清空下游模块数据，防止脏数据残留
      analysisResult: [],
      thresholds: [],
      samplingItems: [],
      auditRows: buildDefaultAuditRows(),
    }),

  // ============================================
  // 模块二：发生额分析
  // ============================================

  setAnalysisResult: (result: AnalysisResult[]) => {
    // 根据分析结果中的 bankAccount 初始化默认阈值
    const defaultThresholds: BankThreshold[] = result.map((r) => ({
      bankAccount: r.bankAccount,
      threshold: 500000, // 默认 50 万
    }));

    set({
      analysisResult: result,
      thresholds: defaultThresholds,
      // 清空下游模块
      samplingItems: [],
    });
  },

  // ============================================
  // 模块三：大额抽凭
  // ============================================

  setThreshold: (bankAccount: string, threshold: number) =>
    set((state) => ({
      thresholds: state.thresholds.map((t) =>
        t.bankAccount === bankAccount ? { ...t, threshold } : t
      ),
    })),

  setSamplingItems: (items: SamplingItem[]) => set({ samplingItems: items }),

  updateSamplingNote: (rowId: string, note: string) =>
    set((state) => ({
      samplingItems: state.samplingItems.map((item) =>
        item.rowId === rowId ? { ...item, samplingNote: note } : item
      ),
    })),

  addAttachment: (rowId: string, attachment: Attachment) =>
    set((state) => ({
      samplingItems: state.samplingItems.map((item) =>
        item.rowId === rowId
          ? { ...item, attachments: [...item.attachments, attachment] }
          : item
      ),
    })),

  removeAttachment: (rowId: string, attachmentId: string) =>
    set((state) => {
      const targetItem = state.samplingItems.find((i) => i.rowId === rowId);
      if (!targetItem) return state;

      const attachment = targetItem.attachments.find((a) => a.id === attachmentId);
      if (attachment) {
        // 释放 Blob URL，防止内存泄漏
        URL.revokeObjectURL(attachment.blobUrl);
      }

      return {
        samplingItems: state.samplingItems.map((item) =>
          item.rowId === rowId
            ? {
                ...item,
                attachments: item.attachments.filter((a) => a.id !== attachmentId),
              }
            : item
        ),
      };
    }),

  // ============================================
  // 模块四：审定表
  // ============================================

  setAuditRows: (rows: AuditTableRow[]) => {
    // 拆分合计行与明细行，重新计算合计
    const detailRows = rows.filter((r) => r.type === 'detail');
    const newTotal = recalcTotalRow(detailRows);
    set({ auditRows: [newTotal, ...detailRows] });
  },

  addAuditRow: () =>
    set((state) => {
      const newRow: AuditTableRow = {
        id: generateId(),
        type: 'detail',
        description: '',
        unauditedAmount: 0,
        adjustmentAmount: 0,
        auditedAmount: 0,
      };
      const detailRows = state.auditRows.filter((r) => r.type === 'detail');
      const newDetailRows = [...detailRows, newRow];
      const newTotal = recalcTotalRow(newDetailRows);
      return { auditRows: [newTotal, ...newDetailRows] };
    }),

  updateAuditRow: (
    id: string,
    field: 'description' | 'unauditedAmount' | 'adjustmentAmount',
    value: string | number
  ) =>
    set((state) => {
      // 不允许修改合计行
      if (id === 'total') return state;

      const updatedDetails = state.auditRows
        .filter((r) => r.type === 'detail')
        .map((row) => {
          if (row.id !== id) return row;

          const updated = { ...row, [field]: value } as AuditTableRow;

          // 重新计算审定数（仅当修改金额字段时）
          if (field === 'unauditedAmount' || field === 'adjustmentAmount') {
            updated.auditedAmount = calculateAuditedAmount(
              updated.unauditedAmount,
              updated.adjustmentAmount
            );
          }

          return updated;
        });

      const newTotal = recalcTotalRow(updatedDetails);
      return { auditRows: [newTotal, ...updatedDetails] };
    }),

  removeAuditRow: (id: string) =>
    set((state) => {
      // 不允许删除合计行
      if (id === 'total') return state;

      const remainingDetails = state.auditRows.filter(
        (r) => r.type === 'detail' && r.id !== id
      );
      const newTotal = recalcTotalRow(remainingDetails);
      return { auditRows: [newTotal, ...remainingDetails] };
    }),

  // ============================================
  // 重置：清理所有 Blob URL 并恢复初始状态
  // ============================================

  reset: () => {
    const state = get();

    // 释放所有附件的 Blob URL，防止内存泄漏
    state.samplingItems.forEach((item) => {
      item.attachments.forEach((att) => {
        URL.revokeObjectURL(att.blobUrl);
      });
    });

    set({
      currentStep: 0,
      rawRows: [],
      cleanedRows: [],
      analysisResult: [],
      thresholds: [],
      samplingItems: [],
      auditRows: buildDefaultAuditRows(),
    });
  },
}));
