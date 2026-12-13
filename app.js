/* app.js — routing, session, tab bar, and the event plumbing. */
var App = (function () {

  var ROUTES = {
    home: { hospital: 'hospitalHome', insurer: 'insurerHome', ministry: 'dashboard' },
    eligibility: { hospital: 'eligibility' },
    preauth: { hospital: 'preauth' },
    'preauth/new': { hospital: 'preauthNew' },
    claims: { hospital: 'claims' },
    'claims/new': { hospital: 'claimNew' },
    payments: { hospital: 'payments' },
    queue: { insurer: 'queue' },
    inbox: { insurer: 'inbox' },
    review: { insurer: 'review' },
    fraud: { insurer: 'fraud' },
    settlements: { insurer: 'settlements' },
    registry: { insurer: 'registry', ministry: 'registry' },
    audit: { hospital: 'audit', insurer: 'audit', ministry: 'audit' },
    dashboard: { ministry: 'dashboard' },
    providers: { ministry: 'providers' }
  };

  var TABS = {
    hospital: ['home', 'eligibility', 'preauth', 'claims', 'payments', 'audit'],
    insurer: ['home', 'queue', 'inbox', 'review', 'fraud', 'settlements', 'registry', 'audit'],
    ministry: ['dashboard', 'providers', 'registry', 'audit']
  };

  function path() {
    var h = String(location.hash || '').replace(/^#\/?/, '');
    return h || 'home';
  }

  function badges(role) {
    var db = Store.get(), out = {};
    if (role === 'insurer') {
      out.queue = db.preauths.filter(function (p) { return p.status === 'Submitted'; }).length;
      out.inbox = db.claims.filter(function (c) { return c.status === 'Submitted'; }).length;
      out.review = db.claims.filter(function (c) { return c.status === 'UnderReview'; }).length;
      out.fraud = db.claims.filter(function (c) { return c.fraud && c.fraud.score >= Rules.FRAUD_THRESHOLD && !c.fraud_review; }).length;
    }
    if (role === 'hospital') {
      var s = Store.session();
      out.preauth = db.preauths.filter(function (p) { return p.provider_id === s.org_id && p.status === 'Submitted'; }).length;
    }
    return out;
  }

  function renderTabs(role, current) {
    var el = document.getElementById('tabs');
    var b = badges(role);
    el.innerHTML = TABS[role].map(function (r) {
      var n = b[r];
      return '<a class="tab' + (r === current ? ' on' : '') + '" href="#/' + r + '">' +
        UI.esc(T('nav.' + r)) + (n ? '<span class="cnt">' + n + '</span>' : '') + '</a>';
    }).join('');
  }

  function setChrome(s) {
    document.getElementById('topbar').hidden = false;
    document.getElementById('foot').hidden = false;
    var chip = document.getElementById('roleChip');
    chip.textContent = window.innerWidth < 560 ? T('role.' + s.role) : T('role.' + s.role) + ' · ' + s.name;
    chip.className = 'rolechip' + (s.role === 'insurer' ? ' r-insurer' : s.role === 'ministry' ? ' r-ministry' : '');
    document.getElementById('footNote').innerHTML = UI.esc(T('app.footer')) +
      ' · <a href="#" data-act="aboutDemo">' + UI.esc(T('c.about')) + '</a>' +
      ' · <a href="#" data-act="resetDemo">' + UI.esc(T('c.reset')) + '</a>';
  }

  function paintDemoBar() {
    var el = document.getElementById('demoBar');
    if (!el) return;
    el.innerHTML = '<span class="dm" aria-hidden="true">!</span><span><b>' + UI.esc(T('demo.tag')) + '</b> — ' +
      UI.esc(T('demo.banner')) + '</span>';
  }

  function render() {
    paintDemoBar();
    var s = Store.session();
    var view = document.getElementById('view');
    if (!s) {
      document.getElementById('topbar').hidden = true;
      document.getElementById('foot').hidden = true;
      var login = Screens.login();
      view.innerHTML = login.html;
      if (login.after) login.after();
      return;
    }
    setChrome(s);
    var p = path();
    var map = ROUTES[p];
    var name = map && map[s.role];
    if (!name) { location.hash = '#/home'; return; }
    var screen = Screens[name];
    if (!screen) { view.innerHTML = UI.empty('Screen not built', name); return; }
    var res = screen();
    view.innerHTML = res.html;
    if (res.after) res.after();
    renderTabs(s.role, TABS[s.role].indexOf(p) >= 0 ? p : 'home');
    window.scrollTo(0, 0);
  }

  function go(p) { location.hash = '#/' + String(p).replace(/^\/+/, ''); }

  function afterSignIn() {
    var s = Store.session();
    var home = s && s.role === 'ministry' ? '#/dashboard' : '#/home';
    if (location.hash === home) render();
    else location.hash = home;
  }

  /* ---- event plumbing ---- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'aboutDemo') {
      e.preventDefault();
      var items = ['about.intro', 'about.1', 'about.2', 'about.3', 'about.5', 'about.6', 'about.4']
        .map(function (k) { return '<li>' + UI.esc(T(k)) + '</li>'; }).join('');
      UI.sheet('<div class="sheet-h"><div><h3>' + UI.esc(T('about.title')) + '</h3></div>' +
        '<button class="x" data-act="sheetClose">×</button></div>' +
        '<ul style="margin:10px 0 0 18px;padding:0;font-size:13px;line-height:1.55">' + items + '</ul>' +
        '<div class="sep"></div><div class="small muted">' + UI.esc(T('app.footer')) + '</div>');
      return;
    }
    if (act === 'resetDemo') {
      e.preventDefault();
      if (window.confirm(T('c.resetConfirm'))) { Store.reset(); render(); UI.toast(T('c.done')); }
      return;
    }
    var fn = Actions[act];
    if (!fn) { console.warn('No action for', act); return; }
    if (el.tagName === 'BUTTON' || el.tagName === 'A') e.preventDefault();
    fn(el.dataset, el);
  });

  document.addEventListener('submit', function (e) {
    var form = e.target.closest ? e.target.closest('[data-form]') : null;
    if (!form) return;
    e.preventDefault();
    var name = form.getAttribute('data-form');
    var pools = [Screens.loginForms, Screens.hospitalForms, Screens.insurerForms, Screens.registryForms];
    for (var i = 0; i < pools.length; i++) {
      if (pools[i] && pools[i][name]) { pools[i][name](form, e.submitter); return; }
    }
    console.warn('No form handler for', name);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') UI.closeSheet();
  });

  window.addEventListener('hashchange', render);

  function start() {
    Store.load();
    var out = document.getElementById('signOut');
    if (out) out.addEventListener('click', function () {
      Store.signOut();
      location.hash = '';
      render();
    });
    if (!location.hash && Store.session()) location.hash = Store.session().role === 'ministry' ? '#/dashboard' : '#/home';
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  return { render: render, go: go, afterSignIn: afterSignIn, path: path };
})();
