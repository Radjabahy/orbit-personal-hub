// ============================================================
// schedule.js — Fase 2: Jadwal, Kebiasaan, Fokus & Rutinitas
// ============================================================
import { getState, update, FULL_DAY_TEMPLATE } from '../core/store.js';
import {
  escapeHtml, icon, todayISO, uid, toMinutes, formatDateLong
} from '../core/utils.js';
import {
  validateBlock, findConflicts, findFreeSlots, totalScheduledMinutes, minutesToTime
} from '../core/conflict.js';
import { renderProgressTab, handleProgressAction } from './progress.js';
import {
  mealEntry, mealSummary, averageSecondMealTime
} from '../core/progress.js';

// State tampilan halaman (tidak ikut tersimpan di data)
let activeTab = 'timeline';   // 'timeline' | 'habits' | 'focus' | 'progress'

export function setScheduleTab(tab) {
  if (['timeline', 'habits', 'focus', 'progress'].includes(tab)) {
    activeTab = tab;
    pendingBlock = null;
  }
}
let selectedDate = todayISO();
let pendingBlock = null;      // blok yang menunggu keputusan karena bentrok
let formDraft = null;         // isi form agar tidak hilang saat tampilan di-refresh
let editingTemplate = null;   // draf editor rutinitas (null = tidak sedang mengedit)

const CATEGORIES = {
  tidur:    { label: 'Tidur',     color: '#818cf8' },
  kuliah:   { label: 'Kuliah',    color: '#60a5fa' },
  makan:    { label: 'Makan',     color: '#fbbf24' },
  belajar:  { label: 'Belajar',   color: '#34d399' },
  gym:      { label: 'Gym',       color: '#f472b6' },
  kegiatan: { label: 'Kegiatan',  color: '#a78bfa' },
  santai:   { label: 'Santai',    color: '#38bdf8' },
  lainnya:  { label: 'Lainnya',   color: '#94a3b8' }
};

function shiftDate(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return todayISO(date);
}

function lastNDays(n, endISO = todayISO()) {
  const result = [];
  for (let i = n - 1; i >= 0; i--) result.push(shiftDate(endISO, -i));
  return result;
}

