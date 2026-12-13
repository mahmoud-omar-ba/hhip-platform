/* store.js — state, persistence, every mutation, and the numbers the dashboards read.
   Data lives in this browser's localStorage: the demo has no server. */
var ACCOUNTS = [
  { email: 'hospital@demo.hhip.eg', password: 'demo1234', role: 'hospital', name: 'Nadia Fouad', title: 'Billing officer', org_id: 'PRV-001' },
  { email: 'insurer@demo.hhip.eg',  password: 'demo1234', role: 'insurer',  name: 'Layla Haddad', title: 'Claims officer', org_id: 'HIA' },
  { email: 'ministry@demo.hhip.eg', password: 'demo1234', role: 'ministry', name: 'Omar Shawky', title: 'Policy analyst', org_id: 'MOHP' }
];

var Store = (function () {
  var KEY = 'hhip.db.v1';
  var SKEY = 'hhip.session.v1';
  var db = null;

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && parsed.claims && parsed.claims.length) { db = parsed; return db; }
      }
    } catch (e) { /* fall through to a fresh seed */ }
    db = SEED.build(new Date());
    save();
    return db;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { console.warn('Could not save demo data', e); }
  }
  function reset() { db = SEED.build(new Date()); save(); return db; }
  function get() { return db || load(); }

  /* ---------- session ---------- */
  function session() {
    try { var raw = localStorage.getItem(SKEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function signIn(email, password) {
    var acc = ACCOUNTS.filter(function (a) {
      return a.email.toLowerCase() === String(email || '').trim().toLowerCase() && a.password === password;
    })[0];
    if (!acc) return null;
    var s = { email: acc.email, role: acc.role, name: acc.name, title: acc.title, org_id: acc.org_id };
    localStorage.setItem(SKEY, JSON.stringify(s));
    return s;
  }
  function signOut() { localStorage.removeItem(SKEY); }

  /* ---------- helpers ---------- */
  function log(role, actor, action, entity, ref, detail) {
    db.audit.unshift({
      id: 'AUD-' + pad(++db.seq.aud, 5), ts: Rules.nowStamp(), actor: actor, role: role,
      action: action, entity: entity, entity_ref: ref, detail: detail || ''
    });
    if (db.audit.length > 600) db.audit.length = 600;
  }
  function nextRef(prefix, seqKey, dateStr) {
    db.seq[seqKey] = (db.seq[seqKey] || 0) + 1;
    return prefix + '-' + (dateStr || Rules.today()).slice(0, 4) + '-' + pad(db.seq[seqKey], 4);
  }
  function providerClaims(providerId) {
    return db.claims.filter(function (c) { return c.provider_id === providerId; });
  }
  function claimsVisible(s) {
    if (!s) return [];
    if (s.role === 'hospital') return providerClaims(s.org_id);
    return db.claims.slice();
  }

  /* ---------- pre-authorisation ---------- */
  function submitPreauth(input) {
    var s = session();
    var encId = null;
    if (input.encounter_id) encId = input.encounter_id;
    else {
      var svc = Rules.svc(db, input.service_code);
      var enc = {
        id: 'ENC-' + pad(++db.seq.enc, 5), provider_id: input.provider_id, patient_id: input.patient_id,
        date: input.service_date, type: input.encounter_type || 'Outpatient',
        diagnosis_code: input.diagnosis_code || '', diagnosis_text: input.diagnosis_text || '',
        doctor: input.doctor || 'Dr. Hana Selim'
      };
      db.encounters.push(enc);
      encId = enc.id;
    }
    var svc2 = Rules.svc(db, input.service_code);
    var pa = {
      id: 'PA-' + pad(++db.seq.pa, 5), ref: nextRef('PA', 'pa', input.service_date),
      provider_id: input.provider_id, patient_id: input.patient_id, encounter_id: encId,
      service_codes: [input.service_code], diagnosis_code: input.diagnosis_code || '',
      requested_amount: Number(input.amount || (svc2 ? svc2.price : 0)),
      status: 'Submitted', decided_amount: 0, reason_code: null, reason_text: '',
      note: input.justification || '', submitted_at: Rules.today(), decided_at: null,
      decided_by: null, valid_until: null
    };
    db.preauths.unshift(pa);
    log('hospital', s ? s.name : 'Hospital user', 'preauth.submitted', 'preauth', pa.ref,
      'Pre-authorisation requested for ' + (svc2 ? svc2.name : input.service_code));
    save();
    return pa;
  }

  function decidePreauth(id, opts) {
    var s = session();
    var pa = Rules.preauth(db, id);
    if (!pa) return null;
    pa.status = opts.status;
    pa.decided_at = Rules.today();
    pa.decided_by = s ? s.name : 'Claims officer';
    pa.decided_amount = opts.status === 'Approved' ? Number(opts.amount || pa.requested_amount) : 0;
    pa.reason_code = opts.reason_code || null;
    pa.reason_text = opts.reason_text || '';
    pa.note = opts.note || '';
    pa.valid_until = opts.status === 'Approved' ? Rules.addDays(Rules.today(), 30) : null;
    log('insurer', pa.decided_by, opts.status === 'Approved' ? 'preauth.approved' : 'preauth.rejected',
      'preauth', pa.ref, opts.status === 'Approved'
        ? 'Approved ' + pa.decided_amount + ' EGP'
        : (opts.reason_text || 'Rejected'));
    save();
    return pa;
  }

  /* ---------- claims ---------- */
  function createClaim(input) {
    var s = session();
    var enc = null;
    if (input.encounter_id) enc = Rules.encounter(db, input.encounter_id);
    if (!enc) {
      var svc0 = Rules.svc(db, input.lines[0].service_code);
      enc = {
        id: 'ENC-' + pad(++db.seq.enc, 5), provider_id: input.provider_id, patient_id: input.patient_id,
        date: input.service_date, type: input.encounter_type || 'Outpatient',
        diagnosis_code: input.diagnosis_code || '', diagnosis_text: input.diagnosis_text || '',
        doctor: input.doctor || 'Dr. Hana Selim'
      };
      db.encounters.push(enc);
      var _s = svc0;
    }
    var lines = input.lines.map(function (l) {
      var qty = Number(l.qty || 1);
      var price = Number(l.unit_price);
      return { service_code: l.service_code, qty: qty, unit_price: price, line_total: Math.round(price * qty) };
    });
    var gross = lines.reduce(function (a, l) { return a + l.line_total; }, 0);
    var claim = {
      id: 'CLM-' + pad(++db.seq.clm, 5), ref: nextRef('CLM', 'clm', input.service_date),
      provider_id: input.provider_id, patient_id: input.patient_id, encounter_id: enc.id,
      preauth_id: input.preauth_id || null, service_date: input.service_date,
      submitted_at: Rules.today(), diagnosis_code: input.diagnosis_code || enc.diagnosis_code,
      lines: lines, gross_amount: Math.round(gross), status: 'Draft',
      validation: [], adjudication: null, fraud: null, settlement_id: null,
      submitted_by: s ? s.name : 'Hospital user', notes: input.notes || ''
    };
    db.claims.unshift(claim);
    save();
    return claim;
  }

  function submitClaim(id) {
    var s = session();
    var claim = Rules.claimById(db, id);
    if (!claim) return null;
    claim.validation = Rules.validate(db, claim);
    claim.status = 'Submitted';
    claim.submitted_at = Rules.today();
    claim.submitted_by = s ? s.name : 'Hospital user';
    log('hospital', claim.submitted_by, 'claim.submitted', 'claim', claim.ref,
      'Claim submitted for ' + (Rules.patient(db, claim.patient_id) || {}).name);
    save();
    return claim;
  }

  function adjudicate(id) {
    var claim = Rules.claimById(db, id);
    if (!claim) return null;
    Rules.decide(db, claim);
    var who = 'Auto rules engine';
    var detail = claim.status === 'UnderReview'
      ? 'Sent to manual review'
      : 'Approved ' + claim.adjudication.approved_amount + ' of ' + claim.gross_amount + ' EGP';
    log('insurer', who, 'claim.' + (claim.status === 'Denied' ? 'denied' : claim.status === 'UnderReview' ? 'referred' : 'adjudicated'),
      'claim', claim.ref, detail);
    save();
    return claim;
  }

  function adjudicateAll(filterProviderId) {
    var n = 0;
    db.claims.slice().forEach(function (c) {
      if (c.status !== 'Submitted') return;
      if (filterProviderId && c.provider_id !== filterProviderId) return;
      Rules.decide(db, c);
      n++;
    });
    if (n) log('insurer', 'Auto rules engine', 'claim.bulk_adjudicated', 'batch', String(n), n + ' claims adjudicated');
    save();
    return n;
  }

  function decideClaim(id, opts) {
    var s = session();
    var claim = Rules.claimById(db, id);
    if (!claim) return null;
    Rules.manualDecide(db, claim, {
      actor: s ? s.name : 'Claims officer',
      amount: opts.amount, reason_code: opts.reason_code, note: opts.note
    });
    log('insurer', claim.adjudication.decided_by,
      'claim.' + (claim.status === 'Denied' ? 'denied' : claim.status === 'Approved' ? 'approved' : 'partially_approved'),
      'claim', claim.ref, 'Manual decision: ' + claim.adjudication.approved_amount + ' of ' + claim.gross_amount + ' EGP');
    save();
    return claim;
  }

  function reviewFraud(id, decision) {
    var s = session();
    var claim = Rules.claimById(db, id);
    if (!claim) return null;
    claim.fraud_review = { status: decision, by: s ? s.name : 'Claims officer', at: Rules.nowStamp() };
    log('insurer', claim.fraud_review.by, 'fraud.' + decision, 'claim', claim.ref,
      decision === 'confirmed' ? 'Fraud signal confirmed' : 'Fraud signal dismissed');
    save();
    return claim;
  }

  /* ---------- settlements ---------- */
  function pendingForSettlement() {
    return db.claims.filter(function (c) {
      return (c.status === 'Approved' || c.status === 'PartiallyApproved') && !c.settlement_id;
    });
  }
  function createSettlement(providerId, period) {
    var s = session();
    var list = pendingForSettlement().filter(function (c) {
      return c.provider_id === providerId && c.service_date.slice(0, 7) === period;
    });
    if (!list.length) return null;
    var stl = {
      id: 'STL-' + pad(++db.seq.stl, 4), ref: nextRef('STL', 'stl', period + '-01'),
      provider_id: providerId, period: period,
      claim_ids: list.map(function (c) { return c.id; }),
      billed: list.reduce(function (a, c) { return a + c.gross_amount; }, 0),
      approved: list.reduce(function (a, c) { return a + c.adjudication.approved_amount; }, 0),
      net: list.reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0),
      status: 'Prepared', created_at: Rules.today(), paid_at: null, paid_by: null,
      method: 'Bank transfer', payment_ref: null
    };
    list.forEach(function (c) { c.settlement_id = stl.id; });
    db.settlements.unshift(stl);
    log('insurer', s ? s.name : 'Claims officer', 'settlement.created', 'settlement', stl.ref,
      list.length + ' claims batched for ' + (Rules.provider(db, providerId) || {}).name);
    save();
    return stl;
  }
  function paySettlement(id) {
    var s = session();
    var stl = Rules.settlement(db, id);
    if (!stl) return null;
    stl.status = 'Paid';
    stl.paid_at = Rules.today();
    stl.paid_by = s ? s.name : 'Claims officer';
    stl.payment_ref = 'TRF-' + stl.period.replace('-', '') + '-' + pad(db.seq.stl, 3);
    stl.claim_ids.forEach(function (cid) {
      var c = Rules.claimById(db, cid);
      if (c) c.status = 'Paid';
    });
    log('insurer', stl.paid_by, 'settlement.paid', 'settlement', stl.ref,
      'Paid ' + stl.net + ' EGP, reference ' + stl.payment_ref);
    save();
    return stl;
  }

  /* ---------- analytics ---------- */
  function monthsBack(n) {
    var out = [], d = new Date();
    d.setDate(1);
    for (var i = 0; i < n; i++) {
      out.unshift(d.getFullYear() + '-' + pad(d.getMonth() + 1));
      d.setMonth(d.getMonth() - 1);
    }
    return out;
  }

  function stats(claimsIn) {
    var claims = claimsIn || db.claims;
    var decided = claims.filter(function (c) { return !!c.adjudication; });
    var approvedish = claims.filter(function (c) { return ['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) >= 0; });
    var denied = claims.filter(function (c) { return c.status === 'Denied'; });
    var billed = claims.reduce(function (a, c) { return a + c.gross_amount; }, 0);
    var insurerSpend = approvedish.reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0);
    var patientShare = approvedish.reduce(function (a, c) { return a + c.adjudication.patient_share; }, 0);
    var settled = claims.filter(function (c) { return c.status === 'Paid'; })
      .reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0);
    var pending = pendingForSettlement().filter(function (c) { return claims.indexOf(c) >= 0; })
      .reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0);
    var months = monthsBack(6).map(function (m) {
      var list = claims.filter(function (c) { return c.service_date.slice(0, 7) === m; });
      var okList = list.filter(function (c) { return ['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) >= 0; });
      return {
        month: m, count: list.length,
        approved: okList.length,
        denied: list.filter(function (c) { return c.status === 'Denied'; }).length,
        spend: okList.reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0)
      };
    });
    var reasons = {};
    claims.forEach(function (c) {
      if (!c.adjudication) return;
      c.adjudication.deductions.forEach(function (d) {
        if (!reasons[d.reason_code]) reasons[d.reason_code] = { code: d.reason_code, count: 0, amount: 0 };
        reasons[d.reason_code].count++;
        reasons[d.reason_code].amount += d.amount || 0;
      });
    });
    var topReasons = Object.keys(reasons).map(function (k) { return reasons[k]; })
      .sort(function (a, b) { return b.amount - a.amount; }).slice(0, 6);
    var byProvider = db.providers.map(function (p) {
      var list = claims.filter(function (c) { return c.provider_id === p.id; });
      var ok = list.filter(function (c) { return ['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) >= 0; });
      var dec = list.filter(function (c) { return c.adjudication || c.status === 'Denied'; });
      return {
        provider: p, count: list.length,
        approvalRate: dec.length ? Math.round(ok.length / dec.length * 100) : 0,
        spend: ok.reduce(function (a, c) { return a + c.adjudication.insurer_share; }, 0),
        flags: list.filter(function (c) { return c.fraud && c.fraud.score >= Rules.FRAUD_THRESHOLD; }).length
      };
    }).sort(function (a, b) { return b.spend - a.spend; });
    var byGov = {};
    db.patients.forEach(function (p) {
      var g = byGov[p.gov] = byGov[p.gov] || { gov: p.gov, beneficiaries: 0, active: 0, claims: 0, spend: 0 };
      g.beneficiaries++;
      if (p.status === 'Active') g.active++;
    });
    claims.forEach(function (c) {
      var p = Rules.patient(db, c.patient_id);
      if (!p || !byGov[p.gov]) return;
      byGov[p.gov].claims++;
      if (c.adjudication && ['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) >= 0) byGov[p.gov].spend += c.adjudication.insurer_share;
    });
    return {
      total: claims.length,
      decided: decided.length,
      approvedCount: approvedish.length,
      deniedCount: denied.length,
      underReview: claims.filter(function (c) { return c.status === 'UnderReview'; }).length,
      submitted: claims.filter(function (c) { return c.status === 'Submitted'; }).length,
      billed: billed, insurerSpend: insurerSpend, patientShare: patientShare,
      settled: settled, pending: pending,
      approvalRate: decided.length ? Math.round(approvedish.length / decided.length * 100) : 0,
      months: months, topReasons: topReasons, byProvider: byProvider,
      byGov: Object.keys(byGov).map(function (k) { return byGov[k]; }).sort(function (a, b) { return b.spend - a.spend; }),
      beneficiaries: db.patients.length,
      activeBeneficiaries: db.patients.filter(function (p) { return p.status === 'Active'; }).length,
      fraudOpen: claims.filter(function (c) { return c.fraud && c.fraud.score >= Rules.FRAUD_THRESHOLD && !c.fraud_review; }).length,
      preauthWaiting: db.preauths.filter(function (p) { return p.status === 'Submitted'; }).length,
      avgPerClaim: approvedish.length ? Math.round(insurerSpend / approvedish.length) : 0
    };
  }

  return {
    load: load, save: save, reset: reset, get: get,
    session: session, signIn: signIn, signOut: signOut, log: log,
    providerClaims: providerClaims, claimsVisible: claimsVisible,
    submitPreauth: submitPreauth, decidePreauth: decidePreauth,
    createClaim: createClaim, submitClaim: submitClaim, adjudicate: adjudicate, adjudicateAll: adjudicateAll,
    decideClaim: decideClaim, reviewFraud: reviewFraud,
    pendingForSettlement: pendingForSettlement, createSettlement: createSettlement, paySettlement: paySettlement,
    stats: stats, monthsBack: monthsBack
  };
})();
