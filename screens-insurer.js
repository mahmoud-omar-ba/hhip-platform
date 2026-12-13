/* screens-insurer.js — the Health Insurance Authority side, plus the shared registry and audit views. */
var Screens = window.Screens || {};
var Actions = window.Actions || {};
var IS = { regQ: '', auditFilter: 'All' };

Screens.insurerHome = function () {
  var db = Store.get(), s = me();
  var st = Store.stats(db.claims);
  var waiting = db.preauths.filter(function (p) { return p.status === 'Submitted'; });
  var open = db.claims.filter(function (c) { return c.status === 'Submitted'; });
  var review = db.claims.filter(function (c) { return c.status === 'UnderReview'; });
  var flagged = db.claims.filter(function (c) { return c.fraud && c.fraud.score >= Rules.FRAUD_THRESHOLD && !c.fraud_review; });
  var recent = db.audit.slice(0, 6);

  var tiles = [
    ['queue', T('i.queueTitle'), T('i.queueSub')],
    ['inbox', T('i.claimsTitle'), T('i.claimsSub')],
    ['settlements', T('i.settleTitle'), T('i.settleSub')]
  ].map(function (t) {
    return '<button class="tile" data-act="go" data-to="/' + t[0] + '">' +
      '<span class="ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>' +
      '<span><b>' + UI.esc(t[1]) + '</b><span>' + UI.esc(t[2]) + '</span></span></button>';
  }).join('');

  return {
    html: UI.pagehead(T('role.insurer'), UI.esc(T('app.tagline')) + ' · ' + UI.esc(s.name) + ', ' + UI.esc(s.title)) +
      '<div class="grid g4" style="margin-bottom:12px">' +
        UI.kpi(T('i.pendingPreauth'), waiting.length) +
        UI.kpi(T('i.openClaims'), open.length) +
        UI.kpi(T('i.approvalRate'), st.approvalRate + '%', UI.esc(T('c.claimsCount')) + ' ' + st.decided) +
        UI.kpi(T('i.flags'), flagged.length) +
      '</div>' +
      '<div class="grid g2">' +
        UI.card(T('h.start'), '<div class="grid" style="gap:9px">' + tiles + '</div>') +
        UI.card(T('h.recent'), '<div>' + recent.map(function (a) {
          return '<div class="lrow"><div class="l-main"><div class="l-t">' + UI.esc(UI.auditDetail(a.detail || a.action)) + '</div>' +
            '<div class="l-s">' + UI.esc(a.entity_ref) + ' · ' + UI.esc(a.actor) + '</div></div>' +
            '<div class="l-r xs muted">' + UI.esc(UI.dtTime(a.ts)) + '</div></div>';
        }).join('') + '</div>', { hint: '<a href="#/audit">' + UI.esc(T('nav.audit')) + '</a>' }) +
      '</div>'
  };
};

/* ---------------- pre-authorisation queue ---------------- */
Screens.queue = function () {
  var db = Store.get();
  var list = db.preauths.filter(function (p) { return p.status === 'Submitted'; })
    .sort(function (a, b) { return a.submitted_at < b.submitted_at ? 1 : -1; });
  var rows = list.map(function (p) {
    var prov = Rules.provider(db, p.provider_id);
    return {
      id: p.id, click: 'paDecideOpen',
      cells: [
        '<span class="main mono">' + UI.esc(p.ref) + '</span><div class="sub">' + UI.esc(UI.dt(p.submitted_at)) + '</div>',
        UI.esc(prov ? prov.name : ''),
        patientName(db, p.patient_id),
        UI.esc(p.service_codes.map(function (c) { return serviceName(db, c); }).join(', ')),
        UI.money(p.requested_amount),
        UI.paPill(p.status)
      ]
    };
  });
  return {
    html: UI.pagehead(T('i.queueTitle'), UI.esc(T('i.queueSub'))) +
      UI.card(null, rows.length ? UI.table([
        { label: T('c.ref') }, { label: T('c.provider') }, { label: T('c.patient') },
        { label: T('c.service') }, { label: T('c.amount'), num: true }, { label: T('c.status') }
      ], rows) : UI.empty(T('c.nothing'), T('i.noReview')))
  };
};

