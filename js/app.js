/*!
 * 小满账本 · 界面与交互
 */
(function () {
  'use strict';

  const Store = globalThis.XiaomanStore;
  const Charts = globalThis.XiaomanCharts;
  const Export = globalThis.XiaomanExport;
  const APP_VERSION = '1.2.0';
  const PRIVACY_STORAGE_KEY = 'xiaoman-ledger:privacy:v1';
  const MONEY_MASK = '••••';

  const main = document.getElementById('main');
  const tabbar = document.getElementById('tabbar');
  const toastRegion = document.getElementById('toast-region');
  const restoreFileInput = document.getElementById('restore-file-input');

  if (!Store || !Charts || !Export) {
    if (main) {
      main.innerHTML = '<div class="crash-card"><h1>应用没能启动</h1><p>请刷新页面重试；如果仍然不行，可能是脚本文件没有完整复制。</p></div>';
    }
    return;
  }

  const ICONS = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    chart: '<path d="M4 20V5M4 20h16"/><path d="M8.5 17v-5M13 17V9M17.5 17v-7"/>',
    settings: '<path d="M4 6h9M18 6h2"/><circle cx="15.5" cy="6" r="2"/><path d="M4 12h2M11 12h9"/><circle cx="8.5" cy="12" r="2"/><path d="M4 18h9M18 18h2"/><circle cx="15.5" cy="18" r="2"/>',
    chevronLeft: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    chevronRight: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
    chevronDown: '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19a1 1 0 0 1 1 1v3"/><path d="M4 7.5V18a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><path d="M20.5 10H16a2 2 0 0 0 0 4h4.5"/><circle cx="16.5" cy="12" r="0.7" fill="currentColor" stroke="none"/>',
    trend: '<path d="M3.5 17.5 9 12l3.5 3.5L20.5 7"/><path d="M15.5 7h5v5"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M7 15h4"/>',
    utensils: '<path d="M7.5 3v7.5a2.5 2.5 0 0 0 5 0V3"/><path d="M10 3v18"/><path d="M17 3c1.6 1.7 2.5 3.7 2.5 6 0 1.7-.7 3-2 4.2V21"/>',
    basket: '<path d="M4 9h16l-1.5 10h-13L4 9Z"/><path d="M8 9a4 4 0 0 1 8 0"/><path d="M9 13v3M12 13v3M15 13v3"/>',
    bus: '<rect x="4" y="3.5" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M7 18.5V21M17 18.5V21"/><circle cx="7.5" cy="14.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="16.5" cy="14.5" r="0.9" fill="currentColor" stroke="none"/>',
    ticket: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M14 6v12" stroke-dasharray="2 3"/><path d="m7.6 10 .8 1.6 1.8.2-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.2.8-1.6Z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
    download: '<path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 20h15"/>',
    upload: '<path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4.5 20h15"/>',
    fileSpreadsheet: '<path d="M6 3h8l4.5 4.5V21H6a1.5 1.5 0 0 1-1.5-1.5V4.5A1.5 1.5 0 0 1 6 3Z"/><path d="M14 3v4.5h4.5"/><path d="M8 12h8M8 15.5h8M8 19h8M11.5 12v7"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><path d="M6.5 7 7.5 20a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/><path d="M10 11v6M14 11v6"/>',
    archive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><path d="M5.5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5"/><path d="M9.5 13h5"/>',
    pencil: '<path d="m4 20 4.2-1 10.7-10.7a2.2 2.2 0 0 0-3.1-3.1L5.1 15.9 4 20Z"/><path d="m14.5 6.5 3 3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.2-4.6L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.2 4.6L20 16"/><path d="M20 20v-4h-4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="0.8" fill="currentColor" stroke="none"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none"/><path d="M12 16.5v1.4"/>',
    shield: '<path d="M12 3 5 5.6v5.8c0 4.2 2.7 7.7 7 9.6 4.3-1.9 7-5.4 7-9.6V5.6L12 3Z"/><path d="m8.8 11.8 2.2 2.2 4.2-4.3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.3 2"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17.2 17.2 0 0 1-3.2 4M6.2 6.4A17.2 17.2 0 0 0 2.5 12s3.5 6 9.5 6a10.2 10.2 0 0 0 4.6-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  };

  const TYPE_HINTS = {
    cash: '电子钱包、银行卡、现金等日常可用资金。',
    investment: '基金、证券等投资资产；填写账户总市值或总资产。',
    debt: '分期、其他欠款等剩余未还金额。',
  };
  const GROUP_HINTS = {
    cash: '银行卡、电子钱包和现金的月末余额',
    investment: '填写总市值或总资产，含现金和持仓，不要重复计算',
    debt: '填写月末剩余未还金额',
  };
  const SAVED_TIMEOUT = 30000;
  const RECENT_BACKUP_DAYS = 30;

  let state;
  let loadError = null;
  let migratedFrom = null;
  try {
    const loaded = Store.loadStateWithMeta();
    state = loaded.state;
    migratedFrom = loaded.migratedFrom;
  } catch (err) {
    loadError = err;
    state = Store.createInitialState();
    console.error('读取本地账本失败', err);
  }
  let storageOk = Store.storageAvailable();
  let privacyMode = readPrivacyPreference();
  let swState = 'checking';
  let currentRoute = { name: 'home' };
  let monthCtx = null;
  let pendingSave = false;
  let saveTimer = null;
  let saveErrorToastShown = false;
  let lastSaveError = null;
  let toastTimer = null;
  let toastRemoveTimer = null;
  let pendingScrollTarget = null;
  let sheetCounter = 0;

  /* ------------------------------------------------------------------ */
  /* Small UI helpers                                                    */
  /* ------------------------------------------------------------------ */

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function icon(name, extraClass) {
    return `<svg class="icon${extraClass ? ' ' + extraClass : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
  }

  function readPrivacyPreference() {
    try {
      return window.localStorage.getItem(PRIVACY_STORAGE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function savePrivacyPreference() {
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, privacyMode ? '1' : '0');
    } catch (err) {
      /* 隐私开关仍可在本次会话内生效，不因存储不可用而报错。 */
    }
  }

  function applyPrivacyState() {
    document.body.classList.toggle('privacy-on', privacyMode);
  }

  function togglePrivacyMode() {
    if (pendingSave) flushSave();
    privacyMode = !privacyMode;
    savePrivacyPreference();
    applyPrivacyState();
    renderApp({ preserveScroll: true });
    showToast(privacyMode ? '已开启隐私模式' : '已显示金额');
  }

  function formatMoney(cents, options) {
    if (privacyMode) {
      const opts = options || {};
      return `${opts.symbol === false ? '' : '¥'}${MONEY_MASK}`;
    }
    return Store.formatMoney(cents, options);
  }

  function hasOwn(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }

  function sizeClass(text, longAt, xlongAt) {
    const length = String(text).length;
    if (length >= (xlongAt || 18)) return ' is-xlong';
    if (length >= (longAt || 14)) return ' is-long';
    return '';
  }

  function todayLabel() {
    const now = new Date();
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;
  }

  function savedLabel(iso) {
    if (!iso) return '已保存';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '已保存';
    const now = new Date();
    const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    if (sameDay) return `已保存 ${Store.pad2(date.getHours())}:${Store.pad2(date.getMinutes())}`;
    if (date.getFullYear() === now.getFullYear()) return `已保存 ${date.getMonth() + 1}/${date.getDate()}`;
    return `已保存 ${String(date.getFullYear()).slice(2)}/${date.getMonth() + 1}/${date.getDate()}`;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    clearTimeout(toastRemoveTimer);
    let toast = toastRegion.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toastRegion.appendChild(toast);
    }
    toast.textContent = String(message == null ? '' : message);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      toastRemoveTimer = setTimeout(() => {
        if (toast.parentNode === toastRegion) toast.remove();
      }, 260);
    }, 3200);
  }

  function loadErrorMessage() {
    return loadError ? Store.describeStorageError(loadError) : '本机账本数据无法读取';
  }

  function saveErrorMessage() {
    return lastSaveError ? Store.describeStorageError(lastSaveError) : '浏览器本地存储当前不可用';
  }

  function showPersistedToast(ok, successMessage) {
    if (ok) showToast(successMessage);
    else showToast(`保存失败：${saveErrorMessage()}`);
  }

  /* ------------------------------------------------------------------ */
  /* Persistence                                                         */
  /* ------------------------------------------------------------------ */

  function persistState() {
    if (loadError || !state) return false;
    try {
      Store.saveState(state);
      storageOk = true;
      lastSaveError = null;
      saveErrorToastShown = false;
      pendingSave = false;
      clearTimeout(saveTimer);
      saveTimer = null;
      return true;
    } catch (err) {
      storageOk = false;
      lastSaveError = err;
      console.error('保存失败', err);
      return false;
    }
  }

  function cancelPendingSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    pendingSave = false;
  }

  function saveChipContent(kind, iso) {
    if (kind === 'saving') return '<span class="status-dot is-pulse"></span>保存中…';
    if (kind === 'error') return '<span class="status-dot is-error"></span>保存失败';
    if (kind === 'unavailable') return '<span class="status-dot is-error"></span>无法保存';
    if (kind === 'saved') return `<span class="status-dot"></span>${savedLabel(iso)}`;
    return '<span class="status-dot is-idle"></span>尚未填写';
  }

  function setSaveStatus(kind, iso) {
    const chip = document.getElementById('save-status');
    if (chip) chip.innerHTML = saveChipContent(kind, iso);
  }

  function scheduleMonthSave() {
    pendingSave = true;
    setSaveStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => flushSave(), 350);
  }

  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!pendingSave) return true;
    if (monthCtx && monthCtx.exists) {
      monthCtx.model.updatedAt = Store.nowISO();
    }
    const ok = persistState();
    if (ok) {
      setSaveStatus('saved', monthCtx && monthCtx.exists ? monthCtx.model.updatedAt : Store.nowISO());
    } else {
      setSaveStatus('error');
      if (!saveErrorToastShown) {
        saveErrorToastShown = true;
        showToast(`保存失败：${saveErrorMessage()}`);
      }
    }
    syncSaveFailureAlert();
    return ok;
  }

  function saveAlertInfo() {
    if (loadError) return null;
    if (storageOk && !lastSaveError) return null;
    if (lastSaveError) {
      return {
        title: pendingSave ? '保存失败，本次修改尚未写入本机' : '保存失败，本地存储暂不可写',
        message: `${saveErrorMessage()}。请先不要关闭页面，尽快导出备份，再检查存储空间或站点存储权限后重试。`,
      };
    }
    return {
      title: '本地存储不可用，修改可能无法保存',
      message: '浏览器本地存储当前不可用，请检查隐私模式或站点存储权限，并尽快导出备份。',
    };
  }

  function syncSaveFailureAlert() {
    if (loadError) return;
    const existing = document.getElementById('save-failure-alert');
    if (currentRoute.name === 'settings') {
      if (existing) existing.remove();
      return;
    }
    const info = saveAlertInfo();
    const stack = main.querySelector('.view-stack');
    if (!info || !stack) {
      if (existing) existing.remove();
      return;
    }
    let alert = existing;
    if (!alert) {
      alert = document.createElement('section');
      alert.id = 'save-failure-alert';
      stack.prepend(alert);
    } else if (alert.parentNode !== stack) {
      stack.prepend(alert);
    }
    alert.className = 'card save-failure-card';
    alert.setAttribute('role', 'alert');
    alert.innerHTML = `<span class="save-failure-icon">${icon('info')}</span>
      <div class="save-failure-body">
        <strong>${escapeHtml(info.title)}</strong>
        <p>${escapeHtml(info.message)}</p>
        <div class="save-failure-actions">
          <button type="button" class="btn save-failure-button" data-save-retry>${icon('refresh')} 重试保存</button>
          <button type="button" class="btn save-failure-button" data-backup-now>${icon('download')} 先导出备份</button>
        </div>
      </div>`;
    const retryButton = alert.querySelector('[data-save-retry]');
    if (retryButton) retryButton.addEventListener('click', retrySave);
    const backupButton = alert.querySelector('[data-backup-now]');
    if (backupButton) backupButton.addEventListener('click', handleExportBackup);
  }

  function retrySave() {
    if (loadError) return;
    if (pendingSave) {
      const ok = flushSave();
      showToast(ok ? '已重新保存到本机' : `仍无法保存：${saveErrorMessage()}`);
      return;
    }
    storageOk = Store.storageAvailable();
    if (storageOk) {
      lastSaveError = null;
      saveErrorToastShown = false;
      if (monthCtx) {
        setSaveStatus(monthCtx.exists ? 'saved' : 'idle', monthCtx.exists ? monthCtx.model.updatedAt : undefined);
      }
      showToast('本地存储已恢复，可以继续保存');
    } else {
      showToast(`仍无法写入本地存储：${saveErrorMessage()}`);
    }
    syncSaveFailureAlert();
  }

  /* ------------------------------------------------------------------ */
  /* Routing & modal infrastructure                                      */
  /* ------------------------------------------------------------------ */

  function defaultStatsYear() {
    return Store.latestYearWithData(state) || new Date().getFullYear();
  }

  function parseRoute() {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    const name = parts[0] || 'home';
    if (name === 'month') {
      return { name: 'month', ym: Store.isMonthKey(parts[1]) ? parts[1] : Store.currentMonth() };
    }
    if (name === 'stats') {
      const year = Number(parts[1]);
      return {
        name: 'stats',
        year: Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : defaultStatsYear(),
      };
    }
    if (name === 'settings') return { name: 'settings' };
    return { name: 'home' };
  }

  function go(hash) {
    if (location.hash === hash) {
      flushSave();
      renderApp({ scrollTop: true });
      return;
    }
    location.hash = hash;
  }

  function renderTabbar(route) {
    const monthYm = route.name === 'month' ? route.ym : Store.currentMonth();
    const statsYear = route.name === 'stats' ? route.year : defaultStatsYear();
    const items = [
      { key: 'home', label: '首页', iconName: 'home', href: '#/home' },
      { key: 'month', label: '月度', iconName: 'calendar', href: `#/month/${monthYm}` },
      { key: 'stats', label: '统计', iconName: 'chart', href: `#/stats/${statsYear}` },
      { key: 'settings', label: '设置', iconName: 'settings', href: '#/settings' },
    ];
    tabbar.innerHTML = items
      .map((item) => {
        const active = route.name === item.key;
        return `<a class="tab${active ? ' is-active' : ''}" href="${item.href}"${active ? ' aria-current="page"' : ''}>
          <span class="tab-icon">${icon(item.iconName)}</span>
          <span class="tab-label">${item.label}</span>
        </a>`;
      })
      .join('');
  }

  function topbar(title, rightHtml) {
    const privacyButton = `<button type="button" class="icon-button privacy-toggle" data-privacy-toggle aria-label="${privacyMode ? '显示金额' : '隐藏金额'}" aria-pressed="${privacyMode ? 'true' : 'false'}">${icon(privacyMode ? 'eyeOff' : 'eye')}</button>`;
    return `<header class="topbar">
      <div class="topbar-brand">
        <img class="brand-logo" src="icons/favicon.svg" alt="" width="40" height="40">
        <div class="topbar-text">
          <p class="topbar-kicker">小满账本</p>
          <h1 class="page-title">${escapeHtml(title)}</h1>
        </div>
      </div>
      <div class="topbar-right">${rightHtml || ''}${privacyButton}</div>
    </header>`;
  }

  function updateDocumentTitle(route) {
    let title = '小满账本';
    if (route.name === 'home') title = '总览 · 小满账本';
    else if (route.name === 'month') title = `月度记录 ${Store.monthLabel(route.ym)} · 小满账本`;
    else if (route.name === 'stats') title = `${route.year}年统计 · 小满账本`;
    else if (route.name === 'settings') title = '设置 · 小满账本';
    else if (route.name === 'recovery') title = '数据安全 · 小满账本';
    document.title = title;
  }

  function syncDialogState() {
    const hasOpen = !!document.querySelector('dialog[open]');
    document.documentElement.classList.toggle('has-dialog', hasOpen);
  }

  function closeAllDialogs() {
    document.querySelectorAll('dialog[open]').forEach((dialog) => {
      try {
        dialog.close();
      } catch (err) {
        dialog.remove();
      }
    });
  }

  function openSheet({ title, body, footer, onOpen }) {
    const titleId = `sheet-title-${++sheetCounter}`;
    const dialog = document.createElement('dialog');
    dialog.className = 'sheet-dialog';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = `<div class="sheet-panel">
      <div class="sheet-header">
        <h2 class="sheet-title" id="${titleId}">${escapeHtml(title)}</h2>
        <button type="button" class="icon-button sheet-close" aria-label="关闭">${icon('close')}</button>
      </div>
      <div class="sheet-content">${body}</div>
      ${footer ? `<div class="sheet-footer">${footer}</div>` : ''}
    </div>`;
    document.body.appendChild(dialog);

    const close = () => {
      if (dialog.open) dialog.close();
    };
    dialog.querySelector('.sheet-close').addEventListener('click', close);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      syncDialogState();
    });

    dialog.showModal();
    syncDialogState();
    if (onOpen) onOpen(dialog, close);
    return { dialog, close };
  }

  function openConfirm({ title, messageHtml, confirmLabel, cancelLabel, tone, onConfirm }) {
    const sheet = openSheet({
      title,
      body: `<div class="confirm-body">${messageHtml}</div>`,
      footer: `<div class="confirm-actions">
        <button type="button" class="btn btn-soft" data-role="cancel">${escapeHtml(cancelLabel || '取消')}</button>
        <button type="button" class="btn ${tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}" data-role="confirm">${escapeHtml(confirmLabel || '确认')}</button>
      </div>`,
    });
    const cancel = sheet.dialog.querySelector('[data-role="cancel"]');
    const confirm = sheet.dialog.querySelector('[data-role="confirm"]');
    cancel.addEventListener('click', () => sheet.close());
    confirm.addEventListener('click', () => {
      confirm.disabled = true;
      sheet.close();
      try {
        onConfirm();
      } catch (err) {
        console.error(err);
        showToast('操作失败，请稍后重试');
      }
    });
    return sheet;
  }

  function openNotice({ title, message, html, buttonLabel }) {
    const sheet = openSheet({
      title,
      body: html ? `<div class="notice-body">${html}</div>` : `<p class="notice-text">${escapeHtml(message || '')}</p>`,
      footer: `<button type="button" class="btn btn-primary btn-block" data-role="ok">${escapeHtml(buttonLabel || '知道了')}</button>`,
    });
    sheet.dialog.querySelector('[data-role="ok"]').addEventListener('click', () => sheet.close());
    return sheet;
  }

  function readFileText(file) {
    if (typeof file.text === 'function') return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取文件失败'));
      reader.readAsText(file, 'utf-8');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Dashboard                                                           */
  /* ------------------------------------------------------------------ */

  function renderDashboardHtml() {
    const now = new Date();
    const currentYm = Store.currentMonth(now);
    const latestYm = Store.latestRecordedMonth(state);
    const latestSummary = latestYm ? Store.monthSummary(state, latestYm) : null;
    const currentRecord = state.months[currentYm];
    const currentSummary = currentRecord ? Store.monthSummary(state, currentYm) : null;
    const currentPnl = currentSummary ? Store.monthlyPnl(state, currentYm) : null;
    const hasData = !!latestSummary;

    const netWorthText = hasData ? formatMoney(latestSummary.netWorth) : '—';
    const assetsText = hasData ? formatMoney(latestSummary.totalAssets) : '—';
    const debtText = hasData ? formatMoney(latestSummary.totalDebt) : '—';
    const ratio = hasData ? latestSummary.investmentRatio : 0;
    const ratioText = hasData ? Store.formatPercent(ratio, 1) : '—';
    const incomeText = currentSummary ? formatMoney(currentSummary.income) : '—';
    const expenseText = currentSummary ? formatMoney(currentSummary.expense) : '—';
    const surplusText = currentSummary ? formatMoney(currentSummary.surplus) : '—';
    const currentMonthNumber = Number(currentYm.slice(5, 7));

    const hero = `<section class="card hero-card${hasData ? '' : ' is-empty'}" aria-label="资产总览">
      <div class="hero-head">
        <div>
          <p class="hero-label">当前净资产</p>
          <p class="hero-period">${latestYm ? `截至 ${Store.monthLabel(latestYm)}` : '还没有月末记录'}</p>
        </div>
        <span class="hero-mark" aria-hidden="true">${icon('trend')}</span>
      </div>
      <div class="hero-amount${sizeClass(netWorthText, 15, 19)}${hasData && latestSummary.netWorth < 0 ? ' is-negative' : ''}">${netWorthText}</div>
      <div class="hero-split">
        <div>
          <span>总资产</span>
          <strong class="${sizeClass(assetsText, 12, 16)}">${assetsText}</strong>
        </div>
        <div>
          <span>总负债</span>
          <strong class="${sizeClass(debtText, 12, 16)}">${debtText}</strong>
        </div>
      </div>
      <div class="hero-ratio">
        <div class="hero-ratio-head">
          <span>投资资产占比</span>
          <strong>${ratioText}</strong>
        </div>
        <div class="ratio-track"><span class="ratio-fill" style="width:${hasData ? Math.min(100, Math.max(0, ratio * 100)).toFixed(1) : '0'}%"></span></div>
      </div>
    </section>`;

    const pnlMini = currentPnl && currentPnl.available
      ? `<div class="pnl-mini">
          <span class="pnl-mini-label"><i class="tiny-dot"></i>本月投资盈亏 <small>不计入收支</small></span>
          <strong class="${currentPnl.value >= 0 ? 'positive' : 'negative'}">${formatMoney(currentPnl.value, { showPlus: true })}</strong>
        </div>`
      : '';

    const monthCard = `<section class="card monthly-card">
      <div class="card-heading">
        <div>
          <h2>本月收支</h2>
          <p>${Store.monthLabel(currentYm)} · ${currentRecord ? '已记录' : '尚未记录'}</p>
        </div>
      </div>
      <div class="metric-row">
        <div class="metric">
          <span>收入</span>
          <strong class="${sizeClass(incomeText, 11, 15)}">${incomeText}</strong>
        </div>
        <div class="metric">
          <span>支出</span>
          <strong class="${sizeClass(expenseText, 11, 15)}">${expenseText}</strong>
        </div>
        <div class="metric">
          <span>结余</span>
          <strong class="${sizeClass(surplusText, 11, 15)}">${surplusText}</strong>
        </div>
      </div>
      ${pnlMini}
      <a class="btn ${currentRecord ? 'btn-soft' : 'btn-primary'} btn-block" href="#/month/${currentYm}">
        ${icon(currentRecord ? 'pencil' : 'plus')}
        ${currentRecord ? `修改 ${currentMonthNumber} 月记录` : `填写 ${currentMonthNumber} 月记录`}
      </a>
    </section>`;

    const lastBackup = state.settings && state.settings.lastBackupAt;
    let backupReminder = '';
    if (hasData) {
      const lastTime = lastBackup ? new Date(lastBackup).getTime() : 0;
      const stale = !lastBackup || !Number.isFinite(lastTime) || now.getTime() - lastTime > RECENT_BACKUP_DAYS * 24 * 60 * 60 * 1000;
      if (stale) {
        backupReminder = `<a class="card backup-reminder" href="#/settings" id="backup-reminder">
          <span class="reminder-icon">${icon('shield')}</span>
          <span class="reminder-text">
            <strong>数据只存在本机</strong>
            <small>${lastBackup ? '距上次备份已超过 30 天，顺手备份一下吧' : '还没有备份过，花一分钟导出备份吧'}</small>
          </span>
          <span class="reminder-arrow">${icon('chevronRight')}</span>
        </a>`;
      }
    }

    const migrationNotice = migratedFrom
      ? `<a class="card backup-reminder migration-notice" href="#/settings" id="migration-notice">
          <span class="reminder-icon">${icon('info')}</span>
          <span class="reminder-text">
            <strong>已读取旧版账本</strong>
            <small>数据已安全兼容；首次修改前建议先导出 JSON 备份</small>
          </span>
          <span class="reminder-arrow">${icon('chevronRight')}</span>
        </a>`
      : '';

    return topbar('总览', `<span class="today-chip">${todayLabel()}</span>`) + `<div class="view-stack">
      ${hero}
      ${migrationNotice}
      ${monthCard}
      ${backupReminder}
      <p class="privacy-line">${icon('lock')} 无需账号 · 数据只保存在这台设备</p>
    </div>`;
  }

  function mountDashboard() {
    const reminder = document.getElementById('backup-reminder');
    if (reminder) {
      reminder.addEventListener('click', () => {
        pendingScrollTarget = 'data-section';
      });
    }
    const migration = document.getElementById('migration-notice');
    if (migration) {
      migration.addEventListener('click', () => {
        pendingScrollTarget = 'data-section';
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Monthly record                                                      */
  /* ------------------------------------------------------------------ */

  function ensureMonthCategoryMaps(model) {
    if (!model.incomes || typeof model.incomes !== 'object') model.incomes = {};
    if (!model.expenses || typeof model.expenses !== 'object') model.expenses = {};
    if (!model.investedPrincipal || typeof model.investedPrincipal !== 'object') model.investedPrincipal = {};
    Store.listCategories(state, 'income').forEach((category) => {
      if (!hasOwn(model.incomes, category.id)) model.incomes[category.id] = 0;
    });
    Store.listCategories(state, 'expense').forEach((category) => {
      if (!hasOwn(model.expenses, category.id)) model.expenses[category.id] = 0;
    });
    model.income = Store.sumCategoryValues(model.incomes);
    return model;
  }

  function categoryAmountRowsHtml(kind, categories, values) {
    return categories.map((category) => {
      const meta = Store.categoryIconMeta(category.icon, kind);
      const cents = values && hasOwn(values, category.id) ? values[category.id] : 0;
      const inputId = `${kind}-${category.id}`;
      return `<div class="amount-row">
        <span class="row-icon tone-${meta.tone}">${icon(meta.icon)}</span>
        <label class="row-label" for="${escapeHtml(inputId)}">${escapeHtml(category.name)}</label>
        <div class="money-input">
          <span class="currency">¥</span>
          <input class="amount-input" id="${escapeHtml(inputId)}" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="0.00" data-field="${kind}" data-category="${escapeHtml(category.id)}" value="${escapeHtml(Store.formatNumberInput(cents))}" aria-label="${escapeHtml(category.name)}">
        </div>
      </div>`;
    }).join('');
  }

  function buildMonthContext(ym) {
    const existing = state.months[ym] || null;
    const prefillKey = Store.latestRecordedMonthBefore(state, ym);
    const prefillRecord = prefillKey ? state.months[prefillKey] : null;
    const incomeCategories = Store.listCategories(state, 'income');
    const expenseCategories = Store.listCategories(state, 'expense');
    const accounts = Store.listAccounts(state, { includeArchived: true }).filter((account) => {
      if (!account.archivedAt) return true;
      return !!(existing && existing.balances && hasOwn(existing.balances, account.id));
    });

    let model;
    if (existing) {
      model = ensureMonthCategoryMaps(existing);
    } else {
      const balances = {};
      const investedPrincipal = {};
      for (const account of accounts) {
        if (account.archivedAt) continue;
        const priorValue = prefillRecord && prefillRecord.balances && hasOwn(prefillRecord.balances, account.id)
          ? prefillRecord.balances[account.id]
          : 0;
        balances[account.id] = Number.isFinite(Number(priorValue)) ? Number(priorValue) : 0;
        if (account.type === 'investment' && prefillRecord && prefillRecord.investedPrincipal && hasOwn(prefillRecord.investedPrincipal, account.id)) {
          investedPrincipal[account.id] = Number(prefillRecord.investedPrincipal[account.id]) || 0;
        }
      }
      const incomes = {};
      incomeCategories.forEach((category) => { incomes[category.id] = 0; });
      const expenses = {};
      expenseCategories.forEach((category) => { expenses[category.id] = 0; });
      model = {
        income: 0,
        incomes,
        expenses,
        balances,
        investedPrincipal,
        createdAt: null,
        updatedAt: null,
      };
    }

    return {
      ym,
      exists: !!existing,
      model,
      accounts,
      incomeCategories,
      expenseCategories,
      prefillKey,
      previousCalendarKey: Store.previousMonth(ym),
    };
  }

  function monthHintText(ctx) {
    if (!ctx.exists) {
      if (ctx.prefillKey) return `已带入 ${Store.monthLabel(ctx.prefillKey)} 的账户余额；首次修改后自动保存。`;
      return '填写后自动保存；以后每月会自动带入上月余额。';
    }
    return '修改会自动保存；你可以随时回来调整历史月份。';
  }

  function renderMonthHtml(ctx) {
    const summary = Store.summarizeMonth(state, ctx.model);
    const initialSaveKind = lastSaveError
      ? 'error'
      : (pendingSave ? 'saving' : (!storageOk ? 'unavailable' : (ctx.exists ? 'saved' : 'idle')));
    const saveChip = `<span class="save-chip" id="save-status">${saveChipContent(initialSaveKind, ctx.exists ? ctx.model.updatedAt : null)}</span>`;

    let accountInputIndex = 0;
    const groupsHtml = Store.ACCOUNT_TYPE_ORDER.map((type) => {
      const accounts = ctx.accounts.filter((account) => account.type === type);
      if (!accounts.length) return '';
      const meta = Store.accountTypeMeta(type);
      const subtotal = type === 'cash' ? summary.cash : (type === 'investment' ? summary.investment : summary.totalDebt);
      const rows = accounts
        .map((account) => {
          accountInputIndex += 1;
          const inputId = `balance-input-${accountInputIndex}`;
          const raw = ctx.model.balances && hasOwn(ctx.model.balances, account.id) ? ctx.model.balances[account.id] : 0;
          const value = Store.formatNumberInput(raw);
          return `<div class="amount-row${account.archivedAt ? ' is-archived' : ''}">
            <label class="row-label row-label-account" for="${inputId}">
              <span>${escapeHtml(account.name)}</span>
              ${account.archivedAt ? '<span class="tiny-badge">已隐藏</span>' : ''}
            </label>
            <div class="money-input">
              <span class="currency">¥</span>
              <input class="amount-input" id="${inputId}" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="0.00" data-field="balance" data-account="${escapeHtml(account.id)}" value="${escapeHtml(value)}" aria-label="${escapeHtml(account.name)} 月末余额">
            </div>
          </div>`;
        })
        .join('');
      return `<div class="account-balance-group">
        <div class="group-head">
          <div class="group-title">
            <span class="row-icon tone-${meta.tone}">${icon(meta.icon)}</span>
            <h3>${meta.sectionTitle}</h3>
          </div>
          <div class="group-total"><span>合计</span><strong id="group-total-${type}">${formatMoney(subtotal)}</strong></div>
        </div>
        <p class="group-hint">${GROUP_HINTS[type]}</p>
        <div class="amount-rows">${rows}</div>
      </div>`;
    }).join('');

    const incomeRows = categoryAmountRowsHtml('income', ctx.incomeCategories, ctx.model.incomes) || '<p class="empty-category-note">还没有收入分类，请先到设置添加。</p>';
    const expenseRows = categoryAmountRowsHtml('expense', ctx.expenseCategories, ctx.model.expenses) || '<p class="empty-category-note">还没有支出分类，请先到设置添加。</p>';

    return topbar('月度记录', saveChip) + `<div class="view-stack">
      <div class="month-switcher">
        <a class="circle-button" href="#/month/${Store.previousMonth(ctx.ym)}" aria-label="上一个月">${icon('chevronLeft')}</a>
        <button class="month-picker-button" type="button" id="month-picker-button" aria-label="选择月份：${Store.monthLabel(ctx.ym)}">
          <span class="month-picker-main">${Store.monthLabel(ctx.ym)}</span>
          <span class="month-picker-sub">${icon('calendar')} 选择月份</span>
        </button>
        <a class="circle-button" href="#/month/${Store.addMonths(ctx.ym, 1)}" aria-label="下一个月">${icon('chevronRight')}</a>
      </div>

      <p class="page-hint">${icon('info')}<span>${monthHintText(ctx)}</span></p>

      <section class="form-section">
        <div class="section-heading">
          <h2>本月收入</h2>
          <span class="section-meta">按分类填写</span>
        </div>
        <div class="card form-card">
          <div class="amount-rows">${incomeRows}</div>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <h2>本月支出</h2>
          <span class="section-meta">按分类填写</span>
        </div>
        <div class="card form-card">
          <div class="amount-rows">${expenseRows}</div>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <h2>月末账户余额</h2>
          <span class="section-meta">自动计算合计</span>
        </div>
        <div class="card form-card account-form-card">${groupsHtml}</div>
        <div class="form-footer-link">
          <a class="text-link" href="#/settings">${icon('settings')} 管理账户</a>
        </div>
      </section>

      <section class="form-section" id="month-summary">${monthSummaryContentHtml(ctx.ym)}</section>
    </div>`;
  }

  function monthSummaryContentHtml(ym) {
    const ctx = monthCtx;
    if (!ctx) return '';
    const summary = Store.summarizeMonth(state, ctx.model);
    const previousKey = ctx.previousCalendarKey;
    const previousSummary = state.months[previousKey] ? Store.monthSummary(state, previousKey) : null;
    const pnl = previousSummary ? Store.computePnlBetween(previousSummary, summary) : { available: false, value: null, netWorthChange: null };

    const incomeText = formatMoney(summary.income);
    const expenseText = formatMoney(summary.expense);
    const surplusText = formatMoney(summary.surplus);
    const assetsText = formatMoney(summary.totalAssets);
    const debtText = formatMoney(summary.totalDebt);
    const netWorthText = formatMoney(summary.netWorth);
    const ratioText = Store.formatPercent(summary.investmentRatio, 1);
    const pnlText = pnl.available ? formatMoney(pnl.value, { showPlus: true }) : '—';
    const pnlClass = pnl.available ? (pnl.value >= 0 ? 'positive' : 'negative') : '';

    return `<div class="section-heading">
        <h2>本月小结</h2>
        <span class="section-meta">实时计算</span>
      </div>
      <div class="card summary-card">
        <div class="summary-primary">
          <div class="summary-item"><span>本月总收入</span><strong class="${sizeClass(incomeText, 12, 16)}">${incomeText}</strong></div>
          <div class="summary-item"><span>本月总支出</span><strong class="${sizeClass(expenseText, 12, 16)}">${expenseText}</strong></div>
          <div class="summary-item"><span>每月结余</span><strong class="${sizeClass(surplusText, 12, 16)}">${surplusText}</strong></div>
        </div>
        <div class="summary-secondary">
          <div class="summary-mini"><span>总资产</span><strong class="${sizeClass(assetsText, 13, 17)}">${assetsText}</strong></div>
          <div class="summary-mini"><span>总负债</span><strong class="${sizeClass(debtText, 13, 17)}">${debtText}</strong></div>
          <div class="summary-mini"><span>净资产</span><strong class="${sizeClass(netWorthText, 13, 17)}">${netWorthText}</strong></div>
          <div class="summary-mini"><span>投资资产占比</span><strong>${ratioText}</strong></div>
        </div>
        <div class="pnl-panel${pnl.available ? '' : ' is-unavailable'}">
          <div class="pnl-head">
            <div>
              <span class="pnl-label">本月投资盈亏</span>
              <small>不计入收支</small>
            </div>
            <strong class="${pnlClass}">${pnlText}</strong>
          </div>
          <p class="pnl-formula">${pnl.available
            ? `净资产变化 ${formatMoney(pnl.netWorthChange, { showPlus: true })} − 本月结余 ${formatMoney(summary.surplus, { showPlus: true })}`
            : `填写 ${Store.monthLabel(previousKey)} 的记录后，可单独查看投资市值变化。`}</p>
        </div>
        <p class="summary-note">${icon('info')} 结余来自收入减支出；转账、买基金不计支出，基金/证券市值变化也不计入收入。</p>
      </div>`;
  }

  function updateMonthComputed() {
    const ctx = monthCtx;
    if (!ctx) return;
    const summary = Store.summarizeMonth(state, ctx.model);
    const totals = { cash: summary.cash, investment: summary.investment, debt: summary.totalDebt };
    Object.keys(totals).forEach((type) => {
      const el = document.getElementById(`group-total-${type}`);
      if (el) el.textContent = formatMoney(totals[type]);
    });
    const summarySection = document.getElementById('month-summary');
    if (summarySection) summarySection.innerHTML = monthSummaryContentHtml(ctx.ym);
  }

  function fieldCurrentCents(input) {
    const ctx = monthCtx;
    if (!ctx) return 0;
    const field = input.dataset.field;
    if (field === 'income') {
      if (!input.dataset.category) return Number(ctx.model.income) || 0;
      return Number(ctx.model.incomes && ctx.model.incomes[input.dataset.category]) || 0;
    }
    if (field === 'expense') return Number(ctx.model.expenses && ctx.model.expenses[input.dataset.category]) || 0;
    if (field === 'balance') return Number(ctx.model.balances && ctx.model.balances[input.dataset.account]) || 0;
    return 0;
  }

  function setInputInvalid(input, invalid) {
    const wrap = input.closest('.money-input');
    if (wrap) wrap.classList.toggle('is-invalid', invalid);
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function applyMonthFieldChange(input, cents) {
    const ctx = monthCtx;
    if (!ctx) return false;
    const previous = fieldCurrentCents(input);
    if (previous === cents) return false;

    if (!ctx.exists) {
      const now = Store.nowISO();
      const record = {
        income: Number(ctx.model.income) || 0,
        incomes: { ...(ctx.model.incomes || {}) },
        expenses: { ...(ctx.model.expenses || {}) },
        balances: { ...(ctx.model.balances || {}) },
        investedPrincipal: { ...(ctx.model.investedPrincipal || {}) },
        createdAt: now,
        updatedAt: now,
      };
      state.months[ctx.ym] = record;
      ctx.model = record;
      ctx.exists = true;
    }
    ensureMonthCategoryMaps(ctx.model);
    if (!ctx.model.balances) ctx.model.balances = {};

    const field = input.dataset.field;
    if (field === 'income') {
      ctx.model.incomes[input.dataset.category] = cents;
      ctx.model.income = Store.sumCategoryValues(ctx.model.incomes);
    } else if (field === 'expense') {
      ctx.model.expenses[input.dataset.category] = cents;
    } else if (field === 'balance') {
      ctx.model.balances[input.dataset.account] = cents;
    }
    ctx.model.updatedAt = Store.nowISO();

    updateMonthComputed();
    scheduleMonthSave();
    return true;
  }

  function mountMonth(ctx) {
    monthCtx = ctx;
    const pickerButton = document.getElementById('month-picker-button');
    if (pickerButton) pickerButton.addEventListener('click', () => openMonthPicker(ctx.ym));

    main.querySelectorAll('.amount-input').forEach((input) => {
      input.addEventListener('focus', () => {
        setInputInvalid(input, false);
      });
      input.addEventListener('input', () => {
        const cents = Store.parseAmountToCents(input.value);
        if (cents === null) {
          setInputInvalid(input, true);
          return;
        }
        setInputInvalid(input, false);
        applyMonthFieldChange(input, cents);
      });
      input.addEventListener('blur', () => {
        const cents = Store.parseAmountToCents(input.value);
        if (cents === null) {
          input.value = Store.formatNumberInput(fieldCurrentCents(input));
          setInputInvalid(input, false);
          showToast('请输入有效的金额');
          return;
        }
        input.value = Store.formatNumberInput(cents);
        setInputInvalid(input, false);
        applyMonthFieldChange(input, cents);
        if (pendingSave) flushSave();
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          input.blur();
        }
      });
    });
  }

  function openMonthPicker(selectedYm) {
    if (pendingSave) flushSave();
    let pickerYear = Number(selectedYm.slice(0, 4));
    const recordedSet = new Set(Store.recordedMonths(state));
    const sheet = openSheet({
      title: '选择月份',
      body: '<div id="month-picker-body"></div>',
      footer: '<button type="button" class="btn btn-soft btn-block" data-picker-current>回到本月</button>',
    });
    const body = sheet.dialog.querySelector('#month-picker-body');
    const renderBody = () => {
      body.innerHTML = `<div class="picker-year">
          <button type="button" class="icon-button" data-picker-prev aria-label="上一年">${icon('chevronLeft')}</button>
          <strong>${pickerYear}年</strong>
          <button type="button" class="icon-button" data-picker-next aria-label="下一年">${icon('chevronRight')}</button>
        </div>
        <div class="month-grid">
          ${Array.from({ length: 12 }, (_, index) => {
            const month = index + 1;
            const ym = `${pickerYear}-${Store.pad2(month)}`;
            const isSelected = ym === selectedYm;
            const isRecorded = recordedSet.has(ym);
            return `<button type="button" class="month-option${isSelected ? ' is-selected' : ''}${isRecorded ? ' is-recorded' : ''}" data-pick-month="${ym}" aria-pressed="${isSelected}">
              <strong>${month}月</strong>
              <small>${isRecorded ? '已记录' : '未记录'}</small>
            </button>`;
          }).join('')}
        </div>`;
      body.querySelector('[data-picker-prev]').addEventListener('click', () => {
        pickerYear -= 1;
        renderBody();
      });
      body.querySelector('[data-picker-next]').addEventListener('click', () => {
        pickerYear += 1;
        renderBody();
      });
      body.querySelectorAll('[data-pick-month]').forEach((button) => {
        button.addEventListener('click', () => {
          sheet.close();
          if (button.dataset.pickMonth === selectedYm) return;
          go(`#/month/${button.dataset.pickMonth}`);
        });
      });
    };
    renderBody();
    sheet.dialog.querySelector('[data-picker-current]').addEventListener('click', () => {
      sheet.close();
      const current = Store.currentMonth();
      if (current === selectedYm) return;
      go(`#/month/${current}`);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Annual statistics                                                   */
  /* ------------------------------------------------------------------ */

  function renderStatsHtml(route) {
    const year = route.year;
    const annual = Store.annualSummary(state, year);
    const yearPrev = year - 1;
    const yearNext = year + 1;
    const prevControl = yearPrev >= 2000
      ? `<a class="circle-button" href="#/stats/${yearPrev}" aria-label="上一年">${icon('chevronLeft')}</a>`
      : `<span class="circle-button is-disabled" aria-hidden="true">${icon('chevronLeft')}</span>`;
    const nextControl = yearNext <= 2100
      ? `<a class="circle-button" href="#/stats/${yearNext}" aria-label="下一年">${icon('chevronRight')}</a>`
      : `<span class="circle-button is-disabled" aria-hidden="true">${icon('chevronRight')}</span>`;

    const yearSwitcher = `<div class="year-switcher">
      ${prevControl}
      <div class="year-label">
        <strong>${year}年</strong>
        <small>${annual.recordedCount ? `已记录 ${annual.recordedCount}/12 个月` : '暂无记录'}</small>
      </div>
      ${nextControl}
    </div>`;

    if (!annual.recordedCount) {
      return topbar('年度统计') + `<div class="view-stack">
        ${yearSwitcher}
        <section class="card empty-state">
          <div class="empty-illustration" aria-hidden="true">
            <span class="empty-bar b1"></span>
            <span class="empty-bar b2"></span>
            <span class="empty-bar b3"></span>
            <span class="empty-line"></span>
          </div>
          <h2>${year}年还没有记录</h2>
          <p>填写月度收支和账户余额后，这里会自动生成对比图、趋势图和净资产曲线。</p>
          <a class="btn btn-primary" href="#/month/${Store.currentMonth()}">${icon('plus')} 去填写月度记录</a>
        </section>
      </div>`;
    }

    const incomeText = formatMoney(annual.income);
    const expenseText = formatMoney(annual.expense);
    const surplusText = formatMoney(annual.surplus);
    const annualPnlText = annual.pnl == null ? '—' : formatMoney(annual.pnl, { showPlus: true });
    const annualPnlClass = annual.pnl == null ? '' : (annual.pnl >= 0 ? 'positive' : 'negative');

    const summary = `<section class="card annual-summary-card">
      <div class="annual-summary-grid">
        <div class="annual-stat"><span>全年总收入</span><strong class="${sizeClass(incomeText, 11, 15)}">${incomeText}</strong></div>
        <div class="annual-stat"><span>全年总支出</span><strong class="${sizeClass(expenseText, 11, 15)}">${expenseText}</strong></div>
        <div class="annual-stat annual-stat-main"><span>累计结余</span><strong class="${sizeClass(surplusText, 11, 15)}">${surplusText}</strong></div>
      </div>
      <div class="annual-pnl">
        <div>
          <span class="pnl-label">年度投资盈亏</span>
          <small>仅统计有上月记录的可比月份</small>
        </div>
        <strong class="${annualPnlClass}">${annualPnlText}</strong>
      </div>
    </section>
    <p class="chart-footnote">合计按本年度已记录的 ${annual.recordedCount} 个月统计；投资盈亏可计算 ${annual.pnlMonths} 个月。</p>`;

    const chartOptions = { privacy: privacyMode };
    const cashflow = Charts.cashflowChart(state, year, chartOptions);
    const surplusChart = Charts.surplusChart(state, year, chartOptions);
    const netWorthChart = Charts.netWorthChart(state, year, chartOptions);
    const allocation = Charts.allocationChart(state, year, chartOptions);

    const cashflowCard = `<section class="card chart-card">
      <div class="chart-head">
        <div>
          <h2>收入与支出对比</h2>
          <p>每月对比 · 单位：元</p>
        </div>
        <div class="chart-legend" aria-label="图例">
          <span><i class="legend-dot income"></i>收入</span>
          <span><i class="legend-dot expense"></i>支出</span>
        </div>
      </div>
      ${cashflow}
    </section>`;

    const surplusCard = `<section class="card chart-card">
      <div class="chart-head">
        <div>
          <h2>每月结余趋势</h2>
          <p>结余 = 收入 − 支出；缺失月份不连线</p>
        </div>
      </div>
      ${surplusChart}
    </section>`;

    const netWorthCard = `<section class="card chart-card">
      <div class="chart-head">
        <div>
          <h2>净资产变化</h2>
          <p>按已记录月份绘制 · 缺失月份不连线</p>
        </div>
      </div>
      ${netWorthChart}
    </section>`;

    const allocationCard = `<section class="card chart-card">
      <div class="chart-head">
        <div>
          <h2>资产结构</h2>
          <p>截至 ${Store.monthLabel(allocation.latestMonth)}</p>
        </div>
      </div>
      <div class="donut-layout">
        ${allocation.svg}
        <div class="allocation-legend">
          <div class="allocation-row">
            <i class="legend-dot cash"></i>
            <div class="allocation-text">
              <span>现金资产</span>
              <strong>${formatMoney(allocation.cash)}</strong>
              <small>${Store.formatPercent(allocation.cashRatio, 1)}</small>
            </div>
          </div>
          <div class="allocation-row">
            <i class="legend-dot investment"></i>
            <div class="allocation-text">
              <span>投资资产</span>
              <strong>${formatMoney(allocation.investment)}</strong>
              <small>${Store.formatPercent(allocation.investmentRatio, 1)}</small>
            </div>
          </div>
        </div>
      </div>
      <p class="chart-footnote">资产结构按 ${Store.monthLabel(allocation.latestMonth)} 的月末余额计算。</p>
    </section>`;

    return topbar('年度统计') + `<div class="view-stack">
      ${yearSwitcher}
      ${summary}
      ${cashflowCard}
      ${surplusCard}
      ${netWorthCard}
      ${allocationCard}
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* Settings & account management                                       */
  /* ------------------------------------------------------------------ */

  function swLabel() {
    if (swState === 'ready') return '离线缓存已启用';
    if (swState === 'unsupported') return '当前环境不支持离线缓存';
    if (swState === 'failed') return '离线缓存不可用';
    return '离线缓存准备中';
  }

  function swClass() {
    if (swState === 'ready') return 'ok';
    if (swState === 'unsupported' || swState === 'failed') return 'warn';
    return 'idle';
  }

  function accountRowHtml(account, archived) {
    return `<button type="button" class="account-row" data-account-id="${escapeHtml(account.id)}">
      <span class="account-row-name">${escapeHtml(account.name)}</span>
      ${archived ? '<span class="tiny-badge">已隐藏</span>' : ''}
      <span class="account-row-tail">${icon('chevronRight')}</span>
    </button>`;
  }

  function categoryRowHtml(kind, category) {
    const meta = Store.categoryIconMeta(category.icon, kind);
    return `<button type="button" class="account-row category-row" data-category-kind="${kind}" data-category-id="${escapeHtml(category.id)}">
      <span class="row-icon tone-${meta.tone}">${icon(meta.icon)}</span>
      <span class="account-row-name">${escapeHtml(category.name)}</span>
      <span class="account-row-tail">${icon('chevronRight')}</span>
    </button>`;
  }

  function categoryGroupHtml(kind, title, categories) {
    return `<div class="account-group">
      <div class="account-group-head">
        <div class="account-group-title">
          <span class="row-icon tone-${kind === 'income' ? 'green' : 'gold'}">${icon(kind === 'income' ? 'wallet' : 'card')}</span>
          <div>
            <h3>${title}</h3>
            <p>${kind === 'income' ? '工资、奖金和其他收入分类' : '餐饮、交通和其他支出分类'}</p>
          </div>
        </div>
        <button type="button" class="add-account-button" data-add-category="${kind}">${icon('plus')} 添加</button>
      </div>
      <div class="account-list">
        ${categories.length ? categories.map((category) => categoryRowHtml(kind, category)).join('') : '<p class="empty-inline">暂无分类</p>'}
      </div>
    </div>`;
  }

  function renderSettingsHtml() {
    const activeAccounts = Store.listAccounts(state);
    const archivedAccounts = Store.listAccounts(state, { includeArchived: true }).filter((account) => account.archivedAt);
    const incomeCategories = Store.listCategories(state, 'income');
    const expenseCategories = Store.listCategories(state, 'expense');
    const lastBackup = state.settings && state.settings.lastBackupAt;

    const groupsHtml = Store.ACCOUNT_TYPE_ORDER.map((type) => {
      const meta = Store.accountTypeMeta(type);
      const accounts = activeAccounts.filter((account) => account.type === type);
      return `<div class="account-group">
        <div class="account-group-head">
          <div class="account-group-title">
            <span class="row-icon tone-${meta.tone}">${icon(meta.icon)}</span>
            <div>
              <h3>${meta.sectionTitle}</h3>
              <p>${meta.description}</p>
            </div>
          </div>
          <button type="button" class="add-account-button" data-add-account="${type}">${icon('plus')} 添加</button>
        </div>
        <div class="account-list">
          ${accounts.length ? accounts.map((account) => accountRowHtml(account, false)).join('') : '<p class="empty-inline">暂无账户</p>'}
        </div>
      </div>`;
    }).join('');

    const archivedHtml = archivedAccounts.length
      ? `<details class="archived-box">
          <summary>
            <span class="archived-summary-label">已隐藏账户</span>
            <span class="count-badge">${archivedAccounts.length}</span>
            ${icon('chevronDown', 'details-chevron')}
          </summary>
          <div class="account-list archived-list">
            ${archivedAccounts.map((account) => accountRowHtml(account, true)).join('')}
          </div>
        </details>`
      : '';

    const storageWarning = (!storageOk || lastSaveError)
      ? `<div class="card warning-card" role="alert">
          <span class="warning-icon">${icon('info')}</span>
          <div>
            <strong>${lastSaveError ? '最近一次保存失败' : '当前浏览器无法写入本地存储'}</strong>
            <p>${lastSaveError ? `原因：${escapeHtml(saveErrorMessage())}。` : ''}关闭页面后未保存的修改可能会丢失。请检查隐私模式、站点存储权限或存储空间，并尽快导出备份。</p>
          </div>
        </div>`
      : '';

    const lastBackupText = lastBackup
      ? `上次备份：${Store.formatDateTime(lastBackup)}`
      : '尚未备份过，建议完成月度记录后导出一次。';

    return topbar('设置', `<span class="today-chip">${icon('lock')} 仅本机</span>`) + `<div class="view-stack settings-page">
      ${storageWarning}
      <section class="settings-section">
        <div class="section-heading">
          <h2>账户管理</h2>
          <span class="section-meta">${activeAccounts.length} 个使用中</span>
        </div>
        <div class="card accounts-card">
          ${groupsHtml}
          ${archivedHtml}
        </div>
        <p class="section-note">${icon('info')} 修改账户类型会按新类型重新汇总历史数据；已被历史记录使用的账户只能隐藏，不能彻底删除，以保护历史余额。</p>
      </section>

      <section class="settings-section" id="category-section">
        <div class="section-heading">
          <h2>分类管理</h2>
          <span class="section-meta">收入与支出分类</span>
        </div>
        <div class="card accounts-card">
          ${categoryGroupHtml('income', '收入分类', incomeCategories)}
          ${categoryGroupHtml('expense', '支出分类', expenseCategories)}
        </div>
        <p class="section-note">${icon('info')} 分类改名会影响后续新保存的记录；删除已使用的分类时，历史金额会迁移到所选分类。</p>
      </section>

      <section class="settings-section" id="data-section">
        <div class="section-heading">
          <h2>数据与备份</h2>
        </div>
        <div class="card data-card">
          <button type="button" class="setting-row" data-action="export-excel">
            <span class="row-icon tone-green">${icon('fileSpreadsheet')}</span>
            <span class="setting-text">
              <strong>导出 Excel</strong>
              <small>月度明细、年度汇总、账户余额与口径说明</small>
            </span>
            <span class="row-chevron">${icon('chevronRight')}</span>
          </button>
          <button type="button" class="setting-row" data-action="export-backup">
            <span class="row-icon tone-gold">${icon('download')}</span>
            <span class="setting-text">
              <strong>导出数据备份</strong>
              <small>完整备份为 JSON 文件，可用于换机或恢复</small>
            </span>
            <span class="row-chevron">${icon('chevronRight')}</span>
          </button>
          <button type="button" class="setting-row" data-action="restore-backup">
            <span class="row-icon tone-green">${icon('upload')}</span>
            <span class="setting-text">
              <strong>恢复数据备份</strong>
              <small>选择之前的 JSON 备份文件，先预览再确认</small>
            </span>
            <span class="row-chevron">${icon('chevronRight')}</span>
          </button>
        </div>
        <p class="backup-status">${icon('clock')} ${escapeHtml(lastBackupText)}</p>

        <div class="card local-card">
          <div class="local-head">
            <span class="row-icon tone-green">${icon('lock')}</span>
            <div>
              <strong>数据只保存在这台设备</strong>
              <p>无需账号，不上传云端，也不连接银行或支付平台。</p>
            </div>
          </div>
          <p class="local-note">清理 Safari 网站数据、删除主屏幕 App 或更换设备，都可能导致本机记录丢失。请定期导出 JSON 备份到“文件”或 iCloud；如果应用提示无法读取数据，请先用 JSON 备份恢复，不要清理网站数据。</p>
          <div class="status-row">
            <span class="status-chip ${storageOk ? 'ok' : 'warn'}"><i></i>${storageOk ? '本地存储正常' : '本地存储不可用'}</span>
            <span class="status-chip ${swClass()}" data-sw-status><i></i>${swLabel()}</span>
          </div>
        </div>
      </section>

      <footer class="app-footer">
        <p>小满账本 <span>v${APP_VERSION}</span></p>
        <p>不用记每一笔，月底 5 分钟刚刚好。</p>
      </footer>
    </div>`;
  }

  function updateSwStatusUI() {
    const chip = document.querySelector('[data-sw-status]');
    if (!chip) return;
    chip.className = `status-chip ${swClass()}`;
    chip.innerHTML = `<i></i>${swLabel()}`;
  }

  function openAccountSheet({ account, presetType }) {
    const isEdit = !!account;
    let selectedType = account ? account.type : (presetType || 'cash');
    const usage = isEdit ? Store.accountUsage(state, account.id) : { count: 0, months: [] };
    const isArchived = !!(account && account.archivedAt);

    const typeButtons = Store.ACCOUNT_TYPE_ORDER.map((type) => {
      const meta = Store.accountTypeMeta(type);
      return `<button type="button" class="type-option${type === selectedType ? ' is-selected' : ''}" data-type="${type}" aria-pressed="${type === selectedType}">
        <span class="type-icon tone-${meta.tone}">${icon(meta.icon)}</span>
        <span class="type-label">${meta.editorLabel}</span>
      </button>`;
    }).join('');

    const usageText = isArchived
      ? '这个账户已隐藏：不会出现在新的月度记录里，历史月份的余额仍保留。'
      : usage.count > 0
        ? `已用于 ${usage.count} 个月的余额记录。修改类型会按新类型重新汇总历史数据。`
        : '尚未在月度记录中使用。';

    let actionButtons = '';
    if (isEdit) {
      const actionParts = ['<p class="sheet-mini-title">账户操作</p>'];
      if (isArchived) {
        actionParts.push(`<button type="button" class="btn btn-soft btn-block" data-account-action="restore">${icon('refresh')} 恢复显示</button>`);
        if (usage.count === 0) {
          actionParts.push(`<button type="button" class="btn btn-danger-ghost btn-block" data-account-action="delete">${icon('trash')} 彻底删除</button>`);
        } else {
          actionParts.push('<p class="action-hint">已有历史记录，只能恢复显示，不能彻底删除。</p>');
        }
      } else {
        actionParts.push(`<button type="button" class="btn btn-soft btn-block" data-account-action="archive">${icon('archive')} 隐藏账户</button>`);
        if (usage.count === 0) {
          actionParts.push(`<button type="button" class="btn btn-danger-ghost btn-block" data-account-action="delete">${icon('trash')} 删除账户</button>`);
        } else {
          actionParts.push('<p class="action-hint">已有历史记录，可隐藏但不能彻底删除，以保护历史余额。</p>');
        }
      }
      actionButtons = actionParts.join('');
    }

    const sheet = openSheet({
      title: isEdit ? '编辑账户' : '添加账户',
      body: `<form id="account-form" novalidate>
        <div class="field-group">
          <label class="field-label" for="account-name-input">账户名称</label>
          <input class="text-input" id="account-name-input" name="accountName" type="text" maxlength="24" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="例如：日常账户" value="${escapeHtml(account ? account.name : '')}">
          <p class="field-error" id="account-name-error" role="alert"></p>
        </div>
        <fieldset class="type-field">
          <legend class="field-label">账户类型</legend>
          <div class="type-picker" role="group" aria-label="账户类型">${typeButtons}</div>
          <p class="type-hint" id="account-type-hint">${TYPE_HINTS[selectedType]}</p>
        </fieldset>
        <p class="usage-note">${usageText}</p>
        <div class="sheet-actions">
          <button type="submit" class="btn btn-primary btn-block">${isEdit ? '保存修改' : '添加账户'}</button>
        </div>
      </form>
      ${isEdit ? `<div class="sheet-divider"></div><div class="account-actions">${actionButtons}</div>` : ''}`,
    });

    const dialog = sheet.dialog;
    const form = dialog.querySelector('#account-form');
    const nameInput = dialog.querySelector('#account-name-input');
    const nameError = dialog.querySelector('#account-name-error');
    const typeHint = dialog.querySelector('#account-type-hint');

    if (!isEdit) {
      setTimeout(() => {
        if (dialog.open) nameInput.focus();
      }, 120);
    }

    const setSelectedType = (type) => {
      selectedType = type;
      dialog.querySelectorAll('.type-option').forEach((button) => {
        const active = button.dataset.type === type;
        button.classList.toggle('is-selected', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      typeHint.textContent = TYPE_HINTS[type];
    };
    dialog.querySelectorAll('.type-option').forEach((button) => {
      button.addEventListener('click', () => setSelectedType(button.dataset.type));
    });

    const showNameError = (message) => {
      nameError.textContent = message;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
    };
    nameInput.addEventListener('input', () => {
      if (nameError.textContent) {
        nameError.textContent = '';
        nameInput.removeAttribute('aria-invalid');
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();
      if (!name) {
        showNameError('请输入账户名称');
        return;
      }
      if (name.length > 24) {
        showNameError('账户名称不能超过 24 个字符');
        return;
      }
      if ((!isEdit || !isArchived) && Store.activeAccountNameExists(state, name, isEdit ? account.id : null)) {
        showNameError('已有一个使用中的同名账户，请换一个名称');
        return;
      }

      const snapshot = Store.clone(state);
      try {
        if (isEdit) {
          Store.updateAccount(state, account.id, { name, type: selectedType });
        } else {
          Store.createAccount(state, { name, type: selectedType }, new Date());
        }
      } catch (err) {
        state = snapshot;
        const message = (err && err.message) || '保存账户失败';
        if (/名称/.test(message)) showNameError(message);
        else showToast(message);
        return;
      }

      if (!persistState()) {
        state = snapshot;
        sheet.close();
        closeAllDialogs();
        renderApp({ scrollTop: false });
        showToast(`保存失败：${saveErrorMessage()}`);
        return;
      }
      sheet.close();
      closeAllDialogs();
      renderApp({ scrollTop: false });
      showToast(isEdit ? '账户已保存' : '账户已添加');
    });

    dialog.querySelectorAll('[data-account-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.accountAction;
        if (action === 'restore') {
          const snapshot = Store.clone(state);
          try {
            Store.setAccountArchived(state, account.id, false);
          } catch (err) {
            state = snapshot;
            openNotice({ title: '无法恢复显示', message: (err && err.message) || '恢复账户失败' });
            return;
          }
          if (!persistState()) {
            state = snapshot;
            sheet.close();
            closeAllDialogs();
            renderApp({ scrollTop: false });
            showToast(`保存失败：${saveErrorMessage()}`);
            return;
          }
          sheet.close();
          closeAllDialogs();
          renderApp({ scrollTop: false });
          showToast('账户已恢复显示');
          return;
        }

        if (action === 'archive') {
          openConfirm({
            title: '隐藏账户？',
            messageHtml: `<p>「${escapeHtml(account.name)}」将不再出现在新的月度记录里。</p><p>历史月份中的余额会保留，之后仍可在“已隐藏账户”中恢复显示。</p>`,
            confirmLabel: '隐藏',
            cancelLabel: '取消',
            onConfirm: () => {
              const snapshot = Store.clone(state);
              try {
                Store.setAccountArchived(state, account.id, true);
              } catch (err) {
                state = snapshot;
                openNotice({ title: '无法隐藏账户', message: (err && err.message) || '隐藏账户失败' });
                return;
              }
              if (!persistState()) {
                state = snapshot;
                sheet.close();
                closeAllDialogs();
                renderApp({ scrollTop: false });
                showToast(`保存失败：${saveErrorMessage()}`);
                return;
              }
              sheet.close();
              closeAllDialogs();
              renderApp({ scrollTop: false });
              showToast('账户已隐藏');
            },
          });
          return;
        }

        if (action === 'delete') {
          openConfirm({
            title: '删除账户？',
            messageHtml: `<p>「${escapeHtml(account.name)}」尚未在任何月度记录中使用，删除后无法恢复。</p>`,
            confirmLabel: '删除',
            cancelLabel: '取消',
            tone: 'danger',
            onConfirm: () => {
              const snapshot = Store.clone(state);
              try {
                Store.deleteAccount(state, account.id);
              } catch (err) {
                state = snapshot;
                openNotice({ title: '无法删除账户', message: (err && err.message) || '删除账户失败' });
                return;
              }
              if (!persistState()) {
                state = snapshot;
                sheet.close();
                closeAllDialogs();
                renderApp({ scrollTop: false });
                showToast(`保存失败：${saveErrorMessage()}`);
                return;
              }
              sheet.close();
              closeAllDialogs();
              renderApp({ scrollTop: false });
              showToast('账户已删除');
            },
          });
        }
      });
    });
  }

  function openCategorySheet({ kind, category }) {
    const isEdit = !!category;
    const kindLabel = kind === 'income' ? '收入' : '支出';
    const categories = Store.listCategories(state, kind);
    const otherCount = categories.filter((item) => !category || item.id !== category.id).length;
    const usage = isEdit ? Store.categoryUsage(state, kind, category.id) : { count: 0, months: [] };
    const canDelete = isEdit && otherCount > 0;
    const deleteArea = isEdit
      ? `<div class="sheet-divider"></div><div class="account-actions">
          <p class="sheet-mini-title">分类操作</p>
          <button type="button" class="btn btn-danger-ghost btn-block" data-category-action="delete"${canDelete ? '' : ' disabled'}>${icon('trash')} 删除分类</button>
          ${usage.count > 0 ? `<p class="action-hint">已有 ${usage.count} 个月的记录使用这个分类；删除时需要先选择迁移到哪个分类。</p>` : ''}
          ${otherCount === 0 ? `<p class="action-hint">至少需要保留一个${kindLabel}分类。</p>` : ''}
        </div>`
      : '';

    const sheet = openSheet({
      title: isEdit ? `编辑${kindLabel}分类` : `添加${kindLabel}分类`,
      body: `<form id="category-form" novalidate>
        <div class="field-group">
          <label class="field-label" for="category-name-input">分类名称</label>
          <input class="text-input" id="category-name-input" name="categoryName" type="text" maxlength="24" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="例如：${kind === 'income' ? '奖金' : '餐饮'}" value="${escapeHtml(category ? category.name : '')}">
          <p class="field-error" id="category-name-error" role="alert"></p>
        </div>
        <p class="usage-note">${isEdit ? `已有 ${usage.count} 个月的记录使用这个分类。改名后所有历史记录会显示新名称。` : '新分类会使用默认图标，并出现在月度记录中。'}</p>
        <div class="sheet-actions">
          <button type="submit" class="btn btn-primary btn-block">${isEdit ? '保存修改' : '添加分类'}</button>
        </div>
      </form>${deleteArea}`,
    });

    const dialog = sheet.dialog;
    const form = dialog.querySelector('#category-form');
    const nameInput = dialog.querySelector('#category-name-input');
    const nameError = dialog.querySelector('#category-name-error');

    if (!isEdit) {
      setTimeout(() => {
        if (dialog.open) nameInput.focus();
      }, 120);
    }

    const showNameError = (message) => {
      nameError.textContent = message;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
    };
    nameInput.addEventListener('input', () => {
      if (nameError.textContent) {
        nameError.textContent = '';
        nameInput.removeAttribute('aria-invalid');
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();
      const snapshot = Store.clone(state);
      try {
        if (isEdit) Store.updateCategory(state, kind, category.id, { name, icon: category.icon });
        else Store.createCategory(state, kind, { name });
      } catch (err) {
        state = snapshot;
        showNameError((err && err.message) || '保存分类失败');
        return;
      }
      if (!persistState()) {
        state = snapshot;
        sheet.close();
        closeAllDialogs();
        renderApp({ scrollTop: false });
        showToast(`保存失败：${saveErrorMessage()}`);
        return;
      }
      sheet.close();
      closeAllDialogs();
      renderApp({ scrollTop: false });
      showToast(isEdit ? '分类已保存' : '分类已添加');
    });

    const deleteButton = dialog.querySelector('[data-category-action="delete"]');
    if (deleteButton) {
      deleteButton.addEventListener('click', () => {
        if (!Store.listCategories(state, kind).some((item) => item.id === category.id)) {
          sheet.close();
          showToast('分类不存在或已删除');
          return;
        }
        const others = Store.listCategories(state, kind).filter((item) => item.id !== category.id);
        const freshUsage = Store.categoryUsage(state, kind, category.id);
        if (!others.length) {
          openNotice({ title: '无法删除分类', message: `至少需要保留一个${kindLabel}分类。` });
          return;
        }
        sheet.close();
        if (freshUsage.count > 0) {
          openCategoryMigrationSheet(kind, category, others, freshUsage);
        } else {
          openConfirm({
            title: '删除分类？',
            messageHtml: `<p>「${escapeHtml(category.name)}」尚未在任何月度记录中使用，删除后无法恢复。</p>`,
            confirmLabel: '删除',
            cancelLabel: '取消',
            tone: 'danger',
            onConfirm: () => deleteCategoryAndPersist(kind, category, null),
          });
        }
      });
    }
  }

  function deleteCategoryAndPersist(kind, category, targetId) {
    const snapshot = Store.clone(state);
    try {
      Store.deleteCategory(state, kind, category.id, targetId);
    } catch (err) {
      state = snapshot;
      openNotice({ title: '无法删除分类', message: (err && err.message) || '删除分类失败' });
      return;
    }
    if (!persistState()) {
      state = snapshot;
      closeAllDialogs();
      renderApp({ scrollTop: false });
      showToast(`保存失败：${saveErrorMessage()}`);
      return;
    }
    closeAllDialogs();
    renderApp({ scrollTop: false });
    showToast(targetId ? '分类已删除，历史金额已迁移' : '分类已删除');
  }

  function openCategoryMigrationSheet(kind, category, others, usage) {
    const kindLabel = kind === 'income' ? '收入' : '支出';
    const sheet = openSheet({
      title: `迁移并删除${kindLabel}分类？`,
      body: `<p class="confirm-text">「${escapeHtml(category.name)}」已在 ${usage.count} 个月的记录中使用。请选择一个接收历史金额的${kindLabel}分类：</p>
        <div class="field-group">
          <label class="field-label" for="category-target-select">迁移到</label>
          <select class="text-input" id="category-target-select">
            ${others.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('')}
          </select>
        </div>
        <p class="confirm-warning">删除后，这些月份的分类金额会合并到所选分类；${kind === 'income' ? '总收入和结余' : '总支出和结余'}不会改变。此操作无法撤销，建议先导出数据备份。</p>`,
      footer: `<div class="confirm-actions">
        <button type="button" class="btn btn-soft" data-role="cancel">取消</button>
        <button type="button" class="btn btn-danger" data-role="confirm">迁移并删除</button>
      </div>`,
    });
    const dialog = sheet.dialog;
    const cancelButton = dialog.querySelector('[data-role="cancel"]');
    const confirmButton = dialog.querySelector('[data-role="confirm"]');
    const select = dialog.querySelector('#category-target-select');
    if (cancelButton) cancelButton.addEventListener('click', () => sheet.close());
    if (confirmButton) {
      confirmButton.addEventListener('click', () => {
        const targetId = select ? select.value : '';
        if (!targetId) {
          showToast('请选择迁移目标分类');
          return;
        }
        sheet.close();
        deleteCategoryAndPersist(kind, category, targetId);
      });
    }
  }

  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function handleExportExcel() {
    try {
      const now = new Date();
      const bytes = Export.buildExportWorkbook(state, now);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      downloadBlob(blob, Export.exportFileName(now));
      showToast('Excel 文件已生成，请在下载中查看');
    } catch (err) {
      console.error('Excel 导出失败', err);
      openNotice({ title: '导出失败', message: '生成 Excel 时出现问题，请稍后再试。' });
    }
  }

  function handleExportBackup() {
    try {
      const now = new Date();
      const json = Store.serializeBackup(state, now);
      const fileName = `小满账本_备份_${Store.timestampForFile(now)}.json`;
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      downloadBlob(blob, fileName);
      const previousBackupAt = state.settings.lastBackupAt;
      state.settings.lastBackupAt = now.toISOString();
      const saved = persistState();
      if (!saved) state.settings.lastBackupAt = previousBackupAt;
      renderApp({ scrollTop: false });
      if (saved) showToast('备份文件已生成，请在下载中妥善保存');
      else showToast(`备份文件已生成，但无法记录备份时间：${saveErrorMessage()}`);
    } catch (err) {
      console.error('备份导出失败', err);
      openNotice({ title: '备份失败', message: '生成备份文件时出现问题，请稍后再试。' });
    }
  }

  function openRestoreConfirm(parsed) {
    const meta = parsed.meta;
    const recovering = !!loadError;
    const currentMonths = recovering ? 0 : Store.recordedMonths(state).length;
    const exportedAt = meta.exportedAt ? Store.formatDateTime(meta.exportedAt) : '未知';
    const range = meta.firstMonth
      ? (meta.firstMonth === meta.lastMonth ? Store.monthLabel(meta.firstMonth) : `${Store.monthLabel(meta.firstMonth)} 至 ${Store.monthLabel(meta.lastMonth)}`)
      : '暂无月度记录';
    const archivedCount = meta.archivedCount || 0;
    const categorySummary = meta.incomeCategoryCount != null
      ? `<div><span>分类</span><strong>${meta.incomeCategoryCount} 个收入，${meta.expenseCategoryCount} 个支出</strong></div>`
      : '';
    const replaceHtml = recovering
      ? '<p>恢复会替换这台设备上原有的账本数据（当前数据无法读取）。</p><p class="confirm-warning">如果这不是你确认要恢复的备份，请先取消。</p>'
      : `<p>恢复会替换这台设备上的全部数据（当前有 ${currentMonths} 条月度记录）。</p>${currentMonths > 0 ? '<p class="confirm-warning">如需保留当前数据，请先取消并导出备份。</p>' : ''}`;

    openConfirm({
      title: recovering ? '用备份恢复账本？' : '恢复这个备份？',
      messageHtml: `<div class="restore-meta">
          <div><span>备份导出时间</span><strong>${escapeHtml(exportedAt)}</strong></div>
          <div><span>月度记录</span><strong>${meta.monthCount} 条</strong><small>${escapeHtml(range)}</small></div>
          <div><span>账户</span><strong>${meta.accountCount} 个使用中${archivedCount ? `，${archivedCount} 个已隐藏` : ''}</strong></div>
          ${categorySummary}
        </div>
        ${replaceHtml}`,
      confirmLabel: '替换并恢复',
      cancelLabel: '取消',
      onConfirm: () => {
        cancelPendingSave();
        const snapshot = Store.clone(state);
        const previousLoadError = loadError;
        const restored = parsed.state;
        if (!restored.settings) restored.settings = {};
        restored.settings.lastBackupAt = Store.nowISO();
        state = restored;
        loadError = null;
        if (!persistState()) {
          state = snapshot;
          loadError = previousLoadError;
          renderApp({ scrollTop: false });
          showToast(`恢复失败：${saveErrorMessage()}`);
          return;
        }
        monthCtx = null;
        showToast('已从备份恢复数据');
        go('#/home');
      },
    });
  }

  async function handleRestoreFile() {
    const file = restoreFileInput.files && restoreFileInput.files[0];
    restoreFileInput.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      openNotice({ title: '文件太大', message: '这个文件超过了 20 MB，看起来不像小满账本的备份。' });
      return;
    }
    let text;
    try {
      text = await readFileText(file);
    } catch (err) {
      console.error('读取备份文件失败', err);
      openNotice({ title: '读取失败', message: '无法读取这个文件，请确认它在“文件”中可以正常打开。' });
      return;
    }
    const parsed = Store.parseBackup(text);
    if (!parsed.ok) {
      openNotice({ title: '无法恢复这个文件', message: parsed.error || '备份文件无法读取。' });
      return;
    }
    openRestoreConfirm(parsed);
  }

  function mountSettings() {
    main.querySelectorAll('[data-add-account]').forEach((button) => {
      button.addEventListener('click', () => openAccountSheet({ presetType: button.dataset.addAccount }));
    });
    main.querySelectorAll('[data-account-id]').forEach((button) => {
      button.addEventListener('click', () => {
        const account = Store.findAccount(state, button.dataset.accountId);
        if (account) openAccountSheet({ account });
      });
    });
    main.querySelectorAll('[data-add-category]').forEach((button) => {
      button.addEventListener('click', () => openCategorySheet({ kind: button.dataset.addCategory }));
    });
    main.querySelectorAll('[data-category-kind][data-category-id]').forEach((button) => {
      button.addEventListener('click', () => {
        const kind = button.dataset.categoryKind;
        const category = Store.listCategories(state, kind).find((item) => item.id === button.dataset.categoryId);
        if (category) openCategorySheet({ kind, category });
      });
    });
    main.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'export-excel') handleExportExcel();
        else if (action === 'export-backup') handleExportBackup();
        else if (action === 'restore-backup') {
          if (pendingSave) flushSave();
          restoreFileInput.click();
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Recovery screen                                                     */
  /* ------------------------------------------------------------------ */

  function renderRecoveryHtml() {
    return `${topbar('数据安全', `<span class="today-chip">${icon('shield')} 只读保护</span>`)}
      <div class="view-stack recovery-page">
        <section class="card recovery-card" role="alert">
          <span class="recovery-icon">${icon('info')}</span>
          <div>
            <h2>暂时无法读取本地账本</h2>
            <p class="recovery-reason">${escapeHtml(loadErrorMessage())}</p>
          </div>
        </section>
        <section class="card recovery-guide">
          <h3>原有数据没有被自动清空</h3>
          <p>应用没有创建或保存空账本，也没有覆盖这台设备上原有的本地数据。请先不要清理浏览器网站数据，也不要删除主屏幕 App。</p>
          <h3>用 JSON 备份恢复</h3>
          <ol>
            <li>准备之前从“设置 → 导出数据备份”保存的 <code>.json</code> 备份文件。</li>
            <li>点击“选择 JSON 备份并恢复”，确认备份的导出时间和记录数量后再恢复。</li>
            <li>恢复会替换这台设备上原有的账本；恢复成功后请立刻再导出一份新的备份。</li>
          </ol>
          <div class="recovery-actions">
            <button type="button" class="btn btn-primary btn-block" data-recovery-action="restore">${icon('upload')} 选择 JSON 备份并恢复</button>
            <button type="button" class="btn btn-soft btn-block" data-recovery-action="retry">${icon('refresh')} 重新读取本地账本</button>
          </div>
          <p class="recovery-note">如果暂时没有备份，请先不要清理浏览器数据；可以检查是否处于无痕模式或当前站点存储被禁用，然后再点“重新读取本地账本”。</p>
        </section>
        <p class="recovery-foot">备份文件通常在“文件”或 iCloud 中，文件名以“小满账本_备份_”开头。</p>
      </div>`;
  }

  function mountRecovery() {
    const restoreButton = main.querySelector('[data-recovery-action="restore"]');
    if (restoreButton) restoreButton.addEventListener('click', () => {
      if (restoreFileInput) restoreFileInput.click();
    });
    const retryButton = main.querySelector('[data-recovery-action="retry"]');
    if (retryButton) retryButton.addEventListener('click', retryLoadState);
  }

  function retryLoadState() {
    try {
      const loaded = Store.loadStateWithMeta();
      state = loaded.state;
      migratedFrom = loaded.migratedFrom;
      loadError = null;
      storageOk = Store.storageAvailable();
      lastSaveError = null;
      saveErrorToastShown = false;
      cancelPendingSave();
      renderApp({ scrollTop: false });
      showToast('已重新读取本地账本');
    } catch (err) {
      loadError = err;
      console.error('重新读取本地账本失败', err);
      renderApp({ scrollTop: false });
      showToast(`仍无法读取本地账本：${loadErrorMessage()}`);
    }
  }

  /* ------------------------------------------------------------------ */
  /* App shell                                                           */
  /* ------------------------------------------------------------------ */

  function renderApp(options) {
    const opts = options || {};
    closeAllDialogs();

    if (loadError) {
      currentRoute = { name: 'recovery' };
      monthCtx = null;
      tabbar.innerHTML = '';
      tabbar.hidden = true;
      main.innerHTML = renderRecoveryHtml();
      mountRecovery();
      updateDocumentTitle(currentRoute);
      main.classList.remove('page-enter');
      void main.offsetWidth;
      main.classList.add('page-enter');
      if (opts.scrollTop !== false) window.scrollTo(0, 0);
      return;
    }

    tabbar.hidden = false;
    const route = parseRoute();
    currentRoute = route;

    if (route.name === 'month') {
      const ctx = buildMonthContext(route.ym);
      monthCtx = ctx;
      main.innerHTML = renderMonthHtml(ctx);
      mountMonth(ctx);
    } else {
      monthCtx = null;
      if (route.name === 'stats') {
        main.innerHTML = renderStatsHtml(route);
      } else if (route.name === 'settings') {
        main.innerHTML = renderSettingsHtml();
        mountSettings();
      } else {
        main.innerHTML = renderDashboardHtml();
        mountDashboard();
      }
    }

    renderTabbar(route);
    updateDocumentTitle(route);
    main.classList.remove('page-enter');
    void main.offsetWidth;
    main.classList.add('page-enter');
    syncSaveFailureAlert();

    if (pendingScrollTarget) {
      const target = document.getElementById(pendingScrollTarget);
      pendingScrollTarget = null;
      if (target) {
        requestAnimationFrame(() => target.scrollIntoView({ behavior: opts.scrollTop === false ? 'auto' : 'smooth', block: 'start' }));
        return;
      }
    }
    if (opts.scrollTop !== false) window.scrollTo(0, 0);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') {
      swState = 'unsupported';
      updateSwStatusUI();
      return;
    }
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        const markReady = () => {
          swState = 'ready';
          updateSwStatusUI();
        };
        if (registration.active) markReady();
        navigator.serviceWorker.ready.then(markReady).catch(() => {});
        navigator.serviceWorker.addEventListener('controllerchange', markReady);
        const worker = registration.installing || registration.waiting;
        if (worker) {
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated') markReady();
          });
        }
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'activated') markReady();
          });
        });
      })
      .catch((err) => {
        console.warn('Service Worker 注册失败', err);
        swState = 'failed';
        updateSwStatusUI();
      });
  }

  function init() {
    window.addEventListener('hashchange', () => {
      flushSave();
      renderApp({ scrollTop: true });
    });
    window.addEventListener('pagehide', () => {
      if (pendingSave) flushSave();
    });
    window.addEventListener('beforeunload', () => {
      if (pendingSave) flushSave();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && pendingSave) flushSave();
    });
    if (restoreFileInput) restoreFileInput.addEventListener('change', handleRestoreFile);
    main.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-privacy-toggle]');
      if (!toggle) return;
      event.preventDefault();
      togglePrivacyMode();
    });

    applyPrivacyState();
    renderApp({ scrollTop: false });
    if (!loadError && !storageOk) {
      setTimeout(() => showToast('无法写入本地存储，数据可能无法保存'), 350);
    }
    registerServiceWorker();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
