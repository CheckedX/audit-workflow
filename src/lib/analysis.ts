/**
 * 借贷方发生额分析引擎
 * 模块二：对方科目汇总
 *
 * 核心逻辑：
 * 1. 按 voucherNo（凭证编号）分组
 * 2. 在每个凭证组内，银行存款行与非银行存款行互为对方科目
 * 3. 输出按银行账户分组的对方科目汇总
 */

import type {
  CleanedLedgerRow,
  VoucherPairing,
  CounterpartySummary,
  AnalysisResult,
} from './types';

/**
 * 按凭证配对：为每个银行存款行找到对方科目
 *
 * 规则：同一 voucherNo 下
 * - 银行存款行（bankAccount !== ''）的对方科目 = 该凭证下的非银行存款行
 * - 一笔银行存款借方 <=> 对方科目贷方（反之亦然）
 */
export function pairByVoucher(cleanedRows: CleanedLedgerRow[]): VoucherPairing[] {
  // 1. 按 voucherNo 分组
  const voucherMap = new Map<string, CleanedLedgerRow[]>();
  for (const row of cleanedRows) {
    const list = voucherMap.get(row.voucherNo) ?? [];
    list.push(row);
    voucherMap.set(row.voucherNo, list);
  }

  const pairings: VoucherPairing[] = [];

  for (const [, rows] of voucherMap) {
    const bankRows = rows.filter((r) => r.bankAccount !== '');
    const otherRows = rows.filter((r) => r.bankAccount === '');

    if (bankRows.length === 0) continue;

    for (const bankRow of bankRows) {
      if (otherRows.length === 0) {
        // 凭证下只有银行存款行（无对方科目），生成一条空对方科目记录
        pairings.push({
          bankRowId: bankRow.id,
          voucherNo: bankRow.voucherNo,
          date: bankRow.date,
          summary: bankRow.summary,
          bankAccount: bankRow.bankAccount,
          bankDebit: bankRow.debit,
          bankCredit: bankRow.credit,
          counterpartyAccount: '(无对方科目)',
          counterpartyDebit: 0,
          counterpartyCredit: 0,
        });
        continue;
      }

      // 有多条对方科目时，为每条对方科目生成配对
      for (const otherRow of otherRows) {
        pairings.push({
          bankRowId: bankRow.id,
          voucherNo: bankRow.voucherNo,
          date: bankRow.date,
          summary: bankRow.summary,
          bankAccount: bankRow.bankAccount,
          bankDebit: bankRow.debit,
          bankCredit: bankRow.credit,
          counterpartyAccount: otherRow.accountName,
          counterpartyDebit: otherRow.debit,
          counterpartyCredit: otherRow.credit,
        });
      }
    }
  }

  return pairings;
}

/**
 * 按银行账户 + 对方科目汇总
 */
export function summarizeByCounterparty(pairings: VoucherPairing[]): AnalysisResult[] {
  // 一级分组：bankAccount -> counterpartyAccount -> 汇总
  const groupMap = new Map<string, Map<string, CounterpartySummary>>();

  for (const p of pairings) {
    let accountGroup = groupMap.get(p.bankAccount);
    if (!accountGroup) {
      accountGroup = new Map();
      groupMap.set(p.bankAccount, accountGroup);
    }

    const key = p.counterpartyAccount;
    let summary = accountGroup.get(key);
    if (!summary) {
      summary = {
        bankAccount: p.bankAccount,
        counterpartyAccount: key,
        totalDebit: 0,
        totalCredit: 0,
        count: 0,
        rowIds: [],
      };
      accountGroup.set(key, summary);
    }

    summary.totalDebit += p.counterpartyDebit;
    summary.totalCredit += p.counterpartyCredit;
    summary.count += 1;
    if (!summary.rowIds.includes(p.bankRowId)) {
      summary.rowIds.push(p.bankRowId);
    }
  }

  const results: AnalysisResult[] = [];
  for (const [bankAccount, counterpartyMap] of groupMap) {
    results.push({
      bankAccount,
      summaries: Array.from(counterpartyMap.values()).sort((a, b) =>
        a.counterpartyAccount.localeCompare(b.counterpartyAccount, 'zh-CN')
      ),
    });
  }

  // 按银行账户名称排序
  return results.sort((a, b) => a.bankAccount.localeCompare(b.bankAccount, 'zh-CN'));
}

/**
 * 完整分析流程：清洗数据 -> 配对 -> 汇总
 */
export function analyzeLedger(cleanedRows: CleanedLedgerRow[]): AnalysisResult[] {
  const pairings = pairByVoucher(cleanedRows);
  return summarizeByCounterparty(pairings);
}