Actions.paDecideOpen = function (data) {
  var db = Store.get();
  var pa = Rules.preauth(db, data.id);
  if (!pa) return;
  var pat = Rules.patient(db, pa.patient_id);
  var prov = Rules.provider(db, pa.provider_id);
  var e = pat ? Rules.eligibility(db, pat, pa.service_codes[0], Rules.today()) : null;
  var reasons = ['PA-NOT-COVERED', 'PA-NO-INDICATION', 'PA-LIMIT', 'PA-DUPLICATE', 'PA-PROVIDER', 'PA-INFO'];

  var body = '<div class="sheet-h"><div><h3>' + UI.esc(pa.ref) + '</h3>' +
    '<div class="small muted">' + UI.esc(prov.name) + ' · ' + UI.esc(pat ? pat.name : '') + '</div></div>' +
    '<button class="x" data-act="sheetClose">×</button></div>' +
    UI.kv([
      [T('c.service'), UI.esc(pa.service_codes.map(function (c) { return serviceName(db, c); }).join(', '))],
      [T('pa.amount'), UI.money(pa.requested_amount)],
      [T('c.diagnosis'), '<span class="mono">' + UI.esc(pa.diagnosis_code || '—') + '</span>'],
      [T('c.status'), UI.patientPill(pat ? pat.status : 'Pending')],
      [T('e.limit'), e ? UI.money(e.remaining) + ' ' + UI.esc(T('e.remaining')) : '—']
    ]) +
    (pa.note ? '<div class="hintbox" style="margin-top:10px">' + UI.esc(pa.note) + '</div>' : '') +
    '<form data-form="paDecide" data-id="' + pa.id + '" style="margin-top:12px">' +
      UI.field(T('pa.decidedAmount'), '<input type="number" name="amount" min="0" step="1" value="' + pa.requested_amount + '">') +
      UI.field(T('c.reason') + ' (' + T('c.optional') + ')', '<select name="reason_code"><option value="">—</option>' + UI.options(reasons.map(function (r) { return { value: r, label: T('r.' + r) }; }), '') + '</select>') +
      UI.field(T('i.decisionNote'), '<textarea name="note" placeholder="' + UI.esc(T('pa.notePh')) + '"></textarea>') +
      '<div class="btnrow">' +
        '<button class="btn ok" type="submit" name="decision" value="Approved">' + UI.esc(T('pa.approve')) + '</button>' +
        '<button class="btn danger" type="submit" name="decision" value="Rejected">' + UI.esc(T('pa.reject')) + '</button>' +
      '</div>' +
    '</form>';
  UI.sheet(body);
};

Screens.insurerForms = {
  paDecide: function (form, submitter) {
    var decision = (submitter && submitter.value) || 'Approved';
    var amount = Number(form.amount.value || 0);
    var reason = form.reason_code.value;
    if (decision === 'Rejected' && !reason) { UI.toast(T('pa.rejectReason')); return; }
    var pa = Store.decidePreauth(form.getAttribute('data-id'), {
      status: decision, amount: amount,
      reason_code: decision === 'Rejected' ? reason : null,
      reason_text: decision === 'Rejected' ? T('r.' + reason) : '', note: form.note.value
    });
    UI.closeSheet();
    UI.toast(decision === 'Approved' ? T('pa.approvedToast') : T('pa.rejectedToast'));
    App.render();
    return pa;
  }
};

