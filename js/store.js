/*!
 * 小满账本 · 数据层
 * All amounts are stored as integer cents (CNY) to avoid floating point drift.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.XiaomanStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const APP_ID = 'xiaoman-ledger';
  const APP_NAME = '小满账本';
  const SCHEMA_VERSION = 1;
  const STORAGE_KEY = 'xiaoman-ledger:v1';
  const MAX_AMOUNT_CENTS = 9999999999999; // ¥99,999,999,999.99

  const ACCOUNT_TYPES = {
    cash: {
      key: 'cash',
      label: '日常资金',
      sectionTitle: '日常资金账户',
      editorLabel: '日常资金',
      shortLabel: '现金',
      description: '支付宝、微信、银行卡、现金',
      icon: 'wallet',
      tone: 'green',
    },
    investment: {
      key: 'investment',
      label: '投资账户',
      sectionTitle: '投资账户',
      editorLabel: '投资账户',
      shortLabel: '投资',
      description: '基金、证券等投资资产',
      icon: 'trend',
      tone: 'gold',
    },
    debt: {
      key: 'debt',
      label: '负债',
      sectionTitle: '负债',
      editorLabel: '负债',
      shortLabel: '负债',
      description: '分期、欠款等未还金额',
      icon: 'card',
      tone: 'coral',
    },
  };
  const ACCOUNT_TYPE_ORDER = ['cash', 'investment', 'debt'];

  const EXPENSE_CATEGORIES = [
    { key: 'food', label: '餐饮支出', short: '餐饮', icon: 'utensils', tone: 'coral', examples: '三餐、外卖、聚餐' },
    { key: 'daily', label: '生活用品支出', short: '生活用品', icon: 'basket', tone: 'green', examples: '日用、清洁、居家' },
    { key: 'transport', label: '交通支出', short: '交通', icon: 'bus', tone: 'blue', examples: '通勤、打车、加油' },
    { key: 'shopping', label: '购物娱乐支出', short: '购物娱乐', icon: 'ticket', tone: 'gold', examples: '购物、电影、会员' },
    { key: 'education', label: '学费及其他支出', short: '学费及其他', icon: 'book', tone: 'purple', examples: '学费、学习、其他' },
  ];
  const EXPENSE_KEYS = EXPENSE_CATEGORIES.map((item) => item.key);

  const DEFAULT_ACCOUNT_DEFS = [
    { id: 'acc_alipay', name: '支付宝余额', type: 'cash' },
    { id: 'acc_wechat', name: '微信余额', type: 'cash' },
    { id: 'acc_bank', name: '中国农商银行', type: 'cash' },
    { id: 'acc_cash', name: '现金', type: 'cash' },
    { id: 'acc_nanfang', name: '南方基金', type: 'investment' },
    { id: 'acc_qingting', name: '蜻蜓点金', type: 'investment' },
    { id: 'acc_iphone', name: 'iPhone 分期', type: 'debt' },
    { id: 'acc_other_debt', name: '其他欠款', type: 'debt' },
  ];

  /* ------------------------------------------------------------------ */
  /* Small utilities                                                     */
  /* ------------------------------------------------------------------ */

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function nowISO(date) {
    return (date || new Date()).toISOString();
  }

  function currentMonth(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function isMonthKey(value) {
    return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  }

  function parseMonth(ym) {
    if (!isMonthKey(ym)) return null;
    const [year, month] = ym.split('-').map(Number);
    return { year, month };
  }

  function addMonths(ym, delta) {
    const parsed = parseMonth(ym);
    if (!parsed) return ym;
    const total = parsed.year * 12 + (parsed.month - 1) + delta;
    const year = Math.floor(total / 12);
    const month = (total % 12 + 12) % 12 + 1;
    return `${year}-${pad2(month)}`;
  }

  function previousMonth(ym) {
    return addMonths(ym, -1);
  }

  function monthLabel(ym) {
    const p = parseMonth(ym);
    return p ? `${p.year}年${p.month}月` : '';
  }

  function monthShortLabel(ym) {
    const p = parseMonth(ym);
    return p ? `${p.month}月` : '';
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function formatClock(date) {
    const d = date || new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function timestampForFile(date) {
    const d = date || new Date();
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  }

  function dateFileStamp(date) {
    const d = date || new Date();
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function roundCents(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.round(n));
  }

  function uid(prefix) {
    let random = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      random = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 8);
    } else {
      random = Math.random().toString(36).slice(2, 10);
    }
    return `${prefix}_${Date.now().toString(36)}${random}`;
  }

  /* ------------------------------------------------------------------ */
  /* Initial state / accounts                                            */
  /* ------------------------------------------------------------------ */

  function createDefaultAccounts(date) {
    const stamp = nowISO(date);
    const counters = { cash: 0, investment: 0, debt: 0 };
    return DEFAULT_ACCOUNT_DEFS.map((def) => ({
      id: def.id,
      name: def.name,
      type: def.type,
      order: counters[def.type]++,
      createdAt: stamp,
      updatedAt: stamp,
      archivedAt: null,
    }));
  }

  function createInitialState(date) {
    const stamp = nowISO(date);
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      createdAt: stamp,
      updatedAt: stamp,
      settings: { lastBackupAt: null },
      accounts: createDefaultAccounts(date),
      months: {},
    };
  }

  function emptyExpenses() {
    return EXPENSE_KEYS.reduce((acc, key) => {
      acc[key] = 0;
      return acc;
    }, {});
  }

  function accountTypeMeta(type) {
    return ACCOUNT_TYPES[type] || ACCOUNT_TYPES.cash;
  }

  function listAccounts(state, options) {
    const opts = options || {};
    const includeArchived = !!opts.includeArchived;
    return state.accounts
      .filter((account) => includeArchived || !account.archivedAt)
      .slice()
      .sort((a, b) => {
        const typeDiff = ACCOUNT_TYPE_ORDER.indexOf(a.type) - ACCOUNT_TYPE_ORDER.indexOf(b.type);
        if (typeDiff !== 0) return typeDiff;
        if (a.order !== b.order) return a.order - b.order;
        return String(a.createdAt).localeCompare(String(b.createdAt));
      });
  }

  function findAccount(state, id) {
    return state.accounts.find((account) => account.id === id) || null;
  }

  function activeAccountNameExists(state, name, exceptId) {
    const target = String(name || '').trim().toLocaleLowerCase('zh-CN');
    return state.accounts.some((account) => {
      if (account.archivedAt) return false;
      if (exceptId && account.id === exceptId) return false;
      return account.name.trim().toLocaleLowerCase('zh-CN') === target;
    });
  }

  function nextAccountOrder(state, type) {
    const orders = state.accounts.filter((a) => a.type === type && !a.archivedAt).map((a) => a.order || 0);
    return orders.length ? Math.max(...orders) + 1 : 0;
  }

  function createAccount(state, { name, type }, date) {
    const stamp = nowISO(date);
    const account = {
      id: uid('acc'),
      name: String(name).trim(),
      type,
      order: nextAccountOrder(state, type),
      createdAt: stamp,
      updatedAt: stamp,
      archivedAt: null,
    };
    state.accounts.push(account);
    return account;
  }

  function accountBalanceInMonth(state, accountId, ym) {
    const month = state.months[ym];
    if (!month || !month.balances) return { recorded: false, value: 0 };
    if (!Object.prototype.hasOwnProperty.call(month.balances, accountId)) {
      return { recorded: false, value: 0 };
    }
    return { recorded: true, value: roundCents(month.balances[accountId]) };
  }

  function accountUsage(state, accountId) {
    const usedMonths = [];
    let last = null;
    for (const ym of Object.keys(state.months).sort()) {
      const month = state.months[ym];
      if (month.balances && Object.prototype.hasOwnProperty.call(month.balances, accountId)) {
        usedMonths.push(ym);
        last = { ym, value: roundCents(month.balances[accountId]) };
      }
    }
    return { count: usedMonths.length, months: usedMonths, last };
  }

  /* ------------------------------------------------------------------ */
  /* Monthly calculations                                                */
  /* ------------------------------------------------------------------ */

  function normalizeExpenseValue(value) {
    return roundCents(value);
  }

  function summarizeMonth(state, month) {
    const source = month || {};
    const income = roundCents(source.income);
    const expenses = source.expenses || {};
    let expense = 0;
    for (const key of EXPENSE_KEYS) {
      expense += normalizeExpenseValue(expenses[key]);
    }
    const surplus = income - expense;

    let cash = 0;
    let investment = 0;
    let totalDebt = 0;
    const balances = source.balances || {};
    for (const account of state.accounts) {
      const value = roundCents(balances[account.id]);
      if (account.type === 'cash') cash += value;
      else if (account.type === 'investment') investment += value;
      else if (account.type === 'debt') totalDebt += value;
    }
    const totalAssets = cash + investment;
    const netWorth = totalAssets - totalDebt;
    const investmentRatio = totalAssets > 0 ? investment / totalAssets : 0;

    return {
      income,
      expense,
      surplus,
      cash,
      investment,
      totalAssets,
      totalDebt,
      netWorth,
      investmentRatio,
    };
  }

  function monthSummary(state, ym) {
    const month = state.months[ym];
    if (!month) return null;
    return summarizeMonth(state, month);
  }

  function computePnlBetween(previousSummary, currentSummary) {
    if (!previousSummary || !currentSummary) {
      return { available: false, value: null, netWorthChange: null };
    }
    const netWorthChange = currentSummary.netWorth - previousSummary.netWorth;
    return {
      available: true,
      value: netWorthChange - currentSummary.surplus,
      netWorthChange,
      previousNetWorth: previousSummary.netWorth,
    };
  }

  function monthlyPnl(state, ym) {
    const prevKey = previousMonth(ym);
    if (!state.months[ym] || !state.months[prevKey]) {
      return { available: false, value: null, netWorthChange: null, previousMonth: prevKey };
    }
    return {
      ...computePnlBetween(monthSummary(state, prevKey), monthSummary(state, ym)),
      previousMonth: prevKey,
    };
  }

  function recordedMonths(state) {
    return Object.keys(state.months).filter(isMonthKey).sort();
  }

  function latestRecordedMonth(state) {
    const months = recordedMonths(state);
    return months.length ? months[months.length - 1] : null;
  }

  function latestRecordedMonthBefore(state, ym) {
    const candidates = recordedMonths(state).filter((key) => key < ym);
    return candidates.length ? candidates[candidates.length - 1] : null;
  }

  function latestYearWithData(state) {
    const months = recordedMonths(state);
    if (!months.length) return null;
    return Number(months[months.length - 1].slice(0, 4));
  }

  function yearRecordedMonths(state, year) {
    const prefix = `${year}-`;
    return recordedMonths(state).filter((ym) => ym.startsWith(prefix));
  }

  function annualSummary(state, year) {
    const months = yearRecordedMonths(state, year);
    let income = 0;
    let expense = 0;
    let surplus = 0;
    let pnlTotal = 0;
    let pnlMonths = 0;
    let pnlComplete = true;
    let latestSummary = null;
    let latestMonth = null;

    for (const ym of months) {
      const summary = monthSummary(state, ym);
      if (!summary) continue;
      income += summary.income;
      expense += summary.expense;
      surplus += summary.surplus;
      const pnl = monthlyPnl(state, ym);
      if (pnl.available) {
        pnlTotal += pnl.value;
        pnlMonths += 1;
      } else {
        pnlComplete = false;
      }
      latestSummary = summary;
      latestMonth = ym;
    }

    return {
      year,
      months,
      recordedCount: months.length,
      income,
      expense,
      surplus,
      pnl: pnlMonths ? pnlTotal : null,
      pnlMonths,
      pnlComplete: months.length > 0 && pnlComplete,
      latestMonth,
      latest: latestSummary,
      cash: latestSummary ? latestSummary.cash : 0,
      investment: latestSummary ? latestSummary.investment : 0,
      totalAssets: latestSummary ? latestSummary.totalAssets : 0,
      totalDebt: latestSummary ? latestSummary.totalDebt : 0,
      netWorth: latestSummary ? latestSummary.netWorth : 0,
      investmentRatio: latestSummary ? latestSummary.investmentRatio : 0,
    };
  }

  function allYears(state) {
    const years = new Set(recordedMonths(state).map((ym) => Number(ym.slice(0, 4))));
    return Array.from(years).sort((a, b) => a - b);
  }

  /* ------------------------------------------------------------------ */
  /* Formatting / input parsing                                          */
  /* ------------------------------------------------------------------ */

  const moneyFormatter = new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const integerFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

  function formatMoney(cents, options) {
    const opts = options || {};
    const value = Number(cents) || 0;
    const negative = value < 0;
    const sign = negative ? '-' : (opts.showPlus && value > 0 ? '+' : '');
    const symbol = opts.symbol === false ? '' : '¥';
    return `${sign}${symbol}${moneyFormatter.format(Math.abs(value) / 100)}`;
  }

  function trimTrailingZero(text) {
    return text.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
  }

  function formatCompact(cents, options) {
    const opts = options || {};
    const value = Number(cents) || 0;
    const sign = value < 0 ? '-' : '';
    const yuan = Math.abs(value) / 100;
    let body;
    if (yuan >= 100000000) {
      body = `${trimTrailingZero((yuan / 100000000).toFixed(2))}亿`;
    } else if (yuan >= 10000) {
      const digits = yuan >= 1000000 ? 0 : 1;
      body = `${trimTrailingZero((yuan / 10000).toFixed(digits))}万`;
    } else if (yuan >= 100) {
      body = integerFormatter.format(yuan);
    } else if (yuan === 0) {
      body = '0';
    } else {
      body = trimTrailingZero(yuan.toFixed(2));
    }
    return opts.symbol ? `${sign}¥${body}` : `${sign}${body}`;
  }

  function formatPercent(ratio, decimals) {
    const value = Number(ratio);
    const places = decimals == null ? 0 : decimals;
    if (!Number.isFinite(value)) return '0%';
    return `${(Math.max(0, value) * 100).toFixed(places)}%`;
  }

  function formatNumberInput(cents) {
    const value = roundCents(cents);
    if (!value) return '';
    const yuan = value / 100;
    if (Number.isInteger(yuan)) return String(yuan);
    return trimTrailingZero(yuan.toFixed(2));
  }

  function parseAmountToCents(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw < 0) return null;
      const cents = Math.round(raw * 100);
      return cents <= MAX_AMOUNT_CENTS ? cents : null;
    }
    let text = String(raw == null ? '' : raw).trim().replace(/[¥￥,\s]/g, '');
    if (text === '') return 0;
    if (text.startsWith('.')) text = `0${text}`;
    if (!/^\d+(\.\d*)?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const centsPart = `${fraction}00`.slice(0, 2);
    const cents = Number(whole) * 100 + Number(centsPart);
    if (!Number.isSafeInteger(cents) || cents > MAX_AMOUNT_CENTS) return null;
    return cents;
  }

  /* ------------------------------------------------------------------ */
  /* State validation / storage                                          */
  /* ------------------------------------------------------------------ */

  function validateAccount(raw, index) {
    if (!isPlainObject(raw)) throw new Error(`第 ${index + 1} 个账户格式不正确`);
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!id) throw new Error(`第 ${index + 1} 个账户缺少编号`);
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name) throw new Error(`第 ${index + 1} 个账户缺少名称`);
    if (!ACCOUNT_TYPES[raw.type]) throw new Error(`账户「${name}」的类型无法识别`);
    const order = Number.isFinite(Number(raw.order)) ? Number(raw.order) : index;
    const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowISO();
    const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt;
    const archivedAt = typeof raw.archivedAt === 'string' && raw.archivedAt ? raw.archivedAt : null;
    return { id, name, type: raw.type, order, createdAt, updatedAt, archivedAt };
  }

  function normalizeState(raw) {
    if (!isPlainObject(raw)) throw new Error('备份文件缺少有效的账本数据');
    if (!Array.isArray(raw.accounts)) throw new Error('备份文件缺少账户列表');
    if (raw.months != null && !isPlainObject(raw.months)) throw new Error('备份文件中的月份数据格式不正确');

    const seenIds = new Set();
    const accounts = raw.accounts.map((item, index) => {
      const account = validateAccount(item, index);
      if (seenIds.has(account.id)) throw new Error('备份文件中存在重复的账户编号');
      seenIds.add(account.id);
      return account;
    });

    const accountIds = new Set(accounts.map((account) => account.id));
    const months = {};
    const rawMonths = raw.months || {};
    for (const ym of Object.keys(rawMonths)) {
      if (!isMonthKey(ym)) throw new Error(`月份「${ym}」格式不正确`);
      const src = rawMonths[ym];
      if (!isPlainObject(src)) throw new Error(`${ym} 的记录格式不正确`);
      const expenses = {};
      for (const key of EXPENSE_KEYS) {
        expenses[key] = roundCents(src.expenses && src.expenses[key]);
      }
      const balances = {};
      if (isPlainObject(src.balances)) {
        for (const [accountId, value] of Object.entries(src.balances)) {
          if (!accountIds.has(accountId)) continue;
          balances[accountId] = roundCents(value);
        }
      }
      const createdAt = typeof src.createdAt === 'string' && src.createdAt ? src.createdAt : nowISO();
      months[ym] = {
        income: roundCents(src.income),
        expenses,
        balances,
        createdAt,
        updatedAt: typeof src.updatedAt === 'string' && src.updatedAt ? src.updatedAt : createdAt,
      };
    }

    const settings = isPlainObject(raw.settings) ? raw.settings : {};
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowISO(),
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowISO(),
      settings: {
        lastBackupAt: typeof settings.lastBackupAt === 'string' && settings.lastBackupAt ? settings.lastBackupAt : null,
      },
      accounts,
      months,
    };
  }

  function storageAvailable() {
    try {
      const key = '__xiaoman_probe__';
      localStorage.setItem(key, '1');
      localStorage.removeItem(key);
      return true;
    } catch (err) {
      return false;
    }
  }

  function makeStorageError(code, message, cause) {
    const error = new Error(message);
    error.name = 'XiaomanStorageError';
    error.code = code;
    error.userMessage = message;
    if (cause) error.cause = cause;
    return error;
  }

  function describeStorageError(error) {
    if (error && typeof error.userMessage === 'string' && error.userMessage) return error.userMessage;
    const name = error && error.name;
    const code = Number(error && error.code);
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014) {
      return '浏览器本地存储空间不足';
    }
    if (name === 'SecurityError' || code === 18) {
      return '浏览器禁止访问本地存储，请检查隐私模式或站点存储权限';
    }
    return '浏览器本地存储写入失败';
  }

  /*
   * Throws a XiaomanStorageError when existing data cannot be read or validated.
   * Callers must not treat this as an empty ledger: the original value is left
   * untouched so an explicit restore can replace it later.
   */
  function loadState() {
    if (typeof localStorage === 'undefined') {
      throw makeStorageError('unavailable', '当前环境不支持浏览器本地存储，无法读取账本');
    }
    let raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      throw makeStorageError('read-failed', '浏览器拒绝读取本地存储，请检查隐私模式或站点存储权限', err);
    }
    if (raw == null || raw === '') return createInitialState();

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw makeStorageError('invalid-json', '本机账本数据无法解析，可能已损坏', err);
    }
    if (!isPlainObject(parsed) || parsed.app !== APP_ID) {
      throw makeStorageError('not-app-data', '本地存储中的内容不是小满账本数据');
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      throw makeStorageError(
        'unsupported-version',
        Number(parsed.schemaVersion) > SCHEMA_VERSION
          ? '本机账本数据来自更新版本的小满账本，请先更新应用'
          : '本机账本数据版本不受支持'
      );
    }
    try {
      return normalizeState(parsed);
    } catch (err) {
      throw makeStorageError('invalid-data', '本机账本数据格式异常，无法读取', err);
    }
  }

  function saveState(state, date) {
    const stamp = nowISO(date);
    const previousUpdatedAt = state.updatedAt;
    state.updatedAt = stamp;
    try {
      if (typeof localStorage === 'undefined') {
        throw makeStorageError('unavailable', '当前环境不支持浏览器本地存储，无法保存');
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      state.updatedAt = previousUpdatedAt;
      if (err && err.name === 'XiaomanStorageError') throw err;
      const name = err && err.name;
      const code = Number(err && err.code);
      if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014) {
        throw makeStorageError('quota', '浏览器本地存储空间不足', err);
      }
      if (name === 'SecurityError' || code === 18) {
        throw makeStorageError('blocked', '浏览器禁止写入本地存储，请检查隐私模式或站点存储权限', err);
      }
      throw makeStorageError('write-failed', `写入本地存储失败${err && err.message ? '：' + err.message : ''}`, err);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Backup / restore                                                    */
  /* ------------------------------------------------------------------ */

  function buildBackup(state, date) {
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowISO(date),
      data: clone({
        createdAt: state.createdAt,
        updatedAt: state.updatedAt,
        settings: state.settings,
        accounts: state.accounts,
        months: state.months,
      }),
    };
  }

  function serializeBackup(state, date) {
    return JSON.stringify(buildBackup(state, date), null, 2);
  }

  function parseBackup(text) {
    let payload;
    try {
      payload = JSON.parse(String(text));
    } catch (err) {
      return { ok: false, error: '文件不是有效的 JSON 备份。' };
    }
    if (!isPlainObject(payload)) return { ok: false, error: '备份文件内容格式不正确。' };
    if (payload.app !== APP_ID) {
      return { ok: false, error: '这不是小满账本的备份文件，请选择以 .json 结尾的备份。' };
    }
    if (payload.schemaVersion !== SCHEMA_VERSION) {
      if (Number(payload.schemaVersion) > SCHEMA_VERSION) {
        return { ok: false, error: '这个备份来自更新版本的小满账本，请先更新应用。' };
      }
      return { ok: false, error: '备份文件版本不受支持。' };
    }
    if (!isPlainObject(payload.data)) return { ok: false, error: '备份文件中没有账本数据。' };
    try {
      const state = normalizeState(payload.data);
      const months = recordedMonths(state);
      return {
        ok: true,
        state,
        meta: {
          exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : null,
          accountCount: state.accounts.filter((a) => !a.archivedAt).length,
          archivedCount: state.accounts.filter((a) => a.archivedAt).length,
          monthCount: months.length,
          firstMonth: months[0] || null,
          lastMonth: months[months.length - 1] || null,
        },
      };
    } catch (err) {
      return { ok: false, error: err.message || '备份文件无法读取。' };
    }
  }

  return {
    APP_ID,
    APP_NAME,
    SCHEMA_VERSION,
    STORAGE_KEY,
    MAX_AMOUNT_CENTS,
    ACCOUNT_TYPES,
    ACCOUNT_TYPE_ORDER,
    EXPENSE_CATEGORIES,
    EXPENSE_KEYS,
    DEFAULT_ACCOUNT_DEFS,
    createDefaultAccounts,
    createInitialState,
    emptyExpenses,
    pad2,
    nowISO,
    currentMonth,
    isMonthKey,
    parseMonth,
    addMonths,
    previousMonth,
    monthLabel,
    monthShortLabel,
    formatDateTime,
    formatDate,
    formatClock,
    timestampForFile,
    dateFileStamp,
    clone,
    roundCents,
    uid,
    accountTypeMeta,
    listAccounts,
    findAccount,
    activeAccountNameExists,
    nextAccountOrder,
    createAccount,
    accountBalanceInMonth,
    accountUsage,
    summarizeMonth,
    monthSummary,
    computePnlBetween,
    monthlyPnl,
    recordedMonths,
    latestRecordedMonth,
    latestRecordedMonthBefore,
    latestYearWithData,
    yearRecordedMonths,
    annualSummary,
    allYears,
    formatMoney,
    formatCompact,
    formatPercent,
    formatNumberInput,
    parseAmountToCents,
    normalizeState,
    storageAvailable,
    describeStorageError,
    loadState,
    saveState,
    buildBackup,
    serializeBackup,
    parseBackup,
  };
});
