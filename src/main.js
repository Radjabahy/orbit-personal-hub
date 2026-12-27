// ============================================================
// main.js — Titik masuk aplikasi
// ============================================================
// Alur singkatnya:
//   1. Baca halaman yang sedang dibuka (#/dashboard, #/finance, ...)
//   2. Gambar kerangka (sidebar + topbar)
//   3. Gambar isi halaman sesuai rute
//   4. Kalau data berubah -> gambar ulang isi halaman (simpan otomatis)
import './styles.css';

import { startRouter, getRoute, navigate, onRouteChange } from './core/router.js';
import { subscribe } from './core/store.js';
import { renderShell } from './components/layout.js';
import { renderDashboard, handleDashboardAction } from './modules/dashboard.js';
import { renderPhasePage } from './modules/phasePage.js';
import { renderSettings, handleSettingsAction } from './modules/settings.js';

function renderView() {
  const view = document.getElementById('view');
  if (!view) return;

  const route = getRoute();
  switch (route) {
    case 'dashboard': view.innerHTML = renderDashboard(); break;
    case 'settings':  view.innerHTML = renderSettings(); break;
    case 'schedule':
    case 'academic':
    case 'fitness':
    case 'finance':   view.innerHTML = renderPhasePage(route); break;
    default:          view.innerHTML = renderDashboard();
  }
}

function renderAll() {
  document.getElementById('app').innerHTML = renderShell();
  renderView();
}

let toastTimer;
function showToast(message) {
  if (!message) return;
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2800);
}

// Klik navigasi (sidebar & bottom bar HP)
document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    navigate(nav.dataset.nav);
    return;
  }
  const message = handleDashboardAction(event) || handleSettingsAction(event);
  if (message) showToast(message);
});

// Submit form (catatan cepat & profil)
document.addEventListener('submit', (event) => {
  const message = handleDashboardAction(event) || handleSettingsAction(event);
  if (message) showToast(message);
});

// Pilih file backup (input type=file tidak memicu submit/click biasa)
document.addEventListener('change', (event) => {
  if (event.target.id === 'import-file') {
    const message = handleSettingsAction(event);
    if (message) showToast(message);
  }
});

// Saat pindah halaman: gambar ulang kerangka supaya menu aktif ikut berubah
onRouteChange(() => {
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
});

// Saat data berubah: gambar ulang isi halaman saja
subscribe(() => renderView());

startRouter();
renderAll();
