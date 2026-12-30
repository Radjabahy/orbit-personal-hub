// ============================================================
// progress.js — Menghitung progres & riwayat dari seluruh data
// ============================================================
// Tidak ada data yang "hilang": semua catatan dibaca dari store
// lalu dirangkum per hari, minggu, bulan, dan tahun.

import { todayISO, toMinutes } from './utils.js';
import { totalScheduledMinutes, minutesToTime } from './conflict.js';

// Dua check-in pola makan harian.
// Makan ke-2 sengaja tidak ikut time block / anti-bentrok karena jamnya fleksibel.
export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Sarapan', hint: 'Pagi · jam tetap' },
  { key: 'second', label: 'Makan ke-2', hint: 'Siang / sore / malam · jam fleksibel' }
];

function parseISO(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isoFromDate(date) {
  return todayISO(date);
}

function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return isoFromDate(d);
}

export function listDates(start, end) {
  const out = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 400) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard++;
  }
  return out;
}

// Rentang tanggal berdasarkan periode
export function periodRange(period, anchor = todayISO()) {
  const d = parseISO(anchor);
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();

  if (period === 'day') {
    return { start: anchor, end: anchor, label: anchor };
  }
  if (period === 'week') {
    const mondayOffset = (d.getDay() + 6) % 7; // Senin = 0
    const start = addDays(anchor, -mondayOffset);
    return { start, end: addDays(start, 6), label: `${start} s/d ${addDays(start, 6)}` };
  }
  if (period === 'month') {
    const start = isoFromDate(new Date(y, m, 1));
    const end = isoFromDate(new Date(y, m + 1, 0));
    return { start, end, label: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) };
  }
  // year
  return {
    start: isoFromDate(new Date(y, 0, 1)),
    end: isoFromDate(new Date(y, 11, 31)),
    label: `Tahun ${y}`
  };
}

// Pindah periode (mundur/maju)
export function shiftPeriod(period, anchor, delta) {
  const d = parseISO(anchor);
  if (period === 'day') return addDays(anchor, delta);
  if (period === 'week') return addDays(anchor, delta * 7);
  if (period === 'month') return isoFromDate(new Date(d.getFullYear(), d.getMonth() + delta, 1));
  return isoFromDate(new Date(d.getFullYear() + delta, 0, 1));
}

function isoMonth(iso) {
  return iso.slice(0, 7);
}

// --- Pola makan 2x sehari -------------------------------------------------
export function mealEntry(state, date, key) {
  return state.schedule.meals?.[date]?.[key] || { done: false, time: '', note: '' };
}

function avgTimeLabel(times) {
  if (!times.length) return null;
  const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  return minutesToTime(Math.min(1439, Math.max(0, avg)));
}

export function averageSecondMealTime(state, endDate = todayISO(), days = 7) {
  const times = listDates(addDays(endDate, -(days - 1)), endDate)
    .map((d) => mealEntry(state, d, 'second'))
    .filter((m) => m.done && m.time)
    .map((m) => toMinutes(m.time));
  return { label: avgTimeLabel(times), count: times.length };
}

