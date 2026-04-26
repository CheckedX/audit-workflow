# 项目上下文

## 项目名称
银行存款审计底稿生成器

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **状态管理**: Zustand
- **Excel 读取**: xlsx (SheetJS)
- **Excel 导出**: exceljs

## 目录结构

```
├── public/                      # 静态资源
├── scripts/                     # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── page.tsx             # 主页面（Step-by-Step 步骤条引导）
│   │   ├── layout.tsx           # 根布局
│   │   └── globals.css          # 全局样式（财务软件灰白风格）
│   ├── components/
│   │   ├── ui/                  # shadcn/ui 组件库
│   │   ├── steps/               # 四个步骤组件
│   │   │   ├── Step1Upload.tsx      # 上传序时账
│   │   │   ├── Step2Analysis.tsx    # 发生额分析
│   │   │   ├── Step3Sampling.tsx    # 大额抽凭
│   │   │   └── Step4AuditTable.tsx  # 审定表与导出
│   │   └── common/              # 通用组件
│   ├── store/
│   │   └── auditStore.ts        # Zustand 全局状态
│   ├── lib/
│   │   ├── utils.ts             # 通用工具函数 (cn)
│   │   ├── types.ts             # 核心业务类型定义
│   │   ├── excelParser.ts       # Excel 解析引擎（模块一）
│   │   └── excelExporter.ts     # Excel 导出引擎（模块六）
│   └── hooks/                   # 自定义 Hooks
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 业务模块说明

| 模块 | 名称 | 关键文件 | 说明 |
|------|------|----------|------|
| 模块一 | 数据导入与清洗 | `excelParser.ts`, `types.ts` | 解析 30 列序时账 Excel，提取核心字段，智能拆分 bankAccount |
| 模块二 | 借贷方发生额分析 | `Step2Analysis.tsx` | 按 voucherNo 配对，按 bankAccount 分组汇总对方科目 |
| 模块三 | 大额抽凭工作底稿 | `Step3Sampling.tsx` | 按银行账户设阈值，筛选大额明细，支持附件上传 |
| 模块四 | 银行存款审定表 | `Step4AuditTable.tsx` | 未审数 + 调整金额 = 审定数（自动计算），支持增删行 |
| 模块五 | 附件索引管理 | `Step3Sampling.tsx` | 本地文件上传，URL.createObjectURL 预览 |
| 模块六 | 一键导出底稿 | `excelExporter.ts` | 多 Sheet Excel，含标准审计底稿样式（边框、居中、千分位） |

## 核心类型速查

- `RawLedgerRow` - 原始序时账行（30列解析）
- `CleanedLedgerRow` - 清洗后明细（含 bankAccount）
- `CounterpartySummary` - 对方科目汇总
- `AnalysisResult` - 按银行账户分组的结果
- `SamplingItem` - 大额抽凭行（含 attachments）
- `BankThreshold` - 银行账户阈值设置
- `AuditTableRow` - 审定表行（type: 'total' | 'detail'）
- `Attachment` - 附件（blobUrl 本地预览）
- `AuditState` - Zustand Store 完整状态

## 关键业务规则

1. **bankAccount 提取规则**: 从 `accountName`（如"1002 银行存款-工商银行-尾号1234"）提取"工商银行-尾号1234"
2. **配对逻辑**: 同一 voucherNo 下，银行存款行与非银行存款行互为对方科目
3. **大额筛选**: 按每个 bankAccount 独立阈值，取 |debit| 或 |credit| 大于阈值
4. **审定数公式**: auditedAmount = unauditedAmount + adjustmentAmount（只读）
5. **合计行**: 第一行固定为合计，自动纵向汇总所有 detail 行

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**
- **本项目的风格要求**：极简、紧凑、专业的财务软件灰白风格，类似用友/金蝶的现代 Web 版
  - 禁止花哨的颜色、渐变色、紫色/蓝色 AI 风格
  - 主色调：灰白背景 + 深灰文字 + 细边框表格
  - 表格紧凑，单元格 padding 小，字体大小 13-14px
  - 金额列右对齐，千分位分隔符
