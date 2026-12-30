// ============================================================
// insights.js — Kalimat rekomendasi otomatis untuk tiap progres
// ============================================================
// Membandingkan catatan hari ini dengan hari sebelumnya / rata-rata
// 7 hari, lalu menghasilkan pesan yang membangun (bukan menghakimi).

import {
  daySummary, computeProgress, periodRange, shiftPeriod,
  averageSecondMealTime, MEAL_SLOTS
} from './progress.js';
import { todayISO, toMinutes } from './utils.js';

function addDays(iso, n) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + n);
  return todayISO(date);
}

function avg(values) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function fmt(n) {
  return Number.isInteger(n) ? String(n) : String(round1(n)).replace('.', ',');
}

function deltaText(delta, unit = '') {
  const abs = fmt(Math.abs(delta));
  return `${abs}${unit}`;
}

// Rata-rata 7 hari sebelum tanggal yang dinilai
function baselineSummaries(state, date) {
  const summaries = [];
  for (let i = 1; i <= 7; i++) {
    const s = daySummary(state, addDays(date, -i));
    if (s.hasData) summaries.push(s);
  }
  return summaries;
}

function mealInsight(state, current, base) {
  const value = current.meals.doneCount;
  const baseline = base.length ? avg(base.map((s) => s.meals.doneCount)) : null;
  const second = current.meals.slots.find((s) => s.key === 'second');
  const history = averageSecondMealTime(state, current.date, 7);
  const countSentence = baseline === null
    ? `Pola makan tercatat ${value} dari ${MEAL_SLOTS.length} kali hari ini.`
    : value > baseline
      ? `Pola makan naik ke ${value} dari ${MEAL_SLOTS.length} kali (biasanya ${fmt(baseline)}). Pertahankan.`
      : value < baseline
        ? `Pola makan turun ke ${value} dari ${MEAL_SLOTS.length} kali (biasanya ${fmt(baseline)}). Makan ke-2 boleh siang, sore, atau malam — yang penting tidak terlewat.`
        : `Pola makan ${value} dari ${MEAL_SLOTS.length} kali hari ini.`;

  let timingSentence = '';
  let timingDown = false;
  let timingGood = false;
  if (second?.done && second.time && history.label && history.count >= 2) {
    const diff = toMinutes(second.time) - toMinutes(history.label);
    if (diff >= 15) {
      timingDown = true;
      timingSentence = ` Makan ke-2 jam ${second.time}, ${deltaText(diff, ' menit')} lebih lambat dari rata-rata ${history.label}; coba makan lebih awal sebelum jadwal padat.`;
    } else if (diff <= -15) {
      timingGood = true;
      timingSentence = ` Makan ke-2 jam ${second.time}, ${deltaText(diff, ' menit')} lebih awal dari biasanya (${history.label}) — ini langkah baik melawan telat makan.`;
    }
  }

  let tone = 'flat';
  if (value === 0 && !second?.done) tone = 'empty';
  else if (timingDown || (baseline !== null && value < baseline)) tone = 'down';
  else if (timingGood || baseline === null || value > baseline) tone = 'up';

  return {
    key: 'meals',
    label: 'Pola makan',
    icon: 'meal',
    tone,
    text: value === 0
      ? 'Belum ada check-in pola makan hari ini. Catat sarapan & makan ke-2 walau jamnya tidak menentu.'
      : countSentence + timingSentence
  };
}

