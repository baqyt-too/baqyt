/* ===== UI көмекшілері ===== */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.from((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function safeUrl(u) { u = String(u || '').trim(); return /^(https?:|#|assets\/|mailto:|tel:|f_)/i.test(u) ? u : ''; }

/* Қарапайым белгілеу: ## тақырып, - тізім, 1. нөмірлі, **қалың**, [мәтін](url), ![сурет](src) */
function md(src) {
  var lines = String(src || '').split(/\r?\n/), out = [], list = null, para = [];
  function inline(t) {
    t = esc(t);
    t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (m, a, s) { s = safeUrl(s); return s ? '<img ' + (/^f_/.test(s) ? 'data-file="' + s + '"' : 'src="' + s + '"') + ' alt="' + a + '" loading="lazy">' : ''; });
    t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (m, a, h) { h = safeUrl(h.replace(/&amp;/g, '&')); if (!h) return a; var ext = /^https?:/.test(h); return '<a href="' + esc(h) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + a + (ext ? ' ↗' : '') + '</a>'; });
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    return t;
  }
  function flushP() { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } }
  function flushL() { if (list) { out.push('<' + list.t + '>' + list.items.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</' + list.t + '>'); list = null; } }
  lines.forEach(function (ln) {
    var m;
    if (/^##\s+/.test(ln)) { flushP(); flushL(); out.push('<h2>' + inline(ln.replace(/^##\s+/, '')) + '</h2>'); }
    else if ((m = ln.match(/^\s*[-•]\s+(.*)/))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); }
    else if ((m = ln.match(/^\s*\d+[.)]\s+(.*)/))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); }
    else if (!ln.trim()) { flushP(); flushL(); }
    else if (/^!\[/.test(ln.trim())) { flushP(); flushL(); out.push(inline(ln.trim())); }
    else { flushL(); para.push(ln); }
  });
  flushP(); flushL();
  return out.join('');
}
function plain(s) { return String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#*]/g, '').replace(/\s+/g, ' ').trim(); }
function cut(s, n) { s = plain(s); return s.length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s; }

/* --- Күн форматы --- */
function parseISO(s) { var p = String(s || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
function fmtDate(s) { if (!s) return ''; var d = s.length > 10 ? new Date(s) : parseISO(s); return LANG === 'ru' ? d.getDate() + ' ' + D.monthsGen.ru[d.getMonth()] + ' ' + d.getFullYear() + ' г.' : d.getFullYear() + ' ж. ' + d.getDate() + ' ' + D.monthsGen.kk[d.getMonth()]; }
function fmtDT(s) { if (!s) return ''; var d = new Date(s); return fmtDate(todayISO(d)) + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function dowIdx(d) { return (d.getDay() + 6) % 7; }
function weekStart(d) { d = new Date(d); d.setDate(d.getDate() - dowIdx(d)); return d; }

/* --- Хабарлама, модаль --- */
function toast(msg, kind) {
  var t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(function () { t.remove(); }, 4200);
}
function modal(html, opts) {
  opts = opts || {};
  var root = $('#modal-root'), bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true"><button class="close" aria-label="Close">✕</button>' + html + '</div>';
  root.appendChild(bg);
  function close() { bg.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
  $('.close', bg).onclick = close; document.addEventListener('keydown', onKey);
  var f = $('input,select,textarea,button:not(.close)', bg); if (f) setTimeout(function () { f.focus(); }, 50);
  hydrate(bg);
  return { el: $('.modal', bg), close: close };
}
function confirmBox(text) { return window.confirm(text); }

/* --- Файлдарды суретке айналдыру (IndexedDB сілтемелері) --- */
function hydrate(root) {
  $$('[data-file]', root || document).forEach(function (el) {
    var ref = el.getAttribute('data-file'); el.removeAttribute('data-file');
    Files.url(ref).then(function (u) {
      if (!u) return;
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'SOURCE') el.src = u;
      else if (el.tagName === 'A') el.href = u;
      else el.style.backgroundImage = 'url("' + u + '")';
    });
  });
}
function imgTag(ref, alt, cls) {
  if (!ref) return '';
  return /^f_/.test(ref) ? '<img data-file="' + esc(ref) + '" alt="' + esc(alt || '') + '" class="' + (cls || '') + '" loading="lazy">' : '<img src="' + esc(safeUrl(ref)) + '" alt="' + esc(alt || '') + '" class="' + (cls || '') + '" loading="lazy">';
}

/* --- Суретті сығып, IndexedDB-ға сақтау --- */
function compressImage(file, max, q) {
  max = max || 1600; q = q || 0.82;
  return new Promise(function (res) {
    if (!/^image\/(jpeg|png|webp)/.test(file.type)) return res(file);
    var img = new Image(), u = URL.createObjectURL(file);
    img.onload = function () {
      var s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(function (b) { res(b || file); }, 'image/jpeg', q);
    };
    img.onerror = function () { res(file); }; img.src = u;
  });
}
var ALLOWED = /\.(jpe?g|png|webp|gif|pdf|docx?|xlsx?|pptx?|mp4|webm|txt)$/i;
function saveUpload(file, isImage) {
  if (!ALLOWED.test(file.name)) { toast(L('Бұл файл түріне рұқсат жоқ', 'Этот тип файла не разрешён') + ': ' + file.name, 'err'); return Promise.reject(new Error(L('Файл жүктелмеді', 'Файл не загружен'))); }
  if (file.size > 25 * 1024 * 1024) { toast(L('Файл 25 МБ-тан аспауы керек', 'Файл не должен превышать 25 МБ'), 'err'); return Promise.resolve(null); }
  var p = isImage && /^image\//.test(file.type) ? compressImage(file) : Promise.resolve(file);
  return p.then(function (b) { return Files.put(b, file.name); });
}
function downloadFile(ref, name) {
  if (!/^f_/.test(ref)) { const url = safeUrl(ref); if (url) window.open(url, '_blank', 'noopener'); return; }
  Files.get(ref).then(function (r) { if (!r) return toast(L('Файл табылмады', 'Файл не найден'), 'err'); downloadBlob(r.blob, name || r.name); }).catch(showError);
}
function downloadBlob(blob, name) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* --- Экспорт: Excel (SpreadsheetML), Word (.doc), PDF (басып шығару) --- */
async function exportExcel(filename, sheets) {
  const book = XLSX.utils.book_new();
  sheets.forEach(function (sheet) {
    const ws = XLSX.utils.aoa_to_sheet([sheet.head].concat(sheet.rows));
    ws['!cols'] = sheet.head.map(function (heading, index) {
      const width = Math.max(String(heading).length, ...sheet.rows.slice(0,100).map(row => String(row[index] || '').length));
      return { wch: Math.max(12, Math.min(52, width + 2)) };
    });
    XLSX.utils.book_append_sheet(book, ws, String(sheet.name).slice(0,31));
  });
  XLSX.writeFile(book, filename + '.xlsx');
  DB.audit('export','report',filename + '.xlsx');
  await DB.save();
}
function htmlTable(head, rows) {
  return '<table border="1" cellspacing="0" cellpadding="5"><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
}
async function printDoc(title, bodyHtml) {
  var w = window.open('', '_blank');
  if (!w) { toast(L('Қалқымалы терезеге рұқсат беріңіз', 'Разрешите всплывающие окна'), 'err'); return; }
  var org = tr(DB.data.settings.name);
  w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:18px 0 6px}.org{color:#555;margin-bottom:16px}table{border-collapse:collapse;width:100%;font-size:12px;margin-bottom:14px}th,td{border:1px solid #999;padding:5px;text-align:left;vertical-align:top}th{background:#eef6fb}.foot{margin-top:30px;font-size:11px;color:#666}@media print{button{display:none}}</style></head><body><button onclick="print()" style="float:right;padding:8px 14px">🖨 PDF / ' + (LANG === 'ru' ? 'Печать' : 'Басып шығару') + '</button><div class="org">' + esc(org) + ' · ' + esc(tr(DB.data.settings.address)) + '</div><h1>' + esc(title) + '</h1>' + bodyHtml + '<div class="foot">' + esc(L('Құрылған күні', 'Дата формирования')) + ': ' + esc(fmtDT(new Date().toISOString())) + '</div></body></html>');
  w.document.close(); setTimeout(function () { try { w.print(); } catch (e) { } }, 400);
  DB.audit('export', 'report', title + ' (PDF)'); await DB.save();
}
function exportWord(filename, title, bodyHtml) {
  var h = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body style="font-family:Times New Roman;font-size:14pt"><p>' + esc(tr(DB.data.settings.name)) + '</p><h2>' + esc(title) + '</h2>' + bodyHtml + '</body></html>';
  downloadBlob(new Blob(['﻿' + h], { type: 'application/msword' }), filename + '.doc');
}

/* --- Формалар --- */
function mlField(name, label, val, opts) {
  opts = opts || {}; val = val || {};
  var tag = function (lng) {
    var v = esc(typeof val === 'string' ? (lng === 'kk' ? val : '') : (val[lng] || ''));
    return opts.area ? '<textarea name="' + name + '.' + lng + '" rows="' + (opts.rows || 5) + '"' + (opts.req && lng === 'kk' ? ' required' : '') + '>' + v + '</textarea>'
      : '<input name="' + name + '.' + lng + '" value="' + v + '"' + (opts.req && lng === 'kk' ? ' required' : '') + '>';
  };
  return '<div class="ml-fields field"><div><label data-l="ҚАЗ" class="' + (opts.req ? 'req' : '') + '">' + esc(label) + '</label>' + tag('kk') + '</div><div><label data-l="РУС">' + esc(label) + '</label>' + tag('ru') + '</div>' + (opts.hint ? '<div class="hint" style="grid-column:1/-1">' + opts.hint + '</div>' : '') + '</div>';
}
function fld(name, label, val, opts) {
  opts = opts || {}; var type = opts.type || 'text', v = val == null ? '' : val, r = opts.req ? ' required' : '', inner;
  if (type === 'textarea') inner = '<textarea name="' + name + '" rows="' + (opts.rows || 4) + '"' + r + (opts.max ? ' maxlength="' + opts.max + '"' : '') + '>' + esc(v) + '</textarea>';
  else if (type === 'select') inner = '<select name="' + name + '"' + r + '>' + opts.options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  else if (type === 'checkbox') return '<div class="field"><label class="check"><input type="checkbox" name="' + name + '"' + (v ? ' checked' : '') + r + '> <span>' + label + '</span></label></div>';
  else inner = '<input type="' + type + '" name="' + name + '" value="' + esc(v) + '"' + r + (opts.ph ? ' placeholder="' + esc(opts.ph) + '"' : '') + (opts.attrs || '') + '>';
  return '<div class="field"><label class="' + (opts.req ? 'req' : '') + '">' + esc(label) + '</label>' + inner + (opts.hint ? '<div class="hint">' + opts.hint + '</div>' : '') + '</div>';
}
function readForm(form) {
  var o = {};
  $$('input,select,textarea', form).forEach(function (el) {
    if (!el.name || el.type === 'file' || el.name.endsWith('_keep')) return;
    var v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number' && v !== '') v = +v;
    var p = el.name.split('.'), cur = o;
    for (var i = 0; i < p.length - 1; i++) { cur[p[i]] = cur[p[i]] || {}; cur = cur[p[i]]; }
    cur[p[p.length - 1]] = typeof v === 'string' ? v.trim() : v;
  });
  return o;
}
function validPhone(p) { return /^[+\d][\d\s()-]{9,17}$/.test(String(p || '').trim()); }
function validEmail(e) { return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

/* --- Lightbox --- */
function lightbox(items, idx) {
  var lb = document.createElement('div'); lb.className = 'lightbox';
  function show() {
    var it = items[idx], media;
    if (it.type === 'video') {
      var yt = (it.src.match(/(?:youtu\.be\/|v=)([\w-]{11})/) || [])[1];
      media = yt ? '<iframe src="https://www.youtube.com/embed/' + yt + '" allowfullscreen></iframe>' : '<video controls autoplay ' + (/^f_/.test(it.src) ? 'data-file="' + esc(it.src) + '"' : 'src="' + esc(safeUrl(it.src)) + '"') + '></video>';
    } else media = imgTag(it.src, it.cap || '', 'keep');
    lb.innerHTML = '<button class="x" aria-label="Close">✕</button>' + (items.length > 1 ? '<button class="pv" aria-label="Prev">‹</button><button class="nx" aria-label="Next">›</button>' : '') + media + '<div class="cap">' + esc(it.cap || '') + ' · ' + (idx + 1) + '/' + items.length + '</div>';
    hydrate(lb);
    $('.x', lb).onclick = close;
    if (items.length > 1) { $('.pv', lb).onclick = function () { idx = (idx - 1 + items.length) % items.length; show(); }; $('.nx', lb).onclick = function () { idx = (idx + 1) % items.length; show(); }; }
  }
  function close() { lb.remove(); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight' && items.length > 1) $('.nx', lb).click(); if (e.key === 'ArrowLeft' && items.length > 1) $('.pv', lb).click(); }
  lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
  document.addEventListener('keydown', key); document.body.appendChild(lb); show();
}

/* --- Анимация: көрінгенде пайда болу --- */
var revealObs = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); } }); }, { threshold: .08 }) : null;
function reveal(root) { $$('.reveal', root).forEach(function (el) { if (revealObs) revealObs.observe(el); else el.classList.add('in'); }); }

function emptyBox(text, icon) { return '<div class="empty"><span class="ico">' + (icon || '🗂️') + '</span>' + esc(text) + '</div>'; }
function statusBadge(s) { var c = { new: 'yellow', review: 'orange', answered: 'green', closed: 'gray', rejected: 'red' }[s] || 'gray'; return '<span class="badge ' + c + '">' + esc(dict('reqStatus', s)) + '</span>'; }
function qs() {
  const result = Object.create(null);
  const query = location.hash.split('?')[1] || '';
  new URLSearchParams(query).forEach((value,key) => {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(key)) return;
    if (key === 'q') result.q = value.slice(0,500);
    else if (/^[\p{L}\p{N}_-]{0,140}$/u.test(value)) result[key] = value;
  });
  return result;
}
