/*!
 * 小满账本 · Excel 导出内容 v1.2.0
 * Depends on XiaomanStore and XiaomanXLSX.
 * Category columns are generated from the user's current category configuration,
 * so renamed / custom income and expense categories appear with their real names.
 */
(function (root, factory) {
  const store = root.XiaomanStore || (typeof require === 'function' ? require('./store.js') : null);
  const xlsx = root.XiaomanXLSX || (typeof require === 'function' ? require('./xlsx.js') : null);
  const api = factory(store, xlsx);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.XiaomanExport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Store, XLSX) {
  'use strict';

  const STYLES = XLSX.STYLES;

  function yuan(cents) {
    return Math.round(Number(cents) || 0) / 100;
  }

  function moneyCell(cents) {
    return { v: yuan(cents), s: STYLES.money };
  }

  function percentCell(ratio) {
    return { v: Math.max(0, Number(ratio) || 0), s: STYLES.percent };
  }

  function pnlValueCell(pnl) {
    if (!pnl || !pnl.available) return '—';
    return { v: yuan(pnl.value), s: STYLES.money };
  }

  function pnlSourceLabel(pnl) {
    if (!pnl || !pnl.available) return '—';
    return pnl.source === 'investment' ? '投资累计盈亏差' : '旧口径（净资产变化-结余）';
  }

  function categoryColumns(state, kind) {
    return Store.listCategories(state, kind).map((category) => ({
      id: category.id,
      name: category.name,
      header: `${category.name}(元)`,
    }));
  }

  function monthlyLayout(state) {
    const incomeColumns = categoryColumns(state, 'income');
    const expenseColumns = categoryColumns(state, 'expense');
    const header = [
      '月份',
      '收入合计(元)',
      ...incomeColumns.map((col) => col.header),
      ...expenseColumns.map((col) => col.header),
      '总支出(元)',
      '每月结余(元)',
      '日常资金合计(元)',
      '投资资产合计(元)',
      '总资产(元)',
      '总负债(元)',
      '净资产(元)',
      '累计投入本金(元)',
      '累计投资盈亏(元)',
      '投资盈亏变化(元)',
      '盈亏口径',
      '净资产变化(元)',
      '投资资产占比',
    ];
    const widths = header.map((label) => {
      const name = String(label).replace('(元)', '');
      return Math.min(24, Math.max(10, name.length * 2 + 4));
    });
    return { header, incomeColumns, expenseColumns, widths };
  }

  function monthlyRows(state) {
    const layout = monthlyLayout(state);
    const rows = [layout.header];
    for (const ym of Store.recordedMonths(state)) {
      const month = state.months[ym];
      const summary = Store.summarizeMonth(state, month);
      const pnl = Store.monthlyPnl(state, ym);
      const incomes = month.incomes || {};
      const expenses = month.expenses || {};
      rows.push([
        ym,
        moneyCell(summary.income),
        ...layout.incomeColumns.map((col) => moneyCell(incomes[col.id])),
        ...layout.expenseColumns.map((col) => moneyCell(expenses[col.id])),
        moneyCell(summary.expense),
        moneyCell(summary.surplus),
        moneyCell(summary.cash),
        moneyCell(summary.investment),
        moneyCell(summary.totalAssets),
        moneyCell(summary.totalDebt),
        moneyCell(summary.netWorth),
        moneyCell(summary.investmentCost),
        summary.investmentCumulativePnl == null ? '—' : moneyCell(summary.investmentCumulativePnl),
        pnlValueCell(pnl),
        pnlSourceLabel(pnl),
        pnl.available ? moneyCell(pnl.netWorthChange) : '—',
        percentCell(summary.investmentRatio),
      ]);
    }
    return rows;
  }

  function annualRows(state) {
    const header = [
      '年份',
      '已记录月份数',
      '全年总收入(元)',
      '全年总支出(元)',
      '累计结余(元)',
      '可计算月份投资盈亏(元)',
      '最新日常资金(元)',
      '最新投资资产(元)',
      '最新累计投入本金(元)',
      '最新累计投资盈亏(元)',
      '最新总资产(元)',
      '最新总负债(元)',
      '最新净资产(元)',
      '最新投资资产占比',
    ];
    const rows = [header];
    for (const year of Store.allYears(state)) {
      const annual = Store.annualSummary(state, year);
      rows.push([
        String(year),
        { v: annual.recordedCount, s: STYLES.text },
        moneyCell(annual.income),
        moneyCell(annual.expense),
        moneyCell(annual.surplus),
        annual.pnl == null ? '—' : moneyCell(annual.pnl),
        moneyCell(annual.cash),
        moneyCell(annual.investment),
        moneyCell(annual.investmentCost),
        annual.investmentCumulativePnl == null ? '—' : moneyCell(annual.investmentCumulativePnl),
        moneyCell(annual.totalAssets),
        moneyCell(annual.totalDebt),
        moneyCell(annual.netWorth),
        percentCell(annual.investmentRatio),
      ]);
    }
    return rows;
  }

  function balanceRows(state) {
    const header = ['月份', '账户名称', '账户类型', '账户状态', '月末余额(元)', '累计投入本金(元)', '累计投资盈亏(元)'];
    const rows = [header];
    const accounts = Store.listAccounts(state, { includeArchived: true });
    for (const ym of Store.recordedMonths(state)) {
      const month = state.months[ym];
      const balances = month.balances || {};
      const invested = month.investedPrincipal || {};
      for (const account of accounts) {
        if (!Object.prototype.hasOwnProperty.call(balances, account.id)) continue;
        const hasPrincipal = Object.prototype.hasOwnProperty.call(invested, account.id);
        rows.push([
          ym,
          account.name,
          Store.accountTypeMeta(account.type).label,
          account.archivedAt ? '已隐藏' : '使用中',
          moneyCell(balances[account.id]),
          account.type === 'investment' && hasPrincipal ? moneyCell(invested[account.id]) : '—',
          account.type === 'investment' && hasPrincipal ? moneyCell(balances[account.id] - invested[account.id]) : '—',
        ]);
      }
    }
    return rows;
  }

  function investmentRows(state) {
    const header = ['月份', '账户名称', '账户状态', '累计投入本金(元)', '月末市值(元)', '累计盈亏(元)'];
    const rows = [header];
    for (const ym of Store.recordedMonths(state)) {
      for (const record of Store.investmentRecordsForMonth(state, ym)) {
        if (!record.hasBalance && !record.hasPrincipal) continue;
        rows.push([
          ym,
          record.name,
          record.archived ? '已隐藏' : '使用中',
          record.hasPrincipal ? moneyCell(record.investedPrincipal) : '—',
          record.hasBalance ? moneyCell(record.balance) : '—',
          record.cumulativePnl == null ? '—' : moneyCell(record.cumulativePnl),
        ]);
      }
    }
    return rows;
  }

  function accountRows(state) {
    const header = ['账户名称', '账户类型', '状态', '创建时间', '隐藏时间', '最新记录月份', '最新余额(元)', '已记录月份数'];
    const rows = [header];
    const accounts = Store.listAccounts(state, { includeArchived: true });
    for (const account of accounts) {
      const usage = Store.accountUsage(state, account.id);
      rows.push([
        account.name,
        Store.accountTypeMeta(account.type).label,
        account.archivedAt ? '已隐藏' : '使用中',
        Store.formatDateTime(account.createdAt),
        account.archivedAt ? Store.formatDateTime(account.archivedAt) : '—',
        usage.last ? usage.last.ym : '—',
        usage.last ? moneyCell(usage.last.value) : '—',
        { v: usage.months, s: STYLES.text },
      ]);
    }
    return rows;
  }

  function notesRows(state, date) {
    const months = Store.recordedMonths(state);
    return [
      ['小满账本 · 数据导出说明', ''],
      ['应用', Store.APP_NAME],
      ['导出时间', Store.formatDateTime(date.toISOString())],
      ['数据版本', String(Store.SCHEMA_VERSION)],
      ['已记录月份', String(months.length)],
      ['', ''],
      ['金额单位', '人民币元。'],
      ['每月结余', '每月结余 = 当月总收入 - 当月总支出。'],
      ['总资产', '总资产 = 日常资金合计 + 投资资产合计。'],
      ['净资产', '净资产 = 总资产 - 总负债。'],
      ['转账', '自己不同账户之间转账不计入收入或支出，只需填写转账后的各账户月末余额。'],
      ['投资投入', '购买基金、ETF 等不计入消费支出，而是资金转为投资资产。投资账户的“累计投入本金”与“月末市值”分开填写。'],
      ['投资市值变化', '投资账户市值变化计入资产变化，不计入工资收入。'],
      ['投资盈亏（新口径）', '相邻两个月都有完整的累计投入本金时，本月投资盈亏 = 本月末累计盈亏 - 上月末累计盈亏；它只反映市值涨跌，不含转入本金。'],
      ['投资盈亏（旧口径）', '没有累计投入本金的历史月份沿用原口径：净资产变化 - 当月结余；该结果可能包含非投资资产变化，仅作参考。'],
      ['投资资产占比', '投资资产占比 = 投资资产合计 ÷ 总资产。'],
      ['账户隐藏', '已隐藏账户的历史余额仍保留在对应月份中，不影响历史统计；新月份不再显示该账户。'],
      ['分类', '收入与支出分类按导出时的当前配置生成列；修改名称后重新导出即可同步。'],
      ['数据来源', '所有数据来自本地浏览器存储，不连接银行、支付平台或证券账户，也没有账号密码。'],
    ];
  }

  function buildExportWorkbook(state, date) {
    const now = date || new Date();
    const layout = monthlyLayout(state);
    const sheets = [
      {
        name: '月度明细',
        rows: monthlyRows(state),
        colWidths: layout.widths,
      },
      {
        name: '年度汇总',
        rows: annualRows(state),
        colWidths: [10, 13, 16, 16, 14, 22, 17, 17, 20, 20, 16, 16, 16, 18],
      },
      {
        name: '账户余额',
        rows: balanceRows(state),
        colWidths: [10, 22, 14, 12, 16, 20, 20],
      },
      {
        name: '投资记录',
        rows: investmentRows(state),
        colWidths: [10, 22, 12, 20, 16, 16],
      },
      {
        name: '账户信息',
        rows: accountRows(state),
        colWidths: [22, 14, 10, 20, 20, 16, 16, 14],
      },
      {
        name: '说明',
        rows: notesRows(state, now),
        colWidths: [20, 96],
        freeze: false,
        autoFilter: false,
      },
    ];
    return XLSX.buildWorkbook(sheets, { date: now });
  }

  function exportFileName(date) {
    return `小满账本_数据导出_${Store.dateFileStamp(date)}.xlsx`;
  }

  return {
    buildExportWorkbook,
    exportFileName,
    monthlyRows,
    annualRows,
    balanceRows,
    investmentRows,
    accountRows,
    notesRows,
  };
});
