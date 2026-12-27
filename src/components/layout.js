// ============================================================
// layout.js — Kerangka tampilan: sidebar, topbar, navigasi HP
// ============================================================
import { getState } from '../core/store.js';
import { formatDateLong, icon } from '../core/utils.js';
import { getRoute } from '../core/router.js';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Beranda', icon: 'dashboard' },
  { id: 'schedule',  label: 'Jadwal',   icon: 'schedule',  badge: 'F2' },
  { id: 'academic',  label: 'Akademik', icon: 'academic',  badge: 'F3' },
  { id: 'fitness',   label: 'Gym',      icon: 'fitness',   badge: 'F4' },
  { id: 'finance',   label: 'Keuangan', icon: 'finance',   badge: 'F5' },
  { id: 'settings',  label: 'Pengaturan', icon: 'settings' }
];

function initials(name) {
  return String(name || 'K')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'K';
}

export function renderShell() {
  const { profile } = getState();
  const route = getRoute();

  const sidebarLinks = NAV_ITEMS.map((item) => `
    <button class="nav-item ${route === item.id ? 'active' : ''}" data-nav="${item.id}">
      ${icon(item.icon, 19)}
      <span class="nav-label">${item.label}</span>
      ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
    </button>
  `).join('');

  const mobileLinks = NAV_ITEMS.filter((i) => i.id !== 'settings').map((item) => `
    <button class="${route === item.id ? 'active' : ''}" data-nav="${item.id}">
      ${icon(item.icon, 20)}
      <span>${item.label === 'Pengaturan' ? 'Setelan' : item.label}</span>
    </button>
  `).join('');

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-mark">${icon('spark', 19)}</div>
          <div>
            <div class="brand-name">Orbit</div>
            <div class="brand-sub">Personal Hub</div>
          </div>
        </div>
        <nav class="nav-list">${sidebarLinks}</nav>
        <div class="sidebar-footer">
          <strong>Fase 1 · Fondasi</strong><br />
          Data tersimpan otomatis di browser
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-date">${formatDateLong()}</div>
          <div class="topbar-right">
            <span class="badge accent">● Tersimpan</span>
            <button class="avatar" data-nav="settings" title="Pengaturan">${initials(profile.name)}</button>
          </div>
        </header>

        <main class="content" id="view"></main>
      </div>

      <nav class="mobile-nav">${mobileLinks}</nav>
    </div>
  `;
}
