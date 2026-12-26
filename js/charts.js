/*!
 * 小满账本 · 年度统计图表（纯 SVG）
 * Depends on XiaomanStore.
 */
(function (root, factory) {
  const store = root.XiaomanStore || (typeof require === 'function' ? require('./store.js') : null);
  const api = factory(store);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.XiaomanCharts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Store) {
  'use strict';

  const W = 340;
  const PALETTE = {
    ink: '#173329',
    muted: '#7C8880',
    grid: '#EAE4D8',
    zero: '#C9C2B3',
    surface: '#FFFDF8',
    income: '#2E7D60',
    expense: '#D6A264',
    surplus: '#2E7D60',
    surplusNeg: '#C86C56',
    netWorth: '#B58B47',
    cash: '#2E7D60',
    investment: '#D2A24C',
    emptyRing: '#EEE9DE',
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function sum(values) {
    return values.reduce((total, value) => total + (Number(value) || 0), 0);
  }

  function niceStep(rough) {
    if (!Number.isFinite(rough) || rough <= 0) return 1;
    const exponent = Math.floor(Math.log10(rough));
    const base = Math.pow(10, exponent);
    const fraction = rough / base;
    let nice;
    if (fraction <= 1) nice = 1;
    else if (fraction <= 2) nice = 2;
    else if (fraction <= 2.5) nice = 2.5;
    else if (fraction <= 5) nice = 5;
    else nice = 10;
    return nice * base;
  }

  function makeScale(minValue, maxValue, tickCount) {
    let min = Number.isFinite(minValue) ? minValue : 0;
    let max = Number.isFinite(maxValue) ? maxValue : 1;
    if (min === max) {
      if (min === 0) max = 100;
      else {
        const pad = Math.abs(min) * 0.1 || 100;
        min -= pad;
        max += pad;
      }
    }
    const step = niceStep((max - min) / (tickCount || 4));
    const niceMin = Math.floor(min / step) * step;
    const niceMax = Math.ceil(max / step) * step;
    const finalMax = niceMax === niceMin ? niceMin + step : niceMax;
    const ticks = [];
    const count = Math.max(1, Math.round((finalMax - niceMin) / step));
    for (let i = 0; i <= count; i++) ticks.push(niceMin + i * step);
    return { min: niceMin, max: finalMax, step, ticks };
  }

  function monthKeys(year) {
    const keys = [];
    for (let month = 1; month <= 12; month++) keys.push(`${year}-${Store.pad2(month)}`);
    return keys;
  }

  function roundedTopBar(x, y, width, height, radius) {
    if (height <= 0 || width <= 0) return '';
    const r = Math.min(radius, width / 2, height);
    return (
      `M${x.toFixed(2)} ${(y + height).toFixed(2)} ` +
      `L${x.toFixed(2)} ${(y + r).toFixed(2)} ` +
      `Q${x.toFixed(2)} ${y.toFixed(2)} ${(x + r).toFixed(2)} ${y.toFixed(2)} ` +
      `L${(x + width - r).toFixed(2)} ${y.toFixed(2)} ` +
      `Q${(x + width).toFixed(2)} ${y.toFixed(2)} ${(x + width).toFixed(2)} ${(y + r).toFixed(2)} ` +
      `L${(x + width).toFixed(2)} ${(y + height).toFixed(2)} Z`
    );
  }

  function hiddenAmount() {
    return '••••';
  }

  function frame(height, scale, options) {
    const opts = options || {};
    const plotTop = opts.plotTop == null ? 14 : opts.plotTop;
    const plotBottom = opts.plotBottom == null ? 26 : opts.plotBottom;
    const left = opts.left == null ? 44 : opts.left;
    const right = opts.right == null ? 6 : opts.right;
    const plotW = W - left - right;
    const plotH = height - plotTop - plotBottom;
    const x = (index) => left + (index + 0.5) * (plotW / 12);
    const y = (value) => plotTop + ((scale.max - value) / (scale.max - scale.min)) * plotH;
    const formatTick = opts.tickFormatter || ((value) => Store.formatCompact(value));

    let parts = '';
    for (const tick of scale.ticks) {
      const yy = y(tick);
      const isZero = Math.abs(tick) < 1e-6;
      parts += `<line x1="${left}" y1="${yy.toFixed(2)}" x2="${W - right}" y2="${yy.toFixed(2)}" stroke="${isZero ? PALETTE.zero : PALETTE.grid}" stroke-width="${isZero ? 1.1 : 1}"${isZero ? ' stroke-dasharray="3 4"' : ''}/>`;
      parts += `<text x="${left - 8}" y="${(yy + 3.6).toFixed(2)}" text-anchor="end" class="chart-tick">${escapeHtml(formatTick(tick))}</text>`;
    }
    for (let month = 0; month < 12; month++) {
      parts += `<text x="${x(month).toFixed(2)}" y="${height - 8}" text-anchor="middle" class="chart-tick chart-x">${month + 1}月</text>`;
    }
    return { parts, x, y, plotLeft: left, plotRight: W - right, plotTop, plotBottom, plotW, plotH, width: W, height };
  }

  function wrapSvg(height, label, body, defs) {
    return (
      `<svg class="chart-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${escapeHtml(label)}" preserveAspectRatio="xMidYMid meet">` +
      (defs || '') +
      body +
      '</svg>'
    );
  }

  function cashflowChart(state, year, options) {
    const privacy = !!(options && options.privacy);
    const keys = monthKeys(year);
    const rows = keys.map((ym) => {
      const month = state.months[ym];
      if (!month) return { ym, recorded: false, income: 0, expense: 0 };
      const summary = Store.monthSummary(state, ym);
      return { ym, recorded: true, income: summary.income, expense: summary.expense };
    });
    const visible = rows.filter((row) => row.recorded);
    if (!visible.length) return '';

    const max = Math.max(0, ...rows.map((row) => Math.max(row.income, row.expense)));
    const scale = makeScale(0, max, 4);
    const f = frame(212, scale, {
      plotTop: 14,
      plotBottom: 26,
      tickFormatter: privacy ? hiddenAmount : null,
    });
    const slot = f.plotW / 12;
    const inner = Math.min(slot * 0.72, 22);
    const gap = 2.5;
    const barW = Math.max(4, (inner - gap) / 2);
    const baseline = f.y(0);

    let bars = '';
    rows.forEach((row, index) => {
      const cx = f.x(index);
      const incomeX = cx - gap / 2 - barW;
      const expenseX = cx + gap / 2;
      const incomeHeight = row.income > 0 ? Math.max(1.2, baseline - f.y(row.income)) : 0;
      const expenseHeight = row.expense > 0 ? Math.max(1.2, baseline - f.y(row.expense)) : 0;
      let innerSvg = '';
      if (incomeHeight > 0) {
        innerSvg += `<path d="${roundedTopBar(incomeX, baseline - incomeHeight, barW, incomeHeight, 3.2)}" fill="${PALETTE.income}"/>`;
      }
      if (expenseHeight > 0) {
        innerSvg += `<path d="${roundedTopBar(expenseX, baseline - expenseHeight, barW, expenseHeight, 3.2)}" fill="${PALETTE.expense}"/>`;
      }
      if (row.recorded) {
        const detail = privacy
          ? `${Store.monthLabel(row.ym)}：金额已隐藏`
          : `${Store.monthLabel(row.ym)}：收入 ${Store.formatMoney(row.income)}，支出 ${Store.formatMoney(row.expense)}`;
        bars += `<g><title>${escapeHtml(detail)}</title>${innerSvg}</g>`;
      }
    });

    const label = privacy ? `${year} 年每月收入与支出对比（隐私模式，金额已隐藏）` : `${year} 年每月收入与支出对比`;
    return wrapSvg(f.height, label, f.parts + bars);
  }

  function computeDomain(values, includeZero, padRatio) {
    const present = values.filter((v) => v != null);
    if (!present.length) return null;
    let min = Math.min(...present);
    let max = Math.max(...present);
    if (includeZero) {
      min = Math.min(0, min);
      max = Math.max(0, max);
      if (min === 0 && max === 0) return { min: 0, max: 100 };
      if (min === 0) return { min: 0, max: max * (1 + padRatio) };
      if (max === 0) return { min: min * (1 + padRatio), max: 0 };
      return { min: min * (1 + padRatio), max: max * (1 + padRatio) };
    }
    if (min === max) {
      const pad = Math.abs(min) * padRatio || 100;
      return { min: min - pad, max: max + pad };
    }
    const pad = (max - min) * padRatio;
    return { min: min - pad, max: max + pad };
  }

  function lineChart(state, year, options) {
    const opts = options || {};
    const privacy = !!opts.privacy;
    const keys = monthKeys(year);
    const values = keys.map((ym) => {
      if (!state.months[ym]) return null;
      const summary = Store.monthSummary(state, ym);
      if (!summary) return null;
      return opts.getValue(summary, ym);
    });
    const present = values.filter((v) => v != null);
    if (!present.length) return '';

    const domain = computeDomain(values, !!opts.includeZero, 0.14);
    if (!domain) return '';
    const scale = makeScale(domain.min, domain.max, 4);
    const f = frame(opts.height || 204, scale, {
      plotTop: 16,
      plotBottom: 26,
      tickFormatter: privacy ? hiddenAmount : null,
    });
    const baseline = f.y(0);

    let body = f.parts;
    if (opts.includeZero && scale.min <= 0 && scale.max >= 0) {
      body += `<line x1="${f.plotLeft}" y1="${baseline.toFixed(2)}" x2="${f.plotRight}" y2="${baseline.toFixed(2)}" stroke="${PALETTE.zero}" stroke-width="1.1" stroke-dasharray="3 4"/>`;
    }

    const runs = [];
    let current = [];
    for (let i = 0; i < 12; i++) {
      if (values[i] == null) {
        if (current.length) runs.push(current);
        current = [];
      } else {
        current.push(i);
      }
    }
    if (current.length) runs.push(current);

    const gradientId = opts.gradientId || 'line-area';
    const color = opts.color || PALETTE.surplus;
    const defs =
      `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${color}" stop-opacity="0.20"/>` +
      `<stop offset="1" stop-color="${color}" stop-opacity="0"/>` +
      '</linearGradient></defs>';

    const bottom = f.plotTop + f.plotH;
    for (const run of runs) {
      if (run.length < 2) continue;
      const points = run.map((i) => `${f.x(i).toFixed(2)} ${f.y(values[i]).toFixed(2)}`);
      const linePath = `M${points.join(' L')}`;
      const areaPath = `${linePath} L${f.x(run[run.length - 1]).toFixed(2)} ${bottom.toFixed(2)} L${f.x(run[0]).toFixed(2)} ${bottom.toFixed(2)} Z`;
      body += `<path d="${areaPath}" fill="url(#${gradientId})"/>`;
      body += `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    for (let i = 0; i < 12; i++) {
      if (values[i] == null) continue;
      const pointColor = opts.pointColor ? opts.pointColor(values[i]) : color;
      const detail = privacy
        ? `${Store.monthLabel(keys[i])}：金额已隐藏`
        : `${Store.monthLabel(keys[i])}：${opts.formatValue ? opts.formatValue(values[i]) : Store.formatMoney(values[i])}`;
      body += `<g><title>${escapeHtml(detail)}</title><circle cx="${f.x(i).toFixed(2)}" cy="${f.y(values[i]).toFixed(2)}" r="3.8" fill="${pointColor}" stroke="${PALETTE.surface}" stroke-width="1.7"/></g>`;
    }

    return wrapSvg(f.height, opts.label || `${year} 年趋势图`, body, defs);
  }

  function surplusChart(state, year, options) {
    const privacy = !!(options && options.privacy);
    return lineChart(state, year, {
      includeZero: true,
      privacy,
      color: PALETTE.surplus,
      gradientId: 'area-surplus',
      height: 204,
      label: privacy ? `${year} 年每月结余趋势（隐私模式，金额已隐藏）` : `${year} 年每月结余趋势`,
      getValue: (summary) => summary.surplus,
      pointColor: (value) => (value < 0 ? PALETTE.surplusNeg : PALETTE.surplus),
    });
  }

  function netWorthChart(state, year, options) {
    const privacy = !!(options && options.privacy);
    return lineChart(state, year, {
      includeZero: false,
      privacy,
      color: PALETTE.netWorth,
      gradientId: 'area-networth',
      height: 204,
      label: privacy ? `${year} 年净资产变化（隐私模式，金额已隐藏）` : `${year} 年净资产变化`,
      getValue: (summary) => summary.netWorth,
    });
  }

  function polar(cx, cy, radius, angleDeg) {
    const angle = ((angleDeg - 90) * Math.PI) / 180;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  }

  function arcPath(cx, cy, radius, startDeg, endDeg) {
    const [sx, sy] = polar(cx, cy, radius, startDeg);
    const [ex, ey] = polar(cx, cy, radius, endDeg);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }

  function allocationChart(state, year, options) {
    const privacy = !!(options && options.privacy);
    const months = Store.yearRecordedMonths(state, year);
    const latestMonth = months.length ? months[months.length - 1] : null;
    if (!latestMonth) return { svg: '', latestMonth: null, cash: 0, investment: 0, totalAssets: 0, cashRatio: 0, investmentRatio: 0 };
    const summary = Store.monthSummary(state, latestMonth);
    const cash = summary.cash;
    const investment = summary.investment;
    const totalAssets = summary.totalAssets;
    const cashRatio = totalAssets > 0 ? cash / totalAssets : 0;
    const investmentRatio = totalAssets > 0 ? investment / totalAssets : 0;

    const size = 180;
    const cx = 90;
    const cy = 90;
    const radius = 57;
    const stroke = 21;
    const baseRing = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${PALETTE.emptyRing}" stroke-width="${stroke}"/>`;
    let slices = '';
    if (totalAssets > 0) {
      const cashAngle = cashRatio * 360;
      if (cashRatio <= 0.0005) {
        slices += `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${PALETTE.investment}" stroke-width="${stroke}"/>`;
      } else if (cashRatio >= 0.9995) {
        slices += `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${PALETTE.cash}" stroke-width="${stroke}"/>`;
      } else {
        slices += `<path d="${arcPath(cx, cy, radius, 0, cashAngle)}" fill="none" stroke="${PALETTE.cash}" stroke-width="${stroke}" stroke-linecap="butt"/>`;
        slices += `<path d="${arcPath(cx, cy, radius, cashAngle, 360)}" fill="none" stroke="${PALETTE.investment}" stroke-width="${stroke}" stroke-linecap="butt"/>`;
      }
    }
    const centerValue = privacy ? '已隐藏' : (totalAssets > 0 ? Store.formatCompact(totalAssets, { symbol: true }) : '—');
    const label = privacy
      ? `${Store.monthLabel(latestMonth)} 资产结构（隐私模式，金额与占比已隐藏）`
      : `${Store.monthLabel(latestMonth)} 资产结构：现金资产 ${Store.formatPercent(cashRatio, 1)}，投资资产 ${Store.formatPercent(investmentRatio, 1)}`;
    const svg =
      `<svg class="donut-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(label)}">` +
      baseRing +
      slices +
      `<text x="${cx}" y="80" text-anchor="middle" class="donut-label">总资产</text>` +
      `<text x="${cx}" y="106" text-anchor="middle" class="donut-value">${escapeHtml(centerValue)}</text>` +
      '</svg>';

    return { svg, latestMonth, cash, investment, totalAssets, cashRatio, investmentRatio };
  }

  return {
    PALETTE,
    cashflowChart,
    surplusChart,
    netWorthChart,
    allocationChart,
  };
});
