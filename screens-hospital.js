/* screens-hospital.js — the provider side: home, eligibility, pre-authorisation, claims, payments. */
var Screens = window.Screens || {};
var Actions = window.Actions || {};
var Shared = window.Shared || {};
var HS = { elig: { q: '', patientId: null, service: 'CONS-GP' }, paFilter: 'All', clFilter: 'All' };

function me() { return Store.session(); }
function myProvider() { var s = me(); return Rules.provider(Store.get(), s.org_id); }
function patientName(db, id) { var p = Rules.patient(db, id); return p ? p.name : id; }
function serviceName(db, code) { var s = Rules.svc(db, code); return s ? s.name : code; }
function svcOptions(db) {
  return db.services.map(function (s) { return { value: s.code, label: s.name + ' — ' + UI.money(s.price) }; });
}
function patientOptions(db) {
  return db.patients.map(function (p) { return { value: p.id, label: p.name + ' · ' + p.nid }; });
}

/* ---------------- home ---------------- */
Screens.hospitalHome = function () {
  var db = Store.get(), s = me(), prov = myProvider();
  var claims = Store.providerClaims(s.org_id);
  var st = Store.stats(claims);
  var pas = db.preauths.filter(function (p) { return p.provider_id === s.org_id; });
  var waiting = pas.filter(function (p) { return p.status === 'Submitted'; });
  var rejected = pas.filter(function (p) { return p.status === 'Rejected'; });
  var inFlight = claims.filter(function (c) { return ['Submitted', 'UnderReview'].indexOf(c.status) >= 0; });
  var month = Rules.today().slice(0, 7);
  var approvedMonth = claims.filter(function (c) {
    return ['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) >= 0 && c.service_date.slice(0, 7) === month;
  }).reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0);

  var myRefs = {};
  claims.forEach(function (c) { myRefs[c.ref] = 1; });
  pas.forEach(function (p) { myRefs[p.ref] = 1; });
  var recent = db.audit.filter(function (a) { return myRefs[a.entity_ref]; }).slice(0, 6);

  var tiles = [
    ['eligibility', T('h.startElig'), T('h.startEligSub')],
    ['preauth/new', T('h.startPa'), T('h.startPaSub')],
    ['claims/new', T('h.startClaim'), T('h.startClaimSub')]
  ].map(function (t) {
    return '<button class="tile" data-act="go" data-to="/' + t[0] + '">' +
      '<span class="ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 5v14M5 12h14"/></svg></span>' +
      '<span><b>' + UI.esc(t[1]) + '</b><span>' + UI.esc(t[2]) + '</span></span></button>';
  }).join('');

  var attention = [];
  if (rejected.length) attention.push('<div class="banner b-bad"><span class="bi">!</span><div><b>' + rejected.length + '</b> ' + UI.esc(T('h.rejectedPa')) +
    ' — <a href="#/preauth">' + UI.esc(T('c.view')) + '</a></div></div>');
  if (st.deniedCount) attention.push('<div class="banner b-warn"><span class="bi">!</span><div><b>' + st.deniedCount + '</b> ' + UI.esc(T('h.deniedClaims')) +
    ' — <a href="#/claims">' + UI.esc(T('c.view')) + '</a></div></div>');

  var recentHtml = recent.length ? '<div>' + recent.map(function (a) {
    return '<div class="lrow"><div class="l-main"><div class="l-t">' + UI.esc(UI.auditDetail(a.detail || a.action)) + '</div>' +
      '<div class="l-s">' + UI.esc(a.entity_ref) + ' · ' + UI.esc(a.actor) + '</div></div>' +
      '<div class="l-r xs muted">' + UI.esc(UI.dtTime(a.ts)) + '</div></div>';
  }).join('') + '</div>' : UI.empty(T('c.nothing'));

  return {
    html: UI.pagehead(T('h.hello') + ', ' + s.name, UI.esc(prov.name) + ' · ' + UI.esc(prov.type) + ' · ' + UI.esc(prov.gov),
      '<span class="pill p-ok nodot">' + UI.esc(T('m.contract')) + ': ' + UI.esc(prov.contract) + '</span>') +
      '<div class="grid g4" style="margin-bottom:12px">' +
        UI.kpi(T('h.openPreauth'), waiting.length, UI.esc(T('nav.preauth'))) +
        UI.kpi(T('h.claimsInFlight'), inFlight.length, UI.esc(T('nav.claims'))) +
        UI.kpi(T('h.approvedMonth'), UI.shortMoney(approvedMonth), UI.monthLabel(month)) +
        UI.kpi(T('h.awaitingPayment'), UI.shortMoney(st.pending), UI.esc(T('nav.payments'))) +
      '</div>' +
      '<div class="grid g2">' +
        UI.card(T('h.start'), '<div class="grid" style="gap:9px">' + tiles + '</div>') +
        UI.card(T('h.recent'), recentHtml, { hint: '<a href="#/audit">' + UI.esc(T('nav.audit')) + '</a>' }) +
      '</div>' +
      (attention.length ? '<div class="grid" style="margin-top:12px;gap:8px">' + attention.join('') + '</div>' : '')
  };
};

