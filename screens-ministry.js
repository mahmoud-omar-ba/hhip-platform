/* screens-ministry.js — the Ministry of Health view: the national picture. */
var Screens = window.Screens || {};

Screens.dashboard = function () {
  var db = Store.get();
  var st = Store.stats(db.claims);
  var months = st.months;

  var volume = UI.stackBars(months.map(function (m) {
    return {
      label: UI.monthLabel(m.month),
      parts: [
        { value: m.approved, color: '#1B7F7B' },
        { value: m.denied, color: '#C98A8A' }
      ]
    };
  }));
  var volumeLegend = UI.legend([
    { label: T('cs.Approved') + ' / ' + T('cs.Paid'), color: '#1B7F7B' },
    { label: T('cs.Denied'), color: '#C98A8A' }
  ]);

  var outcomes = UI.donut([
    { value: st.approvedCount, color: '#1B7F7B' },
    { value: st.underReview, color: '#D9A441' },
    { value: st.submitted, color: '#5C7FB8' },
    { value: st.deniedCount, color: '#C0605F' }
  ], String(st.total));

  var spendBars = UI.barList(st.byProvider.map(function (p) {
    return { label: p.provider.name, value: p.spend, text: UI.shortMoney(p.spend) };
  }));

  var reasons = UI.barList(st.topReasons.map(function (r) {
    return { label: T('r.' + r.code), value: r.amount, text: r.count + '× · ' + UI.shortMoney(r.amount), color: '#C0605F' };
  }));

  var govRows = st.byGov.map(function (g) {
    return {
      cells: [
        '<span class="main">' + UI.esc(g.gov) + '</span>',
        String(g.beneficiaries),
        String(g.active),
        String(g.claims),
        UI.money(g.spend)
      ]
    };
  });

  return {
    html: UI.pagehead(T('m.title'), UI.esc(T('m.sub')) + ' · ' + UI.esc(T('c.dataAsOf')) + ' ' + UI.esc(UI.dt(Rules.today()))) +
      '<div class="grid g4" style="margin-bottom:12px">' +
        UI.kpi(T('m.beneficiaries'), UI.num(st.beneficiaries), UI.esc(T('m.activeCoverage')) + ' ' + st.activeBeneficiaries) +
        UI.kpi(T('m.claimsPeriod'), UI.num(st.total), UI.esc(T('c.approved')) + ' ' + st.approvedCount) +
        UI.kpi(T('m.approvalRate'), st.approvalRate + '%', UI.esc(T('cs.Denied')) + ' ' + st.deniedCount) +
        UI.kpi(T('m.totalSpend'), UI.shortMoney(st.insurerSpend), UI.esc(T('m.avgPerClaim')) + ' ' + UI.shortMoney(st.avgPerClaim)) +
      '</div>' +
      '<div class="grid g2" style="margin-bottom:12px">' +
        UI.card(T('m.volume'), volume + '<div style="margin-top:6px">' + volumeLegend + '</div>') +
        UI.card(T('m.outcomes'), '<div class="grid g2" style="align-items:center">' + outcomes +
          '<div>' + UI.legend([
            { label: T('cs.Approved') + ' ' + st.approvedCount, color: '#1B7F7B', n: st.approvedCount },
            { label: T('cs.UnderReview') + ' ' + st.underReview, color: '#D9A441', n: st.underReview },
            { label: T('cs.Submitted') + ' ' + st.submitted, color: '#5C7FB8', n: st.submitted },
            { label: T('cs.Denied') + ' ' + st.deniedCount, color: '#C0605F', n: st.deniedCount }
          ].filter(function (x) { return x.n > 0; })) + '</div></div>') +
      '</div>' +
      '<div class="grid g2" style="margin-bottom:12px">' +
        UI.card(T('m.spendByProvider'), spendBars) +
        UI.card(T('m.topRejections'), st.topReasons.length ? reasons : UI.empty(T('m.noData'))) +
      '</div>' +
      '<div class="grid g2">' +
        UI.card(T('m.byGovernorate'), UI.table([
          { label: T('e.gov') }, { label: T('c.beneficiaries'), num: true }, { label: T('m.activeCoverage'), num: true },
          { label: T('c.claimsCount'), num: true }, { label: T('m.totalSpend'), num: true }
        ], govRows)) +
        UI.card(T('c.beneficiaries'), '<div class="stack">' +
          UI.kv([
            [T('m.pendingValue'), UI.money(st.pending)],
            [T('c.approved') + ' · ' + T('ss.Paid'), UI.money(st.settled)],
            [T('m.patientShare'), UI.money(st.patientShare)],
            [T('m.fraudRate'), String(st.fraudOpen)],
            [T('i.pendingPreauth'), String(st.preauthWaiting)]
          ]) +
          '<div class="hintbox">' + UI.esc(T('app.footer')) + '</div>' +
        '</div>') +
      '</div>'
  };
};

Screens.providers = function () {
  var db = Store.get();
  var st = Store.stats(db.claims);
  var rows = st.byProvider.map(function (p) {
    return {
      cells: [
        '<span class="main">' + UI.esc(p.provider.name) + '</span><div class="sub">' + UI.esc(p.provider.type) + ' · ' + UI.esc(p.provider.gov) + '</div>',
        String(p.count),
        p.approvalRate + '%',
        UI.money(p.spend),
        String(p.flags),
        UI.pill(p.provider.contract, p.provider.contract === 'Active' ? 'ok' : 'bad'),
        UI.esc(UI.dt(p.provider.contract_end))
      ]
    };
  });
  return {
    html: UI.pagehead(T('m.providers'), UI.esc(T('m.providersSub'))) +
      UI.card(null, UI.table([
        { label: T('c.provider') }, { label: T('c.claimsCount'), num: true }, { label: T('i.approvalRate'), num: true },
        { label: T('m.totalSpend'), num: true }, { label: T('m.fraudRate'), num: true },
        { label: T('m.contract') }, { label: T('m.expiry') }
      ], rows))
  };
};
