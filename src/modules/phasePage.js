// ============================================================
// phasePage.js — Halaman untuk modul yang sedang disiapkan
// ============================================================
// Menampilkan cakupan fitur secara rapi tanpa mengganggu
// tampilan produk secara keseluruhan.

import { icon } from '../core/utils.js';

const MODULES = {
  academic: {
    eyebrow: 'Akademik',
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
    eyebrow: 'Gym & Kebugaran',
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
    eyebrow: 'Keuangan',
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
      <div class="eyebrow">${mod.eyebrow}</div>
      <h1 class="page-title">${mod.title}</h1>
      <p class="page-desc">${mod.desc}</p>
    </div>

    <div class="hero-banner">
      <span class="badge soon">Dalam pengembangan</span>
      <h2 style="margin-top:12px;">Modul ini sedang disiapkan</h2>
      <p>Jadwal, kebiasaan, dan riwayat progres sudah dapat digunakan sekarang. Modul ini akan terhubung langsung dengan mesin anti-bentrok yang sama.</p>
    </div>

    <div class="card">
      <h2 class="card-title"><span class="dot"></span> Cakupan fitur</h2>
      <ul class="feature-list">
        ${mod.features.map((f) => `<li>${icon('check', 16)} <span>${f}</span></li>`).join('')}
      </ul>
    </div>
  `;
}
