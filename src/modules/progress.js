// ============================================================
// progress.js — Tab Riwayat & Progres (Harian/Bulanan/Tahunan)
// ============================================================
import { getState } from '../core/store.js';
import { escapeHtml, formatDateLong, icon, todayISO } from '../core/utils.js';
import {
  periodRange, shiftPeriod, computeProgress, buildSeries,
  daySummary, activeDayStreak, allHistoryDates
} from '../core/progress.js';
import { buildPeriodInsights } from '../core/insights.js';

let period = 'month';          // 'day' | 'week' | 'month' | 'year'
let anchor = todayISO();
const PERIOD_LABELS = { day: 'Harian', week: 'Mingguan', month: 'Bulanan', year: 'Tahunan' };

function renderDayDetail(summary) {
  return `
    <div class="history-card">
      <div class="history-head">
        <strong>${formatDateLong(summary.date)}</strong>
        <span class="badge ${summary.hasData ? 'accent' : ''}">${summary.hasData ? 'Ada catatan' : 'Kosong'}</span>
      </div>
      ${!summary.hasData ? '<p class="small dim" style="margin:8px 0 0;">Belum ada aktivitas tercatat di tanggal ini.</p>' : `
        <div class="history-grid">
          <div>
            <div class="history-label">Jadwal (${summary.coverage}% dari 24 jam)</div>
            ${summary.blocks.length ? `
              <ul class="small muted" style="margin:4px 0 0; padding-left:18px;">
                ${summary.blocks.map((b) => `<li>${b.start}–${b.end} · ${escapeHtml(b.title)}</li>`).join('')}
              </ul>
            ` : '<div class="small dim">Belum ada blok jadwal</div>'}
          </div>
          <div>
            <div class="history-label">Top 3 prioritas</div>
            ${summary.top3.length ? `
              <ol class="small muted" style="margin:4px 0 0; padding-left:18px;">
                ${summary.top3.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
              </ol>
            ` : '<div class="small dim">Belum diisi</div>'}
          </div>
          <div>
            <div class="history-label">Kebiasaan selesai (${summary.habits.length})</div>
            ${summary.habits.length
              ? `<div class="small muted">${summary.habits.map(escapeHtml).join(' · ')}</div>`
              : '<div class="small dim">Belum ada yang dicentang</div>'}
          </div>
          <div>
            <div class="history-label">Pola makan (${summary.meals.doneCount}/2)</div>
            ${summary.meals.doneCount
              ? `<div class="small muted">${summary.meals.slots.filter((s) => s.done).map((s) => `${s.label}${s.time ? ` ${s.time}` : ''}${s.note ? ` (${s.note})` : ''}`).map(escapeHtml).join(' · ')}</div>`
              : '<div class="small dim">Belum ada check-in makan</div>'}
          </div>
          <div>
            <div class="history-label">Energi / Mood / Jurnal</div>
            ${summary.mood ? `
              <div class="small muted">Energi ${summary.mood.energy}/5 · Mood ${summary.mood.mood}/5</div>
              ${summary.mood.note ? `<div class="small" style="margin-top:4px; color:var(--text);">${escapeHtml(summary.mood.note)}</div>` : ''}
            ` : '<div class="small dim">Belum ada jurnal</div>'}
          </div>
          ${summary.notes.length ? `
            <div style="grid-column:1/-1;">
              <div class="history-label">Catatan cepat (${summary.notes.length})</div>
              ${summary.notes.map((n) => `
                <div class="small muted">• ${escapeHtml(n.text)} <span class="dim">(${escapeHtml(n.createdAt.slice(11, 16))})</span></div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `}
    </div>
  `;
}

export function renderProgressTab() {
  const state = getState();
  const { start, end, label } = periodRange(period, anchor);
  const stats = computeProgress(state, start, end);
  const series = buildSeries(state, period, start, end);
  const maxBar = Math.max(60, ...series.map((s) => s.minutes));
  const streak = activeDayStreak(state);
  const allDates = allHistoryDates(state);
  const periodInsights = buildPeriodInsights(state, period, anchor);

  const totalRecords = {
    blok: (state.schedule.blocks || []).length,
    kebiasaan: Object.values(state.schedule.habitLogs || {}).reduce((n, day) => n + Object.keys(day || {}).length, 0),
    makan: Object.values(state.schedule.meals || {}).reduce(
      (n, day) => n + (['breakfast', 'second'].filter((k) => day?.[k]?.done).length), 0
    ),
    top3: Object.values(state.schedule.top3 || {}).filter((v) => v?.some((t) => String(t || '').trim())).length,
    jurnal: Object.keys(state.schedule.moodLogs || {}).length,
    catatan: Object.values(state.schedule.dailyLogs || {}).reduce((n, arr) => n + (arr?.length || 0), 0)
  };

  const datesWithData = stats.summaries.filter((s) => s.hasData).reverse();
  const shownDates = datesWithData.slice(0, 31);

  return `
    <div class="hero-banner" style="margin-bottom:16px;">
      <span class="badge accent">Semua catatan terlihat · tidak ada yang hilang</span>
      <h2 style="margin-top:12px;">Progres ${PERIOD_LABELS[period]} · ${escapeHtml(label)}</h2>
      <p>Dihitung otomatis dari jadwal, kebiasaan, pola makan, Top 3, jurnal, dan catatan cepat yang Anda simpan.</p>
    </div>

    <div class="date-bar card">
      <div class="period-switch">
        ${Object.entries(PERIOD_LABELS).map(([key, text]) => `
          <button class="btn btn-sm ${period === key ? 'btn-primary' : ''}" data-period="${key}">${text}</button>
        `).join('')}
      </div>
      <span style="flex:1;"></span>
      <button class="btn btn-sm" data-period-nav="prev">‹</button>
      <button class="btn btn-sm ${anchor === todayISO() ? 'btn-primary' : ''}" data-period-nav="today">Hari ini</button>
      <button class="btn btn-sm" data-period-nav="next">›</button>
    </div>

    <div class="grid grid-4" style="margin-top:16px;">
      <div class="card">
        <div class="stat-label">Cakupan 24 jam</div>
        <div class="stat-value mono">${stats.coverage}%</div>
        <div class="small dim">${(stats.totalMinutes / 60).toFixed(1)} jam · ${stats.totalBlocks} blok</div>
      </div>
      <div class="card">
        <div class="stat-label">Kebiasaan</div>
        <div class="stat-value mono">${stats.habitRate}%</div>
        <div class="small dim">${stats.totalHabitChecks} dari ${stats.habitPossible} kali</div>
      </div>
      <div class="card">
        <div class="stat-label">Pola makan 2×</div>
        <div class="stat-value mono">${stats.mealRate}%</div>
        <div class="small dim">${stats.mealChecks}/${stats.mealPossible} kali · ${stats.mealBothDays} hari lengkap${stats.avgSecondMeal ? ` · makan ke-2 ±${stats.avgSecondMeal}` : ''}</div>
      </div>
      <div class="card">
        <div class="stat-label">Hari aktif</div>
        <div class="stat-value mono">${stats.activeDays}/${stats.dates.length}</div>
        <div class="small dim">🔥 Streak ${streak} hari · energi ${stats.avgEnergy} / mood ${stats.avgMood}</div>
      </div>
    </div>

    <section class="card insight-panel" style="margin-top:16px;">
      <h2 class="card-title"><span class="dot"></span> Rekomendasi progres ${PERIOD_LABELS[period]}</h2>
      <p class="small muted" style="margin-top:-6px;">Perbandingan dengan periode sebelumnya yang sama panjangnya.</p>
      <div class="insight-list">
        ${periodInsights.map((item) => `
          <div class="insight-row tone-${item.tone}">
            <span class="insight-icon">${icon(item.icon, 16)}</span>
            <div>
              <strong>${escapeHtml(item.label)}</strong>
              <p>${escapeHtml(item.text)}</p>
            </div>
          </div>
        `).join('')}
      </div>
    </section>

    <div class="grid grid-2" style="margin-top:16px;">
      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Grafik waktu terjadwal</h2>
        <p class="small muted" style="margin-top:-6px;">
          ${period === 'day' ? 'Menit terjadwal per jam (00–23)' : period === 'year' ? 'Total jam per bulan' : 'Total jam per hari'}
        </p>
        <div class="chart">
          ${series.map((s) => `
            <div class="chart-col" title="${escapeHtml(s.label)}: ${(s.minutes / 60).toFixed(1)} jam${s.sub ? ' · ' + s.sub : ''}">
              <div class="chart-track">
                <div class="chart-bar" style="height:${Math.max(2, Math.round((s.minutes / maxBar) * 100))}%;"></div>
              </div>
              <div class="chart-label">${escapeHtml(s.label)}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Total seluruh catatan tersimpan</h2>
        <p class="small muted" style="margin-top:-6px;">Rekap dari seluruh waktu sejak Anda mulai memakai Orbit.</p>
        <div class="record-list">
          <div><span>Blok jadwal</span><strong class="mono">${totalRecords.blok}</strong></div>
          <div><span>Centang kebiasaan</span><strong class="mono">${totalRecords.kebiasaan}</strong></div>
          <div><span>Check-in pola makan</span><strong class="mono">${totalRecords.makan}</strong></div>
          <div><span>Hari dengan Top 3</span><strong class="mono">${totalRecords.top3}</strong></div>
          <div><span>Entri jurnal energi & mood</span><strong class="mono">${totalRecords.jurnal}</strong></div>
          <div><span>Catatan cepat</span><strong class="mono">${totalRecords.catatan}</strong></div>
          <div><span>Total hari tercatat</span><strong class="mono">${allDates.length}</strong></div>
        </div>
      </section>
    </div>

    <section class="card" style="margin-top:16px;">
      <h2 class="card-title"><span class="dot"></span> Rincian catatan per tanggal</h2>
      ${shownDates.length === 0 ? `
        <div class="empty">
          <div class="empty-icon">${icon('spark', 22)}</div>
          <h3>Belum ada catatan pada periode ini</h3>
          <p>Isi jadwal, centang kebiasaan, atau tulis Top 3 & jurnal — semuanya akan muncul di sini otomatis.</p>
        </div>
      ` : `
        ${datesWithData.length > shownDates.length ? `
          <div class="notice" style="margin-bottom:12px;">Menampilkan ${shownDates.length} tanggal terbaru dari ${datesWithData.length} tanggal yang ada di periode ini. Pilih periode lebih sempit untuk melihat semuanya.</div>
        ` : ''}
        ${shownDates.map((s) => renderDayDetail(s)).join('')}
      `}
    </section>
  `;
}

export function handleProgressAction(event) {
  const pBtn = event.target.closest('[data-period]');
  if (pBtn) {
    period = pBtn.dataset.period;
    anchor = todayISO();
    return { rerender: true };
  }
  const nav = event.target.closest('[data-period-nav]');
  if (nav) {
    const a = nav.dataset.periodNav;
    anchor = a === 'today' ? todayISO() : shiftPeriod(period, anchor, a === 'prev' ? -1 : 1);
    return { rerender: true };
  }
  return false;
}
