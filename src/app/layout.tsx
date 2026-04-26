import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: '银行存款审计底稿生成器',
  description: '专业审计工具：序时账导入、发生额分析、大额抽凭、审定表一键导出',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
      <Inspector />
    </html>
  );
}