// Hitung streak beruntun untuk satu kebiasaan
function habitStreak(habitId, habitLogs) {
  let cursor = todayISO();
  // Kalau hari ini belum dicentang, mulai hitung dari kemarin
  if (!habitLogs[cursor]?.[habitId]) cursor = shiftDate(cursor, -1);
  let streak = 0;
  while (habitLogs[cursor]?.[habitId]) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

function conflictMap(blocks) {
  const ids = new Set();
  for (const b of blocks) {
    const hits = findConflicts(blocks, b);
    if (hits.length) {
      ids.add(b.id);
      hits.forEach((h) => ids.add(h.id));
    }
  }
  return ids;
}

function renderTabs() {
  const tabs = [
    { id: 'timeline', label: 'Timeline Harian', icon: 'schedule' },
    { id: 'habits', label: 'Kebiasaan', icon: 'check' },
    { id: 'focus', label: 'Fokus & Rutinitas', icon: 'spark' },
    { id: 'progress', label: 'Riwayat & Progres', icon: 'spark' }
  ];
  return `
    <div class="subtabs" role="tablist">
      ${tabs.map((t) => `
        <button class="subtab ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
          ${icon(t.icon, 16)} ${t.label}
        </button>
      `).join('')}
    </div>
  `;
}

function renderDateBar() {
  return `
    <div class="date-bar card">
      <button class="btn btn-sm" data-date-action="prev" title="Hari sebelumnya">‹</button>
      <input class="input date-input" type="date" id="schedule-date" value="${selectedDate}" />
      <button class="btn btn-sm" data-date-action="next" title="Hari berikutnya">›</button>
      <button class="btn btn-sm ${selectedDate === todayISO() ? 'btn-primary' : ''}" data-date-action="today">Hari ini</button>
      <span class="small muted" style="margin-left:auto;">${formatDateLong(selectedDate)}</span>
    </div>
  `;
}

function renderBlockForm(blocks) {
  const d = formDraft || {
    date: selectedDate, start: '08:00', end: '09:00',
    title: '', category: 'belajar', type: 'fleksibel', note: ''
  };
  const categoryOptions = Object.entries(CATEGORIES)
    .map(([key, meta]) => `<option value="${key}" ${d.category === key ? 'selected' : ''}>${meta.label}</option>`)
    .join('');

  const overlaps = pendingBlock ? findConflicts(blocks, pendingBlock) : [];
  const warningHtml = pendingBlock ? `
    <div class="conflict-box">
      <div style="font-weight:700; color:var(--warning); margin-bottom:6px;">
        ⚠ ${overlaps.length} kegiatan bertabrakan dengan "${escapeHtml(pendingBlock.title)}"
      </div>
      <ul class="small muted" style="margin:0 0 12px; padding-left:18px;">
        ${overlaps.map((b) => `<li>${b.start}–${b.end} · ${escapeHtml(b.title)}</li>`).join('')}
      </ul>
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button class="btn btn-sm" data-conflict-action="save-anyway">Tetap simpan (tandai bentrok)</button>
        <span class="small dim">atau pilih slot kosong:</span>
        ${findFreeSlots(blocks, pendingBlock.date, toMinutes(pendingBlock.end) - toMinutes(pendingBlock.start), {
          preference: getState().profile.gymPreference
        }).map((s) => `
          <button class="btn btn-sm btn-primary" data-slot-start="${s.start}" data-slot-end="${s.end}">
            ${s.start}–${s.end}
          </button>
        `).join('') || '<span class="small dim">Tidak ada slot kosong cukup panjang hari ini</span>'}
        <button class="btn btn-sm btn-ghost" data-conflict-action="cancel">Batal</button>
      </div>
    </div>
  ` : '';

  return `
    <section class="card" style="margin-top:16px;">
      <h2 class="card-title"><span class="dot"></span> Tambah blok jadwal</h2>
      <form id="block-form" class="form-grid">
        <div class="field field-wide">
          <label for="block-title">Nama kegiatan</label>
          <input class="input" id="block-title" name="title" value="${escapeHtml(d.title)}" placeholder="Contoh: Belajar Matematika" maxlength="80" required />
        </div>
        <div class="field">
          <label for="block-date">Tanggal</label>
          <input class="input" type="date" id="block-date" name="date" value="${escapeHtml(d.date)}" required />
        </div>
        <div class="field">
          <label for="block-start">Mulai</label>
          <input class="input" type="time" id="block-start" name="start" value="${escapeHtml(d.start)}" required />
        </div>
        <div class="field">
          <label for="block-end">Selesai</label>
          <input class="input" type="time" id="block-end" name="end" value="${escapeHtml(d.end)}" required />
        </div>
        <div class="field">
          <label for="block-category">Kategori</label>
          <select class="input" id="block-category" name="category">${categoryOptions}</select>
        </div>
        <div class="field">
          <label for="block-type">Jenis</label>
          <select class="input" id="block-type" name="type">
            <option value="tetap" ${d.type === 'tetap' ? 'selected' : ''}>Tetap (kuliah, tidur)</option>
            <option value="fleksibel" ${d.type === 'fleksibel' ? 'selected' : ''}>Fleksibel</option>
          </select>
        </div>
        <div class="field field-wide">
          <label for="block-note">Catatan (opsional)</label>
          <input class="input" id="block-note" name="note" value="${escapeHtml(d.note || '')}" placeholder="Tempat, link meeting, dll." maxlength="160" />
        </div>
        <div class="field-wide" style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary">${icon('plus', 16)} ${d.id ? 'Simpan perubahan' : 'Tambah blok'}</button>
          ${d.id ? '<button type="button" class="btn btn-sm btn-ghost" data-cancel-edit>Batal edit</button>' : ''}
          <span class="small dim" style="align-self:center;">Bentrok jadwal akan dicek otomatis</span>
        </div>
      </form>
      ${warningHtml}
    </section>
  `;
}

function renderTimeline(state) {
  const dayBlocks = state.schedule.blocks
    .filter((b) => b.date === selectedDate)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || toMinutes(a.end) - toMinutes(b.end));

  const conflicts = conflictMap(dayBlocks);
  const totalMin = totalScheduledMinutes(dayBlocks, selectedDate);

  return `
    ${renderDateBar()}
    <div class="grid grid-4" style="margin-top:16px;">
      <div class="card"><div class="stat-label">Blok hari ini</div><div class="stat-value mono">${dayBlocks.length}</div></div>
      <div class="card"><div class="stat-label">Total terjadwal</div><div class="stat-value mono">${(totalMin / 60).toFixed(1)} jam</div></div>
      <div class="card">
        <div class="stat-label">Cakupan 24 jam</div>
        <div class="stat-value mono">${Math.round((totalMin / 1440) * 100)}%</div>
        <div class="coverage-track"><div class="coverage-fill" style="width:${Math.min(100, Math.round((totalMin / 1440) * 100))}%;"></div></div>
      </div>
      <div class="card"><div class="stat-label">Bentrok</div><div class="stat-value mono" style="color:${conflicts.size ? 'var(--danger)' : 'var(--accent)'}">${conflicts.size}</div></div>
    </div>

    ${conflicts.size ? `
      <div class="notice notice-warn" style="margin-top:16px;">
        ⚠ Ada ${conflicts.size} blok yang saling bertabrakan. Cek daftar di bawah lalu gunakan tombol "Cari slot kosong".
      </div>
    ` : ''}

    ${renderBlockForm(state.schedule.blocks)}

    <section class="card" style="margin-top:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
        <h2 class="card-title" style="margin:0;"><span class="dot"></span> Timeline ${formatDateLong(selectedDate)}</h2>
        ${dayBlocks.length ? `<button class="btn btn-sm" data-save-as-template>${icon('download', 14)} Simpan hari ini sebagai rutinitas</button>` : ''}
      </div>
      ${dayBlocks.length === 0 ? `
        <div class="empty">
          <div class="empty-icon">${icon('schedule', 22)}</div>
          <h3>Belum ada jadwal di hari ini</h3>
          <p>Tambahkan blok lewat form di atas, atau pakai <strong>Tab Fokus & Rutinitas</strong> untuk menerapkan Rutinitas Pagi/Malam sekali klik.</p>
        </div>
      ` : `
        <div class="timeline">
          ${dayBlocks.map((b) => {
            const meta = CATEGORIES[b.category] || CATEGORIES.lainnya;
            const isConflict = conflicts.has(b.id);
            const dur = toMinutes(b.end) - toMinutes(b.start);
            return `
              <div class="timeline-row ${isConflict ? 'is-conflict' : ''}">
                <div class="timeline-time mono">${b.start}<br /><span class="dim">${b.end}</span></div>
                <div class="timeline-bar" style="background:${meta.color};"></div>
                <div class="timeline-body">
                  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <strong>${escapeHtml(b.title)}</strong>
                    <span class="badge">${meta.label}</span>
                    <span class="badge">${b.type === 'tetap' ? 'Tetap' : 'Fleksibel'}</span>
                    ${isConflict ? '<span class="badge badge-danger">⚠ Bentrok</span>' : ''}
                  </div>
                  <div class="small dim">${dur} menit${b.note ? ' · ' + escapeHtml(b.note) : ''}</div>
                </div>
                <div class="timeline-actions">
                  <button class="btn btn-ghost btn-sm" data-edit-block="${b.id}" title="Muat ke form untuk diedit">Edit</button>
                  <button class="btn btn-ghost btn-sm" data-delete-block="${b.id}" title="Hapus">${icon('trash', 15)}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;
}

function renderMealCard(state) {
  const today = todayISO();
  const summary = mealSummary(state, today);
  const avg = averageSecondMealTime(state, today, 7);

  return `
    <section class="card meal-card" style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <h2 class="card-title" style="margin:0;"><span class="dot"></span> Pola Makan Harian</h2>
        <span class="badge ${summary.both ? 'accent' : ''}">${summary.doneCount}/2 kali${summary.streak ? ` · 🔥 ${summary.streak} hari` : ''}</span>
      </div>
      <p class="small muted" style="margin-top:8px;">Dua kali makan tiap hari untuk menjaga pola & mencegah telat makan. Makan ke-2 bebas jamnya — catat saat selesai, tidak ikut anti-bentrok jadwal.</p>
      <div class="meal-list">
        ${summary.slots.map((slot) => `
          <div class="meal-row ${slot.done ? 'is-done' : ''}">
            <label class="meal-check">
              <input type="checkbox" data-toggle-meal="${slot.key}" ${slot.done ? 'checked' : ''} />
              <span class="meal-icon">${icon('meal', 18)}</span>
              <span><strong>${slot.label}</strong><small>${slot.hint}</small></span>
            </label>
            <div class="meal-fields">
              <input class="input" type="time" data-meal-time="${slot.key}" value="${escapeHtml(slot.time || '')}" aria-label="Jam ${slot.label}" />
              <input class="input" data-meal-note="${slot.key}" value="${escapeHtml(slot.note || '')}" placeholder="Catatan (opsional)" maxlength="80" aria-label="Catatan ${slot.label}" />
            </div>
          </div>
        `).join('')}
      </div>
      <div class="small dim" style="margin-top:10px;">
        ${avg.label
          ? `Rata-rata jam makan ke-2 (7 hari terakhir): <strong class="mono">${avg.label}</strong> dari ${avg.count} kali tercatat.`
          : 'Catat jam makan ke-2 beberapa hari agar Orbit bisa melihat pola & memberi saran waktu.'}
      </div>
    </section>
  `;
}

function renderHabits(state) {
  const habits = state.schedule.habits;
  const today = todayISO();
  const logs = state.schedule.habitLogs || {};
  const days = lastNDays(14, today);
  const doneToday = habits.filter((h) => logs[today]?.[h.id]).length;
  const mealsDone = mealSummary(state, today).doneCount;

  return `
    <div class="hero-banner" style="margin-bottom:16px;">
      <span class="badge accent">Konsistensi &gt; intensitas</span>
      <h2 style="margin-top:12px;">${doneToday} dari ${habits.length} kebiasaan · ${mealsDone}/2 pola makan hari ini</h2>
      <p>Centang tiap hari, jaga dua kali makan, dan lihat streak beruntun serta peta 14 hari terakhir.</p>
    </div>

    ${renderMealCard(state)}

    <div class="grid grid-2">
      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Checklist hari ini</h2>
        ${habits.length === 0 ? `
          <div class="empty"><p>Belum ada kebiasaan. Tambahkan di bawah.</p></div>
        ` : habits.map((h) => {
          const checked = !!logs[today]?.[h.id];
          const streak = habitStreak(h.id, logs);
          return `
            <div class="habit-row ${checked ? 'is-done' : ''}">
              <label style="display:flex; align-items:center; gap:10px; flex:1; min-width:0; cursor:pointer;">
                <input type="checkbox" data-toggle-habit="${h.id}" ${checked ? 'checked' : ''} />
                <span class="habit-name">${escapeHtml(h.name)}</span>
              </label>
              <span class="badge">${h.period === 'pagi' ? 'Pagi' : h.period === 'malam' ? 'Malam' : 'Umum'}</span>
              <span class="small mono" style="color:${streak ? 'var(--warning)' : 'var(--text-dim)'};">${streak ? '🔥 ' + streak + ' hari' : '—'}</span>
              <button type="button" class="btn btn-ghost btn-sm" data-delete-habit="${h.id}" title="Hapus kebiasaan">${icon('trash', 15)}</button>
            </div>
          `;
        }).join('')}

        <form id="habit-form" class="form-row" style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
          <div class="field" style="flex:2 1 200px;">
            <label for="habit-name">Kebiasaan baru</label>
            <input class="input" id="habit-name" name="name" placeholder="Contoh: Baca 10 halaman" maxlength="70" required />
          </div>
          <div class="field" style="flex:1 1 110px;">
            <label for="habit-period">Waktu</label>
            <select class="input" id="habit-period" name="period">
              <option value="umum">Umum</option>
              <option value="pagi">Pagi</option>
              <option value="malam">Malam</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">${icon('plus', 16)} Tambah</button>
        </form>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Peta 14 hari terakhir</h2>
        <p class="small muted" style="margin-top:-6px;">Kotak hijau = kebiasaan atau makan dilakukan. Arahkan kursor/tekan kotak untuk melihat jamnya.</p>
        <div class="heatmap-wrap">
          <div class="heatmap">
            <div></div>
            ${days.map((d) => `<div class="heatmap-day small dim">${d.slice(8)}</div>`).join('')}
            ${habits.map((h) => `
              <div class="heatmap-label small muted" title="${escapeHtml(h.name)}">${escapeHtml(h.name)}</div>
              ${days.map((d) => {
                const done = !!logs[d]?.[h.id];
                return `<div class="heatmap-cell ${done ? 'done' : ''}" title="${d} · ${escapeHtml(h.name)}"></div>`;
              }).join('')}
            `).join('')}
            ${mealSummary(state, today).slots.map((slot) => `
              <div class="heatmap-label small muted" title="${slot.label}">${slot.label}</div>
              ${days.map((d) => {
                const entry = mealEntry(state, d, slot.key);
                return `<div class="heatmap-cell ${entry.done ? 'done' : ''}" title="${d} · ${slot.label}${entry.time ? ' · ' + entry.time : ''}"></div>`;
              }).join('')}
            `).join('')}
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderTemplateEditor() {
  const d = editingTemplate;
  const catOptions = Object.entries(CATEGORIES)
    .map(([key, meta]) => `<option value="${key}">${meta.label}</option>`).join('');

  return `
    <section class="card">
      <h2 class="card-title"><span class="dot"></span> ${d.id ? 'Sesuaikan rutinitas' : 'Buat rutinitas baru'}</h2>
      <p class="small muted" style="margin-top:-6px;">Atur jam, judul, dan kategori tiap kegiatan. Rutinitas bisa dipakai ulang kapan saja.</p>
      <form id="template-form" style="margin-top:14px; display:grid; gap:12px;">
        <div class="field">
          <label for="tpl-name">Nama rutinitas</label>
          <input class="input" id="tpl-name" name="name" value="${escapeHtml(d.name)}" maxlength="60" required />
        </div>
        <div class="tpl-editor-list">
          ${d.items.map((it, i) => {
            const isLast = i === d.items.length - 1;
            const endVal = isLast && d.endOfDay ? '23:30' : it.end;
            return `
              <div class="tpl-editor-row">
                <input class="input" type="time" data-tpl-start="${i}" value="${escapeHtml(it.start)}" required />
                <input class="input" type="time" data-tpl-end="${i}" value="${escapeHtml(endVal)}" ${isLast && d.endOfDay ? 'disabled' : ''} required />
                <input class="input" data-tpl-title="${i}" value="${escapeHtml(it.title)}" placeholder="Nama kegiatan" maxlength="80" required />
                <select class="input" data-tpl-category="${i}">${catOptions.replace(`value="${it.category}"`, `value="${it.category}" selected`)}</select>
                <button type="button" class="btn btn-ghost btn-sm" data-tpl-remove="${i}" title="Hapus item">${icon('trash', 15)}</button>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-sm" data-tpl-add>${icon('plus', 14)} Tambah kegiatan</button>
          <button type="button" class="btn btn-sm ${d.endOfDay ? 'btn-primary' : ''}" data-toggle-end-of-day>
            ${icon('check', 14)} Akhiri tepat 24:00
          </button>
          ${d.id === 'tpl-24jam' ? '<button type="button" class="btn btn-sm btn-ghost" data-reset-full-day>Kembalikan ke default</button>' : ''}
          <span style="flex:1;"></span>
          <button type="button" class="btn btn-sm btn-ghost" data-tpl-cancel>Batal</button>
          <button type="submit" class="btn btn-sm btn-primary">${icon('check', 14)} Simpan rutinitas</button>
        </div>
        <p class="small dim" style="margin:0;">Tombol "Akhiri tepat 24:00" menjaga kegiatan terakhir berakhir tepat tengah malam.</p>
      </form>
    </section>
  `;
}

// Baca isi form editor rutinitas, termasuk penanda akhir 24:00.
function readTemplateForm(form) {
  const endOfDay = !!form.querySelector('[data-toggle-end-of-day]')?.classList.contains('btn-primary');
  const name = String(form.querySelector('#tpl-name')?.value || '').trim();
  const items = editingTemplate.items.map((_, i) => {
    const isLast = i === editingTemplate.items.length - 1;
    return {
      start: String(form.querySelector(`[data-tpl-start="${i}"]`)?.value || ''),
      end: isLast && endOfDay
        ? '24:00'
        : String(form.querySelector(`[data-tpl-end="${i}"]`)?.value || ''),
      title: String(form.querySelector(`[data-tpl-title="${i}"]`)?.value || '').trim(),
      category: String(form.querySelector(`[data-tpl-category="${i}"]`)?.value || 'lainnya')
    };
  });
  return { name, items, endOfDay };
}

function renderFocus(state) {
  const date = selectedDate;
  const top3Saved = (state.schedule.top3?.[date] || []).filter((t) => String(t || '').trim());
  const top3 = state.schedule.top3?.[date] || ['', '', ''];
  const moodSaved = state.schedule.moodLogs?.[date] || null;
  const mood = moodSaved || { energy: 3, mood: 3, note: '' };

  return `
    ${renderDateBar()}
    <div class="grid grid-2" style="margin-top:16px;">
      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Top 3 prioritas ${date === todayISO() ? 'hari ini' : date}</h2>
        <p class="small muted" style="margin-top:-6px;">Tentukan 3 hal paling penting saja agar fokus tidak terpecah.</p>
        <form id="top3-form" style="display:grid; gap:10px; margin-top:14px;">
          ${[0, 1, 2].map((i) => `
            <div class="field">
              <label for="top3-${i}">Prioritas ${i + 1}</label>
              <input class="input" id="top3-${i}" name="top3" value="${escapeHtml(top3[i] || '')}" placeholder="Hal paling penting ke-${i + 1}" maxlength="120" />
            </div>
          `).join('')}
          <div><button type="submit" class="btn btn-primary">${icon('check', 16)} Simpan Top 3</button></div>
        </form>

        <div class="saved-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="small" style="font-weight:700; color:var(--accent);">✓ Tersimpan untuk ${date}</span>
            ${top3Saved.length ? `<button class="btn btn-ghost btn-sm" data-delete-top3>Hapus</button>` : ''}
          </div>
          ${top3Saved.length ? `
            <ol class="small muted" style="margin:8px 0 0; padding-left:18px;">
              ${top3Saved.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
            </ol>
          ` : '<p class="small dim" style="margin:8px 0 0;">Belum ada Top 3 yang disimpan di tanggal ini.</p>'}
        </div>

        <div style="margin-top:24px; padding-top:18px; border-top:1px solid var(--border);">
          <h3 class="card-title" style="margin-bottom:12px;">Energi, Mood & Jurnal</h3>
          <form id="mood-form" style="display:grid; gap:12px;">
            <div class="form-row">
              <div class="field">
                <label for="mood-energy">Energi (1–5)</label>
                <select class="input" id="mood-energy" name="energy">
                  ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(mood.energy) === n ? 'selected' : ''}>${n} ${['', 'Sangat lelah', 'Lelah', 'Biasa', 'Segar', 'Sangat segar'][n]}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="mood-score">Mood (1–5)</label>
                <select class="input" id="mood-score" name="mood">
                  ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(mood.mood) === n ? 'selected' : ''}>${n} ${['', 'Buruk', 'Kurang', 'Netral', 'Baik', 'Sangat baik'][n]}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="field">
              <label for="mood-note">Catatan jurnal</label>
              <textarea class="input" id="mood-note" name="note" placeholder="Apa yang berjalan baik hari ini? Apa yang bisa diperbaiki?" maxlength="500">${escapeHtml(mood.note || '')}</textarea>
            </div>
            <div><button type="submit" class="btn btn-primary">${icon('check', 16)} Simpan jurnal</button></div>
          </form>

          <div class="saved-box">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="small" style="font-weight:700; color:var(--accent);">✓ Jurnal tersimpan untuk ${date}</span>
              ${moodSaved ? `<button class="btn btn-ghost btn-sm" data-delete-mood>Hapus</button>` : ''}
            </div>
            ${moodSaved ? `
              <div class="small muted" style="margin-top:8px;">Energi <strong>${moodSaved.energy}/5</strong> · Mood <strong>${moodSaved.mood}/5</strong></div>
              ${moodSaved.note ? `<div class="small" style="margin-top:6px; color:var(--text); white-space:pre-wrap;">${escapeHtml(moodSaved.note)}</div>` : '<div class="small dim" style="margin-top:4px;">Tanpa catatan teks</div>'}
            ` : '<p class="small dim" style="margin:8px 0 0;">Belum ada jurnal yang disimpan di tanggal ini.</p>'}
          </div>
        </div>
      </section>

      ${editingTemplate ? renderTemplateEditor() : `
        <section class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <h2 class="card-title" style="margin:0;"><span class="dot"></span> Rutinitas harian</h2>
            <button class="btn btn-sm" data-new-template>${icon('plus', 14)} Buat rutinitas</button>
          </div>
          <p class="small muted" style="margin-top:8px;">Satu pola harian untuk mengatur 24 jam Anda. Sesuaikan dengan jam kuliah & aktivitas nyata, lalu terapkan ke tanggal mana pun. Blok yang bentrok otomatis dilewati.</p>
          <div style="display:grid; gap:14px; margin-top:14px;">
            ${state.schedule.templates.map((tpl) => `
              <div class="template-card ${tpl.period === 'seharian' ? 'template-full' : ''}">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <strong>${escapeHtml(tpl.name)}</strong>
                  <div style="display:flex; gap:6px; align-items:center;">
                    <span class="badge ${tpl.period === 'seharian' ? 'accent' : ''}">${tpl.period === 'seharian' ? '24 Jam Penuh' : 'Kustom'}</span>
                    <span class="badge">${tpl.items.length} kegiatan</span>
                  </div>
                </div>
                <ul class="small muted template-items" style="margin:10px 0; padding-left:18px;">
                  ${tpl.items.map((it) => `<li>${it.start}–${it.end} · ${escapeHtml(it.title)}</li>`).join('')}
                </ul>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button class="btn btn-sm btn-primary" data-apply-template="${tpl.id}">${icon('plus', 14)} Terapkan ke ${selectedDate}</button>
                  <button class="btn btn-sm" data-edit-template="${tpl.id}">Sesuaikan</button>
                  ${!tpl.builtIn ? `<button class="btn btn-sm btn-danger" data-delete-template="${tpl.id}">${icon('trash', 14)} Hapus</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
          <p class="small dim" style="margin-top:12px;">Tips: dari tab <strong>Timeline Harian</strong>, Anda juga bisa menyimpan jadwal hari ini sebagai rutinitas baru.</p>
        </section>
      `}
    </div>
  `;
}

export function renderSchedule() {
  const state = getState();
  return `
    <div class="page-head">
      <div class="eyebrow">Jadwal</div>
      <h1 class="page-title">Jadwal & Kegiatan Positif</h1>
      <p class="page-desc">Atur waktu dari pagi sampai malam, bangun kebiasaan baik, dan cegah tabrakan jadwal sejak awal.</p>
    </div>
    ${renderTabs()}
    ${activeTab === 'timeline' ? renderTimeline(state) : ''}
    ${activeTab === 'habits' ? renderHabits(state) : ''}
    ${activeTab === 'focus' ? renderFocus(state) : ''}
    ${activeTab === 'progress' ? renderProgressTab() : ''}
  `;
}

// Semua interaksi halaman Jadwal ditangani di sini.
// Mengembalikan false kalau event bukan milik halaman ini.
export function handleScheduleAction(event) {
  if (activeTab === 'progress') {
    const progressResult = handleProgressAction(event);
    if (progressResult) return progressResult;
  }

  const state = getState();

  // Ganti sub-tab
  const tab = event.target.closest('[data-tab]');
  if (tab) {
    activeTab = tab.dataset.tab;
    pendingBlock = null;
    editingTemplate = null;
    return { rerender: true };
  }

  // Navigasi tanggal
  const dateAction = event.target.closest('[data-date-action]');
  if (dateAction) {
    const a = dateAction.dataset.dateAction;
    selectedDate = a === 'today' ? todayISO() : shiftDate(selectedDate, a === 'prev' ? -1 : 1);
    pendingBlock = null;
    formDraft = null;
    return { rerender: true };
  }
  if (event.target.id === 'schedule-date') {
    selectedDate = event.target.value || todayISO();
    pendingBlock = null;
    formDraft = null;
    return { rerender: true };
  }

  // Muat blok ke form untuk diedit
  const editBtn = event.target.closest('[data-edit-block]');
  if (editBtn) {
    const b = state.schedule.blocks.find((x) => x.id === editBtn.dataset.editBlock);
    if (b) {
      selectedDate = b.date;
      activeTab = 'timeline';
      formDraft = { ...b };
      pendingBlock = null;
      return { rerender: true, message: 'Blok dimuat ke form. Ubah lalu tekan "Simpan perubahan".' };
    }
  }

  // Hapus blok
  const delBlock = event.target.closest('[data-delete-block]');
  if (delBlock) {
    update((draft) => {
      draft.schedule.blocks = draft.schedule.blocks.filter((b) => b.id !== delBlock.dataset.deleteBlock);
    });
    return { message: 'Blok jadwal dihapus.' };
  }

  if (event.target.closest('[data-cancel-edit]')) {
    formDraft = null;
    pendingBlock = null;
    return { rerender: true };
  }

  // Putusan saat ada bentrok
  const conflictAction = event.target.closest('[data-conflict-action]');
  if (conflictAction) {
    const action = conflictAction.dataset.conflictAction;
    if (action === 'cancel') {
      pendingBlock = null;
      return { rerender: true };
    }
    if (action === 'save-anyway' && pendingBlock) {
      const id = pendingBlock.id || uid();
      const block = { ...pendingBlock, id };
      update((draft) => {
        const idx = draft.schedule.blocks.findIndex((b) => b.id === id);
        if (idx >= 0) draft.schedule.blocks[idx] = block;
        else draft.schedule.blocks.push(block);
      });
      pendingBlock = null;
      formDraft = null;
      return { message: 'Blok disimpan dengan penanda bentrok.' };
    }
  }

  // Pilih slot kosong yang ditawarkan
  const slotBtn = event.target.closest('[data-slot-start]');
  if (slotBtn && pendingBlock) {
    formDraft = {
      ...pendingBlock,
      start: slotBtn.dataset.slotStart,
      end: slotBtn.dataset.slotEnd
    };
    pendingBlock = null;
    return { rerender: true, message: 'Slot kosong dipilih. Tekan "Simpan perubahan" / "Tambah blok".' };
  }

  // Centang kebiasaan
  const toggle = event.target.closest('[data-toggle-habit]');
  if (toggle) {
    const id = toggle.dataset.toggleHabit;
    const checked = toggle.checked;
    update((draft) => {
      const today = todayISO();
      if (!draft.schedule.habitLogs[today]) draft.schedule.habitLogs[today] = {};
      if (checked) draft.schedule.habitLogs[today][id] = true;
      else delete draft.schedule.habitLogs[today][id];
    });
    return { message: checked ? 'Kebiasaan ditandai selesai 🔥' : 'Tanda dicoret.' };
  }

  // Pola makan 2x sehari (jam ke-2 fleksibel, tidak ikut anti-bentrok)
  const mealToggle = event.target.closest('[data-toggle-meal]');
  if (mealToggle) {
    const key = mealToggle.dataset.toggleMeal;
    const checked = mealToggle.checked;
    const now = new Date();
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    update((draft) => {
      const today = todayISO();
      if (!draft.schedule.meals[today]) draft.schedule.meals[today] = {};
      const entry = draft.schedule.meals[today][key] || { done: false, time: '', note: '' };
      entry.done = checked;
      if (checked && !entry.time) entry.time = nowTime;
      draft.schedule.meals[today][key] = entry;
    });
    const label = key === 'breakfast' ? 'Sarapan' : 'Makan ke-2';
    return { message: checked ? `${label} tercatat.` : `Tanda ${label.toLowerCase()} dicoret.` };
  }
  if (event.target.matches('[data-meal-time], [data-meal-note]')) {
    const key = event.target.dataset.mealTime || event.target.dataset.mealNote;
    const isTime = event.target.matches('[data-meal-time]');
    const value = String(event.target.value || '').trim();
    update((draft) => {
      const today = todayISO();
      if (!draft.schedule.meals[today]) draft.schedule.meals[today] = {};
      const entry = draft.schedule.meals[today][key] || { done: false, time: '', note: '' };
      if (isTime) {
        entry.time = value;
        if (value) entry.done = true;
      } else {
        entry.note = value;
      }
      draft.schedule.meals[today][key] = entry;
    });
    return { message: isTime ? (value ? 'Jam makan tersimpan.' : 'Jam makan dikosongkan.') : 'Catatan makan tersimpan.' };
  }

  // Hapus kebiasaan
  const delHabit = event.target.closest('[data-delete-habit]');
  if (delHabit) {
    const id = delHabit.dataset.deleteHabit;
    update((draft) => {
      draft.schedule.habits = draft.schedule.habits.filter((h) => h.id !== id);
      Object.values(draft.schedule.habitLogs).forEach((day) => delete day[id]);
    });
    return { message: 'Kebiasaan dihapus.' };
  }

  // Terapkan template rutinitas
  const applyTpl = event.target.closest('[data-apply-template]');
  if (applyTpl) {
    const tpl = state.schedule.templates.find((t) => t.id === applyTpl.dataset.applyTemplate);
    if (!tpl) return false;
    let added = 0;
    let skipped = 0;
    update((draft) => {
      for (const item of tpl.items) {
        const candidate = { ...item, date: selectedDate, type: 'tetap' };
        const err = validateBlock(candidate);
        if (err || findConflicts(draft.schedule.blocks, candidate).length > 0) {
          skipped++;
          continue;
        }
        draft.schedule.blocks.push({ ...candidate, id: uid() });
        added++;
      }
    });
    return {
      message: `${added} blok ditambahkan${skipped ? `, ${skipped} dilewati karena bentrok` : ''}.`
    };
  }

  // Hapus Top 3 / jurnal tanggal yang dipilih
  if (event.target.closest('[data-delete-top3]')) {
    update((draft) => { delete draft.schedule.top3[selectedDate]; });
    return { message: 'Top 3 tanggal ini dihapus.' };
  }
  if (event.target.closest('[data-delete-mood]')) {
    update((draft) => { delete draft.schedule.moodLogs[selectedDate]; });
    return { message: 'Jurnal tanggal ini dihapus.' };
  }

  // Hapus rutinitas buatan sendiri
  const delTpl = event.target.closest('[data-delete-template]');
  if (delTpl) {
    update((draft) => {
      draft.schedule.templates = draft.schedule.templates.filter((t) => t.id !== delTpl.dataset.deleteTemplate);
    });
    return { message: 'Rutinitas dihapus.' };
  }

  // Simpan jadwal hari ini sebagai rutinitas baru
  if (event.target.closest('[data-save-as-template]')) {
    const dayBlocks = state.schedule.blocks
      .filter((b) => b.date === selectedDate)
      .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    if (!dayBlocks.length) return { message: 'Belum ada blok untuk disimpan.' };
    const name = prompt('Nama rutinitas baru:', `Jadwal ${selectedDate}`);
    if (!name || !name.trim()) return false;
    update((draft) => {
      draft.schedule.templates.push({
        id: uid(),
        name: name.trim(),
        period: dayBlocks.length >= 12 ? 'seharian' : 'kustom',
        builtIn: false,
        items: dayBlocks.map(({ title, start, end, category }) => ({ title, start, end, category: category || 'lainnya' }))
      });
    });
    return { message: `Rutinitas "${name.trim()}" tersimpan & siap dipakai ulang.` };
  }

  // --- Editor rutinitas ---
  if (event.target.closest('[data-edit-template]')) {
    const tpl = state.schedule.templates.find((t) => t.id === event.target.closest('[data-edit-template]').dataset.editTemplate);
    if (tpl) {
      const clone = structuredClone(tpl);
      clone.endOfDay = clone.items.at(-1)?.end === '24:00';
      editingTemplate = clone;
      activeTab = 'focus';
      return { rerender: true };
    }
  }
  if (event.target.closest('[data-new-template]')) {
    editingTemplate = {
      id: null,
      name: 'Rutinitas Baru',
      period: 'kustom',
      endOfDay: false,
      items: [{ title: '', start: '06:00', end: '07:00', category: 'kegiatan' }]
    };
    return { rerender: true };
  }
  if (event.target.closest('[data-tpl-cancel]')) {
    editingTemplate = null;
    return { rerender: true };
  }
  if (event.target.closest('[data-reset-full-day]')) {
    editingTemplate = { ...structuredClone(FULL_DAY_TEMPLATE), endOfDay: true };
    return { rerender: true, message: 'Draf dikembalikan ke pola 24 jam default. Tekan Simpan untuk menerapkan.' };
  }
  if (event.target.closest('[data-toggle-end-of-day]')) {
    const form = event.target.closest('#template-form');
    if (form && editingTemplate) {
      const read = readTemplateForm(form);
      editingTemplate.name = read.name;
      editingTemplate.items = read.items;
    }
    editingTemplate.endOfDay = !editingTemplate.endOfDay;
    return { rerender: true };
  }
  if (event.target.closest('[data-tpl-add]') || event.target.closest('[data-tpl-remove]')) {
    const form = event.target.closest('#template-form');
    if (form && editingTemplate) {
      const read = readTemplateForm(form);
      editingTemplate.name = read.name;
      editingTemplate.items = read.items;
      editingTemplate.endOfDay = read.endOfDay;
    }
    const remove = event.target.closest('[data-tpl-remove]');
    if (remove) editingTemplate.items.splice(Number(remove.dataset.tplRemove), 1);
    else {
      // Kalau kegiatan terakhir sampai 24:00, beri ruang sebelum menambah baris baru.
      if (editingTemplate.endOfDay) {
        editingTemplate.endOfDay = false;
        editingTemplate.items.at(-1).end = '23:30';
      }
      const last = editingTemplate.items.at(-1);
      const nextStart = last?.end || '06:00';
      const nextEnd = minutesToTime(Math.min(1439, toMinutes(nextStart) + 60));
      editingTemplate.items.push({
        title: '', start: nextStart, end: nextEnd > nextStart ? nextEnd : '23:59', category: 'kegiatan'
      });
    }
    return { rerender: true };
  }

  // Form submit
  const form = event.target;

  if (form.id === 'block-form') {
    event.preventDefault();
    const data = new FormData(form);
    const candidate = {
      id: formDraft?.id || undefined,
      title: String(data.get('title') || '').trim(),
      date: String(data.get('date') || selectedDate),
      start: String(data.get('start') || ''),
      end: String(data.get('end') || ''),
      category: String(data.get('category') || 'lainnya'),
      type: String(data.get('type') || 'fleksibel'),
      note: String(data.get('note') || '').trim()
    };
    const err = validateBlock(candidate);
    if (err) return { message: err };

    const isEdit = !!candidate.id;
    const conflicts = findConflicts(state.schedule.blocks, candidate);
    if (conflicts.length > 0 && !pendingBlock) {
      selectedDate = candidate.date;
      formDraft = candidate;
      pendingBlock = candidate;
      return { rerender: true, message: 'Bentrok terdeteksi. Pilih aksi di bawah form.' };
    }

    const id = candidate.id || uid();
    update((draft) => {
      const idx = draft.schedule.blocks.findIndex((b) => b.id === id);
      if (idx >= 0) draft.schedule.blocks[idx] = { ...candidate, id };
      else draft.schedule.blocks.push({ ...candidate, id });
    });
    selectedDate = candidate.date;
    pendingBlock = null;
    formDraft = null;
    return { message: isEdit ? 'Perubahan blok disimpan.' : 'Blok jadwal ditambahkan.' };
  }

  if (form.id === 'habit-form') {
    event.preventDefault();
    const name = String(new FormData(form).get('name') || '').trim();
    const period = String(new FormData(form).get('period') || 'umum');
    if (!name) return false;
    update((draft) => {
      draft.schedule.habits.push({ id: uid(), name, period, createdAt: new Date().toISOString() });
    });
    return { message: 'Kebiasaan ditambahkan.' };
  }

  if (form.id === 'top3-form') {
    event.preventDefault();
    const values = [...form.querySelectorAll('[name="top3"]')].map((i) => i.value.trim());
    update((draft) => {
      draft.schedule.top3[selectedDate] = values;
    });
    return { message: 'Top 3 prioritas tersimpan.' };
  }

  if (form.id === 'mood-form') {
    event.preventDefault();
    const data = new FormData(form);
    update((draft) => {
      draft.schedule.moodLogs[selectedDate] = {
        energy: Number(data.get('energy')) || 3,
        mood: Number(data.get('mood')) || 3,
        note: String(data.get('note') || '').trim()
      };
    });
    return { message: 'Jurnal harian tersimpan.' };
  }

  if (form.id === 'template-form' && editingTemplate) {
    event.preventDefault();
    const { name, items } = readTemplateForm(form);
    if (!name) return { message: 'Nama rutinitas wajib diisi.' };
    if (!items.length) return { message: 'Tambahkan minimal satu kegiatan.' };
    for (const item of items) {
      const err = validateBlock({ ...item, date: selectedDate });
      if (err) return { message: `Item "${item.title || 'tanpa judul'}": ${err}` };
    }
    const id = editingTemplate.id || uid();
    update((draft) => {
      const tpl = {
        id,
        name,
        period: items.length >= 12 ? 'seharian' : 'kustom',
        builtIn: id === 'tpl-24jam',
        items
      };
      const idx = draft.schedule.templates.findIndex((t) => t.id === id);
      if (idx >= 0) draft.schedule.templates[idx] = tpl;
      else draft.schedule.templates.push(tpl);
    });
    editingTemplate = null;
    return { message: 'Rutinitas tersimpan.' };
  }

  return false;
}
