// ============================================================
// dashboard.js — Halaman Beranda
// ============================================================
import { getState, update } from '../core/store.js';
import { escapeHtml, formatDateLong, greeting, icon, todayISO, uid } from '../core/utils.js';
import { daySummary } from '../core/progress.js';
import { setScheduleTab } from './schedule.js';
import { navigate } from '../core/router.js';

export function renderDashboard() {
  const state = getState();
  const name = state.profile.name || 'Kamu';
  const today = todayISO();
  const todaySummary = daySummary(state, today);
  const notes = Object.entries(state.schedule.dailyLogs || {})
    .filter(([date]) => date === today)
    .sort((a, b) => b[1].createdAt.localeCompare(a[1].createdAt));

  const todayBlocks = (state.schedule.blocks || []).filter((b) => b.date === today);
  const habitsDone = (state.schedule.habits || []).filter((h) => state.schedule.habitLogs?.[today]?.[h.id]).length;

  const stats = [
    { label: 'Blok jadwal hari ini', value: String(todayBlocks.length), hint: 'Fase 2 · aktif' },
    { label: 'Kebiasaan selesai', value: `${habitsDone}/${(state.schedule.habits || []).length}`, hint: 'Fase 2 · aktif' },
    { label: 'Tugas hari ini', value: '0', hint: 'Aktif di Fase 3' },
    { label: 'Saldo bersih', value: 'Rp0', hint: 'Aktif di Fase 5' }
  ];

  return `
    <div class="page-head">
      <div class="eyebrow">Beranda</div>
      <h1 class="page-title">${greeting()}, ${escapeHtml(name)}</h1>
      <p class="page-desc">${formatDateLong()} · Satu tempat untuk mengatur hidup Anda.</p>
    </div>

    <div class="hero-banner">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap;">
        <div>
          <span class="badge accent">Fase 2 selesai dipasang</span>
          <h2 style="margin-top:12px;">Jadwal & kebiasaan sudah aktif</h2>
          <p>Atur waktu dari pagi sampai malam, bangun kebiasaan positif, dan biarkan sistem mencegah tabrakan jadwal. Fitur berikutnya: Akademik.</p>
        </div>
        <div style="font-size:13px; color:var(--text-muted); min-width:150px;">
          <div>Progres pembangunan</div>
          <div style="margin-top:8px; height:7px; background:var(--bg-hover); border-radius:99px; overflow:hidden;">
            <div style="width:33%; height:100%; background:var(--accent); border-radius:99px;"></div>
          </div>
          <div class="small dim" style="margin-top:6px;">2 dari 6 fase</div>
        </div>
      </div>
    </div>

    <div class="grid grid-4" style="margin-bottom:16px;">
      ${stats.map((s) => `
        <div class="card">
          <div class="stat-label">${s.label}</div>
          <div class="stat-value mono" style="margin-top:6px;">${s.value}</div>
          <div class="small dim" style="margin-top:4px;">${s.hint}</div>
        </div>
      `).join('')}
    </div>

    <div class="grid grid-2" style="margin-bottom:16px;">
      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Progres hari ini</h2>
        <p class="small muted" style="margin-top:-6px;">Ringkasan otomatis dari semua catatan Anda hari ini.</p>
        <div class="progress-lines">
          <div><span>Cakupan jadwal 24 jam</span><strong class="mono">${todaySummary.coverage}% (${(todaySummary.minutes / 60).toFixed(1)} jam)</strong></div>
          <div><span>Kebiasaan selesai</span><strong class="mono">${todaySummary.habits.length}/${(state.schedule.habits || []).length}</strong></div>
          <div><span>Top 3 prioritas</span><strong class="mono">${todaySummary.top3.length}/3</strong></div>
          <div><span>Jurnal energi & mood</span><strong class="mono">${todaySummary.mood ? `${todaySummary.mood.energy}/5 · ${todaySummary.mood.mood}/5` : 'Belum diisi'}</strong></div>
          <div><span>Catatan cepat</span><strong class="mono">${todaySummary.notes.length}</strong></div>
        </div>
        <button class="btn btn-sm" style="margin-top:14px;" data-open-progress>
          ${icon('spark', 15)} Lihat Riwayat & Progres (Harian / Bulanan / Tahunan)
        </button>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Catatan cepat hari ini</h2>
        <p class="small muted" style="margin-top:-6px;">Fitur ini sudah aktif untuk mencoba cara kerja simpan otomatis. Tulis apa pun yang ingin Anda ingat hari ini.</p>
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
              <p class="small">Belum ada catatan hari ini. Coba tulis satu kalimat di atas.</p>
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
        <h2 class="card-title"><span class="dot"></span> Peta jalan Orbit</h2>
        <p class="small muted" style="margin-top:-6px;">Urutan dibangun dari fondasi yang saling terhubung.</p>
        <ul class="feature-list">
          <li>${icon('check', 16)} <span><strong>Fase 1 · Fondasi</strong> — tampilan, navigasi, simpan otomatis, backup <span class="badge accent">Aktif</span></span></li>
          <li>${icon('check', 16)} <span><strong>Fase 2 · Jadwal & Kebiasaan</strong> — time block, habits, anti-bentrok <span class="badge accent">Aktif</span></span></li>
          <li>${icon('academic', 16)} <span><strong>Fase 3 · Akademik</strong> — mata kuliah, tugas, absensi, IPK, Pomodoro</span></li>
          <li>${icon('fitness', 16)} <span><strong>Fase 4 · Gym</strong> — program, otot, nutrisi, slot otomatis anti-tabrak</span></li>
          <li>${icon('finance', 16)} <span><strong>Fase 5 · Keuangan</strong> — dompet, utang, tabungan, anggaran, laporan</span></li>
          <li>${icon('spark', 16)} <span><strong>Fase 6 · Publikasi</strong> — uji coba & link GitHub Pages untuk iPhone</span></li>
        </ul>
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
