/*!
 * 小满账本 · Excel 导出内容
 * Depends on XiaomanStore and XiaomanXLSX.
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

  function monthlyRows(state) {
    const header = [
      '月份',
      '收入(元)',
      '餐饮支出(元)',
      '生活用品支出(元)',
      '交通支出(元)',
      '购物娱乐支出(元)',
      '学费及其他支出(元)',
      '总支出(元)',
      '每月结余(元)',
      '日常资金合计(元)',
      '投资资产合计(元)',
      '总资产(元)',
      '总负债(元)',
      '净资产(元)',
      '投资盈亏(元)',
      '净资产变化(元)',
      '投资资产占比',
    ];
    const rows = [header];
    for (const ym of Store.recordedMonths(state)) {
      const month = state.months[ym];
      const summary = Store.summarizeMonth(state, month);
      const pnl = Store.monthlyPnl(state, ym);
      rows.push([
        ym,
        moneyCell(summary.income),
        moneyCell(month.expenses.food),
        moneyCell(month.expenses.daily),
        moneyCell(month.expenses.transport),
        moneyCell(month.expenses.shopping),
        moneyCell(month.expenses.education),
        moneyCell(summary.expense),
        moneyCell(summary.surplus),
        moneyCell(summary.cash),
        moneyCell(summary.investment),
        moneyCell(summary.totalAssets),
        moneyCell(summary.totalDebt),
        moneyCell(summary.netWorth),
        pnlValueCell(pnl),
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
        moneyCell(annual.totalAssets),
        moneyCell(annual.totalDebt),
        moneyCell(annual.netWorth),
        percentCell(annual.investmentRatio),
      ]);
    }
    return rows;
  }

  function balanceRows(state) {
    const header = ['月份', '账户名称', '账户类型', '账户状态', '月末余额(元)'];
    const rows = [header];
    const accounts = Store.listAccounts(state, { includeArchived: true });
    for (const ym of Store.recordedMonths(state)) {
      const balances = state.months[ym].balances || {};
      for (const account of accounts) {
        if (!Object.prototype.hasOwnProperty.call(balances, account.id)) continue;
        rows.push([
          ym,
          account.name,
          Store.accountTypeMeta(account.type).label,
          account.archivedAt ? '已归档' : '使用中',
          moneyCell(balances[account.id]),
        ]);
      }
    }
    return rows;
  }

  function accountRows(state) {
    const header = ['账户名称', '账户类型', '状态', '创建时间', '归档时间', '最新记录月份', '最新余额(元)'];
    const rows = [header];
    const accounts = Store.listAccounts(state, { includeArchived: true });
    for (const account of accounts) {
      const usage = Store.accountUsage(state, account.id);
      rows.push([
        account.name,
        Store.accountTypeMeta(account.type).label,
        account.archivedAt ? '已归档' : '使用中',
        Store.formatDateTime(account.createdAt),
        account.archivedAt ? Store.formatDateTime(account.archivedAt) : '—',
        usage.last ? usage.last.ym : '—',
        usage.last ? moneyCell(usage.last.value) : '—',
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
      ['投资', '购买基金、ETF 等不计入消费支出，而是资金转为投资资产。'],
      ['市值变化', '投资账户市值变化计入资产变化，不计入工资收入。'],
      ['投资盈亏', '投资盈亏 = 本月净资产变化 - 本月结余，仅当上一个自然月也有记录时可计算；它不是严格的交易收益，只是资产与收支的差额。'],
      ['蜻蜓点金', '蜻蜓点金填写账户总资产（现金 + 持仓），不要与账户内现金重复计算。'],
      ['投资资产占比', '投资资产占比 = 投资资产合计 ÷ 总资产。'],
      ['数据来源', '所有数据来自本地浏览器存储，不含银行、支付平台或证券账户的账号密码。'],
    ];
  }

  function buildExportWorkbook(state, date) {
    const now = date || new Date();
    const sheets = [
      {
        name: '月度明细',
        rows: monthlyRows(state),
        colWidths: [10, 14, 14, 16, 14, 16, 18, 14, 14, 16, 16, 14, 14, 14, 14, 15, 14],
      },
      {
        name: '年度汇总',
        rows: annualRows(state),
        colWidths: [10, 13, 16, 16, 14, 22, 17, 17, 16, 16, 16, 18],
      },
      {
        name: '账户余额',
        rows: balanceRows(state),
        colWidths: [10, 22, 14, 12, 16],
      },
      {
        name: '账户信息',
        rows: accountRows(state),
        colWidths: [22, 14, 10, 20, 20, 16, 16],
      },
      {
        name: '说明',
        rows: notesRows(state, now),
        colWidths: [16, 90],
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
    accountRows,
    notesRows,
  };
});
