'use client';

import { useMemo } from 'react';
import { useAuditStore } from '@/store/auditStore';
import { analyzeLedger } from '@/lib/analysis';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';

interface Step2AnalysisProps {
  onNext: () => void;
  onPrev: () => void;
}

export function Step2Analysis({ onNext, onPrev }: Step2AnalysisProps) {
  const cleanedRows = useAuditStore((s) => s.cleanedRows);
  const analysisResult = useAuditStore((s) => s.analysisResult);
  const setAnalysisResult = useAuditStore((s) => s.setAnalysisResult);

  // 如果没有分析结果，自动执行分析
  const result = useMemo(() => {
    if (analysisResult.length > 0) return analysisResult;
    if (cleanedRows.length === 0) return [];
    const computed = analyzeLedger(cleanedRows);
    // 延迟写入 store，避免渲染时触发 setState
    setTimeout(() => setAnalysisResult(computed), 0);
    return computed;
  }, [analysisResult, cleanedRows, setAnalysisResult]);

  const bankRows = cleanedRows.filter((r) => r.bankAccount !== '');

  /** 重新分析 */
  const handleReanalyze = () => {
    if (cleanedRows.length === 0) return;
    const computed = analyzeLedger(cleanedRows);
    setAnalysisResult(computed);
  };

  return (
    <div className="p-6">
      {/* 标题栏 */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">借贷方发生额分析</h2>
          <p className="text-sm text-gray-500 mt-1">
            按凭证号配对，汇总每个银行账户的对方科目发生额
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleReanalyze}
          className="text-gray-600 border-gray-300"
        >
          <RefreshCw size={14} className="mr-1" />
          重新分析
        </Button>
      </div>

      {/* 数据概览 */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <div className="rounded-md border border-gray-200 p-3 text-center">
          <div className="text-lg font-bold text-gray-900">{bankRows.length.toLocaleString()}</div>
          <div className="text-xs text-gray-500 mt-0.5">银行存款行</div>
        </div>
        <div className="rounded-md border border-gray-200 p-3 text-center">
          <div className="text-lg font-bold text-gray-900">
            {new Set(bankRows.map((r) => r.voucherNo)).size.toLocaleString()}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">涉及凭证数</div>
        </div>
        <div className="rounded-md border border-gray-200 p-3 text-center">
          <div className="text-lg font-bold text-gray-900">
            {result.reduce((sum, r) => sum + r.summaries.length, 0).toLocaleString()}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">对方科目数</div>
        </div>
        <div className="rounded-md border border-gray-200 p-3 text-center">
          <div className="text-lg font-bold text-gray-900">
            {bankRows.reduce((s, r) => s + r.debit, 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-gray-500 mt-0.5">借方合计</div>
        </div>
      </div>

      {/* 分析结果表格 */}
      {result.length === 0 && (
        <div className="text-center py-10 text-sm text-gray-400">暂无分析数据</div>
      )}

      {result.map((accountResult) => (
        <div key={accountResult.bankAccount} className="mb-4">
          {/* 账户标题 */}
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1 h-4 bg-gray-700 rounded-full" />
            <h3 className="text-sm font-semibold text-gray-800">{accountResult.bankAccount}</h3>
            <span className="text-xs text-gray-400">({accountResult.summaries.length} 个对方科目)</span>
          </div>

          {/* 汇总表 */}
          <div className="rounded-md border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-600 h-8">对方科目</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right">借方发生额</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right">贷方发生额</TableHead>
                  <TableHead className="text-xs font-semibold text-gray-600 h-8 text-right">笔数</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accountResult.summaries.map((summary) => (
                  <TableRow key={summary.counterpartyAccount} className="hover:bg-gray-50/50">
                    <TableCell className="text-sm text-gray-800 py-1.5">{summary.counterpartyAccount}</TableCell>
                    <TableCell className="text-sm text-gray-800 py-1.5 text-right font-mono">
                      {summary.totalDebit.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-sm text-gray-800 py-1.5 text-right font-mono">
                      {summary.totalCredit.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600 py-1.5 text-right">
                      {summary.count.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
                {/* 小计行 */}
                <TableRow className="bg-gray-50/80 font-medium border-t border-gray-200">
                  <TableCell className="text-sm text-gray-700 py-1.5">小计</TableCell>
                  <TableCell className="text-sm text-gray-700 py-1.5 text-right font-mono">
                    {accountResult.summaries.reduce((s, r) => s + r.totalDebit, 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-sm text-gray-700 py-1.5 text-right font-mono">
                    {accountResult.summaries.reduce((s, r) => s + r.totalCredit, 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-sm text-gray-600 py-1.5 text-right">
                    {accountResult.summaries.reduce((s, r) => s + r.count, 0).toLocaleString()}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      ))}

      {/* 导航按钮 */}
      <div className="mt-5 flex justify-between">
        <Button variant="outline" onClick={onPrev} className="border-gray-300 text-gray-700">
          <ArrowLeft size={14} className="mr-1" />
          上一步
        </Button>
        <Button onClick={onNext} className="bg-gray-800 hover:bg-gray-900 text-white">
          下一步：大额抽凭
          <ArrowRight size={14} className="ml-1" />
        </Button>
      </div>
    </div>
  );
}
