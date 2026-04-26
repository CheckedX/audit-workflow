'use client';

import { useAuditStore } from '@/store/auditStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Plus, Trash2, Download } from 'lucide-react';
import { exportAuditWorkbook, downloadExcel } from '@/lib/excelExporter';
import type { AuditTableRow } from '@/lib/types';
import { useState } from 'react';

interface Step4AuditTableProps {
  onPrev: () => void;
}

export function Step4AuditTable({ onPrev }: Step4AuditTableProps) {
  const auditRows = useAuditStore((s) => s.auditRows);
  const analysisResult = useAuditStore((s) => s.analysisResult);
  const samplingItems = useAuditStore((s) => s.samplingItems);
  const addAuditRow = useAuditStore((s) => s.addAuditRow);
  const updateAuditRow = useAuditStore((s) => s.updateAuditRow);
  const removeAuditRow = useAuditStore((s) => s.removeAuditRow);

  const [exporting, setExporting] = useState(false);

  const totalRow = auditRows.find((r) => r.type === 'total');
  const detailRows = auditRows.filter((r) => r.type === 'detail');

  /** 金额输入处理 */
  const handleAmountChange = (
    row: AuditTableRow,
    field: 'unauditedAmount' | 'adjustmentAmount',
    value: string
  ) => {
    const num = value === '' ? 0 : parseFloat(value);
    updateAuditRow(row.id, field, isNaN(num) ? 0 : num);
  };

  /** 导出底稿 */
  const handleExport = async () => {
    setExporting(true);
    try {
      const buffer = await exportAuditWorkbook({
        auditRows,
        analysisResult,
        samplingItems,
      });
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadExcel(buffer, `银行存款审计底稿_${dateStr}.xlsx`);
    } catch (err) {
      console.error('导出失败:', err);
      alert('导出失败，请检查数据完整性。');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-6">
      {/* 标题 */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">银行存款审定表</h2>
          <p className="text-sm text-gray-500 mt-1">
            未审数 + 调整金额 = 审定数（审定数自动计算，不可直接修改）
          </p>
        </div>
        <Button
          onClick={handleExport}
          disabled={exporting}
          className="bg-gray-800 hover:bg-gray-900 text-white disabled:opacity-60"
        >
          {exporting ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1.5" />
              导出中...
            </>
          ) : (
            <>
              <Download size={14} className="mr-1" />
              导出底稿
            </>
          )}
        </Button>
      </div>

      {/* 审定表 */}
      <div className="rounded-md border border-gray-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="text-xs font-semibold text-gray-600 h-8 w-12 text-center">序号</TableHead>
              <TableHead className="text-xs font-semibold text-gray-600 h-8">银行账户 / 说明</TableHead>
              <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right w-36">未审数</TableHead>
              <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right w-36">调整金额</TableHead>
              <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right w-36">审定数</TableHead>
              <TableHead className="text-xs font-semibold text-gray-600 h-8 w-16 text-center">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* 合计行（固定第一行） */}
            {totalRow && (
              <TableRow className="bg-gray-100 font-semibold border-b-2 border-gray-300">
                <TableCell className="text-center text-xs text-gray-700 py-2">—</TableCell>
                <TableCell className="text-sm text-gray-900 py-2">{totalRow.description}</TableCell>
                <TableCell className="text-sm text-gray-900 py-2 text-right font-mono">
                  {totalRow.unauditedAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-sm text-gray-900 py-2 text-right font-mono">
                  {totalRow.adjustmentAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-sm text-gray-900 py-2 text-right font-mono">
                  {totalRow.auditedAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-center py-2">
                  <span className="text-xs text-gray-400">—</span>
                </TableCell>
              </TableRow>
            )}

            {/* 明细行 */}
            {detailRows.map((row, index) => (
              <TableRow key={row.id} className="hover:bg-gray-50/50">
                <TableCell className="text-center text-xs text-gray-500 py-1.5">{index + 1}</TableCell>
                <TableCell className="py-1.5">
                  <Input
                    value={row.description}
                    onChange={(e) => updateAuditRow(row.id, 'description', e.target.value)}
                    placeholder="请输入银行账户或说明"
                    className="h-7 text-xs border-gray-300 px-2"
                  />
                </TableCell>
                <TableCell className="py-1.5">
                  <Input
                    type="number"
                    value={row.unauditedAmount === 0 ? '' : row.unauditedAmount}
                    onChange={(e) => handleAmountChange(row, 'unauditedAmount', e.target.value)}
                    placeholder="0.00"
                    className="h-7 text-xs text-right border-gray-300 px-2 font-mono"
                  />
                </TableCell>
                <TableCell className="py-1.5">
                  <Input
                    type="number"
                    value={row.adjustmentAmount === 0 ? '' : row.adjustmentAmount}
                    onChange={(e) => handleAmountChange(row, 'adjustmentAmount', e.target.value)}
                    placeholder="0.00"
                    className="h-7 text-xs text-right border-gray-300 px-2 font-mono"
                  />
                </TableCell>
                <TableCell className="text-sm text-gray-800 py-1.5 text-right font-mono bg-gray-50/50">
                  {row.auditedAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-center py-1.5">
                  <button
                    onClick={() => removeAuditRow(row.id)}
                    className="text-gray-400 hover:text-red-600 transition-colors"
                    title="删除此行"
                  >
                    <Trash2 size={14} />
                  </button>
                </TableCell>
              </TableRow>
            ))}

            {/* 空状态 */}
            {detailRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-sm text-gray-400">
                  暂无明细行，请点击下方按钮添加
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* 添加行按钮 */}
      <div className="mt-3">
        <Button
          variant="outline"
          size="sm"
          onClick={addAuditRow}
          className="border-gray-300 text-gray-700 hover:bg-gray-50"
        >
          <Plus size={14} className="mr-1" />
          添加行
        </Button>
      </div>

      {/* 导航按钮 */}
      <div className="mt-5 flex justify-between">
        <Button variant="outline" onClick={onPrev} className="border-gray-300 text-gray-700">
          <ArrowLeft size={14} className="mr-1" />
          上一步
        </Button>
      </div>
    </div>
  );
}
