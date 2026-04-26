'use client';

import { useCallback, useState, useRef } from 'react';
import { useAuditStore } from '@/store/auditStore';
import { parseLedgerExcel, ParseError } from '@/lib/excelParser';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Upload, FileCheck, AlertCircle, Trash2 } from 'lucide-react';

interface Step1UploadProps {
  onNext: () => void;
}

export function Step1Upload({ onNext }: Step1UploadProps) {
  const setRawData = useAuditStore((s) => s.setRawData);
  const cleanedRows = useAuditStore((s) => s.cleanedRows);
  const reset = useAuditStore((s) => s.reset);

  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasData = cleanedRows.length > 0;

  /** 解析文件并存储到 Store */
  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setIsLoading(true);
      setFileName(file.name);

      try {
        const buffer = await file.arrayBuffer();
        const result = parseLedgerExcel(buffer);
        setRawData(result.rawRows, result.cleanedRows);
      } catch (err) {
        if (err instanceof ParseError) {
          setError(err.message);
        } else {
          setError('文件解析失败，请确认上传的是有效的序时账 Excel 文件。');
        }
        setFileName(null);
      } finally {
        setIsLoading(false);
      }
    },
    [setRawData]
  );

  /** 点击上传区域 */
  const handleClick = () => {
    inputRef.current?.click();
  };

  /** 选择文件 */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = ''; // 允许重复上传同一文件
  };

  /** 拖拽事件 */
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  /** 清除数据 */
  const handleClear = () => {
    reset();
    setFileName(null);
    setError(null);
  };

  // 银行存款行统计
  const bankRows = cleanedRows.filter((r) => r.bankAccount !== '');
  const uniqueAccounts = Array.from(new Set(bankRows.map((r) => r.bankAccount)));

  return (
    <div className="p-6">
      {/* 标题 */}
      <div className="mb-5">
        <h2 className="text-base font-semibold text-gray-900">上传序时账 Excel</h2>
        <p className="text-sm text-gray-500 mt-1">
          支持拖拽上传或点击选择，请导入包含 30 列的标准序时账文件（.xlsx / .xls）
        </p>
      </div>

      {/* 上传区域 */}
      {!hasData && (
        <div
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'relative border-2 border-dashed rounded-lg p-10 flex flex-col items-center justify-center cursor-pointer transition-colors',
            isDragging
              ? 'border-gray-800 bg-gray-50'
              : 'border-gray-300 hover:border-gray-500 hover:bg-gray-50/50'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleInputChange}
          />
          <Upload
            size={36}
            className={cn('mb-3', isDragging ? 'text-gray-800' : 'text-gray-400')}
          />
          <div className="text-sm font-medium text-gray-700">
            {isDragging ? '释放以上传文件' : '点击或拖拽文件至此处'}
          </div>
          <div className="text-xs text-gray-400 mt-1">支持 .xlsx、.xls 格式</div>
        </div>
      )}

      {/* 加载中 */}
      {isLoading && (
        <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
          <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-800 rounded-full animate-spin" />
          正在解析序时账，请稍候...
        </div>
      )}

      {/* 错误提示 */}
      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 解析成功概览 */}
      {hasData && (
        <div className="mt-4 space-y-4">
          {/* 文件信息 */}
          <div className="flex items-center justify-between rounded-md bg-gray-50 border border-gray-200 p-3">
            <div className="flex items-center gap-2">
              <FileCheck size={18} className="text-green-700" />
              <span className="text-sm font-medium text-gray-800">{fileName}</span>
            </div>
            <button
              onClick={handleClear}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-600 transition-colors"
            >
              <Trash2 size={14} />
              清除重传
            </button>
          </div>

          {/* 数据统计卡片 */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-md border border-gray-200 p-3 text-center">
              <div className="text-xl font-bold text-gray-900">{cleanedRows.length.toLocaleString()}</div>
              <div className="text-xs text-gray-500 mt-0.5">总明细行数</div>
            </div>
            <div className="rounded-md border border-gray-200 p-3 text-center">
              <div className="text-xl font-bold text-gray-900">{bankRows.length.toLocaleString()}</div>
              <div className="text-xs text-gray-500 mt-0.5">银行存款行</div>
            </div>
            <div className="rounded-md border border-gray-200 p-3 text-center">
              <div className="text-xl font-bold text-gray-900">{uniqueAccounts.length}</div>
              <div className="text-xs text-gray-500 mt-0.5">银行账户数</div>
            </div>
          </div>

          {/* 银行账户列表 */}
          {uniqueAccounts.length > 0 && (
            <div className="rounded-md border border-gray-200 overflow-hidden">
              <div className="bg-gray-50 px-3 py-2 text-xs font-medium text-gray-600 border-b border-gray-200">
                识别到的银行账户
              </div>
              <div className="divide-y divide-gray-100">
                {uniqueAccounts.map((acc) => {
                  const rows = bankRows.filter((r) => r.bankAccount === acc);
                  const debitSum = rows.reduce((s, r) => s + r.debit, 0);
                  const creditSum = rows.reduce((s, r) => s + r.credit, 0);
                  return (
                    <div key={acc} className="px-3 py-2 flex items-center justify-between text-sm">
                      <span className="text-gray-800 font-medium">{acc}</span>
                      <div className="flex gap-4 text-xs text-gray-500">
                        <span>借方 {debitSum.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
                        <span>贷方 {creditSum.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 下一步按钮 */}
      {hasData && (
        <div className="mt-5 flex justify-end">
          <Button onClick={onNext} className="bg-gray-800 hover:bg-gray-900 text-white">
            下一步：发生额分析
          </Button>
        </div>
      )}
    </div>
  );
}
