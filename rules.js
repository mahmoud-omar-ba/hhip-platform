/* rules.js — the coverage and payment rules.
   One implementation, used both by the seeded history and by every live action,
   so a claim decided by the rules engine today behaves exactly like one from
   four months ago. */
var Rules = (function () {

  var AUTO_LIMIT = 5000;      /* above this, a human decides */
  var FRAUD_THRESHOLD = 40;

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function addDays(isoStr, n) {
    var d = new Date(isoStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }
  function nowStamp() {
    var d = new Date();
    return iso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function svc(db, code) { return db.services.filter(function (s) { return s.code === code; })[0] || null; }
  function pkg(db, id) { return db.packages.filter(function (p) { return p.id === id; })[0] || null; }
  function patient(db, id) { return db.patients.filter(function (p) { return p.id === id; })[0] || null; }
  function provider(db, id) { return db.providers.filter(function (p) { return p.id === id; })[0] || null; }
  function encounter(db, id) { return db.encounters.filter(function (e) { return e.id === id; })[0] || null; }
  function preauth(db, id) { return db.preauths.filter(function (p) { return p.id === id; })[0] || null; }
  function settlement(db, id) { return db.settlements.filter(function (s) { return s.id === id; })[0] || null; }
  function claimById(db, id) { return db.claims.filter(function (c) { return c.id === id; })[0] || null; }

  /* what the insurer has already paid out for this person in the last 12 months */
  function usage(db, pat, asOf) {
    var ref = asOf || today();
    var from = addDays(ref, -365);
    var sum = 0;
    db.claims.forEach(function (c) {
      if (c.patient_id !== pat.id) return;
      if (['Approved', 'PartiallyApproved', 'Paid'].indexOf(c.status) < 0) return;
      if (c.service_date < from || c.service_date > ref) return;
      if (c.adjudication) sum += c.adjudication.insurer_share || 0;
    });
    return sum + (pat.opening_used || 0);
  }

  /* the coverage decision for one service on one date */
  function eligibility(db, pat, serviceCode, date) {
    var s = svc(db, serviceCode);
    var p = pat ? pkg(db, pat.package_id) : null;
    var checks = [], reasons = [];
    if (!pat) {
      return { ok: false, checks: [{ key: 'r.CHK-FOUND', pass: false }], reasons: [{ code: 'ADJ-ELIG' }], insurerPays: 0, patientShare: 0, price: 0, coverPct: 0, remaining: 0, preauthRequired: false };
    }
    var price = s ? s.price : 0;
    var coverPct = s ? s.cover : 0;
    var copay = p ? p.copay : 0;
    var used = usage(db, pat, date);
    var remaining = Math.max(0, (pat.annual_limit || (p ? p.limit : 0)) - used);

    checks.push({ key: 'r.CHK-FOUND', pass: true });
    var activeOk = pat.status === 'Active';
    checks.push({ key: 'r.CHK-STATUS', pass: activeOk, value: pat.status });
    if (!activeOk) reasons.push({ code: pat.status === 'Suspended' ? 'ADJ-SUSPENDED' : 'ADJ-EXPIRED', value: pat.status });

    var inWindow = date >= pat.coverage_start && date <= pat.coverage_end;
    checks.push({ key: 'r.CHK-WINDOW', pass: inWindow, value: pat.coverage_start + ' → ' + pat.coverage_end });
    if (!inWindow) reasons.push({ code: 'ADJ-WINDOW' });

    var waitOk = true;
    if (p && p.waiting > 0) {
      waitOk = daysBetween(pat.coverage_start, date) >= p.waiting;
      checks.push({ key: 'r.CHK-WAIT', pass: waitOk, value: p.waiting + ' days' });
      if (!waitOk) reasons.push({ code: 'ADJ-WAIT', value: p.waiting });
    } else {
      checks.push({ key: 'r.CHK-WAIT', pass: true, value: '0 days' });
    }

    var coveredOk = !!s && coverPct > 0;
    checks.push({ key: 'r.CHK-COVERED', pass: coveredOk, value: s ? coverPct + '%' : '—' });
    if (!coveredOk) reasons.push({ code: 'ADJ-NOTCOVERED' });

    var limitOk = remaining > 0;
    checks.push({ key: 'r.CHK-LIMIT', pass: limitOk, value: remaining });
    if (!limitOk) reasons.push({ code: 'ADJ-LIMIT' });

    var coveredBase = price * coverPct / 100;
    var capBase = Math.min(coveredBase, remaining);
    var insurerPays = Math.round(capBase * (1 - copay / 100));
    var patientShare = Math.round(price - insurerPays);
    if (coveredBase > remaining && remaining > 0) reasons.push({ code: 'ADJ-LIMIT', value: remaining });

    var ok = activeOk && inWindow && waitOk && coveredOk && limitOk;
    return {
      ok: ok, price: price, coverPct: coverPct, copay: copay,
      insurerPays: ok ? insurerPays : 0, patientShare: ok ? patientShare : price,
      remaining: remaining, used: used, preauthRequired: !!(s && s.preauth),
      referralRequired: !!(s && s.referral), checks: checks, reasons: reasons,
      svc: s, pkg: p
    };
  }

  /* submission-time validation: hard errors stop a claim, warnings do not */
  function validate(db, claim) {
    var out = [];
    var pat = patient(db, claim.patient_id);
    var prov = provider(db, claim.provider_id);
    var todayIso = today();
    if (!pat) out.push({ code: 'V-ELIG', level: 'error' });
    if (claim.service_date > todayIso) out.push({ code: 'V-FUTURE', level: 'error' });
    if (daysBetween(claim.service_date, todayIso) > 90) out.push({ code: 'V-LATE', level: 'error' });
    if (!claim.diagnosis_code) out.push({ code: 'V-DIAG', level: 'error' });
    if (prov && prov.contract !== 'Active') out.push({ code: 'V-CONTRACT', level: 'error' });
    if (pat) {
      var e = eligibility(db, pat, (claim.lines[0] || {}).service_code, claim.service_date);
      if (!e.ok) out.push({ code: 'V-ELIG', level: 'error' });
    }
    claim.lines.forEach(function (l) {
      var s = svc(db, l.service_code);
      if (!s) { out.push({ code: 'V-TARIFF', level: 'error', value: l.service_code }); return; }
      if (l.qty > 5) out.push({ code: 'V-QTY', level: 'warning', value: l.qty });
      if (l.unit_price > s.price) out.push({ code: 'V-PRICE', level: 'warning', value: s.price });
      if (s.preauth) {
        var pa = claim.preauth_id ? preauth(db, claim.preauth_id) : null;
        var okPa = pa && pa.status === 'Approved' && pa.service_codes.indexOf(s.code) >= 0 && pa.patient_id === claim.patient_id;
        if (!okPa) out.push({ code: 'V-PREAUTH', level: 'error', value: s.code });
      }
      var dup = db.claims.some(function (c) {
        if (c.id === claim.id) return false;
        if (c.patient_id !== claim.patient_id || c.service_date !== claim.service_date) return false;
        if (['Denied'].indexOf(c.status) >= 0) return false;
        return c.lines.some(function (x) { return x.service_code === l.service_code; });
      });
      if (dup) out.push({ code: 'V-DUP', level: 'error', value: s.code });
    });
    return out;
  }

  /* pattern checks that raise a fraud signal */
  function fraud(db, claim) {
    var flags = [], score = 0;
    var main = claim.lines[0] || {};
    var s = svc(db, main.service_code);
    var sameDay = db.claims.filter(function (c) {
      if (c.id === claim.id) return false;
      if (c.patient_id !== claim.patient_id || c.service_date !== claim.service_date) return false;
      if (c.provider_id === claim.provider_id) return false;
      return c.lines.some(function (l) { return l.service_code === main.service_code; });
    });
    if (sameDay.length) { flags.push({ code: 'FRD-REPEAT', info: sameDay.length + 1 }); score += 45; }
    var window = db.claims.filter(function (c) {
      if (c.id === claim.id || c.patient_id !== claim.patient_id) return false;
      return Math.abs(daysBetween(c.service_date, claim.service_date)) <= 7;
    });
    if (window.length >= 3) { flags.push({ code: 'FRD-VOLUME', info: window.length + 1 }); score += 25; }
    if (s && claim.gross_amount > s.price * 2.5) { flags.push({ code: 'FRD-AMOUNT', info: Math.round(claim.gross_amount / s.price * 10) / 10 }); score += 35; }
    var provClaims = db.claims.filter(function (c) { return c.provider_id === claim.provider_id && c.adjudication; });
    if (provClaims.length >= 8) {
      var denied = provClaims.filter(function (c) { return c.status === 'Denied'; }).length;
      var rate = denied / provClaims.length;
      if (rate > 0.3) { flags.push({ code: 'FRD-PROVIDER', info: Math.round(rate * 100) }); score += 20; }
    }
    return { score: Math.min(score, 100), flags: flags };
  }

  /* the arithmetic: what is allowed, what the insurer pays, what the patient pays */
  function computeLines(db, claim) {
    var pat = patient(db, claim.patient_id);
    var prov = provider(db, claim.provider_id);
    var p = pat ? pkg(db, pat.package_id) : null;
    var copay = p ? p.copay : 0;
    var deductions = [];
    var approved = 0, insurer = 0, patientPay = 0;
    var blocked = null;

    if (prov && prov.contract !== 'Active') blocked = 'ADJ-PROVIDER';
    if (!blocked && pat) {
      var e = eligibility(db, pat, (claim.lines[0] || {}).service_code, claim.service_date);
      if (!e.ok) blocked = (e.reasons[0] || {}).code || 'ADJ-ELIG';
    }
    var dup = db.claims.some(function (c) {
      if (c.id === claim.id) return false;
      if (c.patient_id !== claim.patient_id || c.service_date !== claim.service_date) return false;
      if (c.status === 'Denied') return false;
      var codes = claim.lines.map(function (l) { return l.service_code; });
      return c.lines.some(function (l) { return codes.indexOf(l.service_code) >= 0; });
    });
    if (!blocked && dup) blocked = 'ADJ-DUP';

    if (blocked) {
      return {
        blocked: blocked, deductions: [{ reason_code: blocked, amount: claim.gross_amount }],
        approved: 0, insurer: 0, patientPay: 0, lines: []
      };
    }

    var remaining = pat ? Math.max(0, (pat.annual_limit || 0) - usage(db, pat, claim.service_date)) : 0;
    var lines = claim.lines.map(function (l) {
      var s = svc(db, l.service_code);
      var row = { service_code: l.service_code, qty: l.qty, billed: l.line_total, allowed: 0, insurer: 0, patient: 0, status: 'approved' };
      if (!s || s.cover === 0) {
        row.status = 'denied';
        deductions.push({ reason_code: 'ADJ-NOTCOVERED', amount: l.line_total, service_code: l.service_code });
        return row;
      }
      var tariff = s.price * l.qty;
      var allowed = Math.min(l.line_total, tariff);
      if (l.line_total > tariff) {
        deductions.push({ reason_code: 'ADJ-TARIFF', amount: l.line_total - tariff, service_code: l.service_code });
      }
      if (s.preauth) {
        var pa = claim.preauth_id ? preauth(db, claim.preauth_id) : null;
        if (!pa || pa.status !== 'Approved' || pa.service_codes.indexOf(s.code) < 0 || pa.patient_id !== claim.patient_id) {
          row.status = 'denied';
          deductions.push({ reason_code: 'ADJ-NOAUTH', amount: allowed, service_code: l.service_code });
          return row;
        }
        if (pa.decided_amount && allowed > pa.decided_amount) {
          deductions.push({ reason_code: 'ADJ-PREAUTH', amount: allowed - pa.decided_amount, service_code: l.service_code });
          allowed = pa.decided_amount;
        }
      }
      var coveredBase = allowed * s.cover / 100;
      var ins = Math.round(coveredBase * (1 - copay / 100));
      if (ins > remaining) {
        deductions.push({ reason_code: 'ADJ-LIMIT', amount: ins - remaining, service_code: l.service_code });
        ins = remaining;
      }
      remaining -= ins;
      row.allowed = allowed;
      row.insurer = ins;
      row.patient = allowed - ins;
      approved += allowed; insurer += ins; patientPay += row.patient;
      return row;
    });

    return { blocked: null, deductions: deductions, approved: approved, insurer: insurer, patientPay: patientPay, lines: lines };
  }

  function decide(db, claim, actorName) {
    var f = fraud(db, claim);
    claim.fraud = f;
    var calc = computeLines(db, claim);
    var gross = claim.gross_amount;

    if (calc.blocked) {
      claim.status = 'Denied';
      claim.adjudication = {
        decided_at: nowStamp(), decided_by: 'Auto rules engine', mode: 'Automatic',
        approved_amount: 0, insurer_share: 0, patient_share: 0,
        deductions: calc.deductions, lines: [], note: ''
      };
      return claim;
    }
    if (gross > AUTO_LIMIT || f.score >= FRAUD_THRESHOLD) {
      claim.status = 'UnderReview';
      claim.adjudication = null;
      return claim;
    }
    var status = calc.approved <= 0 ? 'Denied'
      : (calc.approved < gross ? 'PartiallyApproved' : 'Approved');
    claim.status = status;
    claim.adjudication = {
      decided_at: nowStamp(), decided_by: 'Auto rules engine', mode: 'Automatic',
      approved_amount: calc.approved, insurer_share: calc.insurer, patient_share: calc.patientPay,
      deductions: calc.deductions, lines: calc.lines, note: ''
    };
    return claim;
  }

  function manualDecide(db, claim, opts) {
    opts = opts || {};
    var calc = computeLines(db, claim);
    var gross = claim.gross_amount;
    var deductions = calc.deductions.slice();
    var approved = calc.approved, insurer = calc.insurer, patientPay = calc.patientPay;
    if (opts.amount !== undefined && opts.amount !== null && opts.amount !== '') {
      var want = Math.max(0, Math.min(Number(opts.amount), gross));
      if (want < approved) {
        deductions.push({ reason_code: opts.reason_code || 'ADJ-MANUAL', amount: approved - want });
        var ratio = approved > 0 ? want / approved : 0;
        approved = want;
        insurer = Math.round(insurer * ratio);
        patientPay = approved - insurer;
      }
    } else if (opts.reduce) {
      var cut = Math.round(approved * 0.15);
      deductions.push({ reason_code: 'ADJ-MANUAL', amount: cut });
      approved -= cut;
      insurer = Math.round(insurer * (approved / (approved + cut || 1)));
      patientPay = approved - insurer;
    }
    claim.status = approved <= 0 ? 'Denied' : (approved < gross ? 'PartiallyApproved' : 'Approved');
    claim.adjudication = {
      decided_at: nowStamp(), decided_by: opts.actor || 'Claims officer', mode: 'Manual',
      approved_amount: approved, insurer_share: insurer, patient_share: patientPay,
      deductions: deductions, lines: calc.lines, note: opts.note || ''
    };
    return claim;
  }

  function claimStatusTone(status) {
    return {
      Draft: 'neutral', Submitted: 'info', UnderReview: 'warn', Approved: 'ok',
      PartiallyApproved: 'warn', Denied: 'bad', Paid: 'ok'
    }[status] || 'neutral';
  }
  function preauthTone(status) {
    return { Submitted: 'info', Approved: 'ok', Rejected: 'bad' }[status] || 'neutral';
  }
  function patientTone(status) {
    return { Active: 'ok', Suspended: 'bad', Expired: 'neutral', Pending: 'warn' }[status] || 'neutral';
  }

  return {
    AUTO_LIMIT: AUTO_LIMIT, FRAUD_THRESHOLD: FRAUD_THRESHOLD,
    today: today, addDays: addDays, daysBetween: daysBetween, nowStamp: nowStamp,
    svc: svc, pkg: pkg, patient: patient, provider: provider, encounter: encounter,
    preauth: preauth, settlement: settlement, claimById: claimById,
    usage: usage, eligibility: eligibility, validate: validate, fraud: fraud,
    computeLines: computeLines, decide: decide, manualDecide: manualDecide,
    claimStatusTone: claimStatusTone, preauthTone: preauthTone, patientTone: patientTone
  };
})();
