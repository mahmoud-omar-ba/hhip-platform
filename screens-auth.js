/* screens-auth.js — the sign-in screen. Demo accounts only. */
var Screens = window.Screens || {};
var Actions = window.Actions || {};

Screens.login = function () {
  var accounts = ACCOUNTS.map(function (a) {
    return '<button class="acct" data-act="signin" data-email="' + UI.esc(a.email) + '">' +
      '<span class="a-top"><b>' + UI.esc(T('role.' + a.role)) + '</b></span>' +
      '<span class="a-mail">' + UI.esc(a.email) + ' · <span class="pw">' + UI.esc(a.password) + '</span></span>' +
      '<span class="small muted">' + UI.esc(a.name) + ' — ' + UI.esc(a.title) + '</span>' +
      '<span class="a-go">' + UI.esc(T('auth.use')) + ' →</span></button>';
  }).join('');

  return {
    html: '<div class="login"><div class="login-card">' +
      '<div class="login-left">' +
        '<div class="lmark"><svg viewBox="0 0 32 32" width="30" height="30"><rect width="32" height="32" rx="8" fill="#ffffff" fill-opacity=".16"/><path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff"/></svg>' +
        '<b style="font-size:15px;letter-spacing:.04em">HHIP</b></div>' +
        '<h1>' + UI.esc(T('app.full')) + '</h1>' +
        '<p>' + UI.esc(T('app.tagline')) + '</p>' +
        '<ul>' +
          ['auth.pitch1', 'auth.pitch2', 'auth.pitch3', 'auth.pitch4', 'auth.pitch5'].map(function (k) {
            return '<li>' + UI.esc(T(k)) + '</li>';
          }).join('') +
        '</ul>' +
      '</div>' +
      '<div class="login-right">' +
        '<h2>' + UI.esc(T('auth.title')) + '</h2>' +
        '<p class="small muted">' + UI.esc(T('auth.sub')) + '</p>' +
        '<div style="margin:14px 0">' + accounts + '</div>' +
        '<form data-form="login">' +
          UI.field(T('auth.email'), '<input type="email" name="email" autocomplete="username" placeholder="hospital@demo.hhip.eg">') +
          UI.field(T('auth.password'), '<input type="password" name="password" autocomplete="current-password" placeholder="demo1234">') +
          '<button class="btn primary wide" type="submit">' + UI.esc(T('auth.signin')) + '</button>' +
        '</form>' +
        '<div class="demo-note">' + UI.esc(T('auth.demoNote')) + '</div>' +
      '</div>' +
    '</div></div>'
  };
};

Actions.signin = function (data) {
  var acc = ACCOUNTS.filter(function (a) { return a.email === data.email; })[0];
  var s = acc ? Store.signIn(acc.email, acc.password) : null;
  if (!s) { UI.toast(T('auth.bad')); return; }
  App.afterSignIn(s);
};

Screens.loginForms = {
  login: function (form) {
    var s = Store.signIn(form.email.value, form.password.value);
    if (!s) { UI.toast(T('auth.bad')); return; }
    App.afterSignIn(s);
  }
};