// Streak hari dengan dua kali makan tercatat
export function mealBothStreak(state, endDate = todayISO()) {
  const bothDone = (d) => MEAL_SLOTS.every((slot) => mealEntry(state, d, slot.key).done);
  let cursor = bothDone(endDate) ? endDate : addDays(endDate, -1);
  let count = 0;
  while (bothDone(cursor) && count < 3650) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function mealSummary(state, date) {
  const slots = MEAL_SLOTS.map((slot) => ({ ...slot, ...mealEntry(state, date, slot.key) }));
  const doneCount = slots.filter((s) => s.done).length;
  return { date, slots, doneCount, both: doneCount === MEAL_SLOTS.length, streak: mealBothStreak(state, date) };
}

// Apakah suatu tanggal memiliki catatan apa pun?
export function hasAnyActivity(state, date) {
  const s = state.schedule;
  return (
    (s.blocks || []).some((b) => b.date === date) ||
    !!(s.habitLogs?.[date] && Object.keys(s.habitLogs[date]).length) ||
    MEAL_SLOTS.some((slot) => {
      const m = mealEntry(state, date, slot.key);
      return m.done || !!m.time || !!String(m.note || '').trim();
    }) ||
    !!(s.top3?.[date]?.some((t) => String(t || '').trim())) ||
    !!s.moodLogs?.[date] ||
    !!(s.dailyLogs?.[date]?.length)
  );
}

// Rangkuman lengkap satu tanggal (dipakai di daftar riwayat)
export function daySummary(state, date) {
  const s = state.schedule;
  const blocks = (s.blocks || [])
    .filter((b) => b.date === date)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const habits = (s.habits || []).filter((h) => s.habitLogs?.[date]?.[h.id]).map((h) => h.name);
  const top3 = (s.top3?.[date] || []).filter((t) => String(t || '').trim());
  const mood = s.moodLogs?.[date] || null;
  const notes = s.dailyLogs?.[date] || [];
  const meals = mealSummary(state, date);

  return {
    date,
    blocks,
    minutes: totalScheduledMinutes(blocks, date),
    coverage: Math.round((totalScheduledMinutes(blocks, date) / 1440) * 100),
    habits,
    meals,
    top3,
    mood,
    notes,
    hasData: hasAnyActivity(state, date)
  };
}

// Statistik agregat untuk satu rentang tanggal
export function computeProgress(state, start, end) {
  const dates = listDates(start, end);
  const summaries = dates.map((d) => daySummary(state, d));
  const habitsCount = (state.schedule.habits || []).length;

  const totalMinutes = summaries.reduce((s, x) => s + x.minutes, 0);
  const totalBlocks = summaries.reduce((s, x) => s + x.blocks.length, 0);
  const totalHabitChecks = summaries.reduce((s, x) => s + x.habits.length, 0);
  const top3Days = summaries.filter((x) => x.top3.length > 0).length;
  const journalDays = summaries.filter((x) => x.mood).length;
  const totalNotes = summaries.reduce((s, x) => s + x.notes.length, 0);
  const activeDays = summaries.filter((x) => x.hasData).length;

  const energies = summaries.map((x) => x.mood?.energy).filter((n) => typeof n === 'number');
  const moods = summaries.map((x) => x.mood?.mood).filter((n) => typeof n === 'number');
  const avgEnergy = energies.length ? (energies.reduce((a, b) => a + b, 0) / energies.length).toFixed(1) : '-';
  const avgMood = moods.length ? (moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1) : '-';

  const mealChecks = summaries.reduce((s, x) => s + x.meals.doneCount, 0);
  const mealPossible = dates.length * MEAL_SLOTS.length;
  const mealBothDays = summaries.filter((x) => x.meals.both).length;
  const secondTimes = summaries
    .map((x) => x.meals.slots.find((s) => s.key === 'second'))
    .filter((m) => m?.done && m.time)
    .map((m) => toMinutes(m.time));

  return {
    dates,
    summaries,
    totalMinutes,
    totalBlocks,
    totalHabitChecks,
    habitPossible: habitsCount * dates.length,
    habitRate: habitsCount && dates.length
      ? Math.round((totalHabitChecks / (habitsCount * dates.length)) * 100)
      : 0,
    mealChecks,
    mealPossible,
    mealRate: mealPossible ? Math.round((mealChecks / mealPossible) * 100) : 0,
    mealBothDays,
    avgSecondMeal: avgTimeLabel(secondTimes),
    secondMealSamples: secondTimes.length,
    top3Days,
    journalDays,
    totalNotes,
    activeDays,
    avgEnergy,
    avgMood,
    coverage: dates.length ? Math.round((totalMinutes / (1440 * dates.length)) * 100) : 0
  };
}

// Deret grafik sesuai periode
// - day   : 24 jam (menit terjadwal per jam)
// - week  : 7 hari
// - month : tiap hari dalam bulan
// - year  : 12 bulan
export function buildSeries(state, period, start, end) {
  const summaries = listDates(start, end).map((d) => daySummary(state, d));

  if (period === 'day') {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, '0')}`, minutes: 0 }));
    for (const s of summaries) {
      for (const b of s.blocks) {
        const from = Math.floor(toMinutes(b.start) / 60);
        const to = Math.ceil(toMinutes(b.end) / 60);
        for (let h = Math.max(0, from); h < Math.min(24, to); h++) {
          buckets[h].minutes += Math.min(60, toMinutes(b.end) - h * 60) - Math.max(0, toMinutes(b.start) - h * 60);
        }
      }
    }
    return buckets;
  }

  if (period === 'year') {
    const byMonth = new Map();
    for (const s of summaries) {
      const key = isoMonth(s.date);
      if (!byMonth.has(key)) byMonth.set(key, { key, minutes: 0, days: 0, active: 0, habits: 0 });
      const entry = byMonth.get(key);
      entry.minutes += s.minutes;
      entry.days += 1;
      entry.habits += s.habits.length;
      if (s.hasData) entry.active += 1;
    }
    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => ({
        label: new Date(Number(v.key.slice(0, 4)), Number(v.key.slice(5, 7)) - 1, 1)
          .toLocaleDateString('id-ID', { month: 'short' }),
        minutes: v.minutes,
        sub: `${v.active}/${v.days} hari aktif`
      }));
  }

  return summaries.map((s) => ({
    label: s.date.slice(8),
    minutes: s.minutes,
    sub: s.hasData ? `${s.habits.length} kebiasaan` : '',
    energy: s.mood?.energy || null
  }));
}

// Semua tanggal yang punya catatan, terbaru dulu
export function allHistoryDates(state) {
  const dates = new Set();
  const s = state.schedule;
  (s.blocks || []).forEach((b) => b.date && dates.add(b.date));
  Object.entries(s.habitLogs || {}).forEach(([d, v]) => { if (v && Object.keys(v).length) dates.add(d); });
  Object.entries(s.top3 || {}).forEach(([d, v]) => { if (v?.some((t) => String(t || '').trim())) dates.add(d); });
  Object.keys(s.moodLogs || {}).forEach((d) => dates.add(d));
  Object.entries(s.meals || {}).forEach(([d, v]) => {
    if (MEAL_SLOTS.some((slot) => v?.[slot.key]?.done || v?.[slot.key]?.time || String(v?.[slot.key]?.note || '').trim())) {
      dates.add(d);
    }
  });
  Object.entries(s.dailyLogs || {}).forEach(([d, v]) => { if (v?.length) dates.add(d); });
  return [...dates].sort().reverse();
}

// Streak hari aktif berturut-turut hingga hari ini (atau kemarin)
export function activeDayStreak(state) {
  let cursor = todayISO();
  if (!hasAnyActivity(state, cursor)) cursor = addDays(cursor, -1);
  let count = 0;
  while (hasAnyActivity(state, cursor) && count < 3650) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}
