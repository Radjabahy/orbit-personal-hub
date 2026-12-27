# Orbit — Personal Hub

Website pribadi untuk mengelola **keuangan, tugas kuliah, jadwal harian/kebiasaan positif, dan gym (anti-tabrak jadwal)**.
Dibangun bertahap dengan **HTML + CSS + JavaScript + Vite**, tema gelap minimalis, dan data tersimpan otomatis di browser.

## Cara menjalankan di VS Code (PowerShell)

1. Buka folder ini di VS Code: `File → Open Folder`
2. Buka terminal: `Ctrl + ` ` (atau `Terminal → New Terminal`)
3. Kalau belum pernah install, jalankan:
   ```powershell
   npm.cmd install
   ```
   > Catatan: di PowerShell pakai **`npm.cmd`**, bukan `npm`, karena kebijakan script Windows memblokir `npm.ps1`.
4. Jalankan website:
   ```powershell
   npm.cmd run dev
   ```
5. Buka browser ke: **http://localhost:5173**
6. Tekan `Ctrl + C` di terminal untuk menghentikan server.

## Cara membuat file siap upload (build)

```powershell
npm.cmd run build
```
Hasilnya ada di folder `dist/`.

## Struktur folder

| Folder/File | Isi |
|---|---|
| `index.html` | Halaman utama yang dibuka browser |
| `src/main.js` | Menyatukan seluruh aplikasi |
| `src/styles.css` | Tampilan & warna tema |
| `src/core/store.js` | Penyimpanan data otomatis + backup/restore |
| `src/core/router.js` | Navigasi `#/dashboard`, `#/finance`, dll. |
| `src/core/utils.js` | Fungsi pembantu (tanggal, rupiah, cek bentrok) |
| `src/components/layout.js` | Sidebar, topbar, navigasi HP |
| `src/modules/` | Isi tiap halaman |

## Peta fase

- [x] **Fase 1** — Fondasi, tema gelap, 5 menu + Pengaturan, simpan otomatis, backup JSON
- [x] **Fase 2** — Jadwal time-blocking, kebiasaan + streak/heatmap, Top 3, jurnal, mesin anti-bentrok
- [ ] **Fase 3** — Mata kuliah, tugas, absensi, IPK, Pomodoro
- [ ] **Fase 4** — Gym, latihan, nutrisi, slot otomatis anti-tabrak
- [ ] **Fase 5** — Keuangan lengkap (dompet, utang, tabungan, anggaran, laporan)
- [ ] **Fase 6** — Uji coba & publish ke GitHub Pages (link untuk iPhone)

## Privasi

Data pribadi disimpan di browser perangkat masing-masing (`localStorage`), **tidak ikut ter-upload ke GitHub**.
Jangan pernah menaruh data keuangan/asli di dalam file kode yang di-push ke repo publik.
Simpan cadangan rutin lewat **Pengaturan → Unduh backup (.json)**.

## Upload ke GitHub (ringkas)

```powershell
git config --global user.name "Nama GitHub Anda"
git config --global user.email "email@github.com"
git remote add origin https://github.com/USERNAME/orbit-personal-hub.git
git branch -M main
git push -u origin main
```
Buat repo **Public** di github.com sebelum menjalankan perintah di atas (agar GitHub Pages gratis bisa dipakai; aman karena yang di-upload hanya kode, bukan data pribadi).

Urutan workflow setiap kali ada perubahan:
```powershell
git add .
git commit -m "Deskripsi singkat perubahan"
git push
```
