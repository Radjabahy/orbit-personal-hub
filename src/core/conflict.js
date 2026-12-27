// ============================================================
// conflict.js — "Mesin Anti-Bentrok Pusat"
// ============================================================
// Dipakai oleh: Jadwal (Fase 2), Tugas & Kuliah (Fase 3), Gym (Fase 4)
// Semua aturan bentrok ada di sini, jadi tidak perlu ditulis ulang.

import { timesOverlap, toMinutes } from './utils.js';

const DAY_START = '00:00';
const DAY_END = '24:00';

// Validasi dasar sebuah blok waktu.
// Mengembalikan pesan error (string) kalau tidak valid, atau null kalau aman.
export function validateBlock(block) {
  if (!block.title || !String(block.title).trim()) {
    return 'Judul kegiatan wajib diisi.';
  }
  if (!block.start || !block.end) {
    return 'Jam mulai dan jam selesai wajib diisi.';
  }
  if (toMinutes(block.end) <= toMinutes(block.start)) {
    return 'Jam selesai harus lebih lambat dari jam mulai.';
  }
  if (toMinutes(block.start) < toMinutes(DAY_START) || toMinutes(block.end) > toMinutes(DAY_END)) {
    return 'Waktu harus berada antara 00:00 sampai 24:00.';
  }
  return null;
}

// Cari semua blok pada tanggal yang sama yang bertabrakan dengan kandidat.
// candidate boleh belum punya id (saat masih mau ditambahkan).
export function findConflicts(blocks, candidate) {
  if (!candidate?.date || !candidate?.start || !candidate?.end) return [];
  return (blocks || []).filter((b) =>
    b.date === candidate.date &&
    b.id !== candidate.id &&
    timesOverlap(candidate.start, candidate.end, b.start, b.end)
  );
}

// Ubah menit jadi "HH:MM"
export function minutesToTime(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Cari beberapa slot kosong pada satu tanggal.
// Dipakai tombol "Cari slot kosong" dan nanti untuk penjadwalan gym otomatis.
//
// Parameter:
//   blocks    = semua blok yang sudah ada
//   date      = 'YYYY-MM-DD'
//   duration  = durasi dalam menit (mis. 60)
//   options   = { windowStart:'05:00', windowEnd:'23:00', preference:'pagi', limit:3 }
export function findFreeSlots(blocks, date, duration, options = {}) {
  const {
    windowStart = '05:00',
    windowEnd = '23:00',
    preference = 'sore',
    limit = 3
  } = options;

  const startMin = toMinutes(windowStart);
  const endMin = toMinutes(windowEnd);
  const need = Number(duration);
  if (!need || need <= 0) return [];

  const dayBlocks = (blocks || [])
    .filter((b) => b.date === date)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  // Kumpulkan semua celah kosong di dalam jendela waktu
  const gaps = [];
  let cursor = startMin;

  for (const b of dayBlocks) {
    const bStart = Math.max(toMinutes(b.start), startMin);
    const bEnd = Math.min(toMinutes(b.end), endMin);
    if (bEnd <= startMin || bStart >= endMin) continue;
    if (bStart - cursor >= need) {
      gaps.push({ start: minutesToTime(cursor), end: minutesToTime(cursor + need) });
    }
    cursor = Math.max(cursor, bEnd);
  }
  if (endMin - cursor >= need) {
    gaps.push({ start: minutesToTime(cursor), end: minutesToTime(cursor + need) });
  }

  // Urutkan berdasarkan kedekatan dengan preferensi waktu
  const preferenceCenter = {
    pagi: toMinutes('08:00'),
    siang: toMinutes('12:30'),
    sore: toMinutes('17:00'),
    malam: toMinutes('20:00')
  }[preference] ?? toMinutes('17:00');

  return gaps
    .sort((a, b) =>
      Math.abs(toMinutes(a.start) - preferenceCenter) -
      Math.abs(toMinutes(b.start) - preferenceCenter)
    )
    .slice(0, limit);
}

// Hitung total menit kegiatan pada satu tanggal (tanpa menghitung dobel yang bertabrakan)
export function totalScheduledMinutes(blocks, date) {
  const sorted = (blocks || [])
    .filter((b) => b.date === date)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  let total = 0;
  let cursor = -1;
  let cursorEnd = -1;

  for (const b of sorted) {
    const s = toMinutes(b.start);
    const e = toMinutes(b.end);
    if (s >= cursorEnd) {
      total += e - s;
      cursor = s;
      cursorEnd = e;
    } else if (e > cursorEnd) {
      total += e - cursorEnd;
      cursorEnd = e;
    }
  }
  return total;
}
