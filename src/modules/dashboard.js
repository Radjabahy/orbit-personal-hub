// ============================================================
// dashboard.js — Halaman Beranda
// ============================================================
import { getState, update } from '../core/store.js';
import { escapeHtml, formatDateLong, greeting, icon, todayISO, uid } from '../core/utils.js';
import { daySummary } from '../core/progress.js';
import { buildInsights, dailyClosing } from '../core/insights.js';
import { setScheduleTab } from './schedule.js';
import { navigate } from '../core/router.js';

export function renderDashboard() {
  const state = getState();
  const name = state.profile.name || 'Kamu';
  const today = todayISO();
  const todaySummary = daySummary(state, today);
  const notes = [...(state.schedule.dailyLogs?.[today] || [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const habits = state.schedule.habits || [];
  const habitsDone = todaySummary.habits.length;
  const top3 = todaySummary.top3;
  const meals = todaySummary.meals;
  const insights = buildInsights(state, today);
  const closing = dailyClosing(state, today);

  const stats = [
    { label: 'Blok terjadwal', value: String(todaySummary.blocks.length), hint: 'Kegiatan hari ini' },
    { label: 'Cakupan 24 jam', value: `${todaySummary.coverage}%`, hint: `${(todaySummary.minutes / 60).toFixed(1)} jam terisi` },
    { label: 'Kebiasaan selesai', value: `${habitsDone}/${habits.length}`, hint: 'Checklist harian' },
    { label: 'Pola makan', value: `${meals.doneCount}/2`, hint: 'Sarapan & makan ke-2' }
  ];

  return `
    <div class="page-head">
      <div class="eyebrow">Beranda</div>
      <h1 class="page-title">${greeting()}, ${escapeHtml(name)}</h1>
      <p class="page-desc">${formatDateLong()} · Ringkasan jadwal, kebiasaan, dan catatan Anda hari ini.</p>
    </div>

    <div class="hero-banner hero-dashboard">
      <div>
        <span class="badge accent">Ringkasan hari ini</span>
        <h2 style="margin-top:12px;">${todaySummary.hasData ? 'Hari Anda sudah tertata' : 'Mulai atur hari Anda'}</h2>
        <p>${todaySummary.hasData
          ? `${todaySummary.blocks.length} blok kegiatan · ${habitsDone} dari ${habits.length} kebiasaan · pola makan ${meals.doneCount}/2 · ${notes.length} catatan.`
          : 'Buka Jadwal untuk mengisi waktu dari pagi sampai malam, terapkan rutinitas harian, dan catat dua kali makan.'}</p>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:16px;">
          <button class="btn btn-primary btn-sm" data-nav="schedule">${icon('schedule', 15)} Buka Jadwal</button>
          <button class="btn btn-sm" data-open-meals>${icon('meal', 15)} Pola Makan</button>
          <button class="btn btn-sm" data-open-progress>${icon('spark', 15)} Riwayat & Progres</button>
        </div>
      </div>
      <div class="hero-metric">
        <div class="small muted">Cakupan waktu 24 jam</div>
        <div class="hero-metric-value mono">${todaySummary.coverage}%</div>
        <div class="coverage-track" style="margin-top:10px;">
          <div class="coverage-fill" style="width:${todaySummary.coverage}%;"></div>
        </div>
        <div class="small dim" style="margin-top:8px;">${(todaySummary.minutes / 60).toFixed(1)} jam dari 24 jam</div>
      </div>
    </div>

    <div class="grid grid-4" style="margin-bottom:16px;">
      ${stats.map((s) => `
        <div class="card stat-card">
          <div class="stat-label">${s.label}</div>
          <div class="stat-value mono" style="margin-top:6px;">${s.value}</div>
          <div class="small dim" style="margin-top:4px;">${s.hint}</div>
        </div>
      `).join('')}
    </div>

    <section class="card insight-panel" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
        <div>
          <h2 class="card-title" style="margin:0;"><span class="dot"></span> Rekomendasi progres hari ini</h2>
          <p class="small muted" style="margin:6px 0 0;">${escapeHtml(closing.headline)} · ${escapeHtml(closing.body)}</p>
        </div>
        <span class="badge ${closing.isComplete ? 'accent' : ''}">${closing.recorded}/${closing.total} aspek tercatat</span>
      </div>
      <div class="insight-list">
        ${insights.map((item) => `
          <div class="insight-row tone-${item.tone}">
            <span class="insight-icon">${icon(item.icon, 16)}</span>
            <div>
              <strong>${escapeHtml(item.label)}</strong>
              <p>${escapeHtml(item.text)}</p>
            </div>
          </div>
        `).join('')}
      </div>
      ${closing.focus ? `
        <div class="insight-focus">
          <strong>Fokus utama: ${escapeHtml(closing.focusLabel)}</strong>
          <span>${escapeHtml(closing.focusText)}</span>
        </div>
      ` : ''}
    </section>

    <div class="grid grid-2" style="margin-bottom:16px;">
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <h2 class="card-title" style="margin:0;"><span class="dot"></span> Progres hari ini</h2>
          <button class="btn btn-ghost btn-sm" data-open-progress>Lihat semua</button>
        </div>
        <div class="progress-lines">
          <div><span>Cakupan jadwal 24 jam</span><strong class="mono">${todaySummary.coverage}% (${(todaySummary.minutes / 60).toFixed(1)} jam)</strong></div>
          <div><span>Kebiasaan selesai</span><strong class="mono">${todaySummary.habits.length}/${habits.length}</strong></div>
          <div><span>Pola makan (2 kali)</span><strong class="mono">${meals.doneCount}/2${meals.streak ? ` · 🔥 ${meals.streak} hari` : ''}</strong></div>
          <div><span>Top 3 prioritas</span><strong class="mono">${top3.length}/3</strong></div>
          <div><span>Jurnal energi & mood</span><strong class="mono">${todaySummary.mood ? `${todaySummary.mood.energy}/5 · ${todaySummary.mood.mood}/5` : 'Belum diisi'}</strong></div>
          <div><span>Catatan cepat</span><strong class="mono">${todaySummary.notes.length}</strong></div>
        </div>
      </section>

      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <h2 class="card-title" style="margin:0;"><span class="dot"></span> Prioritas & kebiasaan</h2>
          <button class="btn btn-ghost btn-sm" data-nav="schedule">Kelola</button>
        </div>
        <div class="small muted" style="margin-top:12px; font-weight:600;">Top 3 hari ini</div>
        ${top3.length ? `
          <ol class="summary-list">
            ${top3.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
          </ol>
        ` : '<p class="small dim" style="margin:6px 0 12px;">Belum ada prioritas yang dicatat.</p>'}
        <div class="small muted" style="margin-top:14px; font-weight:600;">Kebiasaan</div>
        ${habits.length ? `
          <div class="summary-chips">
            ${habits.map((h) => {
              const done = todaySummary.habits.includes(h.name);
              return `<span class="chip ${done ? 'chip-done' : ''}">${done ? '✓ ' : ''}${escapeHtml(h.name)}</span>`;
            }).join('')}
          </div>
        ` : '<p class="small dim" style="margin:6px 0 0;">Belum ada kebiasaan yang ditambahkan.</p>'}
        <div class="small muted" style="margin-top:14px; font-weight:600;">Pola makan hari ini</div>
        <div class="summary-chips">
          ${meals.slots.map((slot) => `<span class="chip ${slot.done ? 'chip-done' : ''}">${slot.done ? '✓ ' : ''}${slot.label}${slot.time ? ` · ${slot.time}` : ''}</span>`).join('')}
        </div>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Catatan cepat</h2>
        <p class="small muted" style="margin-top:-6px;">Tulis hal penting yang ingin Anda ingat. Tersimpan otomatis di perangkat ini.</p>
        <form id="quick-note-form" class="form-row" style="margin-top:14px;">
          <div class="field" style="flex:1 1 240px;">
            <label for="quick-note-input">Catatan</label>
            <input class="input" id="quick-note-input" name="note" placeholder="Contoh: belajar Matematika jam 19.00" maxlength="300" required />
          </div>
          <button type="submit" class="btn btn-primary">${icon('plus', 16)} Simpan</button>
        </form>
        <div style="margin-top:16px;">
          ${notes.length === 0 ? `
            <div class="empty" style="padding:22px 10px;">
              <p class="small">Belum ada catatan hari ini.</p>
            </div>
          ` : notes.map(([, note]) => `
            <div class="note-item">
              <div>
                <div class="note-text">${escapeHtml(note.text)}</div>
                <div class="note-time">${escapeHtml(note.createdAt.slice(11, 16))} WIB · tersimpan otomatis</div>
              </div>
              <button class="btn btn-ghost btn-sm" data-delete-note="${note.id}" title="Hapus">${icon('trash', 15)}</button>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Akses cepat</h2>
        <p class="small muted" style="margin-top:-6px;">Pintasan ke bagian yang paling sering digunakan.</p>
        <div class="quick-links">
          <button class="quick-link" data-nav="schedule">
            <span class="quick-link-icon">${icon('schedule', 18)}</span>
            <span><strong>Timeline Harian</strong><small>Atur blok waktu & cek tabrakan jadwal</small></span>
          </button>
          <button class="quick-link" data-open-meals>
            <span class="quick-link-icon">${icon('meal', 18)}</span>
            <span><strong>Pola Makan Harian</strong><small>Sarapan & makan ke-2 dengan jam fleksibel</small></span>
          </button>
          <button class="quick-link" data-open-progress>
            <span class="quick-link-icon">${icon('spark', 18)}</span>
            <span><strong>Riwayat & Progres</strong><small>Rekap harian, mingguan, bulanan, tahunan</small></span>
          </button>
          <button class="quick-link" data-nav="settings">
            <span class="quick-link-icon">${icon('settings', 18)}</span>
            <span><strong>Pengaturan & Backup</strong><small>Profil, cadangan, dan pemulihan data</small></span>
          </button>
        </div>
      </section>
    </div>
  `;
}

// Dipanggil saat form catatan cepat disubmit
export function handleDashboardAction(event) {
  if (event.target.closest('[data-open-progress]')) {
    setScheduleTab('progress');
    navigate('schedule');
    return false;
  }
  if (event.target.closest('[data-open-meals]')) {
    setScheduleTab('habits');
    navigate('schedule');
    return false;
  }

  const form = event.target.closest('#quick-note-form');
  if (form) {
    event.preventDefault();
    const input = form.querySelector('#quick-note-input');
    const text = input.value.trim();
    if (!text) return false;
    update((draft) => {
      const today = todayISO();
      if (!draft.schedule.dailyLogs[today]) draft.schedule.dailyLogs[today] = [];
      draft.schedule.dailyLogs[today].push({
        id: uid(),
        text,
        createdAt: new Date().toISOString()
      });
    });
    return 'Catatan tersimpan otomatis.';
  }

  const del = event.target.closest('[data-delete-note]');
  if (del) {
    const id = del.dataset.deleteNote;
    update((draft) => {
      const today = todayISO();
      draft.schedule.dailyLogs[today] = (draft.schedule.dailyLogs[today] || [])
        .filter((n) => n.id !== id);
    });
    return 'Catatan dihapus.';
  }
  return false;
}