/* ---------------- claims inbox ---------------- */
Screens.inbox = function () {
  var db = Store.get();
  var list = db.claims.filter(function (c) { return c.status === 'Submitted'; })
    .sort(function (a, b) { return a.submitted_at < b.submitted_at ? 1 : -1; });
  var rows = list.map(function (c) {
    var prov = Rules.provider(db, c.provider_id);
    return {
      id: c.id, click: 'claimInsOpen',
      cells: [
        '<span class="main mono">' + UI.esc(c.ref) + '</span><div class="sub">' + UI.esc(UI.dt(c.service_date)) + '</div>',
        UI.esc(prov ? prov.name : ''),
        patientName(db, c.patient_id),
        UI.money(c.gross_amount),
        UI.claimPill(c.status)
      ]
    };
  });
  return {
    html: UI.pagehead(T('i.claimsTitle'), UI.esc(T('i.claimsSub')),
      '<button class="btn primary" data-act="claimAutoAll">' + UI.esc(T('cl.runAutoAll')) + '</button>') +
      UI.card(null, rows.length ? UI.table([
        { label: T('c.ref') }, { label: T('c.provider') }, { label: T('c.patient') },
        { label: T('c.total'), num: true }, { label: T('c.status') }
      ], rows) : UI.empty(T('c.nothing'), T('cl.valid')))
  };
};

Actions.claimAutoAll = function () {
  var n = Store.adjudicateAll();
  UI.toast(T('cl.autoDone') + ' · ' + n);
  App.render();
};

Actions.claimAuto = function (data) {
  var c = Store.adjudicate(data.id);
  UI.closeSheet();
  if (!c) return;
  UI.toast(c.status === 'UnderReview' ? T('cl.toReview') : T('cl.autoDone'));
  App.render();
};

Actions.claimInsOpen = function (data) {
  var claim = Rules.claimById(Store.get(), data.id);
  if (!claim) return;
  var actions = '';
  if (claim.status === 'Submitted') {
    actions = '<button class="btn primary" data-act="claimAuto" data-id="' + claim.id + '">' + UI.esc(T('cl.runAuto')) + '</button>';
  } else if (claim.status === 'UnderReview') {
    actions = '<button class="btn primary" data-act="claimDecideOpen" data-id="' + claim.id + '">' + UI.esc(T('i.decide')) + '</button>';
  }
  UI.sheet(Shared.claimSheet(claim, { actions: actions }));
};

/* ---------------- manual review ---------------- */
Screens.review = function () {
  var db = Store.get();
  var list = db.claims.filter(function (c) { return c.status === 'UnderReview'; });
  var rows = list.map(function (c) {
    var prov = Rules.provider(db, c.provider_id);
    var calc = Rules.computeLines(db, c);
    return {
      id: c.id, click: 'claimDecideOpen',
      cells: [
        '<span class="main mono">' + UI.esc(c.ref) + '</span><div class="sub">' + UI.esc(UI.dt(c.service_date)) + '</div>',
        UI.esc(prov ? prov.name : ''),
        patientName(db, c.patient_id),
        UI.money(c.gross_amount),
        UI.money(calc.approved),
        c.fraud && c.fraud.score ? String(c.fraud.score) : '—'
      ]
    };
  });
  return {
    html: UI.pagehead(T('i.reviewTitle'), UI.esc(T('i.reviewSub'))) +
      UI.card(null, rows.length ? UI.table([
        { label: T('c.ref') }, { label: T('c.provider') }, { label: T('c.patient') },
        { label: T('c.total'), num: true }, { label: T('c.allowed'), num: true }, { label: T('cl.fraud') }
      ], rows) : UI.empty(T('i.noReview'), T('i.reviewSub')))
  };
};

Actions.claimDecideOpen = function (data) {
  var db = Store.get();
  var claim = Rules.claimById(db, data.id);
  if (!claim) return;
  var calc = Rules.computeLines(db, claim);
  var reasons = ['ADJ-MANUAL', 'ADJ-NOTCOVERED', 'ADJ-TARIFF', 'ADJ-LIMIT', 'ADJ-NOAUTH'];
  var body = Shared.claimSheet(claim, {
    actions: '<form data-form="claimDecide" data-id="' + claim.id + '" style="width:100%">' +
      '<div class="inline2">' +
        UI.field(T('i.approveAmount'), '<input type="number" name="amount" min="0" step="1" value="' + calc.approved + '">',
          T('c.total') + ' ' + UI.money(claim.gross_amount)) +
        UI.field(T('c.reason'), '<select name="reason_code">' + UI.options(reasons.map(function (r) { return { value: r, label: T('r.' + r) }; }), 'ADJ-MANUAL') + '</select>') +
      '</div>' +
      UI.field(T('i.deductionNote'), '<textarea name="note" placeholder="' + UI.esc(T('i.decisionSub')) + '"></textarea>') +
      '<div class="btnrow">' +
        '<button class="btn ok" type="submit">' + UI.esc(T('i.decide')) + '</button>' +
        '<button class="btn" type="button" data-act="sheetClose">' + UI.esc(T('c.cancel')) + '</button>' +
      '</div></form>'
  });
  UI.sheet(body);
};

