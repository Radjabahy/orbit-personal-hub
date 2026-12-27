// ============================================================
// router.js — Navigasi berbasis "#/..."
// ============================================================
// Kenapa pakai # (hash)?
// Karena saat website di-upload ke GitHub Pages, link seperti
// https://nama.github.io/repo/#/finance tetap bisa langsung dibuka
// tanpa perlu pengaturan server tambahan. Aman untuk pemula.

let currentRoute = 'dashboard';
const listeners = new Set();

const VALID_ROUTES = ['dashboard', 'schedule', 'academic', 'fitness', 'finance', 'settings'];

function readHash() {
  const hash = location.hash.replace(/^#\/?/, '').split('?')[0];
  return VALID_ROUTES.includes(hash) ? hash : 'dashboard';
}

window.addEventListener('hashchange', () => {
  currentRoute = readHash();
  listeners.forEach((fn) => fn(currentRoute));
});

export function startRouter() {
  currentRoute = readHash();
  if (!location.hash) location.replace('#/dashboard');
}

export function getRoute() {
  return currentRoute;
}

export function navigate(route) {
  if (!VALID_ROUTES.includes(route)) return;
  if (currentRoute === route) return;
  location.hash = `#/${route}`;
}

export function onRouteChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
