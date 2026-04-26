# Audit Workflow

银行存款审计底稿生成器 — 基于 Next.js + shadcn/ui 的全栈应用。

## 功能

四步标准化审计工作流：

1. **上传序时账** — 导入 Excel 格式序时账数据
2. **发生额分析** — 自动汇总对方科目发生额
3. **大额抽凭** — 按阈值智能抽取大额交易凭证
4. **审定表导出** — 一键生成审定表与审计底稿

## 技术栈

- **框架**: Next.js 16 (App Router)
- **UI**: shadcn/ui + Tailwind CSS v4
- **表单**: React Hook Form + Zod
- **状态**: Zustand
- **包管理**: pnpm

## 快速开始

```bash
pnpm install
pnpm dev
```

访问 [http://localhost:5000](http://localhost:5000)

## 生产部署

```bash
pnpm build
pnpm start
```

## License

MIT