// Satu kalimat rekomendasi untuk tiap aspek progres hari ini
export function buildInsights(state, date = todayISO()) {
  const current = daySummary(state, date);
  const base = baselineSummaries(state, date);
  const insights = [];

  // 1. Cakupan jadwal 24 jam
  {
    const value = current.coverage;
    const baseline = base.length ? avg(base.map((s) => s.coverage)) : null;
    const delta = baseline === null ? 0 : value - baseline;
    let tone = 'flat';
    let text;
    if (value === 0) {
      tone = 'empty';
      text = 'Belum ada blok jadwal hari ini. Buka Jadwal atau terapkan rutinitas harian dalam sekali klik.';
    } else if (baseline === null || delta > 0) {
      tone = 'up';
      text = baseline === null
        ? `Cakupan jadwal ${value}% (${fmt(current.minutes / 60)} jam). Mulai terisi dengan baik.`
        : `Cakupan jadwal naik ${deltaText(delta, ' poin')} ke ${value}% (${fmt(current.minutes / 60)} jam). Pertahankan ritmenya.`;
    } else if (delta < 0) {
      tone = 'down';
      text = `Cakupan jadwal turun ${deltaText(delta, ' poin')} ke ${value}%. Coba terapkan rutinitas 24 jam atau isi 2 blok terpenting dulu.`;
    } else {
      text = `Cakupan jadwal stabil di ${value}% (${fmt(current.minutes / 60)} jam).`;
    }
    insights.push({ key: 'coverage', label: 'Cakupan jadwal', icon: 'schedule', tone, text });
  }

  // 2. Kebiasaan
  {
    const total = (state.schedule.habits || []).length;
    const value = current.habits.length;
    const baseline = base.length ? avg(base.map((s) => s.habits.length)) : null;
    let tone = 'flat';
    let text;
    if (!total) {
      tone = 'empty';
      text = 'Belum ada kebiasaan harian. Tambahkan satu kebiasaan kecil di tab Kebiasaan.';
    } else if (value === 0) {
      tone = 'empty';
      text = `Belum ada kebiasaan yang dicentang hari ini (${total} terdaftar).`;
    } else if (baseline === null || value > baseline) {
      tone = 'up';
      text = `Kebiasaan selesai bertambah ke ${value} dari ${total}. Konsistensi mulai terbentuk.`;
    } else if (value < baseline) {
      tone = 'down';
      text = `Kebiasaan selesai turun ke ${value} dari ${total} (biasanya ${fmt(baseline)}). Pilih satu yang paling mudah dulu agar tidak putus.`;
    } else {
      text = `Kebiasaan selesai tetap ${value} dari ${total}.`;
    }
    insights.push({ key: 'habits', label: 'Kebiasaan', icon: 'check', tone, text });
  }

  // 3. Pola makan (2x sehari, jam ke-2 fleksibel)
  insights.push(mealInsight(state, current, base));

  // 4. Top 3 prioritas
  {
    const value = current.top3.length;
    const baseline = base.length ? avg(base.map((s) => s.top3.length)) : null;
    let tone = 'flat';
    let text;
    if (value === 0) {
      tone = 'empty';
      text = 'Top 3 prioritas belum diisi. Tulis 3 hal paling penting supaya fokus tidak tersebar.';
    } else if (baseline === null || value > baseline) {
      tone = 'up';
      text = `Top 3 prioritas tercatat ${value}/3. Arah hari ini lebih jelas.`;
    } else if (value < baseline) {
      tone = 'down';
      text = `Top 3 prioritas turun ke ${value}/3 (biasanya ${fmt(baseline)}). Lengkapi kembali agar mudah menilai yang selesai.`;
    } else {
      text = `Top 3 prioritas tetap ${value}/3.`;
    }
    insights.push({ key: 'top3', label: 'Top 3 prioritas', icon: 'spark', tone, text });
  }

  // 5. Jurnal energi & mood
  {
    const mood = current.mood;
    const score = mood ? (Number(mood.energy) + Number(mood.mood)) / 2 : null;
    const baseScores = base.map((s) => s.mood
      ? (Number(s.mood.energy) + Number(s.mood.mood)) / 2 : null).filter((n) => n !== null);
    const baseline = baseScores.length ? avg(baseScores) : null;
    let tone = 'flat';
    let text;
    if (score === null) {
      tone = 'empty';
      text = 'Jurnal energi & mood belum diisi. Luangkan 1 menit untuk mencatat kondisi hari ini.';
    } else if (baseline === null || score > baseline) {
      tone = 'up';
      text = `Energi & mood naik ke ${fmt(score)}/5 (energi ${mood.energy}/5, mood ${mood.mood}/5).`;
    } else if (score < baseline) {
      tone = 'down';
      text = `Energi & mood turun ke ${fmt(score)}/5 (biasanya ${fmt(baseline)}/5). Cek tidur dan jangan tunda makan.`;
    } else {
      text = `Energi & mood stabil di ${fmt(score)}/5.`;
    }
    insights.push({ key: 'mood', label: 'Jurnal energi & mood', icon: 'trend', tone, text });
  }

  // 6. Catatan cepat
  {
    const value = current.notes.length;
    const baseline = base.length ? avg(base.map((s) => s.notes.length)) : null;
    let tone = 'flat';
    let text;
    if (value === 0) {
      tone = 'empty';
      text = 'Belum ada catatan cepat hari ini. Tulis hal penting agar tidak terlupa.';
    } else if (baseline !== null && value < baseline) {
      tone = 'down';
      text = `Catatan cepat turun ke ${value} (biasanya ${fmt(baseline)}). Kalau ada ide atau tugas baru, segera catat di Beranda.`;
    } else if (baseline !== null && value > baseline) {
      tone = 'up';
      text = `Catatan cepat bertambah ke ${value} dari biasanya ${fmt(baseline)}. Gaikan yang sudah tidak relevan.`;
    } else {
      text = `Catatan cepat tercatat ${value} butir hari ini.`;
    }
    insights.push({ key: 'notes', label: 'Catatan cepat', icon: 'dashboard', tone, text });
  }

  return insights;
}

