'use client';

import { useMemo, useRef, useCallback, useState } from 'react';
import { useAuditStore } from '@/store/auditStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, ArrowRight, Paperclip, X, FileText, Image as ImageIcon } from 'lucide-react';
import type { SamplingItem, Attachment } from '@/lib/types';

interface Step3SamplingProps {
  onNext: () => void;
  onPrev: () => void;
}

/** 生成唯一 ID */
function genId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** 根据阈值筛选大额明细 */
function filterLargeItems(
  cleanedRows: ReturnType<typeof useAuditStore.getState>['cleanedRows'],
  thresholds: { bankAccount: string; threshold: number }[]
): SamplingItem[] {
  const thresholdMap = new Map(thresholds.map((t) => [t.bankAccount, t.threshold]));

  const bankRows = cleanedRows.filter((r) => r.bankAccount !== '');
  const items: SamplingItem[] = [];

  for (const row of bankRows) {
    const threshold = thresholdMap.get(row.bankAccount) ?? 500000;
    const amount = Math.max(row.debit, row.credit);
    if (amount >= threshold) {
      items.push({
        rowId: row.id,
        date: row.date,
        voucherNo: row.voucherNo,
        summary: row.summary,
        bankAccount: row.bankAccount,
        debit: row.debit,
        credit: row.credit,
        counterpartyAccounts: '', // 后续可通过 voucherNo 反查
        samplingNote: '',
        attachments: [],
      });
    }
  }

  return items.sort((a, b) => {
    const cmp = a.bankAccount.localeCompare(b.bankAccount, 'zh-CN');
    if (cmp !== 0) return cmp;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });
}

