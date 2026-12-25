// Single source of the app version. Bump together with package.json and CHANGELOG.md
// (tests/version.test.js checks that all three match).
window.App = window.App || {};
App.VERSION = '1.3.0';
document.querySelectorAll('[data-version]').forEach(el => { el.textContent = 'v' + App.VERSION; });