Screens.insurerForms.claimDecide = function (form) {
  var id = form.getAttribute('data-id');
  var amount = Number(form.amount.value || 0);
  Store.decideClaim(id, { amount: amount, reason_code: form.reason_code.value, note: form.note.value });
  UI.closeSheet();
  UI.toast(T('i.decidedToast'));
  App.render();
};

/* ---------------- fraud ---------------- */
Screens.fraud = function () {
  var db = Store.get();
  var list = db.claims.filter(function (c) {
    return c.fraud && c.fraud.score >= Rules.FRAUD_THRESHOLD && !c.fraud_review;
  });
  var rows = list.map(function (c) {
    var prov = Rules.provider(db, c.provider_id);
    return {
      id: c.id, click: 'fraudOpen',
      cells: [
        '<span class="main mono">' + UI.esc(c.ref) + '</span><div class="sub">' + UI.esc(UI.dt(c.service_date)) + '</div>',
        UI.esc(prov ? prov.name : ''),
        patientName(db, c.patient_id),
        UI.money(c.gross_amount),
        '<span class="pill p-warn nodot">' + c.fraud.score + '</span>',
        UI.esc(c.fraud.flags.map(function (f) { return T('r.' + f.code); }).join(' · '))
      ]
    };
  });
  return {
    html: UI.pagehead(T('i.fraudTitle'), UI.esc(T('i.fraudSub'))) +
      UI.card(null, rows.length ? UI.table([
        { label: T('c.ref') }, { label: T('c.provider') }, { label: T('c.patient') },
        { label: T('c.total'), num: true }, { label: T('cl.fraud') }, { label: T('c.reason') }
      ], rows) : UI.empty(T('i.noFraud'), T('i.fraudSub')))
  };
};

Actions.fraudOpen = function (data) {
  var claim = Rules.claimById(Store.get(), data.id);
  if (!claim) return;
  var actions = '<button class="btn danger" data-act="fraudReview" data-id="' + claim.id + '" data-decision="confirmed">' + UI.esc(T('i.confirmFraud')) + '</button>' +
    '<button class="btn" data-act="fraudReview" data-id="' + claim.id + '" data-decision="dismissed">' + UI.esc(T('i.dismissFraud')) + '</button>' +
    (claim.status === 'UnderReview' ? '<button class="btn primary" data-act="claimDecideOpen" data-id="' + claim.id + '">' + UI.esc(T('i.decide')) + '</button>' : '');
  UI.sheet(Shared.claimSheet(claim, { actions: actions }));
};

Actions.fraudReview = function (data) {
  Store.reviewFraud(data.id, data.decision);
  UI.closeSheet();
  UI.toast(data.decision === 'confirmed' ? T('i.fraudConfirmed') : T('i.fraudDismissed'));
  App.render();
};