export function Step3Sampling({ onNext, onPrev }: Step3SamplingProps) {
  const cleanedRows = useAuditStore((s) => s.cleanedRows);
  const thresholds = useAuditStore((s) => s.thresholds);
  const setThreshold = useAuditStore((s) => s.setThreshold);
  const samplingItems = useAuditStore((s) => s.samplingItems);
  const setSamplingItems = useAuditStore((s) => s.setSamplingItems);
  const updateSamplingNote = useAuditStore((s) => s.updateSamplingNote);
  const addAttachment = useAuditStore((s) => s.addAttachment);
  const removeAttachment = useAuditStore((s) => s.removeAttachment);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingRowId, setPendingRowId] = useState<string | null>(null);

  // 当阈值变化或数据变化时，重新筛选
  const computedItems = useMemo(() => {
    if (cleanedRows.length === 0) return [];
    return filterLargeItems(cleanedRows, thresholds);
  }, [cleanedRows, thresholds]);

  // 如果 store 中没有抽凭数据，或数据已过期，则更新
  const effectiveItems = useMemo(() => {
    const ids = new Set(samplingItems.map((i) => i.rowId));
    const computedIds = new Set(computedItems.map((i) => i.rowId));
    // 如果行集合不一致，说明阈值或数据已变化，需要更新
    const needsUpdate = ids.size !== computedIds.size || computedItems.some((i) => !ids.has(i.rowId));
    if (needsUpdate && computedItems.length > 0) {
      // 保留已有的抽凭说明和附件
      const preserved = new Map(samplingItems.map((i) => [i.rowId, i]));
      const merged = computedItems.map((item) => {
        const old = preserved.get(item.rowId);
        return old ? { ...item, samplingNote: old.samplingNote, attachments: old.attachments } : item;
      });
      setTimeout(() => setSamplingItems(merged), 0);
      return merged;
    }
    return samplingItems.length > 0 ? samplingItems : computedItems;
  }, [computedItems, samplingItems, setSamplingItems]);

  // 附件上传
  const handleAttachClick = useCallback((rowId: string) => {
    setPendingRowId(rowId);
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !pendingRowId) return;

      const attachment: Attachment = {
        id: genId(),
        fileName: file.name,
        fileType: file.type,
        blobUrl: URL.createObjectURL(file),
        size: file.size,
      };

      addAttachment(pendingRowId, attachment);
      setPendingRowId(null);
      e.target.value = '';
    },
    [pendingRowId, addAttachment]
  );

  return (
    <div className="p-6">
      {/* 标题 */}
      <div className="mb-5">
        <h2 className="text-base font-semibold text-gray-900">大额抽凭工作底稿</h2>
        <p className="text-sm text-gray-500 mt-1">为每个银行账户设定大额阈值，系统将自动筛选出超过阈值的明细</p>
      </div>

      {/* 阈值设置 */}
      <div className="rounded-md border border-gray-200 overflow-hidden mb-5">
        <div className="bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-600 border-b border-gray-200">
          大额阈值设置（元）
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-3">
          {thresholds.map((t) => (
            <div key={t.bankAccount} className="flex items-center gap-2">
              <label className="text-xs text-gray-600 truncate flex-1" title={t.bankAccount}>
                {t.bankAccount}
              </label>
              <Input
                type="number"
                min={0}
                step={1000}
                value={t.threshold}
                onChange={(e) => setThreshold(t.bankAccount, Number(e.target.value))}
                className="w-28 h-7 text-xs text-right border-gray-300 px-2"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 抽凭表格 */}
      <div className="rounded-md border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-600 border-b border-gray-200 flex items-center justify-between">
          <span>
            抽凭明细（共 {effectiveItems.length} 条）
          </span>
        </div>

        {effectiveItems.length === 0 && (
          <div className="text-center py-8 text-sm text-gray-400">无大额明细，请调低阈值</div>
        )}

        {effectiveItems.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 w-28">日期</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 w-24">凭证号</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8">摘要</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 w-28">银行账户</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right w-28">借方发生额</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right w-28">贷方发生额</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 w-36">抽凭说明</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 w-32">附件索引</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {effectiveItems.map((item) => (
                  <TableRow key={item.rowId} className="hover:bg-gray-50/50">
                    <TableCell className="text-xs text-gray-700 py-1.5 whitespace-nowrap">{item.date}</TableCell>
                    <TableCell className="text-xs text-gray-700 py-1.5 whitespace-nowrap">{item.voucherNo}</TableCell>
                    <TableCell className="text-xs text-gray-700 py-1.5 max-w-[200px] truncate" title={item.summary}>
                      {item.summary}
                    </TableCell>
                    <TableCell className="text-xs text-gray-700 py-1.5 whitespace-nowrap">{item.bankAccount}</TableCell>
                    <TableCell className="text-xs text-gray-700 py-1.5 text-right font-mono whitespace-nowrap">
                      {item.debit > 0 ? item.debit.toLocaleString('zh-CN', { minimumFractionDigits: 2 }) : ''}
                    </TableCell>
                    <TableCell className="text-xs text-gray-700 py-1.5 text-right font-mono whitespace-nowrap">
                      {item.credit > 0 ? item.credit.toLocaleString('zh-CN', { minimumFractionDigits: 2 }) : ''}
                    </TableCell>
                    <TableCell className="py-1">
                      <input
                        type="text"
                        value={item.samplingNote}
                        onChange={(e) => updateSamplingNote(item.rowId, e.target.value)}
                        placeholder="输入抽凭说明..."
                        className="w-full text-xs px-2 py-1 border border-gray-300 rounded focus:outline-none focus:border-gray-500"
                      />
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex items-center gap-1">
                        {item.attachments.length === 0 ? (
                          <button
                            onClick={() => handleAttachClick(item.rowId)}
                            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 px-2 py-1 border border-dashed border-gray-300 rounded hover:border-gray-500 transition-colors"
                          >
                            <Paperclip size={12} />
                            上传附件
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 flex-wrap">
                            {item.attachments.map((att) => (
                              <div key={att.id} className="flex items-center gap-1">
                                <a
                                  href={att.blobUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-xs text-blue-700 hover:underline px-2 py-1 bg-blue-50 rounded"
                                  title={att.fileName}
                                >
                                  {att.fileType.startsWith('image/') ? <ImageIcon size={12} /> : <FileText size={12} />}
                                  {att.fileName.length > 8 ? `${att.fileName.slice(0, 6)}...` : att.fileName}
                                </a>
                                <button
                                  onClick={() => removeAttachment(item.rowId, att.id)}
                                  className="text-gray-400 hover:text-red-600"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => handleAttachClick(item.rowId)}
                              className="text-xs text-gray-400 hover:text-gray-700 px-1"
                              title="继续添加"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 导航按钮 */}
      <div className="mt-5 flex justify-between">
        <Button variant="outline" onClick={onPrev} className="border-gray-300 text-gray-700">
          <ArrowLeft size={14} className="mr-1" />
          上一步
        </Button>
        <Button onClick={onNext} className="bg-gray-800 hover:bg-gray-900 text-white">
          下一步：审定表
          <ArrowRight size={14} className="ml-1" />
        </Button>
      </div>
    </div>
  );
}


