/*!
 * 小满账本 · 数据层 v1.2.0
 * All amounts are stored as integer cents (CNY) to avoid floating point drift.
 *
 * v1.2.0 keeps the existing localStorage key (`xiaoman-ledger:v1`) and upgrades
 * the in-memory / saved schema from v1 to v2. v1.1.0 backups and local data are
 * migrated without changing account ids, monthly balances or historical totals.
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
  const SCHEMA_VERSION = 2;
  const STORAGE_KEY = 'xiaoman-ledger:v1';
  const DEMO_STORAGE_KEY = 'xiaoman-ledger:demo:v1';
  const MAX_AMOUNT_CENTS = 9999999999999; // ¥99,999,999,999.99
  const MAX_ACCOUNT_NAME_LENGTH = 24;
  const MAX_CATEGORY_NAME_LENGTH = 24;

  const ACCOUNT_TYPES = {
    cash: {
      key: 'cash',
      label: '日常资金',
      sectionTitle: '日常资金账户',
      editorLabel: '日常资金',
      shortLabel: '现金',
      description: '银行卡、电子钱包、现金等日常可用资金',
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

  /*
   * Category icon catalog. The `key` must match an icon in app.js ICONS.
   * The tone is derived from the chosen icon, so custom categories stay visually
   * consistent without a separate colour picker.
   */
  const CATEGORY_ICONS = [
    { key: 'utensils', label: '餐饮', tone: 'coral' },
    { key: 'basket', label: '购物', tone: 'green' },
    { key: 'bus', label: '交通', tone: 'blue' },
    { key: 'ticket', label: '娱乐', tone: 'gold' },
    { key: 'book', label: '学习', tone: 'purple' },
    { key: 'coffee', label: '咖啡', tone: 'coral' },
    { key: 'shirt', label: '服饰', tone: 'purple' },
    { key: 'heart', label: '健康', tone: 'coral' },
    { key: 'gift', label: '礼物', tone: 'gold' },
    { key: 'home', label: '居家', tone: 'green' },
    { key: 'phone', label: '通讯', tone: 'blue' },
    { key: 'car', label: '汽车', tone: 'blue' },
    { key: 'wallet', label: '收入', tone: 'green' },
    { key: 'briefcase', label: '工作', tone: 'green' },
    { key: 'coins', label: '理财', tone: 'gold' },
    { key: 'star', label: '其他', tone: 'gold' },
    { key: 'piggy', label: '储蓄', tone: 'green' },
  ];
  const CATEGORY_ICON_LOOKUP = {};
  for (const item of CATEGORY_ICONS) CATEGORY_ICON_LOOKUP[item.key] = item;

  const DEFAULT_EXPENSE_CATEGORIES = [
    { id: 'food', name: '餐饮支出', icon: 'utensils', order: 0 },
    { id: 'daily', name: '生活用品支出', icon: 'basket', order: 1 },
    { id: 'transport', name: '交通支出', icon: 'bus', order: 2 },
    { id: 'shopping', name: '购物娱乐支出', icon: 'ticket', order: 3 },
    { id: 'education', name: '学费及其他支出', icon: 'book', order: 4 },
  ];
  const DEFAULT_INCOME_CATEGORIES = [
    { id: 'salary', name: '工资及其他收入', icon: 'wallet', order: 0 },
  ];
  // Compatibility aliases for code/tests that still inspect the old constants.
  const EXPENSE_CATEGORIES = DEFAULT_EXPENSE_CATEGORIES;
  const EXPENSE_KEYS = DEFAULT_EXPENSE_CATEGORIES.map((item) => item.id);

  /*
   * Generic defaults for NEW ledgers only. Existing v1.1.0 accounts are kept
   * exactly as they are during migration (their ids, names, types and balances
   * are all preserved).
   */
  const DEFAULT_ACCOUNT_DEFS = [
    { id: 'acc_cash_1', name: '日常账户 A', type: 'cash' },
    { id: 'acc_cash_2', name: '日常账户 B', type: 'cash' },
    { id: 'acc_cash_3', name: '日常账户 C', type: 'cash' },
    { id: 'acc_cash_4', name: '现金', type: 'cash' },
    { id: 'acc_invest_1', name: '投资账户 A', type: 'investment' },
    { id: 'acc_invest_2', name: '投资账户 B', type: 'investment' },
    { id: 'acc_debt_1', name: '分期负债', type: 'debt' },
    { id: 'acc_debt_2', name: '其他负债', type: 'debt' },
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

  function hasOwn(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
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
    const month = ((total % 12) + 12) % 12 + 1;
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

  function sumCategoryValues(map) {
    if (!isPlainObject(map)) return 0;
    let total = 0;
    for (const value of Object.values(map)) total += roundCents(value);
    return total;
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
  /* Accounts                                                            */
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

  function moveAccount(state, accountId, direction) {
    const target = findAccount(state, accountId);
    if (!target || target.archivedAt) return false;
    const delta = direction === 'up' || direction === -1 ? -1 : (direction === 'down' || direction === 1 ? 1 : 0);
    if (!delta) return false;
    const visible = listAccounts(state).filter((account) => account.type === target.type);
    const index = visible.findIndex((account) => account.id === accountId);
    const neighborIndex = index + delta;
    if (index < 0 || neighborIndex < 0 || neighborIndex >= visible.length) return false;
    const neighbor = visible[neighborIndex];
    const oldTargetOrder = target.order;
    target.order = neighbor.order;
    neighbor.order = oldTargetOrder;
    target.updatedAt = nowISO();
    neighbor.updatedAt = nowISO();
    return true;
  }

  function updateAccount(state, accountId, { name, type }) {
    const target = findAccount(state, accountId);
    if (!target) throw new Error('账户不存在或已删除');
    const cleaned = String(name == null ? '' : name).trim();
    if (!cleaned) throw new Error('请输入账户名称');
    if ([...cleaned].length > MAX_ACCOUNT_NAME_LENGTH) {
      throw new Error(`账户名称不能超过 ${MAX_ACCOUNT_NAME_LENGTH} 个字符`);
    }
    if (!ACCOUNT_TYPES[type]) throw new Error('账户类型无法识别');
    if (!target.archivedAt && activeAccountNameExists(state, cleaned, accountId)) {
      throw new Error('已有一个使用中的同名账户，请换一个名称');
    }
    if (target.type !== type) target.order = nextAccountOrder(state, type);
    target.name = cleaned;
    target.type = type;
    target.updatedAt = nowISO();
    return target;
  }

  function setAccountArchived(state, accountId, archived) {
    const target = findAccount(state, accountId);
    if (!target) throw new Error('账户不存在或已删除');
    if (archived) {
      if (!target.archivedAt) {
        target.archivedAt = nowISO();
        target.updatedAt = target.archivedAt;
      }
      return target;
    }
    if (activeAccountNameExists(state, target.name, null)) {
      throw new Error('已有一个使用中的同名账户，请先修改名称');
    }
    target.order = nextAccountOrder(state, target.type);
    target.archivedAt = null;
    target.updatedAt = nowISO();
    return target;
  }

  function accountBalanceInMonth(state, accountId, ym) {
    const month = state.months[ym];
    if (!month || !month.balances) return { recorded: false, value: 0 };
    if (!hasOwn(month.balances, accountId)) return { recorded: false, value: 0 };
    return { recorded: true, value: roundCents(month.balances[accountId]) };
  }

  /*
   * A month counts as "used" only when the account has a non-zero balance or
   * a non-zero recorded cumulative investment cost. Saving a new month writes
   * zero balance keys for every active account, so counting mere key presence
   * would make it impossible to delete an account that was never funded.
   */
  function accountUsage(state, accountId) {
    const usedMonths = [];
    let last = null;
    let investedMonths = 0;
    for (const ym of recordedMonths(state)) {
      const month = state.months[ym];
      const balances = month && month.balances ? month.balances : {};
      const invested = month && month.investedPrincipal ? month.investedPrincipal : {};
      const balanceRecorded = hasOwn(balances, accountId);
      const balanceValue = roundCents(balances[accountId]);
      const investedRecorded = hasOwn(invested, accountId);
      const investedValue = roundCents(invested[accountId]);
      if (balanceValue !== 0 || investedValue !== 0) {
        usedMonths.push(ym);
        last = { ym, value: balanceValue };
        if (investedValue !== 0) investedMonths += 1;
      }
    }
    return { count: usedMonths.length, months: usedMonths, last, investedMonths };
  }

  function deleteAccount(state, accountId) {
    const account = findAccount(state, accountId);
    if (!account) throw new Error('账户不存在或已删除');
    const usage = accountUsage(state, accountId);
    if (usage.count > 0) {
      const error = new Error('该账户已有历史记录，不能直接删除；请改为隐藏账户以保护历史数据。');
      error.code = 'ACCOUNT_IN_USE';
      throw error;
    }
    state.accounts = state.accounts.filter((item) => item.id !== accountId);
    for (const month of Object.values(state.months)) {
      if (month.balances && hasOwn(month.balances, accountId)) delete month.balances[accountId];
      if (month.investedPrincipal && hasOwn(month.investedPrincipal, accountId)) delete month.investedPrincipal[accountId];
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Categories                                                          */
  /* ------------------------------------------------------------------ */

  function categoryIconMeta(icon, kind) {
    return CATEGORY_ICON_LOOKUP[icon] || CATEGORY_ICON_LOOKUP[kind === 'income' ? 'wallet' : 'book'];
  }

  function categoryTone(icon) {
    return categoryIconMeta(icon).tone;
  }

  function normalizeCategoryIcon(icon, kind) {
    return CATEGORY_ICON_LOOKUP[icon] ? icon : (kind === 'income' ? 'wallet' : 'book');
  }

  function createDefaultCategoryList(kind) {
    const source = kind === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
    return source.map((item, index) => ({
      id: item.id,
      name: item.name,
      icon: item.icon,
      order: index,
    }));
  }

  function createDefaultCategories() {
    return {
      income: createDefaultCategoryList('income'),
      expense: createDefaultCategoryList('expense'),
    };
  }

  function listCategories(state, kind) {
    const list = state && state.categories && Array.isArray(state.categories[kind]) ? state.categories[kind] : [];
    return list.slice().sort((a, b) => {
      const orderDiff = Number(a.order || 0) - Number(b.order || 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN');
    });
  }

  function categoryKindLabel(kind) {
    return kind === 'income' ? '收入' : '支出';
  }

  function categoryNameExists(state, kind, name, exceptId) {
    const target = String(name || '').trim().toLocaleLowerCase('zh-CN');
    return listCategories(state, kind).some((category) => {
      if (exceptId && category.id === exceptId) return false;
      return String(category.name || '').trim().toLocaleLowerCase('zh-CN') === target;
    });
  }

  function nextCategoryOrder(state, kind) {
    const orders = listCategories(state, kind).map((item) => Number(item.order) || 0);
    return orders.length ? Math.max(...orders) + 1 : 0;
  }

  function validateCategoryNameInput(state, kind, name, exceptId) {
    const cleaned = String(name == null ? '' : name).trim();
    if (!cleaned) throw new Error('请输入分类名称');
    if (cleaned.length > MAX_CATEGORY_NAME_LENGTH) throw new Error(`分类名称不能超过 ${MAX_CATEGORY_NAME_LENGTH} 个字符`);
    if (categoryNameExists(state, kind, cleaned, exceptId)) throw new Error('已有同名分类，请换一个名称');
    return cleaned;
  }

  function createCategory(state, kind, { name, icon }) {
    if (kind !== 'income' && kind !== 'expense') throw new Error('分类类型无法识别');
    const cleaned = validateCategoryNameInput(state, kind, name, null);
    const existingIds = new Set(listCategories(state, 'income').concat(listCategories(state, 'expense')).map((c) => c.id));
    let id;
    let guard = 0;
    do {
      id = uid('cat');
      guard += 1;
    } while (existingIds.has(id) && guard < 10);
    const category = {
      id,
      name: cleaned,
      icon: normalizeCategoryIcon(icon, kind),
      order: nextCategoryOrder(state, kind),
    };
    state.categories[kind].push(category);
    return category;
  }

  function updateCategory(state, kind, categoryId, { name, icon }) {
    if (kind !== 'income' && kind !== 'expense') throw new Error('分类类型无法识别');
    const target = listCategories(state, kind).find((item) => item.id === categoryId);
    if (!target) throw new Error('分类不存在或已删除');
    const cleaned = validateCategoryNameInput(state, kind, name, categoryId);
    target.name = cleaned;
    target.icon = normalizeCategoryIcon(icon, kind);
    return target;
  }

  function moveCategory(state, kind, categoryId, direction) {
    const delta = direction === 'up' || direction === -1 ? -1 : (direction === 'down' || direction === 1 ? 1 : 0);
    if (!delta) return false;
    const list = listCategories(state, kind);
    const index = list.findIndex((item) => item.id === categoryId);
    const neighborIndex = index + delta;
    if (index < 0 || neighborIndex < 0 || neighborIndex >= list.length) return false;
    const target = list[index];
    const neighbor = list[neighborIndex];
    const oldOrder = target.order;
    target.order = neighbor.order;
    neighbor.order = oldOrder;
    return true;
  }

  function categoryUsage(state, kind, categoryId) {
    const months = [];
    let totalCents = 0;
    for (const ym of recordedMonths(state)) {
      const month = state.months[ym];
      const map = kind === 'income' ? month.incomes : month.expenses;
      if (!isPlainObject(map) || !hasOwn(map, categoryId)) continue;
      const value = roundCents(map[categoryId]);
      if (value !== 0) {
        months.push(ym);
        totalCents += value;
      }
    }
    return { count: months.length, months, totalCents };
  }

  /*
   * Removing a used category requires an explicit target category. Amounts in
   * every historical month are merged into the target, so total income/expense
   * and monthly surplus stay unchanged. Removing the last category of a kind is
   * refused to keep the ledger editable and exportable.
   */
  function deleteCategory(state, kind, categoryId, targetId) {
    if (kind !== 'income' && kind !== 'expense') throw new Error('分类类型无法识别');
    const list = listCategories(state, kind);
    const target = list.find((item) => item.id === categoryId);
    if (!target) throw new Error('分类不存在或已删除');
    if (list.length <= 1) throw new Error(`至少保留一个${categoryKindLabel(kind)}分类`);
    const usage = categoryUsage(state, kind, categoryId);

    let migrationTarget = null;
    if (targetId != null && targetId !== '') {
      if (targetId === categoryId) throw new Error('迁移目标不能是被删除的分类');
      migrationTarget = list.find((item) => item.id === targetId);
      if (!migrationTarget) throw new Error('请选择要迁移到的分类');
    } else if (usage.count > 0) {
      throw new Error('该分类已被历史记录使用，请选择迁移目标后再删除');
    }

    for (const ym of recordedMonths(state)) {
      const month = state.months[ym];
      const key = kind === 'income' ? 'incomes' : 'expenses';
      if (!isPlainObject(month[key])) month[key] = {};
      const map = month[key];
      const value = roundCents(map[categoryId]);
      if (hasOwn(map, categoryId)) {
        if (migrationTarget && value !== 0) {
          map[migrationTarget.id] = roundCents(map[migrationTarget.id]) + value;
        }
        delete map[categoryId];
      }
      if (migrationTarget && !hasOwn(map, migrationTarget.id)) map[migrationTarget.id] = 0;
      if (kind === 'income') month.income = sumCategoryValues(month.incomes);
    }

    const remaining = list.filter((item) => item.id !== categoryId).map((item, index) => ({
      ...item,
      order: index,
    }));
    state.categories[kind] = remaining;
    return {
      migrated: !!migrationTarget,
      migratedCount: usage.count,
      migratedCents: usage.totalCents,
      targetName: migrationTarget ? migrationTarget.name : null,
    };
  }

  function uniqueCategoryName(base, usedLower) {
    const clean = String(base || '').trim();
    let candidate = clean;
    let counter = 1;
    while (usedLower.has(candidate.toLocaleLowerCase('zh-CN'))) {
      candidate = counter === 1 ? `${clean}（默认）` : `${clean}（默认${counter}）`;
      counter += 1;
    }
    usedLower.add(candidate.toLocaleLowerCase('zh-CN'));
    return candidate;
  }

  /*
   * Restores default categories without deleting custom categories or touching
   * any monthly history. Existing default-id categories get their default
   * name/icon back; names that would collide with a custom category get a
   * unique suffix. Custom categories are kept after the defaults.
   */
  function restoreDefaultCategories(state, kind) {
    if (kind !== 'income' && kind !== 'expense') throw new Error('分类类型无法识别');
    const defaults = kind === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
    const defaultIds = new Set(defaults.map((item) => item.id));
    const current = listCategories(state, kind);
    const existingById = new Map(current.map((item) => [item.id, item]));
    const customs = current.filter((item) => !defaultIds.has(item.id));
    const usedLower = new Set(customs.map((item) => String(item.name || '').toLocaleLowerCase('zh-CN')));
    const result = [];
    let restoredCount = 0;
    let addedCount = 0;

    for (const def of defaults) {
      const existing = existingById.get(def.id);
      const name = uniqueCategoryName(def.name, usedLower);
      if (existing) {
        existing.name = name;
        existing.icon = def.icon;
        existing.order = result.length;
        result.push(existing);
        restoredCount += 1;
      } else {
        result.push({ id: def.id, name, icon: def.icon, order: result.length });
        addedCount += 1;
      }
    }
    for (const custom of customs) {
      custom.order = result.length;
      result.push(custom);
    }
    state.categories[kind] = result;
    return { restoredCount, addedCount, customCount: customs.length };
  }

  /* ------------------------------------------------------------------ */
  /* Initial state / demo state                                          */
  /* ------------------------------------------------------------------ */

  function createInitialState(date) {
    const stamp = nowISO(date);
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      createdAt: stamp,
      updatedAt: stamp,
      settings: { lastBackupAt: null },
      accounts: createDefaultAccounts(date),
      categories: createDefaultCategories(),
      months: {},
    };
  }

  function emptyExpenses(categoryIds) {
    const ids = Array.isArray(categoryIds) ? categoryIds : EXPENSE_KEYS;
    return ids.reduce((acc, key) => {
      acc[key] = 0;
      return acc;
    }, {});
  }

  /*
   * Fictional data for the isolated public demo mode. It contains generic
   * account/category names and round sample amounts only; the app's demo mode
   * never reads or writes the real ledger localStorage key.
   */
  function createDemoState(date) {
    const base = date || new Date();
    const state = createInitialState(base);
    const current = currentMonth(base);
    const cashAccounts = state.accounts.filter((account) => account.type === 'cash');
    const investAccounts = state.accounts.filter((account) => account.type === 'investment');
    const debtAccounts = state.accounts.filter((account) => account.type === 'debt');

    state.categories.expense.push({ id: 'demo_health', name: '健康运动', icon: 'heart', order: 5 });
    state.categories.income.push({ id: 'demo_side', name: '副业收入', icon: 'briefcase', order: 1 });

    for (let i = 0; i < 12; i += 1) {
      const ym = addMonths(current, -i);
      // progress grows towards the current month so cash / investments rise and
      // debt falls over time (oldest month = 0, current month = 11).
      const progress = 11 - i;
      const parsed = parseMonth(ym);
      const monthDate = new Date(parsed.year, parsed.month - 1, 28, 12, 0, 0);
      const stamp = monthDate.toISOString();

      const incomes = {};
      for (const category of state.categories.income) incomes[category.id] = 0;
      incomes.salary = 1200000 + (i % 3) * 100000;
      incomes.demo_side = i % 2 === 0 ? 120000 : 0;

      const expenses = {};
      for (const category of state.categories.expense) expenses[category.id] = 0;
      expenses.food = 220000 + (i % 4) * 20000;
      expenses.daily = 60000;
      expenses.transport = 35000 + (i % 2) * 15000;
      expenses.shopping = 100000 + (i % 3) * 30000;
      expenses.education = i % 4 === 0 ? 80000 : 0;
      expenses.demo_health = i % 2 === 1 ? 30000 : 0;

      const balances = {};
      balances[cashAccounts[0].id] = 600000 + progress * 40000;
      balances[cashAccounts[1].id] = 1800000 + (i % 3) * 50000;
      balances[cashAccounts[2].id] = 3200000 + progress * 70000;
      balances[cashAccounts[3].id] = 80000 + progress * 2000;
      balances[investAccounts[0].id] = 5000000 + progress * 150000 + (i % 2) * 60000;
      balances[investAccounts[1].id] = 2500000 + progress * 110000;
      balances[debtAccounts[0].id] = Math.max(0, 200000 - progress * 15000);
      balances[debtAccounts[1].id] = Math.max(0, 100000 - progress * 9000);

      const investedPrincipal = {};
      investedPrincipal[investAccounts[0].id] = 4500000 + progress * 120000;
      investedPrincipal[investAccounts[1].id] = 2300000 + progress * 90000;

      state.months[ym] = {
        income: sumCategoryValues(incomes),
        incomes,
        expenses,
        balances,
        investedPrincipal,
        createdAt: stamp,
        updatedAt: stamp,
      };
    }

    state.createdAt = addMonths(current, -11) + '-01T00:00:00.000Z';
    state.updatedAt = nowISO(base);
    return normalizeState(state);
  }

  /* ------------------------------------------------------------------ */
  /* Monthly calculations                                                */
  /* ------------------------------------------------------------------ */

  function summarizeMonth(state, month) {
    const source = month || {};
    const income = isPlainObject(source.incomes) ? sumCategoryValues(source.incomes) : roundCents(source.income);
    const expense = sumCategoryValues(source.expenses);
    const surplus = income - expense;

    let cash = 0;
    let investment = 0;
    let totalDebt = 0;
    let investmentCost = 0;
    let investmentCostMarket = 0;
    let investmentCostAccounts = 0;
    let investmentBalanceAccounts = 0;
    const balances = source.balances || {};
    const invested = isPlainObject(source.investedPrincipal) ? source.investedPrincipal : {};

    for (const account of state.accounts) {
      if (!hasOwn(balances, account.id)) continue;
      const value = roundCents(balances[account.id]);
      if (account.type === 'cash') cash += value;
      else if (account.type === 'investment') {
        investment += value;
        investmentBalanceAccounts += 1;
        if (hasOwn(invested, account.id)) {
          const cost = roundCents(invested[account.id]);
          investmentCost += cost;
          investmentCostMarket += value;
          investmentCostAccounts += 1;
        }
      } else if (account.type === 'debt') totalDebt += value;
    }

    const totalAssets = cash + investment;
    const netWorth = totalAssets - totalDebt;
    const investmentRatio = totalAssets > 0 ? investment / totalAssets : 0;
    // The cumulative investment P&L is only meaningful when every investment
    // account present in this month has a cost-basis (investedPrincipal) entry.
    // Legacy months without cost basis return null so the monthly P&L falls back
    // to its historical approximation instead of treating the whole market
    // value as profit.
    const investmentCostComplete = investmentBalanceAccounts === investmentCostAccounts;
    const investmentCumulativePnl = investmentCostComplete ? investmentCostMarket - investmentCost : null;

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
      investmentCost,
      investmentCostMarket,
      investmentCostAccounts,
      investmentBalanceAccounts,
      investmentCostComplete,
      investmentCumulativePnl,
    };
  }

  function monthSummary(state, ym) {
    const month = state.months[ym];
    if (!month) return null;
    return summarizeMonth(state, month);
  }

  function computePnlBetween(previousSummary, currentSummary) {
    if (!previousSummary || !currentSummary) {
      return { available: false, value: null, netWorthChange: null, source: null };
    }
    const netWorthChange = currentSummary.netWorth - previousSummary.netWorth;
    const hasInvestmentCost = previousSummary.investmentCumulativePnl != null &&
      currentSummary.investmentCumulativePnl != null;
    if (hasInvestmentCost) {
      // Preferred definition: change in cumulative investment P&L, i.e. market
      // gain/loss only. New contributions are principal, never income/expense.
      return {
        available: true,
        value: currentSummary.investmentCumulativePnl - previousSummary.investmentCumulativePnl,
        netWorthChange,
        previousNetWorth: previousSummary.netWorth,
        source: 'investment',
        cumulativePnl: { previous: previousSummary.investmentCumulativePnl, current: currentSummary.investmentCumulativePnl },
      };
    }
    // Legacy fallback for v1.1.0 data that has no per-account cost basis.
    return {
      available: true,
      value: netWorthChange - currentSummary.surplus,
      netWorthChange,
      previousNetWorth: previousSummary.netWorth,
      source: 'legacy',
    };
  }

  function monthlyPnl(state, ym) {
    const prevKey = previousMonth(ym);
    if (!state.months[ym] || !state.months[prevKey]) {
      return { available: false, value: null, netWorthChange: null, previousMonth: prevKey, source: null };
    }
    return {
      ...computePnlBetween(monthSummary(state, prevKey), monthSummary(state, ym)),
      previousMonth: prevKey,
    };
  }

  function computeAssetChange(previousSummary, currentSummary) {
    if (!previousSummary || !currentSummary) {
      return { available: false, cash: null, investment: null, totalAssets: null, totalDebt: null, netWorth: null };
    }
    return {
      available: true,
      cash: currentSummary.cash - previousSummary.cash,
      investment: currentSummary.investment - previousSummary.investment,
      totalAssets: currentSummary.totalAssets - previousSummary.totalAssets,
      totalDebt: currentSummary.totalDebt - previousSummary.totalDebt,
      netWorth: currentSummary.netWorth - previousSummary.netWorth,
    };
  }

  function assetChangeBetweenMonths(state, fromYm, toYm) {
    const fromSummary = state.months[fromYm] ? monthSummary(state, fromYm) : null;
    const toSummary = state.months[toYm] ? monthSummary(state, toYm) : null;
    return {
      ...computeAssetChange(fromSummary, toSummary),
      fromYm,
      toYm,
    };
  }

  /*
   * Per-investment-account cost basis for a month. `balance` is the month-end
   * market value and `investedPrincipal` is the cumulative contributed
   * principal. Cumulative P&L is only reported for accounts where both values
   * have been recorded (legacy months therefore show null, not a fake gain).
   */
  function investmentRecordsForMonth(state, ym) {
    const month = state.months[ym];
    if (!month) return [];
    const balances = isPlainObject(month.balances) ? month.balances : {};
    const principal = isPlainObject(month.investedPrincipal) ? month.investedPrincipal : {};
    return state.accounts.filter((account) => account.type === 'investment').map((account) => {
      const hasBalance = hasOwn(balances, account.id);
      const hasPrincipal = hasOwn(principal, account.id);
      const balance = roundCents(balances[account.id]);
      const investedPrincipal = roundCents(principal[account.id]);
      return {
        accountId: account.id,
        name: account.name,
        archived: !!account.archivedAt,
        balance,
        hasBalance,
        investedPrincipal,
        hasPrincipal,
        cumulativePnl: hasBalance && hasPrincipal ? balance - investedPrincipal : null,
      };
    });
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
      investmentCost: latestSummary ? latestSummary.investmentCost : 0,
      investmentCumulativePnl: latestSummary ? latestSummary.investmentCumulativePnl : null,
      investmentCostAccounts: latestSummary ? latestSummary.investmentCostAccounts : 0,
    };
  }

  function allYears(state) {
    const years = new Set(recordedMonths(state).map((ym) => Number(ym.slice(0, 4))));
    return Array.from(years).sort((a, b) => a - b);
  }

  /* ------------------------------------------------------------------ */
  /* Monthly backup reminder                                             */
  /* ------------------------------------------------------------------ */

  function isBackupCurrentMonth(lastBackupAt, date) {
    if (!lastBackupAt) return false;
    const last = new Date(lastBackupAt);
    const now = date instanceof Date ? date : new Date();
    if (Number.isNaN(last.getTime()) || Number.isNaN(now.getTime())) return false;
    return last.getFullYear() === now.getFullYear() && last.getMonth() === now.getMonth();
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
  /* State validation / normalization / storage                          */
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

  function normalizeCategoryList(rawList, kind) {
    const defaults = kind === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
    if (!Array.isArray(rawList) || rawList.length === 0) return createDefaultCategoryList(kind);
    const seenIds = new Set();
    const seenNames = new Set();
    const list = rawList.map((raw, index) => {
      if (!isPlainObject(raw)) throw new Error(`第 ${index + 1} 个${categoryKindLabel(kind)}分类格式不正确`);
      const id = typeof raw.id === 'string' ? raw.id.trim() : '';
      if (!id) throw new Error(`第 ${index + 1} 个${categoryKindLabel(kind)}分类缺少编号`);
      if (seenIds.has(id)) throw new Error('备份文件中存在重复的分类编号');
      const name = typeof raw.name === 'string' ? raw.name.trim() : '';
      if (!name) throw new Error(`第 ${index + 1} 个${categoryKindLabel(kind)}分类缺少名称`);
      if (name.length > MAX_CATEGORY_NAME_LENGTH) throw new Error(`分类「${name}」名称过长`);
      const nameKey = name.toLocaleLowerCase('zh-CN');
      if (seenNames.has(nameKey)) throw new Error(`分类「${name}」名称重复`);
      seenIds.add(id);
      seenNames.add(nameKey);
      const fallbackIcon = defaults.find((item) => item.id === id);
      const icon = CATEGORY_ICON_LOOKUP[raw.icon] ? raw.icon : (fallbackIcon ? fallbackIcon.icon : (kind === 'income' ? 'wallet' : 'book'));
      const order = Number.isFinite(Number(raw.order)) ? Number(raw.order) : index;
      return { id, name, icon, order };
    });
    list.sort((a, b) => a.order - b.order);
    return list.map((item, index) => ({ ...item, order: index }));
  }

  function normalizeCategories(rawCategories) {
    const source = isPlainObject(rawCategories) ? rawCategories : {};
    return {
      income: normalizeCategoryList(source.income, 'income'),
      expense: normalizeCategoryList(source.expense, 'expense'),
    };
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

    const categories = normalizeCategories(raw.categories);
    const incomeIds = categories.income.map((item) => item.id);
    const expenseIds = categories.expense.map((item) => item.id);
    const incomeIdSet = new Set(incomeIds);
    const expenseIdSet = new Set(expenseIds);
    const accountIds = new Set(accounts.map((account) => account.id));
    const legacyIncomeCategory = incomeIdSet.has('salary') ? 'salary' : (incomeIds[0] || null);

    const months = {};
    const rawMonths = raw.months || {};
    for (const ym of Object.keys(rawMonths)) {
      if (!isMonthKey(ym)) throw new Error(`月份「${ym}」格式不正确`);
      const src = rawMonths[ym];
      if (!isPlainObject(src)) throw new Error(`${ym} 的记录格式不正确`);

      const legacyIncome = roundCents(src.income);
      if (src.incomes != null && !isPlainObject(src.incomes)) {
        throw new Error(`${ym} 的收入分类数据格式不正确`);
      }
      const incomeRaw = isPlainObject(src.incomes) ? src.incomes : {};
      const incomes = {};
      for (const [categoryId, value] of Object.entries(incomeRaw)) {
        if (!incomeIdSet.has(categoryId)) throw new Error(`${ym} 包含无法识别的收入分类`);
        incomes[categoryId] = roundCents(value);
      }
      if (!isPlainObject(src.incomes) || (Object.keys(incomes).length === 0 && legacyIncome > 0)) {
        if (legacyIncome > 0) {
          if (!legacyIncomeCategory) throw new Error(`${ym} 有收入金额，但没有任何收入分类`);
          incomes[legacyIncomeCategory] = roundCents(incomes[legacyIncomeCategory]) + legacyIncome;
        }
      }
      for (const categoryId of incomeIds) {
        if (!hasOwn(incomes, categoryId)) incomes[categoryId] = 0;
      }

      if (src.expenses != null && !isPlainObject(src.expenses)) {
        throw new Error(`${ym} 的支出分类数据格式不正确`);
      }
      const expenseRaw = isPlainObject(src.expenses) ? src.expenses : {};
      const expenses = {};
      for (const [categoryId, value] of Object.entries(expenseRaw)) {
        if (!expenseIdSet.has(categoryId)) throw new Error(`${ym} 包含无法识别的支出分类`);
        expenses[categoryId] = roundCents(value);
      }
      for (const categoryId of expenseIds) {
        if (!hasOwn(expenses, categoryId)) expenses[categoryId] = 0;
      }

      const balances = {};
      if (isPlainObject(src.balances)) {
        for (const [accountId, value] of Object.entries(src.balances)) {
          if (!accountIds.has(accountId)) continue;
          balances[accountId] = roundCents(value);
        }
      }
      const investedPrincipal = {};
      if (isPlainObject(src.investedPrincipal)) {
        for (const [accountId, value] of Object.entries(src.investedPrincipal)) {
          if (!accountIds.has(accountId)) continue;
          investedPrincipal[accountId] = roundCents(value);
        }
      }

      const createdAt = typeof src.createdAt === 'string' && src.createdAt ? src.createdAt : nowISO();
      months[ym] = {
        income: sumCategoryValues(incomes),
        incomes,
        expenses,
        balances,
        investedPrincipal,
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
      categories,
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

  function resolveStorageKey(options) {
    if (typeof options === 'string' && options) return options;
    if (options && typeof options === 'object' && typeof options.storageKey === 'string' && options.storageKey) {
      return options.storageKey;
    }
    return STORAGE_KEY;
  }

  /*
   * Throws a XiaomanStorageError when existing data cannot be read or validated.
   * Callers must not treat this as an empty ledger: the original value is left
   * untouched so an explicit restore can replace it later.
   *
   * loadStateWithMeta() also exposes whether the in-memory state was migrated
   * from an older schema. It never writes during load.
   *
   * Pass `{ storageKey }` (or a key string) to read the isolated demo ledger.
   */
  function loadStateWithMeta(options) {
    const key = resolveStorageKey(options);
    if (typeof localStorage === 'undefined') {
      throw makeStorageError('unavailable', '当前环境不支持浏览器本地存储，无法读取账本');
    }
    let raw;
    try {
      raw = localStorage.getItem(key);
    } catch (err) {
      throw makeStorageError('read-failed', '浏览器拒绝读取本地存储，请检查隐私模式或站点存储权限', err);
    }
    if (raw == null || raw === '') {
      return { state: createInitialState(), migratedFrom: null, stored: false };
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw makeStorageError('invalid-json', '本机账本数据无法解析，可能已损坏', err);
    }
    if (!isPlainObject(parsed) || parsed.app !== APP_ID) {
      throw makeStorageError('not-app-data', '本地存储中的内容不是小满账本数据');
    }
    const version = Number(parsed.schemaVersion);
    if (!Number.isInteger(version) || version < 1) {
      throw makeStorageError('unsupported-version', '本机账本数据版本不受支持');
    }
    if (version > SCHEMA_VERSION) {
      throw makeStorageError('unsupported-version', '本机账本数据来自更新版本的小满账本，请先更新应用');
    }
    try {
      const state = normalizeState(parsed);
      return {
        state,
        migratedFrom: version === SCHEMA_VERSION ? null : version,
        stored: true,
      };
    } catch (err) {
      throw makeStorageError('invalid-data', '本机账本数据格式异常，无法读取', err);
    }
  }

  function loadState(options) {
    return loadStateWithMeta(options).state;
  }

  function saveState(state, date, options) {
    const key = resolveStorageKey(options);
    const stamp = nowISO(date);
    const previousUpdatedAt = state.updatedAt;
    state.updatedAt = stamp;
    try {
      if (typeof localStorage === 'undefined') {
        throw makeStorageError('unavailable', '当前环境不支持浏览器本地存储，无法保存');
      }
      localStorage.setItem(key, JSON.stringify(state));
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
    const normalized = normalizeState(state);
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowISO(date),
      data: clone({
        createdAt: normalized.createdAt,
        updatedAt: normalized.updatedAt,
        settings: normalized.settings,
        accounts: normalized.accounts,
        categories: normalized.categories,
        months: normalized.months,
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
    const version = Number(payload.schemaVersion);
    if (!Number.isInteger(version) || version < 1) return { ok: false, error: '备份文件版本不受支持。' };
    if (version > SCHEMA_VERSION) {
      return { ok: false, error: '这个备份来自更新版本的小满账本，请先更新应用。' };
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
          categoryCount: state.categories.income.length + state.categories.expense.length,
          incomeCategoryCount: state.categories.income.length,
          expenseCategoryCount: state.categories.expense.length,
          migratedFrom: version === SCHEMA_VERSION ? null : version,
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
    DEMO_STORAGE_KEY,
    MAX_AMOUNT_CENTS,
    MAX_ACCOUNT_NAME_LENGTH,
    MAX_CATEGORY_NAME_LENGTH,
    ACCOUNT_TYPES,
    ACCOUNT_TYPE_ORDER,
    CATEGORY_ICONS,
    DEFAULT_EXPENSE_CATEGORIES,
    DEFAULT_INCOME_CATEGORIES,
    EXPENSE_CATEGORIES,
    EXPENSE_KEYS,
    DEFAULT_ACCOUNT_DEFS,
    createDefaultAccounts,
    createInitialState,
    createDemoState,
    createDefaultCategories,
    createDefaultCategoryList,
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
    sumCategoryValues,
    uid,
    accountTypeMeta,
    listAccounts,
    findAccount,
    activeAccountNameExists,
    nextAccountOrder,
    createAccount,
    updateAccount,
    setAccountArchived,
    moveAccount,
    accountBalanceInMonth,
    accountUsage,
    deleteAccount,
    categoryIconMeta,
    categoryTone,
    listCategories,
    categoryNameExists,
    createCategory,
    updateCategory,
    moveCategory,
    categoryUsage,
    deleteCategory,
    restoreDefaultCategories,
    summarizeMonth,
    monthSummary,
    computePnlBetween,
    monthlyPnl,
    computeAssetChange,
    assetChangeBetweenMonths,
    investmentRecordsForMonth,
    recordedMonths,
    latestRecordedMonth,
    latestRecordedMonthBefore,
    latestYearWithData,
    yearRecordedMonths,
    annualSummary,
    allYears,
    isBackupCurrentMonth,
    formatMoney,
    formatCompact,
    formatPercent,
    formatNumberInput,
    parseAmountToCents,
    normalizeState,
    storageAvailable,
    describeStorageError,
    resolveStorageKey,
    loadStateWithMeta,
    loadState,
    saveState,
    buildBackup,
    serializeBackup,
    parseBackup,
  };
});