/* ---------------- settlements ---------------- */
Screens.settlements = function () {
  var db = Store.get();
  var pending = Store.pendingForSettlement();
  var groups = {};
  pending.forEach(function (c) {
    var key = c.provider_id + '|' + c.service_date.slice(0, 7);
    groups[key] = groups[key] || { provider_id: c.provider_id, period: c.service_date.slice(0, 7), count: 0, net: 0, billed: 0 };
    groups[key].count++;
    groups[key].net += c.adjudication.insurer_share;
    groups[key].billed += c.gross_amount;
  });
  var gList = Object.keys(groups).map(function (k) { return groups[k]; })
    .sort(function (a, b) { return a.period < b.period ? 1 : -1; });

  var groupRows = gList.map(function (g) {
    var prov = Rules.provider(db, g.provider_id);
    return {
      cells: [
        UI.esc(prov ? prov.name : ''),
        UI.esc(UI.monthLabel(g.period)),
        String(g.count),
        UI.money(g.net),
        '<button class="btn sm primary" data-act="settleCreate" data-provider="' + g.provider_id + '" data-period="' + g.period + '">' + UI.esc(T('i.createBatch')) + '</button>'
      ]
    };
  });

  var rows = db.settlements.map(function (x) {
    var prov = Rules.provider(db, x.provider_id);
    return {
      id: x.id, click: 'settleOpen',
      cells: [
        '<span class="main mono">' + UI.esc(x.ref) + '</span><div class="sub">' + UI.esc(UI.dt(x.created_at)) + '</div>',
        UI.esc(prov ? prov.name : ''),
        UI.esc(UI.monthLabel(x.period)),
        String(x.claim_ids.length),
        UI.money(x.net),
        UI.settlePill(x.status)
      ]
    };
  });

  return {
    html: UI.pagehead(T('i.settleTitle'), UI.esc(T('i.settleSub'))) +
      '<div class="stack">' +
        UI.card(T('i.createBatch'), groupRows.length ? UI.table([
          { label: T('c.provider') }, { label: T('c.period') }, { label: T('c.claimsCount'), num: true },
          { label: T('c.net'), num: true }, { label: '' }
        ], groupRows) : UI.empty(T('i.noBatch'), T('h.awaitingPayment'))) +
        UI.card(T('nav.settlements'), rows.length ? UI.table([
          { label: T('c.ref') }, { label: T('c.provider') }, { label: T('c.period') },
          { label: T('c.claimsCount'), num: true }, { label: T('c.net'), num: true }, { label: T('c.status') }
        ], rows) : UI.empty(T('c.nothing'), T('i.settleSub'))) +
      '</div>'
  };
};

Actions.settleCreate = function (data) {
  var stl = Store.createSettlement(data.provider, data.period);
  UI.toast(stl ? T('i.batchCreated') + ' · ' + stl.ref : T('i.noBatch'));
  App.render();
};

/* ---------------- registry ---------------- */
Screens.registry = function () {
  var db = Store.get();
  var q = IS.regQ.toLowerCase();
  var list = db.patients.filter(function (p) {
    return !q || p.name.toLowerCase().indexOf(q) >= 0 || p.nid.indexOf(q) >= 0 || p.gov.toLowerCase().indexOf(q) >= 0;
  });
  var rows = list.map(function (p) {
    var used = Rules.usage(db, p, Rules.today());
    return {
      id: p.id, click: 'patientOpen',
      cells: [
        '<span class="main">' + UI.esc(p.name) + '</span><div class="sub mono">' + UI.esc(p.nid) + '</div>',
        UI.esc(p.gov),
        UI.esc(p.package_name),
        UI.patientPill(p.status),
        UI.money(used) + ' / ' + UI.money(p.annual_limit)
      ]
    };
  });
  return {
    html: UI.pagehead(T('i.registryTitle'), UI.esc(T('i.registrySub'))) +
      UI.card(null,
        '<form data-form="regSearch" class="searchbar" style="margin-bottom:10px">' +
          '<input type="search" name="q" value="' + UI.esc(IS.regQ) + '" placeholder="' + UI.esc(T('e.searchPh')) + '">' +
          '<button class="btn" type="submit">' + UI.esc(T('c.search')) + '</button>' +
        '</form>' +
        (rows.length ? UI.table([
          { label: T('c.patient') }, { label: T('e.gov') }, { label: T('e.package') },
          { label: T('c.status') }, { label: T('e.limit'), num: true }
        ], rows) : UI.empty(T('e.noPatient'))))
  };
};

Screens.registryForms = {
  regSearch: function (form) { IS.regQ = String(form.q.value || '').trim(); App.render(); }
};

