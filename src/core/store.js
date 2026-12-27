// ============================================================
// store.js — Tempat semua data aplikasi disimpan
// ============================================================
// Kenapa pakai localStorage?
// Karena belum butuh server/database. Data otomatis tersimpan di browser
// komputer/HP yang dipakai, bahkan setelah browser ditutup.
//
// Nanti (Fase 7) kalau mau data laptop & iPhone sinkron otomatis,
// kita tinggal mengganti isi file ini untuk memakai database.
// Semua file lain tidak perlu diubah banyak.

const STORAGE_KEY = 'orbit_personal_hub_v1';

// Struktur data awal. Sengaja sudah disiapkan untuk SEMUA fase,
// supaya nanti tidak perlu merombak struktur saat fitur ditambah.
function createDefaultData() {
  const now = new Date().toISOString();
  return {
    version: 1,
    profile: {
      name: 'Kamu',
      wakeTime: '06:00',
      sleepTime: '23:00',
      gymPreference: 'sore'
    },
    finance: {
      accounts: [],       // Fase 5: dompet, bank, e-wallet
      transactions: [],   // Fase 5: pemasukan / pengeluaran / transfer
      budgets: [],        // Fase 5: anggaran per kategori
      debts: [],          // Fase 5: utang & piutang + cicilan
      savings: [],        // Fase 5: tabungan & target finansial
      bills: [],          // Fase 5: tagihan rutin
      assets: []          // Fase 5: investasi/aset
    },
    academic: {
      courses: [],        // Fase 3: mata kuliah
      tasks: [],          // Fase 3: tugas & deadline
      attendance: [],     // Fase 3: absensi
      grades: [],         // Fase 3: nilai & IPK
      focusSessions: []   // Fase 3: riwayat Pomodoro
    },
    schedule: {
      blocks: [],         // Fase 2: time block pagi–malam
      habits: [],         // Fase 2: kebiasaan harian
      habitLogs: {},      // Fase 2: { tanggal: { idKebiasaan: true } }
      dailyLogs: {},      // Fase 1: catatan cepat harian
      templates: [],      // Fase 2: rutinitas pagi/malam siap pakai
      top3: {},           // Fase 2: { tanggal: [prioritas1, prioritas2, prioritas3] }
      moodLogs: {},       // Fase 2: { tanggal: { energy, mood, note } }
      seeded: false       // penanda agar contoh awal hanya ditambahkan sekali
    },
    fitness: {
      profile: {},        // Fase 4: berat, tinggi, target, makro
      programs: [],       // Fase 4: program mingguan
      exercises: [],      // Fase 4: daftar gerakan
      sessions: [],       // Fase 4: riwayat latihan
      nutrition: []       // Fase 4: log makan & air
    },
    meta: { createdAt: now, updatedAt: now }
  };
}

// Gabungkan data lama dengan struktur baru.
// Berguna kalau nanti kita menambah fitur baru ke aplikasi yang sudah dipakai,
// agar data lama Anda tidak hilang.
function mergeWithDefaults(saved) {
  const base = createDefaultData();
  if (!saved || typeof saved !== 'object') return base;

  return {
    ...base,
    ...saved,
    profile: { ...base.profile, ...(saved.profile || {}) },
    finance: { ...base.finance, ...(saved.finance || {}) },
    academic: { ...base.academic, ...(saved.academic || {}) },
    schedule: { ...base.schedule, ...(saved.schedule || {}) },
    fitness: { ...base.fitness, ...(saved.fitness || {}) },
    meta: { ...base.meta, ...(saved.meta || {}) }
  };
}

// Contoh awal supaya pemula langsung bisa mencoba, dan boleh dihapus kapan saja.
function seedStarterContent(data) {
  if (data.schedule.seeded) return data;
  data.schedule.seeded = true;

  data.schedule.habits = [
    { id: 'habit-bangun', name: 'Bangun sesuai jam', period: 'pagi', createdAt: new Date().toISOString() },
    { id: 'habit-air', name: 'Minum air 2 liter', period: 'umum', createdAt: new Date().toISOString() },
    { id: 'habit-belajar', name: 'Belajar minimal 1 jam', period: 'umum', createdAt: new Date().toISOString() },
    { id: 'habit-jurnal', name: 'Jurnal sebelum tidur', period: 'malam', createdAt: new Date().toISOString() }
  ];

  data.schedule.templates = [
    {
      id: 'tpl-pagi',
      name: 'Rutinitas Pagi',
      period: 'pagi',
      items: [
        { title: 'Bangun & bereskan tempat tidur', start: '06:00', end: '06:20', category: 'kegiatan' },
        { title: 'Sarapan + minum air', start: '06:20', end: '07:00', category: 'makan' },
        { title: 'Persiapan & berangkat', start: '07:00', end: '07:30', category: 'kegiatan' }
      ]
    },
    {
      id: 'tpl-malam',
      name: 'Rutinitas Malam',
      period: 'malam',
      items: [
        { title: 'Makan malam', start: '19:00', end: '19:40', category: 'makan' },
        { title: 'Belajar / tugas kuliah', start: '20:00', end: '21:30', category: 'belajar' },
        { title: 'Jurnal & persiapan tidur', start: '22:15', end: '22:45', category: 'kegiatan' }
      ]
    }
  ];

  return data;
}

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? mergeWithDefaults(JSON.parse(raw)) : createDefaultData();
    return seedStarterContent(data);
  } catch (error) {
    // Kalau file rusak, jangan sampai aplikasi mati: pakai data awal saja.
    console.warn('Data tersimpan tidak bisa dibaca, memakai data awal.', error);
    return seedStarterContent(createDefaultData());
  }
}

function persist() {
  try {
    state.meta.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('Gagal menyimpan data:', error);
    return false;
  }
}

// Ambil salinan data (bukan objek asli, agar tidak tidak sengaja diubah)
export function getState() {
  return structuredClone(state);
}

// Ubah data dengan fungsi, lalu simpan & beri tahu semua halaman untuk refresh
export function update(mutator) {
  const draft = structuredClone(state);
  const result = mutator(draft);
  state = result === undefined ? draft : result;
  const ok = persist();
  listeners.forEach((fn) => fn(state));
  return ok;
}

// Daftarkan fungsi yang dipanggil setiap kali data berubah
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Unduh seluruh data sebagai file JSON (backup)
export function exportData() {
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `orbit-backup-${today}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

// Pulihkan data dari file JSON
export function importData(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
    throw new Error('Format file tidak dikenali. Pastikan file berasal dari Orbit.');
  }
  update(() => mergeWithDefaults(parsed));
}

// Hapus semua data (dengan konfirmasi di halaman Pengaturan)
export function resetData() {
  update(() => seedStarterContent(createDefaultData()));
}
