// ============================================================
// settings.js — Profil & keamanan data
// ============================================================
import { getState, update, exportData, importData, resetData } from '../core/store.js';
import { escapeHtml, icon } from '../core/utils.js';

export function renderSettings() {
  const { profile, meta } = getState();
  const updated = meta?.updatedAt ? new Date(meta.updatedAt).toLocaleString('id-ID') : '-';

  return `
    <div class="page-head">
      <div class="eyebrow">Pengaturan</div>
      <h1 class="page-title">Profil & Data</h1>
      <p class="page-desc">Atur sapaan, preferensi jadwal, dan jaga cadangan data pribadi Anda.</p>
    </div>

    <div class="grid grid-2">
      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Profil dasar</h2>
        <form id="profile-form" style="display:grid; gap:14px;">
          <div class="field">
            <label for="profile-name">Nama yang dipanggil</label>
            <input class="input" id="profile-name" name="name" value="${escapeHtml(profile.name)}" maxlength="40" required />
          </div>
          <div class="form-row">
            <div class="field">
              <label for="profile-wake">Jam bangun</label>
              <input class="input" type="time" id="profile-wake" name="wakeTime" value="${escapeHtml(profile.wakeTime)}" />
            </div>
            <div class="field">
              <label for="profile-sleep">Jam tidur</label>
              <input class="input" type="time" id="profile-sleep" name="sleepTime" value="${escapeHtml(profile.sleepTime)}" />
            </div>
          </div>
          <div class="field">
            <label for="profile-gym">Preferensi waktu gym</label>
            <select class="input" id="profile-gym" name="gymPreference">
              ${['pagi', 'siang', 'sore', 'malam'].map((v) =>
                `<option value="${v}" ${profile.gymPreference === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`
              ).join('')}
            </select>
          </div>
          <div><button type="submit" class="btn btn-primary">${icon('check', 16)} Simpan profil</button></div>
        </form>
      </section>

      <section class="card">
        <h2 class="card-title"><span class="dot"></span> Cadangan data (Backup)</h2>
        <p class="small muted">Data tersimpan di browser perangkat ini. Unduh cadangan secara berkala supaya aman kalau browser dibersihkan atau Anda pindah perangkat.</p>
        <p class="small dim">Terakhir disimpan: ${escapeHtml(updated)}</p>

        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
          <button class="btn btn-primary" id="btn-export">${icon('download', 16)} Unduh backup (.json)</button>
          <label class="btn" style="cursor:pointer;">
            ${icon('upload', 16)} Pulihkan dari file
            <input type="file" id="import-file" accept="application/json,.json" hidden />
          </label>
        </div>

        <div style="margin-top:24px; padding-top:18px; border-top:1px solid var(--border);">
          <div class="small" style="font-weight:600; color:var(--danger);">Zona berbahaya</div>
          <p class="small muted">Menghapus seluruh data di browser ini. Unduh backup dulu kalau ragu.</p>
          <button class="btn btn-danger btn-sm" id="btn-reset">${icon('trash', 15)} Hapus semua data</button>
        </div>
      </section>
    </div>
  `;
}

export function handleSettingsAction(event) {
  const form = event.target.closest('#profile-form');
  if (form) {
    event.preventDefault();
    const data = new FormData(form);
    update((draft) => {
      draft.profile.name = String(data.get('name') || 'Kamu').trim() || 'Kamu';
      draft.profile.wakeTime = data.get('wakeTime') || '06:00';
      draft.profile.sleepTime = data.get('sleepTime') || '23:00';
      draft.profile.gymPreference = data.get('gymPreference') || 'sore';
    });
    return 'Profil tersimpan otomatis.';
  }

  if (event.target.closest('#btn-export')) {
    exportData();
    return 'File backup sedang diunduh.';
  }

  if (event.target.closest('#btn-reset')) {
    if (!confirm('Yakin hapus SEMUA data di browser ini? Tindakan ini tidak bisa dibatalkan.')) {
      return false;
    }
    resetData();
    return 'Semua data direset.';
  }

  const fileInput = event.target.closest('#import-file');
  if (fileInput && fileInput.files?.[0]) {
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importData(String(reader.result));
        showToast('Data berhasil dipulihkan.');
      } catch (err) {
        showToast('Gagal: ' + err.message);
      }
    };
    reader.readAsText(file);
    return false; // tidak menampilkan toast ganda
  }
  return false;
}

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
