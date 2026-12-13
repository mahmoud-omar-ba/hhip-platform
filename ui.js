/* ui.js — small rendering helpers: formatting, cards, tables, pills, charts, sheet, toast. */
var UI = (function () {

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(n) {
    n = Math.round(Number(n) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function money(n) { return 'EGP ' + num(n); }
  function pct(n) { return (Math.round(Number(n) * 10) / 10) + '%'; }
  function shortMoney(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return 'EGP ' + (Math.round(n / 100000) / 10) + 'M';
    if (n >= 1000) return 'EGP ' + (Math.round(n / 100) / 10) + 'k';
    return 'EGP ' + num(n);
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dt(iso) {
    if (!iso) return '—';
    var d = String(iso).slice(0, 10).split('-');
    if (d.length < 3) return iso;
    return Number(d[2]) + ' ' + MON[Number(d[1]) - 1] + ' ' + d[0];
  }
  function dtTime(ts) {
    if (!ts) return '—';
    var date = String(ts).slice(0, 10);
    var time = String(ts).slice(11, 16);
    return dt(date) + (time ? ', ' + time : '');
  }
  function monthLabel(m) {
    if (!m) return '—';
    var p = m.split('-');
    return MON[Number(p[1]) - 1] + ' ' + p[0];
  }
  function ago(iso) {
    var days = Rules.daysBetween(String(iso).slice(0, 10), Rules.today());
    if (days <= 0) return T('c.today');
    if (days === 1) return 'yesterday';
    if (days < 30) return days + ' ' + T('c.days') + ' ago';
    var months = Math.round(days / 30);
    return months + (months === 1 ? ' month ago' : ' months ago');
  }

  function pill(text, tone, nodot) {
    return '<span class="pill ' + (tone ? 'p-' + tone : 'p-neutral') + (nodot ? ' nodot' : '') + '">' + esc(text) + '</span>';
  }
  function claimPill(status) { return pill(T('cs.' + status), Rules.claimStatusTone(status)); }
  function paPill(status) { return pill(T('pas.' + status), Rules.preauthTone(status)); }
  function patientPill(status) { return pill(T('ps.' + status), Rules.patientTone(status)); }
  function settlePill(status) { return pill(T('ss.' + status), status === 'Paid' ? 'ok' : 'info'); }

  function banner(kind, text, icon) {
    var mark = icon === false ? '' : '<span class="bi">' + (kind === 'ok' ? '✓' : kind === 'bad' ? '!' : kind === 'warn' ? '!' : 'i') + '</span>';
    return '<div class="banner b-' + kind + '">' + mark + '<div>' + text + '</div></div>';
  }

  function kpi(label, value, sub, opts) {
    opts = opts || {};
    return '<div class="card kpi">' +
      '<span class="k-label">' + esc(label) + '</span>' +
      '<span class="k-val' + (opts.small ? ' sm' : '') + '">' + value + '</span>' +
      (sub ? '<span class="k-sub">' + sub + '</span>' : '') +
      '</div>';
  }

  function card(title, body, opts) {
    opts = opts || {};
    return '<section class="card' + (opts.flat ? ' flat' : '') + '">' +
      (title ? '<div class="card-h"><h3>' + esc(title) + '</h3>' + (opts.hint ? '<span class="hint">' + opts.hint + '</span>' : '') + '</div>' : '') +
      body + '</section>';
  }

  function pagehead(title, sub, right) {
    return '<div class="pagehead"><div><h1>' + esc(title) + '</h1>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      (right ? '<div class="row tight">' + right + '</div>' : '') + '</div>';
  }

  function table(cols, rows) {
    var head = '<tr>' + cols.map(function (c) {
      return '<th' + (c.num ? ' class="num"' : '') + '>' + esc(c.label) + '</th>';
    }).join('') + '</tr>';
    var body = rows.map(function (r) {
      var attrs = r.click ? ' class="click" data-act="' + r.click + '" data-id="' + esc(r.id || '') + '"' : '';
      return '<tr' + attrs + '>' + r.cells.map(function (cell, i) {
        return '<td data-l="' + esc(cols[i].label) + '"' + (cols[i].num ? ' class="num"' : '') + '>' + cell + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="tbl-wrap"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  function empty(title, sub) {
    return '<div class="empty"><b>' + esc(title) + '</b>' + (sub ? esc(sub) : '') + '</div>';
  }

  /* ---- charts ---- */
  function stackBars(series, opts) {
    opts = opts || {};
    var w = 340, h = opts.height || 148, padB = 20, padT = 16;
    var n = series.length || 1;
    var max = 0;
    series.forEach(function (s) { max = Math.max(max, s.parts.reduce(function (a, p) { return a + p.value; }, 0)); });
    max = max || 1;
    var bw = Math.min(34, Math.max(12, (w - 24) / n - 10));
    var gap = (w - n * bw) / (n + 1);
    var out = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img">';
    series.forEach(function (s, i) {
      var total = s.parts.reduce(function (a, p) { return a + p.value; }, 0);
      var x = gap + i * (bw + gap);
      var y = h - padB;
      s.parts.forEach(function (p) {
        var ph = Math.max(0, (p.value / max) * (h - padB - padT));
        y -= ph;
        if (ph > 0.5) out += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + ph.toFixed(1) + '" rx="3" fill="' + p.color + '"/>';
      });
      out += '<text class="val" x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle">' + total + '</text>';
      out += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 5) + '" text-anchor="middle">' + esc(s.label) + '</text>';
    });
    out += '</svg>';
    return out;
  }

  function donut(parts, centerLabel) {
    var total = parts.reduce(function (a, p) { return a + p.value; }, 0) || 1;
    var r = 54, c = 2 * Math.PI * r, offset = 0;
    var out = '<svg class="chart" viewBox="0 0 160 160" style="max-width:190px;margin:0 auto" role="img">';
    out += '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="#EDF2F3" stroke-width="18"/>';
    parts.forEach(function (p) {
      var len = (p.value / total) * c;
      out += '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="18" ' +
        'stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" ' +
        'stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 80 80)" stroke-linecap="butt"/>';
      offset += len;
    });
    out += '<text x="80" y="76" text-anchor="middle" style="fill:#0B2027;font-size:20px;font-weight:700">' + esc(centerLabel || '') + '</text>';
    out += '<text x="80" y="94" text-anchor="middle" style="font-size:10px">' + esc(T('c.claimsCount')) + '</text>';
    out += '</svg>';
    return out;
  }

  function barList(items, opts) {
    opts = opts || {};
    var max = 0;
    items.forEach(function (i) { max = Math.max(max, i.value); });
    max = max || 1;
    return '<div class="bar-list">' + items.map(function (i) {
      var w = Math.max(2, (i.value / max) * 100);
      return '<div class="bar-item"><div class="bl"><b>' + esc(i.label) + '</b><span class="muted">' + esc(i.text || '') + '</span></div>' +
        '<div class="track"><i class="fill" style="width:' + w.toFixed(1) + '%;background:' + (i.color || 'var(--brand-m)') + '"></i></div></div>';
    }).join('') + '</div>';
  }

  function legend(items) {
    return '<div class="legend">' + items.map(function (i) {
      return '<span><i style="background:' + i.color + '"></i>' + esc(i.label) + '</span>';
    }).join('') + '</div>';
  }

  function kv(pairs) {
    return '<dl class="kv">' + pairs.map(function (p) {
      return '<dt>' + esc(p[0]) + '</dt><dd>' + p[1] + '</dd>';
    }).join('') + '</dl>';
  }

  function timeline(items) {
    return '<ul class="timeline">' + items.map(function (i) {
      return '<li><div class="t">' + esc(i.title) + '</div><div class="d">' + esc(i.when) + (i.who ? ' · ' + esc(i.who) : '') + '</div>' +
        (i.text ? '<div class="small muted" style="margin-top:2px">' + esc(i.text) + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---- toast + sheet ---- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function sheet(html, after) {
    var el = document.getElementById('sheet');
    var body = document.getElementById('sheetBody');
    body.innerHTML = html;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    el.onclick = function (e) { if (e.target === el) closeSheet(); };
    if (after) after(body);
  }
  function closeSheet() {
    document.getElementById('sheet').hidden = true;
    document.getElementById('sheetBody').innerHTML = '';
    document.body.style.overflow = '';
  }

  function auditDetail(detail) {
    var d = String(detail || '');
    if (/^[A-Z]{2,4}-[A-Z]/.test(d)) return T('r.' + d);
    return d;
  }

  function field(label, input, help) {
    return '<div class="field"><label>' + esc(label) + '</label>' + input +
      (help ? '<span class="help">' + esc(help) + '</span>' : '') + '</div>';
  }

  function options(list, selected) {
    return list.map(function (o) {
      var val = typeof o === 'string' ? o : o.value;
      var lab = typeof o === 'string' ? o : o.label;
      return '<option value="' + esc(val) + '"' + (String(val) === String(selected) ? ' selected' : '') + '>' + esc(lab) + '</option>';
    }).join('');
  }

  return {
    esc: esc, num: num, money: money, shortMoney: shortMoney, pct: pct,
    dt: dt, dtTime: dtTime, monthLabel: monthLabel, ago: ago,
    pill: pill, claimPill: claimPill, paPill: paPill, patientPill: patientPill, settlePill: settlePill,
    banner: banner, kpi: kpi, card: card, pagehead: pagehead, table: table, empty: empty,
    stackBars: stackBars, donut: donut, barList: barList, legend: legend, kv: kv, timeline: timeline,
    toast: toast, sheet: sheet, closeSheet: closeSheet, field: field, options: options, auditDetail: auditDetail
  };
})();
