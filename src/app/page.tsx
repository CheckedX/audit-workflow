'use client';

import { useAuditStore } from '@/store/auditStore';
import type { StepIndex } from '@/lib/types';
import { Step1Upload } from '@/components/steps/Step1Upload';
import { Step2Analysis } from '@/components/steps/Step2Analysis';
import { Step3Sampling } from '@/components/steps/Step3Sampling';
import { Step4AuditTable } from '@/components/steps/Step4AuditTable';
import { cn } from '@/lib/utils';
import { Check, FileSpreadsheet, BarChart3, ClipboardList, Download } from 'lucide-react';

const STEPS = [
  { label: '上传序时账', description: '导入 Excel 序时账', icon: FileSpreadsheet },
  { label: '发生额分析', description: '对方科目汇总', icon: BarChart3 },
  { label: '大额抽凭', description: '设定阈值并抽凭', icon: ClipboardList },
  { label: '审定表导出', description: '审定表与底稿导出', icon: Download },
];

function StepIndicator({ currentStep }: { currentStep: StepIndex }) {
  return (
    <div className="flex items-center w-full">
      {STEPS.map((step, index) => {
        const isCompleted = currentStep > index;
        const isCurrent = currentStep === index;
        const Icon = step.icon;

        return (
          <div key={index} className="flex items-center flex-1 last:flex-0">
            <div className="flex flex-col items-center min-w-[80px]">
              {/* 步骤圆圈 */}
              <div
                className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium border-2 transition-colors',
                  isCompleted && 'bg-gray-800 text-white border-gray-800',
                  isCurrent && 'bg-white text-gray-900 border-gray-900 shadow-sm',
                  !isCompleted && !isCurrent && 'bg-white text-gray-400 border-gray-300'
                )}
              >
                {isCompleted ? <Check size={16} strokeWidth={2.5} /> : <Icon size={16} />}
              </div>
              {/* 步骤文字 */}
              <div className="mt-2 text-center">
                <div
                  className={cn(
                    'text-sm font-medium leading-tight',
                    isCurrent ? 'text-gray-900' : 'text-gray-500'
                  )}
                >
                  {step.label}
                </div>
                <div className="text-xs text-gray-400 mt-0.5 hidden sm:block">{step.description}</div>
              </div>
            </div>
            {/* 连接线 */}
            {index < STEPS.length - 1 && (
              <div className={cn('flex-1 h-0.5 mx-3 mb-6', isCompleted ? 'bg-gray-800' : 'bg-gray-200')} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  const currentStep = useAuditStore((s) => s.currentStep);
  const setCurrentStep = useAuditStore((s) => s.setCurrentStep);

  const handleNext = () => {
    if (currentStep < 3) setCurrentStep((currentStep + 1) as StepIndex);
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep((currentStep - 1) as StepIndex);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={20} className="text-gray-700" />
            <h1 className="text-base font-semibold text-gray-900">银行存款审计底稿生成器</h1>
          </div>
          <div className="text-xs text-gray-400">v1.0</div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* 步骤条 */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <StepIndicator currentStep={currentStep} />
        </div>

        {/* 步骤内容 */}
        <div className="mt-4 bg-white rounded-lg border border-gray-200">
          {currentStep === 0 && <Step1Upload onNext={handleNext} />}
          {currentStep === 1 && <Step2Analysis onNext={handleNext} onPrev={handlePrev} />}
          {currentStep === 2 && <Step3Sampling onNext={handleNext} onPrev={handlePrev} />}
          {currentStep === 3 && <Step4AuditTable onPrev={handlePrev} />}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-8 py-4 text-center text-xs text-gray-400 border-t border-gray-200">
        银行存款审计底稿生成器 &middot; 仅供审计实务参考
      </footer>
    </div>
  );
}
