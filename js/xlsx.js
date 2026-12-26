/*!
 * 小满账本 · 轻量 XLSX 生成器
 * Builds a standards-compliant .xlsx (Office Open XML) entirely in the browser.
 * Uses ZIP "stored" entries because a personal ledger stays small; no dependencies.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.XiaomanXLSX = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const encoder = new TextEncoder();
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  const STYLES = { general: 0, header: 1, money: 2, text: 3, boldMoney: 4, percent: 5, boldText: 6 };

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escapeXml(value) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colName(index) {
    let n = index + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function sanitizeSheetName(name, index, used) {
    let base = String(name || `Sheet${index + 1}`)
      .replace(/[\\/?*\[\]:]/g, ' ')
      .replace(/^'+|'+$/g, '')
      .trim()
      .slice(0, 31) || `Sheet${index + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate.toLocaleLowerCase())) {
      const tag = ` (${suffix})`;
      candidate = `${base.slice(0, 31 - tag.length)}${tag}`;
      suffix += 1;
    }
    used.add(candidate.toLocaleLowerCase());
    return candidate;
  }

  function normalizeCell(raw, rowIndex, colIndex) {
    const isHeader = rowIndex === 0;
    const ref = `${colName(colIndex)}${rowIndex + 1}`;
    let value = raw;
    let type = null;
    let style = null;

    if (raw && typeof raw === 'object' && !Array.isArray(raw) && Object.prototype.hasOwnProperty.call(raw, 'v')) {
      value = raw.v;
      type = raw.t || null;
      style = typeof raw.s === 'number' ? raw.s : null;
    }

    if (value == null || value === '') return '';
    if (type == null) {
      if (isHeader) type = 's';
      else if (typeof value === 'number' && Number.isFinite(value)) type = 'n';
      else type = 's';
    }
    if (style == null) {
      if (isHeader) style = STYLES.header;
      else if (type === 'n') style = STYLES.money;
      else style = STYLES.text;
    }

    if (type === 'n') {
      const num = Number(value);
      if (!Number.isFinite(num)) return '';
      return `<c r="${ref}" s="${style}"><v>${num}</v></c>`;
    }
    if (type === 'b') {
      return `<c r="${ref}" s="${style}" t="b"><v>${value ? 1 : 0}</v></c>`;
    }
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
  }

  function worksheetXml(sheet) {
    const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
    const maxCols = rows.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0);
    const lastRow = Math.max(rows.length, 1);
    const lastCol = Math.max(maxCols, 1);
    const dimension = `A1:${colName(lastCol - 1)}${lastRow}`;

    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    xml += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    xml += `<dimension ref="${dimension}"/>`;
    xml += '<sheetViews><sheetView workbookViewId="0">';
    if (sheet.freeze !== false && rows.length > 1) {
      xml += '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>';
      xml += '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>';
    }
    xml += '</sheetView></sheetViews>';
    xml += '<sheetFormatPr defaultRowHeight="22"/>';

    if (Array.isArray(sheet.colWidths) && sheet.colWidths.length) {
      xml += '<cols>';
      sheet.colWidths.forEach((width, index) => {
        const w = Number(width);
        if (Number.isFinite(w) && w > 0) {
          xml += `<col min="${index + 1}" max="${index + 1}" width="${w}" customWidth="1"/>`;
        }
      });
      xml += '</cols>';
    }

    xml += '<sheetData>';
    rows.forEach((row, rowIndex) => {
      const cells = Array.isArray(row) ? row : [];
      if (!cells.length) return;
      const height = rowIndex === 0 ? ' ht="30" customHeight="1"' : '';
      xml += `<row r="${rowIndex + 1}"${height}>`;
      cells.forEach((cell, colIndex) => {
        xml += normalizeCell(cell, rowIndex, colIndex);
      });
      xml += '</row>';
    });
    xml += '</sheetData>';

    if (sheet.autoFilter !== false && rows.length > 1 && maxCols > 0) {
      xml += `<autoFilter ref="A1:${colName(maxCols - 1)}${lastRow}"/>`;
    }
    xml += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>';
    xml += '</worksheet>';
    return xml;
  }

  function workbookXml(sheetNames) {
    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    xml += '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    xml += '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>';
    xml += '<sheets>';
    sheetNames.forEach((name, index) => {
      xml += `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`;
    });
    xml += '</sheets><calcPr calcId="191029"/></workbook>';
    return xml;
  }

  function workbookRelsXml(sheetCount) {
    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    xml += '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    for (let i = 0; i < sheetCount; i++) {
      xml += `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`;
    }
    xml += `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
    xml += '</Relationships>';
    return xml;
  }

  function contentTypesXml(sheetCount) {
    let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    xml += '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">';
    xml += '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>';
    xml += '<Default Extension="xml" ContentType="application/xml"/>';
    xml += '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>';
    xml += '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    for (let i = 0; i < sheetCount; i++) {
      xml += `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
    }
    xml += '</Types>';
    return xml;
  }

  function rootRelsXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>'
    );
  }

  function stylesXml() {
    const border =
      '<border><left style="thin"><color rgb="FFE4DED1"/></left><right style="thin"><color rgb="FFE4DED1"/></right>' +
      '<top style="thin"><color rgb="FFE4DED1"/></top><bottom style="thin"><color rgb="FFE4DED1"/></bottom><diagonal/></border>';
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts>' +
      '<fonts count="3">' +
      '<font><sz val="11"/><color rgb="FF23352E"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FF17322B"/><name val="Calibri"/><family val="2"/></font>' +
      '</fonts>' +
      '<fills count="4">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF174C3C"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFF4EFE4"/><bgColor indexed="64"/></patternFill></fill>' +
      '</fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + border + '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="7">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
      '<xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
      '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
      '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '<dxfs count="0"/>' +
      '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
      '</styleSheet>'
    );
  }

  function dosDateTime(date) {
    const d = date || new Date();
    const year = Math.max(1980, d.getFullYear());
    const dosTime = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((Math.floor(d.getSeconds() / 2)) & 0x1f);
    const dosDate = (((year - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
    return { dosTime, dosDate };
  }

  function concatBytes(chunks) {
    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  function buildZip(files, date) {
    const { dosTime, dosDate } = dosDateTime(date);
    const chunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const data = file.data instanceof Uint8Array ? file.data : encoder.encode(String(file.data));
      const crc = crc32(data);
      const flags = 0x0800; // UTF-8 file names

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, flags, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, data);

      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, flags, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centralChunks.push(central);

      offset += local.length + data.length;
    }

    const centralDirectory = concatBytes(centralChunks);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralDirectory.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return concatBytes([...chunks, centralDirectory, end]);
  }

  function buildWorkbook(sheets, options) {
    if (!Array.isArray(sheets) || !sheets.length) throw new Error('Workbook requires at least one sheet');
    const opts = options || {};
    const usedNames = new Set();
    const normalized = sheets.map((sheet, index) => ({
      name: sanitizeSheetName(sheet.name, index, usedNames),
      rows: Array.isArray(sheet.rows) ? sheet.rows : [],
      colWidths: sheet.colWidths || [],
      freeze: sheet.freeze,
      autoFilter: sheet.autoFilter,
    }));

    const files = [];
    files.push({ name: '[Content_Types].xml', data: contentTypesXml(normalized.length) });
    files.push({ name: '_rels/.rels', data: rootRelsXml() });
    files.push({ name: 'xl/workbook.xml', data: workbookXml(normalized.map((sheet) => sheet.name)) });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml(normalized.length) });
    files.push({ name: 'xl/styles.xml', data: stylesXml() });
    normalized.forEach((sheet, index) => {
      files.push({ name: `xl/worksheets/sheet${index + 1}.xml`, data: worksheetXml(sheet) });
    });

    return buildZip(files, opts.date);
  }

  return {
    STYLES,
    buildWorkbook,
    buildZip,
    escapeXml,
    colName,
  };
});