// Kalimat penutup yang merangkum seluruh progres hari itu + 1 rekomendasi utama
export function dailyClosing(state, date = todayISO()) {
  const insights = buildInsights(state, date);
  const recorded = insights.filter((i) => i.tone !== 'empty').length;
  const isComplete = recorded === insights.length;
  const priorityOrder = ['meals', 'coverage', 'habits', 'top3', 'mood', 'notes'];
  const focus = priorityOrder
    .map((key) => insights.find((i) => i.key === key))
    .find((i) => i && (i.tone === 'down' || i.tone === 'empty')) || null;

  const headline = isComplete
    ? 'Semua aspek hari ini sudah tercatat'
    : `Progres hari ini: ${recorded} dari ${insights.length} aspek tercatat`;
  const body = isComplete
    ? 'Jadwal, kebiasaan, pola makan, prioritas, jurnal, dan catatan sudah lengkap. Ini gambaran nyata bagaimana hari Anda berjalan.'
    : 'Isi bagian yang masih kosong agar rekap hari ini utuh. Semua dihitung otomatis dari catatan Anda.';

  return {
    headline,
    body,
    recorded,
    total: insights.length,
    isComplete,
    focusLabel: focus?.label || null,
    focusText: focus?.text || 'Tidak ada yang perlu diperbaiki hari ini. Pertahankan ritme ini.'
  };
}

// Rekomendasi untuk periode Harian/Mingguan/Bulanan/Tahunan
// Membandingkan periode aktif dengan periode sebelumnya yang sama panjangnya.
export function buildPeriodInsights(state, period, anchor = todayISO()) {
  const cur = periodRange(period, anchor);
  const prevAnchor = shiftPeriod(period, anchor, -1);
  const prev = periodRange(period, prevAnchor);
  const a = computeProgress(state, cur.start, cur.end);
  const b = computeProgress(state, prev.start, prev.end);

  const rows = [
    { key: 'coverage', label: 'Cakupan jadwal', icon: 'schedule', now: a.coverage, before: b.coverage, unit: '%', good: 'lebih penuh', bad: 'lebih sedikit' },
    { key: 'habits', label: 'Kebiasaan', icon: 'check', now: a.habitRate, before: b.habitRate, unit: '%', good: 'lebih konsisten', bad: 'menurun' },
    { key: 'meals', label: 'Pola makan', icon: 'meal', now: a.mealRate, before: b.mealRate, unit: '%', good: 'lebih teratur', bad: 'sering terlewat' },
    { key: 'active', label: 'Hari aktif', icon: 'spark', now: a.activeDays, before: b.activeDays, unit: ' hari', good: 'lebih sering tercatat', bad: 'lebih jarang tercatat' },
    { key: 'journal', label: 'Jurnal energi & mood', icon: 'trend', now: a.journalDays, before: b.journalDays, unit: ' hari', good: 'lebih rutin', bad: 'kurang rutin' }
  ];

  const ADVICE = {
    coverage: 'Coba terapkan rutinitas harian atau isi 2 blok terpenting tiap hari.',
    habits: 'Pilih satu kebiasaan paling mudah untuk dibangun kembali.',
    meals: 'Catat sarapan & makan ke-2 tiap hari walau jamnya berubah.',
    active: 'Tulis satu catatan kecil per hari agar hari aktif tidak putus.',
    journal: 'Luangkan 1 menit untuk mencatat energi & mood sebelum tidur.'
  };

  return rows.map((r) => {
    const diff = round1(r.now - r.before);
    let tone = 'flat';
    let text;
    if (r.now === 0 && r.before === 0) {
      tone = 'empty';
      text = `${r.label} belum tercatat pada dua periode ini.`;
    } else if (diff > 0) {
      tone = 'up';
      text = `${r.label} ${r.good}: ${fmt(r.before)}${r.unit} → ${fmt(r.now)}${r.unit} dibanding periode sebelumnya.`;
    } else if (diff < 0) {
      tone = 'down';
      text = `${r.label} ${r.bad}: ${fmt(r.before)}${r.unit} → ${fmt(r.now)}${r.unit} dibanding periode sebelumnya. ${ADVICE[r.key]}`;
    } else {
      text = `${r.label} stabil di ${fmt(r.now)}${r.unit} pada dua periode terakhir.`;
    }
    return { key: r.key, label: r.label, icon: r.icon, tone, text };
  });
}
