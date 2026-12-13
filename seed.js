/* seed.js — reference data and the deterministic demo dataset.
   Everything here is synthetic. The generator builds six months of history so
   every screen has real numbers behind it, then the same Rules module that runs
   live adjudication is applied to it, so history and live behaviour agree. */
var SEED = (function () {

  var PACKAGES = [
    { id: 'PKG-COMP', name: 'Comprehensive health insurance', name_ar: 'التأمين الصحي الشامل', copay: 10, limit: 50000, waiting: 0, referral: true },
    { id: 'PKG-TAK',  name: 'Takaful & Karama',              name_ar: 'تكافل وكرامة',        copay: 0,  limit: 100000, waiting: 0,  referral: true },
    { id: 'PKG-WORK', name: 'Private sector worker scheme',   name_ar: 'العاملون بالقطاع الخاص', copay: 20, limit: 30000,  waiting: 30, referral: true },
    { id: 'PKG-STU',  name: 'Student scheme',                 name_ar: 'التأمين على الطلاب',   copay: 15, limit: 20000,  waiting: 14, referral: true }
  ];

  var SERVICES = [
    { code: 'CONS-GP',     name: 'General consultation',        name_ar: 'استشارة عامة',            cat: 'Consultation', price: 120,   cover: 100, preauth: false, referral: false },
    { code: 'CONS-SPEC',   name: 'Specialist consultation',     name_ar: 'استشارة تخصصية',          cat: 'Consultation', price: 260,   cover: 100, preauth: false, referral: true },
    { code: 'CONS-ER',     name: 'Emergency department visit',  name_ar: 'زيارة طوارئ',             cat: 'Emergency',    price: 380,   cover: 100, preauth: false, referral: false },
    { code: 'LAB-CBC',     name: 'Complete blood count',        name_ar: 'صورة دم كاملة',           cat: 'Laboratory',   price: 110,   cover: 100, preauth: false, referral: false },
    { code: 'LAB-HBA1C',   name: 'HbA1c',                       name_ar: 'السكر التراكمي',          cat: 'Laboratory',   price: 240,   cover: 100, preauth: false, referral: false },
    { code: 'IMG-XRAY',    name: 'Chest X-ray',                 name_ar: 'أشعة سينية على الصدر',    cat: 'Imaging',      price: 320,   cover: 100, preauth: false, referral: false },
    { code: 'IMG-CT',      name: 'CT scan — brain',             name_ar: 'أشعة مقطعية على المخ',    cat: 'Imaging',      price: 2400,  cover: 90,  preauth: true,  referral: false },
    { code: 'IMG-MRI',     name: 'MRI — lumbar spine',          name_ar: 'رنين على الفقرات القطنية', cat: 'Imaging',      price: 3800,  cover: 90,  preauth: true,  referral: false },
    { code: 'PROC-APP',    name: 'Appendectomy',                name_ar: 'استئصال الزائدة',          cat: 'Surgery',      price: 17500, cover: 100, preauth: true,  referral: false },
    { code: 'PROC-CAT',    name: 'Cataract surgery',            name_ar: 'عملية المياه البيضاء',    cat: 'Surgery',      price: 9200,  cover: 100, preauth: true,  referral: false },
    { code: 'PROC-DEL',    name: 'Normal delivery',             name_ar: 'ولادة طبيعية',            cat: 'Maternity',    price: 11500, cover: 100, preauth: true,  referral: false },
    { code: 'DRUG-IV',     name: 'IV antibiotic course',        name_ar: 'مضاد حيوي وريدي',         cat: 'Pharmacy',     price: 1350,  cover: 80,  preauth: true,  referral: false },
    { code: 'PHYSIO',      name: 'Physiotherapy session',       name_ar: 'جلسة علاج طبيعي',         cat: 'Rehabilitation', price: 380, cover: 70,  preauth: true,  referral: false },
    { code: 'DIALYSIS',    name: 'Dialysis session',            name_ar: 'جلسة غسيل كلوي',          cat: 'Dialysis',     price: 1550,  cover: 100, preauth: true,  referral: false },
    { code: 'ONCO-CHEMO',  name: 'Chemotherapy cycle',          name_ar: 'جلسة كيماوي',             cat: 'Oncology',     price: 24000, cover: 100, preauth: true,  referral: false },
    { code: 'COSM-LIPO',   name: 'Cosmetic liposuction',        name_ar: 'شفط دهون تجميلي',         cat: 'Cosmetic',     price: 22000, cover: 0,   preauth: false, referral: false }
  ];

  var DIAG = {
    'CONS-GP':    { code: 'J06.9', text: 'Acute upper respiratory infection' },
    'CONS-SPEC':  { code: 'I10',   text: 'Essential hypertension' },
    'CONS-ER':    { code: 'R07.4', text: 'Chest pain, unspecified' },
    'LAB-CBC':    { code: 'D50.9', text: 'Iron deficiency anaemia' },
    'LAB-HBA1C':  { code: 'E11.9', text: 'Type 2 diabetes mellitus' },
    'IMG-XRAY':   { code: 'J18.9', text: 'Pneumonia, unspecified organism' },
    'IMG-CT':     { code: 'G43.9', text: 'Migraine, unspecified' },
    'IMG-MRI':    { code: 'M54.5', text: 'Low back pain' },
    'PROC-APP':   { code: 'K35.8', text: 'Acute appendicitis' },
    'PROC-CAT':   { code: 'H25.9', text: 'Senile cataract' },
    'PROC-DEL':   { code: 'O80',   text: 'Full-term uncomplicated delivery' },
    'DRUG-IV':    { code: 'A49.9', text: 'Bacterial infection, unspecified' },
    'PHYSIO':     { code: 'M17.9', text: 'Osteoarthritis of knee' },
    'DIALYSIS':   { code: 'N18.5', text: 'Chronic kidney disease, stage 5' },
    'ONCO-CHEMO': { code: 'C50.9', text: 'Malignant neoplasm of breast' },
    'COSM-LIPO':  { code: 'L98.9', text: 'Disorder of skin, unspecified' }
  };

  var PROVIDERS = [
    { id: 'PRV-001', name: 'Nile Valley General Hospital', name_ar: 'مستشفى وادي النيل العام', type: 'General hospital', gov: 'Beni Suef', contract: 'Active', contract_end: '2027-06-30', accreditation: 'Accredited (demo)' },
    { id: 'PRV-002', name: 'Capital Teaching Hospital',    name_ar: 'مستشفى العاصمة التعليمي', type: 'Teaching hospital', gov: 'Cairo', contract: 'Active', contract_end: '2027-12-31', accreditation: 'Accredited (demo)' },
    { id: 'PRV-003', name: 'North Delta Chest Hospital',  name_ar: 'مستشفى شمال الدلتا للصدر', type: 'Chest hospital',  gov: 'Dakahlia', contract: 'Active', contract_end: '2027-03-31', accreditation: 'Under review' },
    { id: 'PRV-004', name: 'Upper Egypt Oncology Centre', name_ar: 'مركز أورام جنوب الصعيد', type: 'Oncology centre',  gov: 'Sohag', contract: 'Suspended', contract_end: '2026-11-30', accreditation: 'Accredited (demo)' }
  ];

  /* name, Arabic name, date of birth, male?, governorate code, package, status, coverage start, coverage end, prior-year usage */
  var PEOPLE = [
    ['Fatma Abdel-Rahman',  'فاطمة عبد الرحمن',    '1978-04-12', false, '22', 'PKG-COMP', 'Active',    '2024-01-01', '2027-12-31', 0],
    ['Ahmed Sobhy Hassan',  'أحمد صبحي حسن',       '1965-09-03', true,  '22', 'PKG-TAK',  'Active',    '2024-03-01', '2028-02-29', 12000],
    ['Mariam Adel Fahmy',   'مريم عادل فهمي',      '1995-12-28', false, '22', 'PKG-COMP', 'Active',    '2025-06-01', '2027-05-31', 0],
    ['Youssef Ibrahim Kamel','يوسف إبراهيم كامل',  '2016-06-21', true,  '22', 'PKG-STU',  'Active',    '2026-09-01', '2027-08-31', 0],
    ['Salma Nabil Rashad',  'سلمى نبيل رشاد',      '1990-02-17', false, '22', 'PKG-WORK', 'Active',    '2025-01-01', '2027-12-31', 5000],
    ['Hassan Mahmoud Ali',  'حسن محمود علي',       '1952-11-30', true,  '22', 'PKG-TAK',  'Active',    '2024-01-01', '2028-12-31', 76000],
    ['Nourhan Samir Fahmy', 'نورهان سمير فهمي',    '1999-07-08', false, '22', 'PKG-COMP', 'Suspended', '2025-01-01', '2027-12-31', 4000],
    ['Khaled Mostafa Zaki', 'خالد مصطفى زكي',      '1987-03-25', true,  '22', 'PKG-WORK', 'Expired',   '2024-01-01', '2026-06-30', 8000],
    ['Amira Tarek Sabry',   'أميرة طارق صبري',     '2001-01-19', false, '22', 'PKG-WORK', 'Active',    'REL-45',     '2027-12-31', 0],
    ['Omar Sherif Anwar',   'عمر شريف أنور',       '2013-08-14', true,  '22', 'PKG-STU',  'Active',    '2026-09-01', '2027-08-31', 0],
    ['Hoda Kamal El-Sayed', 'هدى كمال السيد',      '1969-05-06', false, '22', 'PKG-COMP', 'Active',    '2024-07-01', '2027-06-30', 15000],
    ['Tarek Fouad Naguib',  'طارق فؤاد نجيب',      '1983-10-11', true,  '22', 'PKG-COMP', 'Active',    '2024-07-01', '2027-06-30', 0],
    ['Eman Ragab Hussein',  'إيمان رجب حسين',      '1993-04-02', false, '01', 'PKG-TAK',  'Active',    '2024-02-01', '2028-01-31', 0],
    ['Mahmoud Adel Sobhi',  'محمود عادل صبحي',     '1975-12-09', true,  '21', 'PKG-COMP', 'Active',    '2024-05-01', '2027-04-30', 0],
    ['Sara Hany Mikhail',   'سارة هاني ميخائيل',   '2005-09-27', false, '01', 'PKG-STU',  'Active',    '2026-09-01', '2027-08-31', 0],
    ['Ibrahim Zaki Abdel-Aziz','إبراهيم زكي عبد العزيز','1958-02-15', true, '12', 'PKG-TAK', 'Active',  '2024-01-01', '2028-12-31', 40000],
    ['Doaa Emad Shaker',    'دعاء عماد شاكر',      '1988-05-23', false, '12', 'PKG-COMP', 'Active',    '2025-02-01', '2028-01-31', 0],
    ['Mostafa Ashraf Helmy','مصطفى أشرف حلمي',     '1997-11-05', true,  '28', 'PKG-WORK', 'Active',    '2025-03-01', '2027-02-28', 0],
    ['Rania Osman Ibrahim', 'رانيا عثمان إبراهيم', '1980-03-16', false, '26', 'PKG-COMP', 'Active',    '2024-09-01', '2027-08-31', 0],
    ['Ali Gamal El-Din',    'علي جمال الدين',      '1970-07-29', true,  '28', 'PKG-TAK',  'Active',    '2024-01-01', '2028-12-31', 82000],
    ['Aya Mohamed Saleh',   'آية محمد صالح',        '1994-08-30', false, '21', 'PKG-WORK', 'Active',    'REL-12',     '2027-12-31', 0]
  ];

  var GOV_NAME = { '01': 'Cairo', '12': 'Dakahlia', '21': 'Giza', '22': 'Beni Suef', '26': 'Sohag', '28': 'Aswan' };

  var DOCTORS = ['Dr. Hana Selim', 'Dr. Karim Fathy', 'Dr. Rania Adel', 'Dr. Youssef Naguib', 'Dr. Mona Sharaf'];
  var HOSPITAL_USERS = ['Nadia Fouad', 'Dr. Sherif Amin', 'Reham Hosny'];
  var INSURER_USERS = ['Layla Haddad', 'Ashraf Kamel'];
  var MINISTRY_USERS = ['Omar Shawky'];

  /* ---------- helpers ---------- */
  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mkNid(dob, govCode, male, serial) {
    var y = +dob.slice(0, 4), m = dob.slice(5, 7), d = dob.slice(8, 10);
    var body = (y < 2000 ? '2' : '3') + String(y).slice(2) + m + d + govCode + pad(serial, 3) + (male ? '1' : '2');
    var w = [2, 7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2], sum = 0, i;
    for (i = 0; i < 13; i++) sum += (+body.charAt(i)) * w[i];
    return body + String((11 - (sum % 11)) % 11);
  }

  /* ---------- the build ---------- */
  function build(now) {
    var rnd = mulberry32(20261212);
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    function chance(p) { return rnd() < p; }
    function money(n) { return Math.round(n); }
    function ref(prefix, n, dateStr) { return prefix + '-' + dateStr.slice(0, 4) + '-' + pad(n, 4); }

    var db = {
      version: 1,
      created_at: new Date(now.getTime()).toISOString(),
      packages: PACKAGES,
      services: SERVICES,
      providers: PROVIDERS.map(function (p) { return Object.assign({}, p); }),
      patients: [],
      encounters: [],
      preauths: [],
      claims: [],
      settlements: [],
      audit: [],
      seq: { enc: 0, pa: 0, clm: 0, stl: 0, aud: 0 }
    };

    PEOPLE.forEach(function (row, i) {
      var pkg = PACKAGES.filter(function (p) { return p.id === row[5]; })[0];
      var start = String(row[7]).indexOf('REL-') === 0 ? iso(addDays(now, -Number(row[7].slice(4)))) : row[7];
      db.patients.push({
        id: 'PAT-' + pad(i + 1, 4),
        nid: mkNid(row[2], row[4], row[3], 100 + i * 37 % 900),
        name: row[0], name_ar: row[1], dob: row[2], male: row[3],
        gov_code: row[4], gov: GOV_NAME[row[4]] || row[4],
        package_id: row[5], package_name: pkg.name,
        status: row[6], coverage_start: start, coverage_end: row[8],
        annual_limit: pkg.limit, opening_used: row[9] || 0
      });
    });

    function patientsFor(providerId) {
      var govs = { 'PRV-001': ['22'], 'PRV-002': ['01', '21'], 'PRV-003': ['12'], 'PRV-004': ['26', '28'] }[providerId];
      var list = db.patients.filter(function (p) { return govs.indexOf(p.gov_code) >= 0; });
      return list.length ? list : db.patients;
    }

    function audit(tsIso, actor, role, action, entity, entityRef, detail) {
      db.audit.push({
        id: 'AUD-' + pad(++db.seq.aud, 5), ts: tsIso,
        actor: actor, role: role, action: action, entity: entity, entity_ref: entityRef, detail: detail
      });
    }

    function encTypeFor(svc) {
      if (svc.cat === 'Surgery' || svc.cat === 'Maternity' || svc.cat === 'Oncology') return 'Inpatient';
      if (svc.cat === 'Emergency') return 'Emergency';
      return 'Outpatient';
    }
    function svcByCode(code) { return SERVICES.filter(function (s) { return s.code === code; })[0]; }

    function newEncounter(provider, patient, svc, dateStr) {
      var diag = DIAG[svc.code] || { code: 'Z00.0', text: 'General examination' };
      var enc = {
        id: 'ENC-' + pad(++db.seq.enc, 5), provider_id: provider.id, patient_id: patient.id,
        date: dateStr, type: encTypeFor(svc), diagnosis_code: diag.code, diagnosis_text: diag.text,
        doctor: pick(DOCTORS)
      };
      db.encounters.push(enc);
      return enc;
    }

    function newPreauth(provider, patient, enc, svc, dateStr, status, opts) {
      opts = opts || {};
      var pa = {
        id: 'PA-' + pad(++db.seq.pa, 5), ref: ref('PA', db.seq.pa, dateStr),
        provider_id: provider.id, patient_id: patient.id, encounter_id: enc ? enc.id : null,
        service_codes: [svc.code], diagnosis_code: enc ? enc.diagnosis_code : '',
        requested_amount: opts.amount || svc.price,
        status: status, decided_amount: status === 'Approved' ? (opts.decided || svc.price) : 0,
        reason_code: opts.reason_code || null, reason_text: opts.reason_text || '',
        note: opts.note || '',
        submitted_at: dateStr, decided_at: opts.decided_at || null,
        decided_by: opts.decided_by || null, valid_until: opts.valid_until || null
      };
      db.preauths.push(pa);
      return pa;
    }

    function newClaim(provider, patient, enc, svc, dateStr, opts) {
      opts = opts || {};
      var price = opts.price || svc.price;
      var lines = [{ service_code: svc.code, qty: 1, unit_price: price, line_total: money(price) }];
      if (opts.extra) {
        var ex = svcByCode(opts.extra);
        lines.push({ service_code: ex.code, qty: 1, unit_price: ex.price, line_total: money(ex.price) });
      }
      var gross = lines.reduce(function (s, l) { return s + l.line_total; }, 0);
      var submitted = addDays(now, -opts.daysBack + (opts.lag || 1));
      var claim = {
        id: 'CLM-' + pad(++db.seq.clm, 5), ref: ref('CLM', db.seq.clm, dateStr),
        provider_id: provider.id, patient_id: patient.id, encounter_id: enc.id,
        preauth_id: opts.preauth_id || null, service_date: dateStr,
        submitted_at: submitted > now ? iso(now) : iso(submitted),
        diagnosis_code: enc.diagnosis_code,
        lines: lines, gross_amount: money(gross),
        status: 'Submitted', validation: [], adjudication: null, fraud: null,
        settlement_id: null, submitted_by: pick(HOSPITAL_USERS), notes: opts.notes || ''
      };
      db.claims.push(claim);
      return claim;
    }

    /* ---- claim history per provider ---- */
    var plan = [
      { p: 'PRV-001', n: 58 },
      { p: 'PRV-002', n: 30 },
      { p: 'PRV-003', n: 16 },
      { p: 'PRV-004', n: 3 }
    ];
    var common = ['CONS-GP', 'CONS-GP', 'CONS-SPEC', 'CONS-SPEC', 'CONS-ER', 'LAB-CBC', 'LAB-CBC', 'LAB-HBA1C',
      'IMG-XRAY', 'IMG-XRAY', 'IMG-CT', 'IMG-MRI', 'PROC-APP', 'PROC-CAT', 'PROC-DEL', 'DRUG-IV', 'PHYSIO',
      'PHYSIO', 'DIALYSIS', 'DIALYSIS', 'ONCO-CHEMO', 'COSM-LIPO'];

    plan.forEach(function (step) {
      var provider = db.providers.filter(function (x) { return x.id === step.p; })[0];
      var pool = patientsFor(step.p);
      var i;
      for (i = 0; i < step.n; i++) {
        var patient = pick(pool);
        /* a slice of claims belong to people who were not covered on the day */
        if (chance(0.035)) {
          var odd = db.patients.filter(function (p) { return p.status !== 'Active'; });
          if (odd.length) patient = pick(odd);
        }
        var svc = svcByCode(pick(common));
        if (svc.code === 'ONCO-CHEMO' && step.p !== 'PRV-004' && chance(0.7)) svc = svcByCode('DIALYSIS');
        if (svc.code === 'COSM-LIPO' && chance(0.8)) svc = svcByCode('CONS-SPEC');
        var pkgObj = PACKAGES.filter(function (p) { return p.id === patient.package_id; })[0];
        var waitIso = Rules.addDays(patient.coverage_start, pkgObj ? pkgObj.waiting : 0);
        var lo = waitIso > iso(addDays(now, -172)) ? waitIso : iso(addDays(now, -172));
        var hi = patient.coverage_end < iso(now) ? patient.coverage_end : iso(now);
        var span = Rules.daysBetween(lo, hi);
        if (span < 4) { i--; continue; }
        var daysBack = Math.floor(Math.pow(rnd(), 1.7) * span) + 1;
        var dateStr = Rules.addDays(hi, -daysBack);
        var enc = newEncounter(provider, patient, svc, dateStr);
        var paId = null;
        if (svc.preauth) {
          if (chance(0.87)) {
            var pa = newPreauth(provider, patient, enc, svc, iso(addDays(now, -daysBack - 3)), 'Approved', {
              decided_at: iso(addDays(now, -daysBack - 2)), decided_by: pick(INSURER_USERS),
              valid_until: iso(addDays(now, -daysBack + 30)), note: 'Approved as requested.'
            });
            paId = pa.id;
          }
        }
        var price = svc.price;
        if (chance(0.12)) price = money(svc.price * 1.25); /* billed above tariff */
        var extra = null;
        if (chance(0.35) && ['CONS-SPEC', 'CONS-ER', 'IMG-CT', 'PROC-APP'].indexOf(svc.code) >= 0) extra = 'LAB-CBC';
        var claim = newClaim(provider, patient, enc, svc, dateStr, { price: price, extra: extra, preauth_id: paId, daysBack: daysBack });
        audit(claim.submitted_at + 'T09:20:00', claim.submitted_by, 'hospital', 'claim.submitted', 'claim', claim.ref,
          'Claim submitted for ' + patient.name + ' — ' + svc.name);
        if (paId) {
          var paRec = db.preauths.filter(function (x) { return x.id === paId; })[0];
          audit(paRec.submitted_at + 'T11:05:00', pick(HOSPITAL_USERS), 'hospital', 'preauth.submitted', 'preauth', paRec.ref, 'Pre-authorisation requested for ' + svc.name);
          audit(paRec.decided_at + 'T15:40:00', paRec.decided_by, 'insurer', 'preauth.approved', 'preauth', paRec.ref, 'Approved at tariff price');
        }
      }
    });

    /* ---- a duplicate and a couple of pattern cases ---- */
    (function () {
      var base = db.claims[4];
      var svc = svcByCode(base.lines[0].service_code);
      var provider = db.providers.filter(function (p) { return p.id === base.provider_id; })[0];
      var patient = db.patients.filter(function (p) { return p.id === base.patient_id; })[0];
      var enc = newEncounter(provider, patient, svc, base.service_date);
      var dup = newClaim(provider, patient, enc, svc, base.service_date, { daysBack: 40, preauth_id: base.preauth_id, notes: 'Resubmitted after rejection' });
      audit(dup.submitted_at + 'T10:02:00', dup.submitted_by, 'hospital', 'claim.submitted', 'claim', dup.ref, 'Claim submitted (repeat of ' + base.ref + ')');
      /* a second provider billing the same patient, same service, same day */
      var other = db.providers[1];
      var oSvc = svcByCode('IMG-CT');
      var oPatient = db.patients[1];
      var oDate = iso(addDays(now, -22));
      var oEnc = newEncounter(other, oPatient, oSvc, oDate);
      var oClaim = newClaim(other, oPatient, oEnc, oSvc, oDate, { daysBack: 22 });
      audit(oClaim.submitted_at + 'T12:30:00', oClaim.submitted_by, 'hospital', 'claim.submitted', 'claim', oClaim.ref, 'Claim submitted at ' + other.name);
      var oEnc2 = newEncounter(db.providers[0], oPatient, oSvc, oDate);
      var oClaim2 = newClaim(db.providers[0], oPatient, oEnc2, oSvc, oDate, { daysBack: 22, price: oSvc.price * 3.4 });
      audit(oClaim2.submitted_at + 'T13:10:00', oClaim2.submitted_by, 'hospital', 'claim.submitted', 'claim', oClaim2.ref, 'Claim submitted at Nile Valley General Hospital');
    })();

    /* ---- decide the history with the live rules ---- */
    db.claims.forEach(function (c) {
      var age = Math.round((now - new Date(c.service_date + 'T00:00:00')) / 86400000);
      if (age < 4) { c.status = 'Submitted'; return; }
      var res = Rules.decide(db, c);
      if (res.status === 'UnderReview' && age > 12) {
        /* the insurer cleared the old ones by hand */
        var reduce = chance(0.35);
        Rules.manualDecide(db, c, {
          actor: pick(INSURER_USERS), reduce: reduce,
          note: reduce ? 'Some lines were not supported by the clinical notes.' : 'Approved on review.',
          reason_code: reduce ? 'ADJ-MANUAL' : null
        });
      }
    });

    db.claims.forEach(function (c) {
      if (c.status === 'Approved' || c.status === 'PartiallyApproved') {
        var decider = c.adjudication && c.adjudication.mode === 'Manual' ? c.adjudication.decided_by : 'Auto rules engine';
        audit((c.adjudication.decided_at || c.submitted_at) + 'T16:00:00', decider, 'insurer',
          c.status === 'Approved' ? 'claim.approved' : 'claim.partially_approved', 'claim', c.ref,
          'Approved ' + c.adjudication.approved_amount + ' EGP of ' + c.gross_amount + ' EGP billed');
      } else if (c.status === 'Denied') {
        audit((c.adjudication.decided_at || c.submitted_at) + 'T16:05:00', 'Auto rules engine', 'insurer',
          'claim.denied', 'claim', c.ref, (c.adjudication.deductions[0] || {}).reason_code || 'Denied');
      }
    });

    /* ---- settlements ---- */
    var batches = {};
    db.claims.forEach(function (c) {
      if (c.status !== 'Approved' && c.status !== 'PartiallyApproved') return;
      var age = Math.round((now - new Date(c.service_date + 'T00:00:00')) / 86400000);
      if (age < 18) return;
      var key = c.provider_id + '|' + c.service_date.slice(0, 7);
      (batches[key] = batches[key] || []).push(c);
    });
    Object.keys(batches).sort().forEach(function (key) {
      var list = batches[key];
      var provider = db.providers.filter(function (p) { return p.id === list[0].provider_id; })[0];
      var period = list[0].service_date.slice(0, 7);
      var stl = {
        id: 'STL-' + pad(++db.seq.stl, 4), ref: ref('STL', db.seq.stl, period + '-01'),
        provider_id: provider.id, period: period, claim_ids: list.map(function (c) { return c.id; }),
        billed: list.reduce(function (s, c) { return s + c.gross_amount; }, 0),
        approved: list.reduce(function (s, c) { return s + c.adjudication.approved_amount; }, 0),
        net: list.reduce(function (s, c) { return s + c.adjudication.insurer_share; }, 0),
        status: 'Prepared', created_at: iso(now), paid_at: null, paid_by: null,
        method: 'Bank transfer', payment_ref: null
      };
      var ageDays = Math.round((now - new Date(period + '-28T00:00:00')) / 86400000);
      if (ageDays > 25) {
        stl.status = 'Paid';
        stl.paid_at = iso(addDays(new Date(period + '-28T00:00:00'), 12));
        stl.paid_by = pick(INSURER_USERS);
        stl.payment_ref = 'TRF-' + period.replace('-', '') + '-' + pad(db.seq.stl, 3);
        list.forEach(function (c) { c.status = 'Paid'; c.settlement_id = stl.id; });
      } else {
        list.forEach(function (c) { c.settlement_id = stl.id; });
      }
      db.settlements.push(stl);
      audit(stl.created_at + 'T10:00:00', pick(INSURER_USERS), 'insurer', 'settlement.created', 'settlement', stl.ref,
        list.length + ' claims batched for ' + provider.name + ' (' + period + ')');
      if (stl.status === 'Paid') {
        audit(stl.paid_at + 'T09:15:00', stl.paid_by, 'insurer', 'settlement.paid', 'settlement', stl.ref,
          'Paid ' + money(stl.net) + ' EGP, reference ' + stl.payment_ref);
      }
    });

    /* ---- pre-authorisations still waiting, plus rejected ones ---- */
    (function () {
      var waiting = [
        ['PRV-001', 'PAT-0001', 'IMG-CT', 1],
        ['PRV-001', 'PAT-0006', 'DIALYSIS', 2],
        ['PRV-001', 'PAT-0011', 'PROC-CAT', 1],
        ['PRV-002', 'PAT-0013', 'IMG-MRI', 2],
        ['PRV-003', 'PAT-0016', 'DRUG-IV', 3],
        ['PRV-001', 'PAT-0005', 'PHYSIO', 3]
      ];
      waiting.forEach(function (w) {
        var provider = db.providers.filter(function (p) { return p.id === w[0]; })[0];
        var patient = db.patients.filter(function (p) { return p.id === w[1]; })[0];
        var svc = svcByCode(w[2]);
        var dateStr = iso(addDays(now, -w[3]));
        var enc = newEncounter(provider, patient, svc, dateStr);
        var pa = newPreauth(provider, patient, enc, svc, dateStr, 'Submitted', {
          note: 'Requested for the planned session.'
        });
        audit(dateStr + 'T08:40:00', pick(HOSPITAL_USERS), 'hospital', 'preauth.submitted', 'preauth', pa.ref, 'Pre-authorisation requested for ' + svc.name);
      });

      var rejected = [
        ['PRV-001', 'PAT-0007', 'IMG-MRI', 9, 'PA-NOT-COVERED', 'Coverage is suspended for this beneficiary.'],
        ['PRV-001', 'PAT-0002', 'COSM-LIPO', 15, 'PA-NOT-COVERED', 'Cosmetic procedures are excluded from the benefit package.'],
        ['PRV-002', 'PAT-0014', 'ONCO-CHEMO', 6, 'PA-NO-INDICATION', 'Histopathology report does not confirm the indication.'],
        ['PRV-001', 'PAT-0003', 'IMG-CT', 4, 'PA-INFO', 'Please attach the neurological examination findings.']
      ];
      rejected.forEach(function (r) {
        var provider = db.providers.filter(function (p) { return p.id === r[0]; })[0];
        var patient = db.patients.filter(function (p) { return p.id === r[1]; })[0];
        var svc = svcByCode(r[2]);
        var dateStr = iso(addDays(now, -r[3]));
        var enc = newEncounter(provider, patient, svc, dateStr);
        var pa = newPreauth(provider, patient, enc, svc, dateStr, 'Rejected', {
          decided_at: iso(addDays(now, -r[3] + 1)), decided_by: pick(INSURER_USERS),
          reason_code: r[4], reason_text: r[5]
        });
        audit(dateStr + 'T09:10:00', pick(HOSPITAL_USERS), 'hospital', 'preauth.submitted', 'preauth', pa.ref, 'Pre-authorisation requested for ' + svc.name);
        audit(pa.decided_at + 'T14:20:00', pa.decided_by, 'insurer', 'preauth.rejected', 'preauth', pa.ref, r[5]);
      });
    })();

    db.audit.sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
    return db;
  }

  return {
    build: build, PACKAGES: PACKAGES, SERVICES: SERVICES, PROVIDERS: PROVIDERS,
    DIAG: DIAG, mkNid: mkNid, DOCTORS: DOCTORS
  };
})();
