// ============================================================
// main.js — Titik masuk aplikasi
// ============================================================
// Alur singkatnya:
//   1. Baca halaman yang sedang dibuka (#/dashboard, #/finance, ...)
//   2. Gambar kerangka (sidebar + topbar)
//   3. Gambar isi halaman sesuai rute
//   4. Kalau data berubah -> gambar ulang isi halaman (simpan otomatis)
import { startRouter, getRoute, navigate, onRouteChange } from './core/router.js';
import { subscribe } from './core/store.js';
import { renderShell } from './components/layout.js';
import { renderDashboard, handleDashboardAction } from './modules/dashboard.js';
import { renderSchedule, handleScheduleAction } from './modules/schedule.js';
import { renderPhasePage } from './modules/phasePage.js';
import { renderSettings, handleSettingsAction } from './modules/settings.js';

function renderView() {
  const view = document.getElementById('view');
  if (!view) return;

  const route = getRoute();
  switch (route) {
    case 'dashboard': view.innerHTML = renderDashboard(); break;
    case 'schedule': view.innerHTML = renderSchedule(); break;
    case 'settings': view.innerHTML = renderSettings(); break;
    case 'academic':
    case 'fitness':
    case 'finance': view.innerHTML = renderPhasePage(route); break;
    default: view.innerHTML = renderDashboard();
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

// Handler bisa mengembalikan:
//   false                       -> event bukan milik handler ini
//   'pesan'                     -> tampilkan toast
//   { message, rerender: true } -> toast + gambar ulang tampilan
function applyResult(result) {
  if (!result) return;
  const res = typeof result === 'string' ? { message: result } : result;
  if (res.rerender) renderView();
  if (res.message) showToast(res.message);
}

function dispatch(event) {
  const result =
    handleDashboardAction(event) ||
    handleScheduleAction(event) ||
    handleSettingsAction(event);
  applyResult(result);
}

// Klik navigasi (sidebar & bottom bar HP)
document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    navigate(nav.dataset.nav);
    return;
  }
  dispatch(event);
});

// Submit form
document.addEventListener('submit', (event) => {
  dispatch(event);
});

// Perubahan input tanggal / checkbox / file
document.addEventListener('change', (event) => {
  if (event.target.id === 'schedule-date' ||
      event.target.matches('[data-toggle-habit], [data-toggle-meal], [data-meal-time], [data-meal-note]')) {
    dispatch(event);
    return;
  }
  if (event.target.id === 'import-file') {
    applyResult(handleSettingsAction(event));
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