/* ---------------- eligibility ---------------- */
Screens.eligibility = function () {
  var db = Store.get(), st = HS.elig;
  var pat = st.patientId ? Rules.patient(db, st.patientId) : null;
  var quick = db.patients.slice(0, 8).map(function (p) {
    return '<button class="lrow" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line2);text-align:left;padding:10px 0" data-act="eligPick" data-id="' + p.id + '">' +
      '<span class="l-main"><span class="l-t">' + UI.esc(p.name) + '</span>' +
      '<span class="l-s">' + UI.esc(p.nid) + ' · ' + UI.esc(p.package_name) + '</span></span>' +
      '<span class="l-r">' + UI.patientPill(p.status) + '</span></button>';
  }).join('');

  var result = '';
  if (pat) {
    var e = Rules.eligibility(db, pat, st.service, Rules.today());
    var tone = e.ok ? (e.patientShare > 0 ? 'warn' : 'ok') : 'bad';
    var head = e.ok ? (e.patientShare > 0 ? T('e.partial') : T('e.covered')) : T('e.notCovered');
    var reasons = e.reasons.length
      ? '<ul style="margin:8px 0 0 18px;padding:0;font-size:12.5px">' + e.reasons.map(function (r) {
          return '<li>' + UI.esc(T('r.' + r.code)) + (r.value !== undefined ? ' (' + UI.esc(r.value) + ')' : '') + '</li>';
        }).join('') + '</ul>'
      : '';

    var checks = e.checks.map(function (c) {
      var icon = c.pass ? '✓' : '✕';
      var color = c.pass ? 'var(--ok)' : 'var(--bad)';
      return '<div class="lrow" style="padding:7px 0"><div class="l-main"><div class="l-t" style="font-weight:550;font-size:12.5px">' +
        UI.esc(T(c.key)) + '</div></div><div class="l-r"><span style="color:' + color + ';font-weight:700">' + icon + '</span> ' +
        '<span class="xs muted">' + UI.esc(c.value === undefined ? '' : c.value) + '</span></div></div>';
    }).join('');

    var usedPct = Math.min(100, Math.round(e.used / (pat.annual_limit || 1) * 100));

    result = UI.card(T('e.result'),
      UI.banner(tone, '<b>' + UI.esc(head) + '</b> — ' + UI.esc(serviceName(db, st.service)) + reasons) +
      '<div class="grid g2" style="margin-top:12px">' +
        '<div>' + UI.kv([
          [T('e.package'), UI.esc(pat.package_name)],
          [T('e.window'), UI.esc(pat.coverage_start) + ' → ' + UI.esc(pat.coverage_end)],
          [T('e.copay'), e.copay + '%'],
          [T('e.preauthReq'), e.preauthRequired ? UI.esc(T('e.preauthYes')) : UI.esc(T('e.preauthNo'))]
        ]) + '</div>' +
        '<div>' + UI.kv([
          [T('c.total') + ' (' + T('cl.tariff') + ')', UI.money(e.price)],
          [T('e.limit'), UI.money(pat.annual_limit) + ' · ' + UI.num(e.used) + ' ' + UI.esc(T('e.used'))],
          [T('c.insurerShare'), UI.money(e.insurerPays)],
          [T('c.patientShare'), '<b>' + UI.money(e.patientShare) + '</b>']
        ]) +
        '<div class="progress ' + (usedPct > 85 ? 'crit' : usedPct > 60 ? 'low' : '') + '"><i style="width:' + usedPct + '%"></i></div>' +
        '<div class="xs muted" style="margin-top:4px">' + UI.num(e.remaining) + ' ' + UI.esc(T('e.remaining')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="sep"></div>' +
      '<h4 style="margin-bottom:2px">' + UI.esc(T('e.checks')) + '</h4>' + checks +
      '<div class="btnrow" style="margin-top:12px">' +
        (e.preauthRequired ? '<button class="btn primary" data-act="go" data-to="/preauth/new">' + UI.esc(T('e.toPreauth')) + '</button>' : '') +
        '<button class="btn" data-act="go" data-to="/claims/new">' + UI.esc(T('e.toClaim')) + '</button>' +
      '</div>');
  }

  var patientCard = '';
  if (pat) {
    patientCard = UI.card(T('c.patient'), '<h3 style="margin-bottom:10px">' + UI.esc(pat.name) + '</h3>' + UI.kv([
      [T('e.nid'), '<span class="mono">' + UI.esc(pat.nid) + '</span>'],
      [T('e.dob'), UI.esc(pat.dob) + ' · ' + UI.esc(pat.male ? T('e.male') : T('e.female'))],
      [T('e.gov'), UI.esc(pat.gov)],
      [T('c.status'), UI.patientPill(pat.status)]
    ]));
  }

  return {
    html: UI.pagehead(T('e.title'), UI.esc(T('e.sub'))) +
      '<div class="grid g2">' +
        UI.card(T('c.search'),
          '<form data-form="eligSearch" class="searchbar">' +
            '<input type="search" name="q" value="' + UI.esc(st.q) + '" placeholder="' + UI.esc(T('e.searchPh')) + '" inputmode="text">' +
            '<button class="btn primary" type="submit">' + UI.esc(T('c.search')) + '</button>' +
          '</form>' +
          '<div class="hintbox" style="margin-top:10px">' + UI.esc(T('e.byId')) + ': <span class="mono">' + UI.esc(db.patients[0].nid) + '</span></div>' +
          '<div class="sep"></div>' +
          UI.field(T('e.selectService'), '<select name="service" data-live="eligService">' + UI.options(svcOptions(db), st.service) + '</select>'),
          {}) +
        (patientCard || UI.card(T('e.pick'), '<div>' + quick + '</div>')) +
      '</div>' +
      '<div style="margin-top:12px">' + result + '</div>',
    after: function () {
      var sel = document.querySelector('[data-live="eligService"]');
      if (sel) sel.addEventListener('change', function () {
        HS.elig.service = sel.value;
        App.render();
      });
    }
  };
};

Screens.hospitalForms = {
  eligSearch: function (form) {
    var db = Store.get();
    var q = String(form.q.value || '').trim();
    HS.elig.q = q;
    if (!q) { HS.elig.patientId = null; App.render(); return; }
    var hit = db.patients.filter(function (p) {
      return p.nid.indexOf(q) >= 0 || p.name.toLowerCase().indexOf(q.toLowerCase()) >= 0;
    })[0];
    if (!hit) { UI.toast(T('e.noPatient')); return; }
    HS.elig.patientId = hit.id;
    App.render();
  }
};

Actions.eligPick = function (data) { HS.elig.patientId = data.id; App.render(); };
Actions.go = function (data) { App.go(data.to); };

/* ---------------- pre-authorisation ---------------- */
Screens.preauth = function () {
  var db = Store.get(), s = me();
  var all = db.preauths.filter(function (p) { return p.provider_id === s.org_id; });
  var filters = ['All', 'Submitted', 'Approved', 'Rejected'];
  var list = HS.paFilter === 'All' ? all : all.filter(function (p) { return p.status === HS.paFilter; });
  var chips = filters.map(function (f) {
    return '<button class="chipbtn' + (HS.paFilter === f ? ' on' : '') + '" data-act="paFilter" data-id="' + f + '">' +
      UI.esc(f === 'All' ? T('c.all') : T('pas.' + f)) + '</button>';
  }).join('');

  var rows = list.map(function (p) {
    var svc = p.service_codes.map(function (c) { return serviceName(db, c); }).join(', ');
    return {
      id: p.id, click: 'paOpen',
      cells: [
        '<span class="main mono">' + UI.esc(p.ref) + '</span><div class="sub">' + UI.esc(UI.dt(p.submitted_at)) + '</div>',
        patientName(db, p.patient_id),
        UI.esc(svc),
        UI.money(p.requested_amount),
        UI.paPill(p.status),
        p.status === 'Approved' ? UI.money(p.decided_amount)
          : (p.status === 'Rejected' ? '<span class="small muted">' + UI.esc(T('r.' + (p.reason_code || 'PA-INFO'))) + '</span>' : '<span class="small muted">—</span>')
      ]
    };
  });

  return {
    html: UI.pagehead(T('pa.title'), UI.esc(T('pa.sub')), '<button class="btn primary" data-act="go" data-to="/preauth/new">+ ' + UI.esc(T('pa.new')) + '</button>') +
      UI.card(null, '<div class="scrollx" style="margin-bottom:10px">' + chips + '</div>' +
        (rows.length ? UI.table([
          { label: T('c.ref') }, { label: T('c.patient') }, { label: T('c.service') },
          { label: T('c.amount'), num: true }, { label: T('c.status') }, { label: T('pa.decidedAmount'), num: true }
        ], rows) : UI.empty(T('pa.empty'), T('h.startPaSub'))))
  };
};

Actions.paFilter = function (data) { HS.paFilter = data.id; App.render(); };

Screens.preauthNew = function () {
  var db = Store.get();
  var prePatient = HS.elig.patientId || db.patients[0].id;
  var preService = HS.elig.service || 'IMG-CT';
  return {
    html: UI.pagehead(T('pa.newTitle'), UI.esc(T('pa.newSub'))) +
      '<form data-form="preauthNew" class="grid g2">' +
        UI.card(T('c.patient') + ' & ' + T('pa.encounter'),
          UI.field(T('c.patient'), '<select name="patient_id">' + UI.options(patientOptions(db), prePatient) + '</select>') +
          UI.field(T('pa.encType'), '<select name="encounter_type">' + UI.options([
            { value: 'Outpatient', label: T('pa.outpatient') },
            { value: 'Inpatient', label: T('pa.inpatient') },
            { value: 'Emergency', label: T('pa.emergency') }
          ], 'Outpatient') + '</select>') +
          UI.field(T('c.diagnosis') + ' (' + T('c.optional') + ')', '<input type="text" name="diagnosis_code" placeholder="K35.8" value="">', 'ICD-10 code'),
          { hint: UI.esc(UI.dt(Rules.today())) }) +
        UI.card(T('c.service'),
          UI.field(T('c.service'), '<select name="service_code">' + UI.options(svcOptions(db), preService) + '</select>') +
          UI.field(T('pa.amount'), '<input type="number" name="amount" min="0" step="1" value="' + (Rules.svc(db, preService) || {}).price + '">') +
          UI.field(T('pa.justification'), '<textarea name="justification" placeholder="' + UI.esc(T('pa.justificationPh')) + '"></textarea>') +
          '<div class="btnrow"><button class="btn primary" type="submit">' + UI.esc(T('pa.send')) + '</button>' +
          '<button class="btn" type="button" data-act="go" data-to="/preauth">' + UI.esc(T('c.cancel')) + '</button></div>') +
      '</form>',
    after: function () {
      var sel = document.querySelector('[data-form="preauthNew"] [name="service_code"]');
      var amt = document.querySelector('[data-form="preauthNew"] [name="amount"]');
      if (sel && amt) sel.addEventListener('change', function () {
        var s = Rules.svc(Store.get(), sel.value);
        if (s) amt.value = s.price;
      });
    }
  };
};

Screens.hospitalForms.preauthNew = function (form) {
  var db = Store.get(), s = me();
  var patientId = form.patient_id.value;
  var service = form.service_code.value;
  var just = String(form.justification.value || '').trim();
  if (!patientId) { UI.toast(T('pa.needPatient')); return; }
  if (!service) { UI.toast(T('pa.needService')); return; }
  if (just.length < 10) { UI.toast(T('pa.needJustification')); return; }
  var svc = Rules.svc(db, service);
  var diag = form.diagnosis_code.value || (SEED.DIAG[service] || {}).code || '';
  var pa = Store.submitPreauth({
    provider_id: s.org_id, patient_id: patientId, service_code: service,
    service_date: Rules.today(), encounter_type: form.encounter_type.value,
    diagnosis_code: diag, diagnosis_text: (SEED.DIAG[service] || {}).text || '',
    amount: Number(form.amount.value || svc.price), justification: just
  });
  UI.toast(T('pa.sent') + ' · ' + pa.ref);
  App.go('/preauth');
};

/* ---------------- claim detail sheet (shared with the insurer side) ---------------- */
Shared.claimSheet = function (claim, opts) {
  var db = Store.get();
  var pat = Rules.patient(db, claim.patient_id);
  var prov = Rules.provider(db, claim.provider_id);
  var pa = claim.preauth_id ? Rules.preauth(db, claim.preauth_id) : null;
  var stl = claim.settlement_id ? Rules.settlement(db, claim.settlement_id) : null;

  var lineRows = claim.lines.map(function (l) {
    var s = Rules.svc(db, l.service_code);
    return '<tr><td data-l="' + UI.esc(T('c.service')) + '">' + UI.esc(s ? s.name : l.service_code) + '</td>' +
      '<td data-l="' + UI.esc(T('cl.qty')) + '" class="num">' + l.qty + '</td>' +
      '<td data-l="' + UI.esc(T('cl.unitPrice')) + '" class="num">' + UI.money(l.unit_price) + '</td>' +
      '<td data-l="' + UI.esc(T('cl.lineTotal')) + '" class="num">' + UI.money(l.line_total) + '</td></tr>';
  }).join('');

  var valHtml = '';
  if (claim.validation && claim.validation.length) {
    valHtml = '<div class="sep"></div><h4>' + UI.esc(T('cl.validation')) + '</h4>' +
      claim.validation.map(function (v) {
        return UI.banner(v.level === 'error' ? 'bad' : 'warn',
          '<b>' + UI.esc(T('r.' + v.code)) + '</b>' + (v.value !== undefined ? ' — ' + UI.esc(v.value) : ''));
      }).join('');
  }

  var adj = claim.adjudication;
  var adjHtml = '';
  if (adj) {
    var ded = adj.deductions.length ? '<div class="tbl-wrap" style="margin-top:8px"><table class="tbl"><tbody>' +
      adj.deductions.map(function (d) {
        return '<tr><td data-l="' + UI.esc(T('c.reason')) + '">' + UI.esc(T('r.' + d.reason_code)) + '</td>' +
          '<td data-l="' + UI.esc(T('c.deducted')) + '" class="num">' + UI.money(d.amount) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="small muted">' + UI.esc(T('cl.noDeductions')) + '</div>';
    adjHtml = '<div class="sep"></div><div class="spread"><h4>' + UI.esc(T('cl.adjudication')) + '</h4>' +
      '<span class="tag">' + UI.esc(adj.mode === 'Manual' ? T('c.manual') : T('c.auto')) + '</span></div>' +
      UI.kv([
        [T('c.approved'), '<b>' + UI.money(adj.approved_amount) + '</b>'],
        [T('c.insurerShare'), UI.money(adj.insurer_share)],
        [T('c.patientShare'), UI.money(adj.patient_share)],
        [T('cl.decidedBy'), UI.esc(adj.decided_by) + ' · ' + UI.esc(UI.dtTime(adj.decided_at))]
      ]) + '<div class="small muted" style="margin-top:8px">' + UI.esc(T('cl.deductions')) + '</div>' + ded +
      (adj.note ? '<div class="hintbox" style="margin-top:8px">' + UI.esc(adj.note) + '</div>' : '');
  }

  var fr = claim.fraud;
  var fraudHtml = '';
  if (fr && fr.flags.length) {
    fraudHtml = '<div class="sep"></div><h4>' + UI.esc(T('cl.fraud')) + '</h4>' +
      UI.banner(fr.score >= Rules.FRAUD_THRESHOLD ? 'warn' : 'info',
        fr.flags.map(function (f) { return UI.esc(T('r.' + f.code)) + (f.info ? ' (' + UI.esc(f.info) + ')' : ''); }).join('<br>') +
        '<div class="xs" style="margin-top:4px">score ' + fr.score + '</div>');
  }

  var timeline = [{ title: T('c.submitted'), when: UI.dt(claim.submitted_at), who: claim.submitted_by }];
  if (adj) timeline.push({ title: T('cl.decision'), when: UI.dtTime(adj.decided_at), who: adj.decided_by, text: adj.mode === 'Manual' ? T('c.manual') : T('c.auto') });
  if (stl) timeline.push({
    title: T('cl.settlement') + ' ' + stl.ref, when: UI.dt(stl.paid_at || stl.created_at),
    who: stl.status === 'Paid' ? stl.paid_by : '', text: stl.status === 'Paid' ? UI.money(stl.net) + ' · ' + stl.payment_ref : T('ss.Prepared')
  });

  var estShare = pat && claim.lines.length ? Rules.eligibility(db, pat, claim.lines[0].service_code, claim.service_date).patientShare : 0;

  return '<div class="sheet-h"><div><h3>' + UI.esc(claim.ref) + '</h3>' +
    '<div class="small muted">' + UI.esc(pat ? pat.name : '') + ' · ' + UI.esc(UI.dt(claim.service_date)) + '</div></div>' +
    '<button class="x" data-act="sheetClose">×</button></div>' +
    '<div class="row" style="margin:8px 0 12px">' + UI.claimPill(claim.status) +
      (pa ? '<span class="tag">' + UI.esc(pa.ref) + '</span>' : '') +
      (stl ? '<span class="tag">' + UI.esc(stl.ref) + '</span>' : '') + '</div>' +
    UI.kv([
      [T('c.provider'), UI.esc(prov ? prov.name : '')],
      [T('c.diagnosis'), '<span class="mono">' + UI.esc(claim.diagnosis_code) + '</span>'],
      [T('c.total'), UI.money(claim.gross_amount)],
      [T('cl.estShare'), UI.money(estShare)],
      [T('c.patientShare'), adj ? UI.money(adj.patient_share) : '—']
    ]) +
    '<div class="sep"></div><h4>' + UI.esc(T('cl.lines')) + '</h4>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + UI.esc(T('c.service')) + '</th><th class="num">' + UI.esc(T('cl.qty')) +
    '</th><th class="num">' + UI.esc(T('cl.unitPrice')) + '</th><th class="num">' + UI.esc(T('cl.lineTotal')) + '</th></tr></thead><tbody>' +
    lineRows + '</tbody></table></div>' +
    valHtml + adjHtml + fraudHtml +
    '<div class="sep"></div><h4>' + UI.esc(T('pa.timeline')) + '</h4>' + UI.timeline(timeline) +
    (opts && opts.actions ? '<div class="sep"></div><div class="btnrow">' + opts.actions + '</div>' : '');
};

Actions.paOpen = function (data) {
  var db = Store.get();
  var pa = Rules.preauth(db, data.id);
  if (!pa) return;
  var pat = Rules.patient(db, pa.patient_id);
  var enc = pa.encounter_id ? Rules.encounter(db, pa.encounter_id) : null;
  var items = [{ title: T('c.submitted'), when: UI.dt(pa.submitted_at) }];
  if (pa.decided_at) items.push({
    title: pa.status === 'Approved' ? T('pas.Approved') : T('pas.Rejected'),
    when: UI.dt(pa.decided_at), who: pa.decided_by,
    text: pa.status === 'Rejected' ? (pa.reason_text || T('r.' + (pa.reason_code || 'PA-INFO'))) : UI.money(pa.decided_amount)
  });
  UI.sheet('<div class="sheet-h"><div><h3>' + UI.esc(pa.ref) + '</h3>' +
    '<div class="small muted">' + UI.esc(pat ? pat.name : '') + '</div></div>' +
    '<button class="x" data-act="sheetClose">×</button></div>' +
    '<div class="row" style="margin:8px 0 12px">' + UI.paPill(pa.status) + '</div>' +
    UI.kv([
      [T('c.service'), UI.esc(pa.service_codes.map(function (c) { return serviceName(db, c); }).join(', '))],
      [T('pa.amount'), UI.money(pa.requested_amount)],
      [T('pa.decidedAmount'), pa.status === 'Approved' ? UI.money(pa.decided_amount) : '—'],
      [T('c.diagnosis'), '<span class="mono">' + UI.esc(pa.diagnosis_code || '—') + '</span>'],
      [T('pa.encounter'), enc ? UI.esc(enc.type) + ' · ' + UI.esc(enc.doctor) : '—'],
      [T('pa.validUntil'), pa.valid_until ? UI.esc(UI.dt(pa.valid_until)) : '—'],
      [T('c.reason'), pa.reason_text ? UI.esc(pa.reason_text) : '—']
    ]) +
    (pa.note ? '<div class="hintbox" style="margin-top:10px">' + UI.esc(pa.note) + '</div>' : '') +
    '<div class="sep"></div><h4>' + UI.esc(T('pa.timeline')) + '</h4>' + UI.timeline(items) +
    '<div class="sep"></div><div class="btnrow">' +
      '<button class="btn" data-act="go" data-to="/claims/new">' + UI.esc(T('pa.linkClaim')) + '</button>' +
    '</div>');
};

/* ---------------- claims ---------------- */
Screens.claims = function () {
  var db = Store.get(), s = me();
  var all = Store.providerClaims(s.org_id);
  var filters = ['All', 'Submitted', 'UnderReview', 'Approved', 'PartiallyApproved', 'Denied', 'Paid'];
  var list = HS.clFilter === 'All' ? all : all.filter(function (c) { return c.status === HS.clFilter; });
  var chips = filters.map(function (f) {
    return '<button class="chipbtn' + (HS.clFilter === f ? ' on' : '') + '" data-act="clFilter" data-id="' + f + '">' +
      UI.esc(f === 'All' ? T('c.all') : T('cs.' + f)) + '</button>';
  }).join('');
  var rows = list.slice(0, 60).map(function (c) {
    return {
      id: c.id, click: 'claimOpen',
      cells: [
        '<span class="main mono">' + UI.esc(c.ref) + '</span><div class="sub">' + UI.esc(UI.dt(c.service_date)) + '</div>',
        patientName(db, c.patient_id),
        UI.money(c.gross_amount),
        c.adjudication ? UI.money(c.adjudication.insurer_share) : '—',
        UI.claimPill(c.status)
      ]
    };
  });
  return {
    html: UI.pagehead(T('cl.title'), UI.esc(T('cl.sub')), '<button class="btn primary" data-act="go" data-to="/claims/new">+ ' + UI.esc(T('cl.new')) + '</button>') +
      UI.card(null, '<div class="scrollx" style="margin-bottom:10px">' + chips + '</div>' +
        (rows.length ? UI.table([
          { label: T('c.ref') }, { label: T('c.patient') }, { label: T('c.total'), num: true },
          { label: T('c.approved'), num: true }, { label: T('c.status') }
        ], rows) + (list.length > 60 ? '<div class="xs muted" style="margin-top:8px">' + UI.esc(T('c.showing', { n: 60, total: list.length })) + '</div>' : '') : UI.empty(T('cl.empty'), T('h.startClaimSub'))))
  };
};

Actions.clFilter = function (data) { HS.clFilter = data.id; App.render(); };
Actions.claimOpen = function (data) {
  var claim = Rules.claimById(Store.get(), data.id);
  if (!claim) return;
  UI.sheet(Shared.claimSheet(claim));
};
Actions.sheetClose = function () { UI.closeSheet(); };

/* ---------------- new claim ---------------- */
Screens.claimNew = function () {
  var db = Store.get();
  var prePatient = HS.elig.patientId || db.patients[0].id;
  var preService = HS.elig.service || 'CONS-GP';
  var paList = db.preauths.filter(function (p) { return p.status === 'Approved'; }).map(function (p) {
    return { value: p.id, label: p.ref + ' · ' + patientName(db, p.patient_id) + ' · ' + serviceName(db, p.service_codes[0]) + ' · ' + UI.money(p.decided_amount) };
  });
  return {
    html: UI.pagehead(T('cl.newTitle'), UI.esc(T('cl.newSub'))) +
      '<form data-form="claimNew" class="grid g2">' +
        UI.card(T('pa.encounter'),
          UI.field(T('c.patient'), '<select name="patient_id">' + UI.options(patientOptions(db), prePatient) + '</select>') +
          UI.field(T('c.date'), '<input type="date" name="service_date" value="' + Rules.today() + '" max="' + Rules.today() + '">') +
          UI.field(T('cl.preauth') + ' (' + T('c.optional') + ')', '<select name="preauth_id"><option value="">—</option>' + UI.options(paList, '') + '</select>', T('e.preauthYes')) +
          UI.field(T('c.diagnosis'), '<input type="text" name="diagnosis_code" placeholder="K35.8" value="">', 'ICD-10 code')) +
        UI.card(T('cl.lines'),
          '<div class="line-item"><select name="service1">' + UI.options(svcOptions(db), preService) + '</select>' +
            '<input type="number" name="qty1" min="1" max="9" value="1" aria-label="' + UI.esc(T('cl.qty')) + '">' +
            '<input type="number" name="price1" min="0" step="1" value="' + (Rules.svc(db, preService) || {}).price + '" aria-label="' + UI.esc(T('cl.unitPrice')) + '">' +
            '<span></span></div>' +
          '<div class="line-item"><select name="service2"><option value="">— ' + UI.esc(T('c.none')) + ' —</option>' + UI.options(svcOptions(db), '') + '</select>' +
            '<input type="number" name="qty2" min="1" max="9" value="1" aria-label="' + UI.esc(T('cl.qty')) + '">' +
            '<input type="number" name="price2" min="0" step="1" value="0" aria-label="' + UI.esc(T('cl.unitPrice')) + '">' +
            '<span></span></div>' +
          '<div id="liveTotals" class="hintbox" style="margin-top:8px"></div>' +
          '<div class="btnrow" style="margin-top:12px">' +
            '<button class="btn primary" type="submit">' + UI.esc(T('cl.submit')) + '</button>' +
            '<button class="btn" type="button" data-act="claimValidate">' + UI.esc(T('cl.validate')) + '</button>' +
            '<button class="btn" type="button" data-act="go" data-to="/claims">' + UI.esc(T('c.cancel')) + '</button>' +
          '</div>' +
          '<div id="valOut" style="margin-top:10px"></div>') +
      '</form>',
    after: function () { bindClaimForm(); }
  };
};

function claimFormData() {
  var form = document.querySelector('[data-form="claimNew"]');
  if (!form) return null;
  var lines = [];
  if (form.service1.value) lines.push({ service_code: form.service1.value, qty: Number(form.qty1.value || 1), unit_price: Number(form.price1.value || 0) });
  if (form.service2.value) lines.push({ service_code: form.service2.value, qty: Number(form.qty2.value || 1), unit_price: Number(form.price2.value || 0) });
  return {
    provider_id: me().org_id, patient_id: form.patient_id.value, service_date: form.service_date.value,
    diagnosis_code: form.diagnosis_code.value, preauth_id: form.preauth_id.value || null, lines: lines
  };
}

function bindClaimForm() {
  var form = document.querySelector('[data-form="claimNew"]');
  if (!form) return;
  function refresh() {
    var d = claimFormData();
    var db = Store.get();
    var gross = d.lines.reduce(function (a, l) { return a + l.qty * l.unit_price; }, 0);
    var pat = Rules.patient(db, d.patient_id);
    var e = pat && d.lines.length ? Rules.eligibility(db, pat, d.lines[0].service_code, d.service_date) : null;
    var out = document.getElementById('liveTotals');
    if (!out) return;
    out.innerHTML = '<div class="spread"><span>' + UI.esc(T('c.total')) + '</span><b>' + UI.money(gross) + '</b></div>' +
      (e ? '<div class="spread"><span>' + UI.esc(T('cl.estShare')) + '</span><b>' + UI.money(e.patientShare) + '</b></div>' +
        '<div class="spread"><span>' + UI.esc(T('c.insurerShare')) + '</span><b>' + UI.money(e.insurerPays) + '</b></div>' +
        (e.preauthRequired && !d.preauth_id ? '<div class="xs" style="color:var(--bad);margin-top:4px">' + UI.esc(T('e.preauthReq')) + '</div>' : '') : '');
  }
  ['service1', 'qty1', 'price1', 'service2', 'qty2', 'price2', 'patient_id', 'service_date', 'preauth_id'].forEach(function (n) {
    var el = form[n];
    if (!el) return;
    el.addEventListener('change', function () {
      if (n === 'service1' && form.price1) {
        var s = Rules.svc(Store.get(), form.service1.value);
        if (s) form.price1.value = s.price;
      }
      if (n === 'service2' && form.price2) {
        var s2 = Rules.svc(Store.get(), form.service2.value);
        form.price2.value = s2 ? s2.price : 0;
      }
      refresh();
    });
    el.addEventListener('input', refresh);
  });
  refresh();
}

Actions.claimValidate = function () {
  var d = claimFormData();
  var out = document.getElementById('valOut');
  if (!d || !d.lines.length) { UI.toast(T('pa.needService')); return; }
  var db = Store.get();
  var probe = {
    id: 'probe', patient_id: d.patient_id, provider_id: d.provider_id, service_date: d.service_date,
    diagnosis_code: d.diagnosis_code, preauth_id: d.preauth_id,
    lines: d.lines.map(function (l) { return { service_code: l.service_code, qty: l.qty, unit_price: l.unit_price, line_total: l.qty * l.unit_price }; }),
    gross_amount: d.lines.reduce(function (a, l) { return a + l.qty * l.unit_price; }, 0)
  };
  var res = Rules.validate(db, probe);
  var errors = res.filter(function (r) { return r.level === 'error'; });
  out.innerHTML = res.length
    ? res.map(function (r) {
        return UI.banner(r.level === 'error' ? 'bad' : 'warn',
          '<b>' + UI.esc(T('r.' + r.code)) + '</b>' + (r.value !== undefined ? ' — ' + UI.esc(r.value) : ''));
      }).join('')
    : UI.banner('ok', '<b>' + UI.esc(T('cl.valid')) + '</b>');
  if (errors.length) UI.toast(T('cl.invalid') + ': ' + errors.length);
};

Screens.hospitalForms.claimNew = function (form) {
  var d = claimFormData();
  if (!d.lines.length) { UI.toast(T('pa.needService')); return; }
  var claim = Store.createClaim(d);
  var res = Rules.validate(Store.get(), claim);
  claim.validation = res;
  var errors = res.filter(function (r) { return r.level === 'error'; });
  if (errors.length) {
    Store.save();
    var out = document.getElementById('valOut');
    if (out) out.innerHTML = res.map(function (r) {
      return UI.banner(r.level === 'error' ? 'bad' : 'warn',
        '<b>' + UI.esc(T('r.' + r.code)) + '</b>' + (r.value !== undefined ? ' — ' + UI.esc(r.value) : ''));
    }).join('');
    UI.toast(T('cl.invalid') + ': ' + errors.length);
    return;
  }
  Store.submitClaim(claim.id);
  UI.toast(T('cl.submitted') + ' · ' + claim.ref);
  App.go('/claims');
};

/* ---------------- payments ---------------- */
Screens.payments = function () {
  var db = Store.get(), s = me();
  var list = db.settlements.filter(function (x) { return x.provider_id === s.org_id; });
  var st = Store.stats(Store.providerClaims(s.org_id));
  var rows = list.map(function (x) {
    return {
      id: x.id, click: 'settleOpen',
      cells: [
        '<span class="main mono">' + UI.esc(x.ref) + '</span><div class="sub">' + UI.esc(UI.monthLabel(x.period)) + '</div>',
        String(x.claim_ids.length),
        UI.money(x.net),
        UI.settlePill(x.status),
        x.paid_at ? UI.esc(UI.dt(x.paid_at)) : '—'
      ]
    };
  });
  return {
    html: UI.pagehead(T('nav.payments'), UI.esc(T('i.settleSub'))) +
      '<div class="grid g3" style="margin-bottom:12px">' +
        UI.kpi(T('h.awaitingPayment'), UI.shortMoney(st.pending)) +
        UI.kpi(T('c.approved'), UI.shortMoney(st.settled)) +
        UI.kpi(T('m.totalSpend'), UI.shortMoney(st.insurerSpend)) +
      '</div>' +
      UI.card(null, rows.length ? UI.table([
        { label: T('c.ref') }, { label: T('c.claimsCount'), num: true }, { label: T('c.net'), num: true },
        { label: T('c.status') }, { label: T('i.payRef') }
      ], rows) : UI.empty(T('c.nothing'), T('h.awaitingPayment')))
  };
};

Actions.settleOpen = function (data) {
  var db = Store.get();
  var stl = Rules.settlement(db, data.id);
  if (!stl) return;
  var prov = Rules.provider(db, stl.provider_id);
  var claims = stl.claim_ids.map(function (id) { return Rules.claimById(db, id); }).filter(Boolean);
  var rows = claims.map(function (c) {
    return '<div class="lrow"><div class="l-main"><div class="l-t mono">' + UI.esc(c.ref) + '</div>' +
      '<div class="l-s">' + UI.esc(patientName(db, c.patient_id)) + ' · ' + UI.esc(UI.dt(c.service_date)) + '</div></div>' +
      '<div class="l-r"><div>' + UI.money(c.adjudication.insurer_share) + '</div><div class="xs muted">' + UI.esc(UI.money(c.gross_amount)) + '</div></div></div>';
  }).join('');
  UI.sheet('<div class="sheet-h"><div><h3>' + UI.esc(stl.ref) + '</h3>' +
    '<div class="small muted">' + UI.esc(prov.name) + ' · ' + UI.esc(UI.monthLabel(stl.period)) + '</div></div>' +
    '<button class="x" data-act="sheetClose">×</button></div>' +
    '<div class="row" style="margin:8px 0 12px">' + UI.settlePill(stl.status) + '</div>' +
    UI.kv([
      [T('c.claimsCount'), String(claims.length)],
      [T('c.gross'), UI.money(stl.billed)],
      [T('c.approved'), UI.money(stl.approved)],
      [T('c.net'), '<b>' + UI.money(stl.net) + '</b>'],
      [T('i.payRef'), stl.payment_ref ? '<span class="mono">' + UI.esc(stl.payment_ref) + '</span>' : '—']
    ]) +
    '<div class="sep"></div><h4>' + UI.esc(T('i.claimsInBatch')) + '</h4><div>' + rows + '</div>' +
    (stl.status === 'Prepared' && me().role === 'insurer'
      ? '<div class="sep"></div><button class="btn ok wide" data-act="settlePay" data-id="' + stl.id + '">' + UI.esc(T('i.markPaid')) + '</button>' : ''));
};

Actions.settlePay = function (data) {
  var stl = Store.paySettlement(data.id);
  UI.closeSheet();
  UI.toast(T('i.paid') + ' · ' + (stl ? stl.payment_ref : ''));
  App.render();
};
