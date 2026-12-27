// ============================================================
// phasePage.js — Halaman pengantar untuk modul yang belum dibangun
// ============================================================
// Ini bukan "tempat kosong": tiap halaman sudah memuat daftar fitur
// yang akan kita bangun di fase tersebut, supaya Anda bisa memantau
// progres dan memberi masukan sebelum kode dibuat.

import { icon } from '../core/utils.js';

const MODULES = {
  schedule: {
    phase: 'Fase 2',
    title: 'Jadwal & Kegiatan Positif',
    desc: 'Mengatur waktu dari pagi sampai malam, membangun kebiasaan baik, dan menjadi fondasi anti-bentrok untuk semua modul.',
    features: [
      'Time block pagi–malam (blok tetap & fleksibel, warna, durasi)',
      'Kebiasaan harian (checklist, streak beruntun, kalender heatmap)',
      'Rutinitas pagi & malam yang bisa dipakai ulang',
      'Top 3 prioritas harian + jurnal energi & mood',
      'Deteksi bentrok otomatis antar blok'
    ]
  },
  academic: {
    phase: 'Fase 3',
    title: 'Tugas & Akademik',
    desc: 'Semua urusan kuliah tertata rapi: jadwal, deadline, absensi, nilai, hingga sesi belajar fokus.',
    features: [
      'Mata kuliah (kode, dosen, SKS, semester, jadwal, ruang, warna)',
      'Tugas & deadline + jam, jenis, prioritas, checklist sub-tugas',
      'Timeline Hari ini / Minggu ini / Mendatang + peringatan deadline',
      'Absensi per pertemuan + peringatan batas kehadiran',
      'Nilai & kalkulator IPK otomatis berbobot SKS',
      'Timer Pomodoro + riwayat jam belajar per mata kuliah'
    ]
  },
  fitness: {
    phase: 'Fase 4',
    title: 'Gym & Kebugaran',
    desc: 'Latihan terencana untuk membentuk otot, otomatis disesuaikan dengan jadwal Anda agar tidak bertabrakan.',
    features: [
      'Profil tubuh (berat, tinggi, BMI, target bulk/cut, kalori & makro)',
      'Program mingguan (Push/Pull/Legs, Upper/Lower, Full Body)',
      'Detail gerakan: otot, set × rep, beban, istirahat + grafik progres beban',
      'Riwayat sesi: durasi, volume latihan, kalori terbakar',
      'Penjadwalan cerdas: cari slot kosong & tawarkan alternatif saat bentrok',
      'Pemulihan (tidur, hari istirahat) + log nutrisi & air minum'
    ]
  },
  finance: {
    phase: 'Fase 5',
    title: 'Keuangan Lengkap',
    desc: 'Bukan sekadar catat uang masuk-keluar, tapi gambaran penuh kondisi finansial Anda.',
    features: [
      'Dompet & akun (tunai, bank, e-wallet) + total kekayaan bersih',
      'Transaksi pemasukan, pengeluaran, transfer + kategori & tag',
      'Anggaran bulanan per kategori + peringatan limit',
      'Utang & piutang + cicilan, DP, jatuh tempo, riwayat bayar',
      'Tabungan & target finansial + estimasi tanggal tercapai',
      'Tagihan rutin, aset/investasi, laporan & ekspor CSV'
    ]
  }
};

export function renderPhasePage(key) {
  const mod = MODULES[key];
  if (!mod) return '';

  return `
    <div class="page-head">
      <div class="eyebrow">${mod.phase}</div>
      <h1 class="page-title">${mod.title}</h1>
      <p class="page-desc">${mod.desc}</p>
    </div>

    <div class="hero-banner">
      <span class="badge soon">Akan dibangun di ${mod.phase}</span>
      <h2 style="margin-top:12px;">Rencana fitur sudah disiapkan</h2>
      <p>Kita akan membangun halaman ini satu per satu, langsung Anda coba, lalu perbaiki bersama sebelum lanjut.</p>
    </div>

    <div class="card">
      <h2 class="card-title"><span class="dot"></span> Yang akan ada di halaman ini</h2>
      <ul class="feature-list">
        ${mod.features.map((f) => `<li>${icon('check', 16)} <span>${f}</span></li>`).join('')}
      </ul>
    </div>
  `;
}