Actions.patientOpen = function (data) {
  var db = Store.get();
  var p = Rules.patient(db, data.id);
  if (!p) return;
  var used = Rules.usage(db, p, Rules.today());
  var claims = db.claims.filter(function (c) { return c.patient_id === p.id; })
    .sort(function (a, b) { return a.service_date < b.service_date ? 1 : -1; }).slice(0, 6);
  var rows = claims.map(function (c) {
    return '<div class="lrow"><div class="l-main"><div class="l-t mono">' + UI.esc(c.ref) + '</div>' +
      '<div class="l-s">' + UI.esc(serviceName(db, c.lines[0].service_code)) + ' · ' + UI.esc(UI.dt(c.service_date)) + '</div></div>' +
      '<div class="l-r">' + UI.claimPill(c.status) + '</div></div>';
  }).join('');
  UI.sheet('<div class="sheet-h"><div><h3>' + UI.esc(p.name) + '</h3>' +
    '<div class="small muted">' + UI.esc(p.name_ar) + '</div></div>' +
    '<button class="x" data-act="sheetClose">×</button></div>' +
    '<div class="row" style="margin:8px 0 12px">' + UI.patientPill(p.status) + '</div>' +
    UI.kv([
      [T('e.nid'), '<span class="mono">' + UI.esc(p.nid) + '</span>'],
      [T('e.dob'), UI.esc(p.dob) + ' · ' + UI.esc(p.male ? T('e.male') : T('e.female'))],
      [T('e.gov'), UI.esc(p.gov)],
      [T('e.package'), UI.esc(p.package_name)],
      [T('e.window'), UI.esc(p.coverage_start) + ' → ' + UI.esc(p.coverage_end)],
      [T('e.limit'), UI.money(used) + ' / ' + UI.money(p.annual_limit)]
    ]) +
    '<div class="sep"></div><h4>' + UI.esc(T('nav.claims')) + '</h4>' +
    (rows || UI.empty(T('c.nothing'))));
};

/* ---------------- audit trail ---------------- */
Screens.audit = function () {
  var db = Store.get(), s = me();
  var entries = db.audit;
  if (s.role === 'hospital') {
    var mine = {};
    Store.providerClaims(s.org_id).forEach(function (c) { mine[c.ref] = 1; });
    db.preauths.filter(function (p) { return p.provider_id === s.org_id; }).forEach(function (p) { mine[p.ref] = 1; });
    entries = entries.filter(function (a) { return mine[a.entity_ref]; });
  }
  var filters = ['All', 'claim', 'preauth', 'settlement', 'fraud'];
  if (IS.auditFilter !== 'All') {
    entries = entries.filter(function (a) { return a.action.indexOf(IS.auditFilter) === 0; });
  }
  var chips = filters.map(function (f) {
    return '<button class="chipbtn' + (IS.auditFilter === f ? ' on' : '') + '" data-act="auditFilter" data-id="' + f + '">' +
      UI.esc(f === 'All' ? T('a.all') : f) + '</button>';
  }).join('');
  var rows = entries.slice(0, 80).map(function (a) {
    return {
      cells: [
        '<span class="main">' + UI.esc(UI.dtTime(a.ts)) + '</span>',
        UI.esc(a.actor) + '<div class="sub">' + UI.esc(T('role.' + a.role) || a.role) + '</div>',
        '<span class="mono small">' + UI.esc(a.action) + '</span>',
        '<span class="mono small">' + UI.esc(a.entity_ref) + '</span>',
        '<span class="small">' + UI.esc(UI.auditDetail(a.detail)) + '</span>'
      ]
    };
  });
  return {
    html: UI.pagehead(T('a.title'), UI.esc(T('a.sub'))) +
      UI.card(null, '<div class="scrollx" style="margin-bottom:10px">' + chips + '</div>' +
        (rows.length ? UI.table([
          { label: T('c.when') }, { label: T('c.actor') }, { label: T('c.action') },
          { label: T('c.entity') }, { label: 'Detail' }
        ], rows) + (entries.length > 80 ? '<div class="xs muted" style="margin-top:8px">' + UI.esc(T('c.showing', { n: 80, total: entries.length })) + '</div>' : '') : UI.empty(T('a.empty'))))
  };
};

Actions.auditFilter = function (data) { IS.auditFilter = data.id; App.render(); };
