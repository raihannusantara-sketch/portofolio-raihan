document.addEventListener("DOMContentLoaded", () => {
  const {
    DRAFT_KEY,
    cloneData,
    normalizeData,
    escapeHtml,
    isNonEmptyString,
    slugify,
    initTheme,
    buildDataJsContent,
    parseDataJsContent,
    readFileAsBase64,
    compressImageFile
  } = PORTFOLIO_SHARED;

  const GH_CONFIG_KEY = "raihan_portfolio_gh_config";
  const GH_SESSION_KEY = "raihan_portfolio_gh_session";
  const MODE_KEY = "raihan_portfolio_admin_mode";
  const IDB_NAME = "raihan_portfolio_cms_assets";
  const IDB_STORE = "pending_files";

  let baseData = typeof PORTFOLIO_DATA !== "undefined" ? cloneData(PORTFOLIO_DATA) : PORTFOLIO_SHARED.getEmptyData();
  let state = loadDraftState();
  let activeSection = "overview";
  let editingIndex = {
    proyek: -1,
    sertifikat: -1,
    pengalaman: -1,
    pendidikan: -1
  };
  let draftProjectScreenshots = [];
  let pendingAssets = new Map();
  let ghSession = null; // { owner, repo, branch, token, userLogin }
  let adminMode = null; // "github" | "local" | null
  let isPublishing = false;
  let lastPublishInfo = null;
  let toastTimer = null;

  // =========================================================
  // IndexedDB untuk menyimpan file gambar/PDF sebelum publish
  // =========================================================
  function openAssetsDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB tidak tersedia"));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "path" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadPendingAssetsFromDb() {
    try {
      const db = await openAssetsDb();
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const items = await new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      pendingAssets = new Map(items.map((item) => [item.path, item]));
    } catch (_) {
      // Fallback ke memory Map saja
    }
  }

  async function savePendingAsset(record) {
    pendingAssets.set(record.path, record);
    try {
      const db = await openAssetsDb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(record);
    } catch (_) {}
  }

  async function clearPendingAssets() {
    pendingAssets.clear();
    try {
      const db = await openAssetsDb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
    } catch (_) {}
  }

  function resolvePreviewSrc(path) {
    if (!isNonEmptyString(path)) return "";
    const pending = pendingAssets.get(path);
    return pending && pending.dataUrl ? pending.dataUrl : path;
  }

  // =========================================================
  // State & Storage Helpers
  // =========================================================
  function loadDraftState() {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) return normalizeData(JSON.parse(saved));
    } catch (_) {}
    return normalizeData(baseData);
  }

  function hasUnsavedDraft() {
    try {
      return Boolean(localStorage.getItem(DRAFT_KEY)) || pendingAssets.size > 0;
    } catch (_) {
      return pendingAssets.size > 0;
    }
  }

  function persistDraft(message) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
    } catch (_) {
      showToast("Penyimpanan draft browser penuh. Segera Publish ke GitHub.");
    }
    updateSyncIndicators();
    if (message) showToast(message);
  }

  function showToast(text) {
    const toast = document.getElementById("cms-toast");
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3400);
  }

  function moveItem(arr, index, delta) {
    const target = index + delta;
    if (target < 0 || target >= arr.length) return false;
    const [moved] = arr.splice(index, 1);
    arr.splice(target, 0, moved);
    return true;
  }

  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(base64) {
    const clean = String(base64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  // =========================================================
  // GitHub API Client (Verifikasi, Sync, & Atomic Publish)
  // =========================================================
  async function ghRequest(cfg, endpoint, options = {}) {
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${endpoint}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data && data.message ? data.message : `HTTP ${res.status}`;
      throw new Error(`GitHub API error: ${msg}`);
    }
    return data;
  }

  async function verifyGithubAccess(cfg) {
    const repoInfo = await ghRequest(cfg, "");
    if (!repoInfo.permissions || !repoInfo.permissions.push) {
      throw new Error("Token valid, tetapi tidak memiliki izin tulis (Contents: Read and write) ke repository ini.");
    }
    return repoInfo;
  }

  async function pullDataJsFromGithub(cfg, silent = false) {
    const fileRes = await ghRequest(cfg, `/contents/js/data.js?ref=${encodeURIComponent(cfg.branch)}`);
    const decoded = base64ToUtf8(fileRes.content);
    const parsed = parseDataJsContent(decoded);
    baseData = cloneData(parsed);
    state = cloneData(parsed);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (_) {}
    await clearPendingAssets();
    updateSyncIndicators();
    renderSection();
    if (!silent) showToast("Data terbaru berhasil dimuat dari GitHub.");
  }

  async function publishToGithub() {
    if (!ghSession) {
      activeSection = "publish";
      renderNav();
      renderSection();
      showToast("Hubungkan GitHub Token terlebih dahulu untuk auto-publish.");
      return;
    }
    if (isPublishing) return;

    isPublishing = true;
    updateSyncIndicators();

    try {
      const refData = await ghRequest(ghSession, `/git/ref/heads/${encodeURIComponent(ghSession.branch)}`);
      const latestCommitSha = refData.object.sha;
      const commitData = await ghRequest(ghSession, `/git/commits/${latestCommitSha}`);
      const baseTreeSha = commitData.tree.sha;

      const treeEntries = [];

      // 1. Upload semua aset baru/diubah (gambar terkompresi / PDF) sebagai blob base64
      for (const [path, asset] of pendingAssets.entries()) {
        const blob = await ghRequest(ghSession, "/git/blobs", {
          method: "POST",
          body: JSON.stringify({
            content: asset.base64,
            encoding: "base64"
          })
        });
        treeEntries.push({
          path,
          mode: "100644",
          type: "blob",
          sha: blob.sha
        });
      }

      // 2. Upload js/data.js terbaru sebagai blob base64 UTF-8
      const dataJsContent = buildDataJsContent(state);
      const dataJsBlob = await ghRequest(ghSession, "/git/blobs", {
        method: "POST",
        body: JSON.stringify({
          content: utf8ToBase64(dataJsContent),
          encoding: "base64"
        })
      });
      treeEntries.push({
        path: "js/data.js",
        mode: "100644",
        type: "blob",
        sha: dataJsBlob.sha
      });

      // 3. Buat tree, commit tunggal, dan majukan branch
      const newTree = await ghRequest(ghSession, "/git/trees", {
        method: "POST",
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeEntries
        })
      });

      const summaryCount = `${pendingAssets.size} file aset + js/data.js`;
      const newCommit = await ghRequest(ghSession, "/git/commits", {
        method: "POST",
        body: JSON.stringify({
          message: `Update portofolio via Admin CMS (${summaryCount})`,
          tree: newTree.sha,
          parents: [latestCommitSha]
        })
      });

      await ghRequest(ghSession, `/git/refs/heads/${encodeURIComponent(ghSession.branch)}`, {
        method: "PATCH",
        body: JSON.stringify({
          sha: newCommit.sha,
          force: false
        })
      });

      baseData = cloneData(state);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch (_) {}
      await clearPendingAssets();

      lastPublishInfo = {
        sha: newCommit.sha,
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
        commitUrl: `https://github.com/${ghSession.owner}/${ghSession.repo}/commit/${newCommit.sha}`,
        actionsUrl: `https://github.com/${ghSession.owner}/${ghSession.repo}/actions`,
        liveUrl: `https://${ghSession.owner}.github.io/${ghSession.repo}/`
      };

      showToast("Berhasil di-publish ke GitHub! GitHub Pages sedang deploy (~30 detik).");
      renderSection();
    } catch (err) {
      showToast(err && err.message ? err.message : "Gagal publish ke GitHub.");
    } finally {
      isPublishing = false;
      updateSyncIndicators();
    }
  }

  // =========================================================
  // Session & Gate Management
  // =========================================================
  function saveSessionConfig(cfg, remember) {
    const payload = JSON.stringify(cfg);
    try {
      sessionStorage.setItem(GH_SESSION_KEY, payload);
      localStorage.setItem(MODE_KEY, "github");
      if (remember) {
        localStorage.setItem(GH_CONFIG_KEY, payload);
      } else {
        localStorage.removeItem(GH_CONFIG_KEY);
      }
    } catch (_) {}
  }

  function clearSessionConfig() {
    ghSession = null;
    adminMode = null;
    try {
      sessionStorage.removeItem(GH_SESSION_KEY);
      localStorage.removeItem(GH_CONFIG_KEY);
      localStorage.removeItem(MODE_KEY);
    } catch (_) {}
  }

  function enterDashboard(mode) {
    adminMode = mode;
    document.getElementById("admin-gate").hidden = true;
    document.getElementById("admin-app").hidden = false;
    updateSyncIndicators();
    renderNav();
    renderSection();
  }

  function updateSyncIndicators() {
    const badge = document.getElementById("admin-conn-badge");
    const note = document.getElementById("admin-sync-note");
    const publishBtn = document.getElementById("btn-quick-publish");
    const statusBar = document.getElementById("admin-status-bar");

    if (badge) {
      if (ghSession) {
        badge.textContent = `GitHub: ${ghSession.owner}/${ghSession.repo}`;
        badge.classList.add("is-connected");
      } else {
        badge.textContent = "Mode Offline / Lokal";
        badge.classList.remove("is-connected");
      }
    }

    const dirty = hasUnsavedDraft();
    if (publishBtn) {
      publishBtn.disabled = isPublishing;
      if (isPublishing) {
        publishBtn.textContent = "Publishing...";
      } else if (!ghSession) {
        publishBtn.textContent = "Hubungkan GitHub";
      } else if (dirty) {
        publishBtn.textContent = `Publish Perubahan (${pendingAssets.size > 0 ? `+${pendingAssets.size} file` : "Draft"})`;
      } else {
        publishBtn.textContent = "Publish ke GitHub";
      }
    }

    if (note) {
      note.innerHTML = ghSession
        ? dirty
          ? `Ada perubahan draft (${pendingAssets.size} file aset siap upload). Klik <strong>Publish Perubahan</strong> agar live di GitHub Pages.`
          : `Terhubung ke <code>${escapeHtml(ghSession.owner)}/${escapeHtml(ghSession.repo)}</code>. Semua data sudah sinkron.`
        : `Mode Offline aktif. Anda bisa edit data lalu export ke <code>js/data.js</code> atau hubungkan GitHub Token di tab <strong>Publish &amp; Backup</strong>.`;
    }

    if (statusBar) {
      if (lastPublishInfo) {
        statusBar.hidden = false;
        statusBar.innerHTML = `
          <span>
            <strong>Publish berhasil (${escapeHtml(lastPublishInfo.time)})</strong> — Commit
            <code>${escapeHtml(lastPublishInfo.sha.slice(0, 7))}</code> sedang dideploy ke GitHub Pages.
          </span>
          <span class="admin-topbar-actions">
            <a href="${escapeHtml(lastPublishInfo.actionsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs">Cek Deploy Actions</a>
            <a href="${escapeHtml(lastPublishInfo.liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Buka Web Live &nearr;</a>
          </span>
        `;
      } else if (dirty) {
        statusBar.hidden = false;
        statusBar.innerHTML = `
          <span>Ada perubahan draft lokal yang belum di-publish ke web publik.</span>
          <button type="button" class="btn btn-primary btn-xs" id="status-bar-publish">Publish Sekarang</button>
        `;
        statusBar.querySelector("#status-bar-publish")?.addEventListener("click", publishToGithub);
      } else {
        statusBar.hidden = true;
      }
    }
  }

  async function tryAutoResume() {
    let savedMode = null;
    try {
      savedMode = localStorage.getItem(MODE_KEY);
    } catch (_) {}

    let savedCfg = null;
    try {
      const raw = sessionStorage.getItem(GH_SESSION_KEY) || localStorage.getItem(GH_CONFIG_KEY);
      if (raw) savedCfg = JSON.parse(raw);
    } catch (_) {}

    if (savedCfg && savedCfg.token && savedCfg.owner && savedCfg.repo) {
      try {
        await verifyGithubAccess(savedCfg);
        ghSession = savedCfg;
        if (!hasUnsavedDraft()) {
          await pullDataJsFromGithub(savedCfg, true).catch(() => {});
        }
        enterDashboard("github");
        return;
      } catch (_) {
        clearSessionConfig();
      }
    }

    if (savedMode === "local") {
      enterDashboard("local");
    }
  }

  // =========================================================
  // Navigation & Section Router
  // =========================================================
  function renderNav() {
    document.querySelectorAll("#admin-nav .admin-nav-item").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-section") === activeSection);
    });
  }

  function goToSection(section) {
    activeSection = section;
    editingIndex = { proyek: -1, sertifikat: -1, pengalaman: -1, pendidikan: -1 };
    draftProjectScreenshots = [];
    renderNav();
    renderSection();
  }

  function renderSection() {
    const view = document.getElementById("admin-view");
    if (!view) return;

    if (activeSection === "overview") renderOverview(view);
    else if (activeSection === "proyek") renderProjectsSection(view);
    else if (activeSection === "pengalaman") renderExperienceSection(view);
    else if (activeSection === "sertifikat") renderCertificatesSection(view);
    else if (activeSection === "pendidikan") renderEducationSection(view);
    else if (activeSection === "keahlian") renderSkillsSection(view);
    else if (activeSection === "profil") renderProfileSection(view);
    else if (activeSection === "publish") renderPublishSection(view);
  }

  // =========================================================
  // 1. Overview
  // =========================================================
  function renderOverview(view) {
    const totalSkills =
      state.keahlian.teknis.length + state.keahlian.operasional.length + state.keahlian.softSkill.length;

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">DASHBOARD ADMIN</span>
          <h1 class="admin-page-title">Halo, ${escapeHtml(state.profil.nama || "Raihan")}</h1>
          <p class="admin-page-sub">Kelola seluruh isi portofolio Anda di sini lalu klik Publish ke GitHub tanpa perlu coding.</p>
        </div>
      </div>

      <div class="admin-stats-grid">
        <div class="admin-stat-card"><strong>${state.proyek.length}</strong><span>Proyek Web</span></div>
        <div class="admin-stat-card"><strong>${state.pengalaman.length}</strong><span>Pengalaman Kerja</span></div>
        <div class="admin-stat-card"><strong>${state.sertifikat.length}</strong><span>Sertifikat</span></div>
        <div class="admin-stat-card"><strong>${totalSkills}</strong><span>Total Keahlian</span></div>
      </div>

      <div class="admin-quick-grid">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Aksi Cepat Tambah Konten</h3>
          </div>
          <div class="admin-quick-actions">
            <button type="button" class="btn btn-primary btn-sm" data-goto="proyek">+ Tambah Proyek</button>
            <button type="button" class="btn btn-outline btn-sm" data-goto="pengalaman">+ Tambah Pengalaman</button>
            <button type="button" class="btn btn-outline btn-sm" data-goto="sertifikat">+ Tambah Sertifikat</button>
            <button type="button" class="btn btn-outline btn-sm" data-goto="keahlian">+ Tambah Keahlian</button>
            <button type="button" class="btn btn-outline btn-sm" data-goto="profil">Edit Profil &amp; Foto</button>
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Status Sinkronisasi &amp; Publikasi</h3>
          </div>
          <p class="cms-help" style="margin-bottom:0.9rem;">
            ${
              ghSession
                ? `Terhubung ke <code>${escapeHtml(ghSession.owner)}/${escapeHtml(ghSession.repo)}</code> (branch <code>${escapeHtml(ghSession.branch)}</code>).`
                : "Saat ini berjalan di Mode Offline / Lokal. Hubungkan GitHub Token agar bisa Publish otomatis."
            }
          </p>
          <div class="admin-quick-actions">
            ${
              ghSession
                ? `<button type="button" class="btn btn-primary btn-sm" id="ov-publish">Publish ke GitHub Sekarang</button>
                   <button type="button" class="btn btn-outline btn-sm" id="ov-pull">Ambil Data Terbaru dari GitHub</button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-goto="publish">Hubungkan GitHub Token</button>`
            }
            <a href="index.html?preview=draft" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Preview Draft</a>
          </div>
        </div>
      </div>
    `;

    view.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => goToSection(btn.getAttribute("data-goto")));
    });
    view.querySelector("#ov-publish")?.addEventListener("click", publishToGithub);
    view.querySelector("#ov-pull")?.addEventListener("click", () => {
      if (ghSession) pullDataJsFromGithub(ghSession).catch((e) => showToast(e.message));
    });
  }

  // =========================================================
  // 2. Proyek Web
  // =========================================================
  function renderProjectsSection(view) {
    const idx = editingIndex.proyek;
    const item = idx >= 0 && state.proyek[idx] ? state.proyek[idx] : null;
    if (item && draftProjectScreenshots.length === 0 && Array.isArray(item.screenshots)) {
      draftProjectScreenshots = [...item.screenshots];
    }

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">KELOLA PROYEK</span>
          <h1 class="admin-page-title">Proyek Web (${state.proyek.length})</h1>
          <p class="admin-page-sub">Tambahkan proyek baru beserta screenshot (otomatis dikompres), peran, fitur, teknologi, dan link demo/GitHub.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="cms-proj-new">+ Form Proyek Baru</button>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Proyek</h3></div>
          <div class="cms-list">
            ${
              state.proyek.length === 0
                ? `<p class="cms-help">Belum ada proyek. Isi form di samping untuk menambahkan.</p>`
                : state.proyek
                    .map(
                      (p, i) => `
                        <div class="cms-item">
                          <div class="cms-item-info">
                            <strong>${escapeHtml(p.judul || "Tanpa Judul")}</strong>
                            <span>${escapeHtml((p.teknologi || []).join(", ") || "Tanpa teknologi")}</span>
                          </div>
                          <div class="cms-item-actions">
                            <button type="button" class="btn btn-outline btn-xs" data-move-proj="${i}:-1" title="Naikkan">&uarr;</button>
                            <button type="button" class="btn btn-outline btn-xs" data-move-proj="${i}:1" title="Turunkan">&darr;</button>
                            <button type="button" class="btn btn-outline btn-xs" data-edit-proj="${i}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-del-proj="${i}">Hapus</button>
                          </div>
                        </div>
                      `
                    )
                    .join("")
            }
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>${item ? "Edit Proyek" : "Tambah Proyek Baru"}</h3></div>
          <form class="cms-form" id="cms-form-proyek">
            <div class="form-field">
              <label for="proj-judul">Judul Proyek *</label>
              <input class="cms-input" id="proj-judul" required value="${escapeHtml(item?.judul || "")}" placeholder="Contoh: Aplikasi Stok Gudang">
            </div>
            <div class="form-field">
              <label for="proj-ringkas">Deskripsi Singkat (tampil di kartu) *</label>
              <textarea class="cms-textarea" id="proj-ringkas" rows="2" required placeholder="Ringkasan 1-2 kalimat">${escapeHtml(item?.deskripsiSingkat || item?.deskripsi || "")}</textarea>
            </div>
            <div class="form-field">
              <label for="proj-desc">Deskripsi Lengkap (tampil di modal Detail)</label>
              <textarea class="cms-textarea" id="proj-desc" rows="3" placeholder="Penjelasan lengkap proyek (opsional, jika kosong memakai deskripsi singkat)">${escapeHtml(item?.deskripsi || "")}</textarea>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="proj-peran">Peran Saya</label>
                <input class="cms-input" id="proj-peran" value="${escapeHtml(item?.peran || "")}" placeholder="Fullstack Developer">
              </div>
              <div class="form-field">
                <label for="proj-tech">Teknologi (pisah koma)</label>
                <input class="cms-input" id="proj-tech" value="${escapeHtml((item?.teknologi || []).join(", "))}" placeholder="PHP, MySQL, Bootstrap">
              </div>
            </div>
            <div class="form-field">
              <label for="proj-fitur">Fitur Utama (1 fitur per baris)</label>
              <textarea class="cms-textarea" id="proj-fitur" rows="4" placeholder="Login multi-role&#10;Manajemen stok masuk &amp; keluar">${escapeHtml((item?.fiturUtama || []).join("\n"))}</textarea>
            </div>
            <div class="form-field">
              <label for="proj-upload">Upload Screenshot (otomatis dikompres &amp; disimpan ke <code>assets/proyek/</code>)</label>
              <input class="cms-input" type="file" id="proj-upload" accept="image/*" multiple>
              <label for="proj-paths" style="margin-top:0.35rem;">Daftar Path / URL Screenshot (1 per baris)</label>
              <textarea class="cms-textarea" id="proj-paths" rows="2" placeholder="assets/proyek/nama-proyek/01.webp">${escapeHtml(draftProjectScreenshots.join("\n"))}</textarea>
              <div class="cms-thumbs-preview" id="proj-thumbs-preview"></div>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="proj-demo">Link Website / Demo (opsional)</label>
                <input class="cms-input" id="proj-demo" value="${escapeHtml(item?.linkDemo || "")}" placeholder="https://...">
              </div>
              <div class="form-field">
                <label for="proj-github">Link GitHub (opsional)</label>
                <input class="cms-input" id="proj-github" value="${escapeHtml(item?.linkGithub || "")}" placeholder="https://github.com/...">
              </div>
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Simpan Proyek"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-proj-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    function syncPathBoxAndThumbs() {
      const pathsBox = view.querySelector("#proj-paths");
      if (pathsBox) pathsBox.value = draftProjectScreenshots.join("\n");
      const wrap = view.querySelector("#proj-thumbs-preview");
      if (!wrap) return;
      wrap.innerHTML = draftProjectScreenshots
        .map(
          (src, i) => `
            <div class="cms-thumb-item">
              <img src="${escapeHtml(resolvePreviewSrc(src))}" alt="Preview ${i + 1}">
              <button type="button" class="cms-thumb-del" data-del-shot="${i}" title="Hapus gambar">&times;</button>
            </div>
          `
        )
        .join("");

      wrap.querySelectorAll("[data-del-shot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draftProjectScreenshots.splice(Number(btn.getAttribute("data-del-shot")), 1);
          syncPathBoxAndThumbs();
        });
      });
    }

    syncPathBoxAndThumbs();

    view.querySelector("#proj-upload")?.addEventListener("change", async (e) => {
      const judulInput = view.querySelector("#proj-judul")?.value.trim();
      const folderSlug = slugify(judulInput || item?.id || `proyek-${state.proyek.length + 1}`);
      const files = Array.from(e.target.files || []);
      for (const file of files) {
        const compressed = await compressImageFile(file, 1280, 0.82);
        let num = draftProjectScreenshots.length + 1;
        let path = `assets/proyek/${folderSlug}/${String(num).padStart(2, "0")}.${compressed.ext}`;
        while (draftProjectScreenshots.includes(path)) {
          num += 1;
          path = `assets/proyek/${folderSlug}/${String(num).padStart(2, "0")}.${compressed.ext}`;
        }
        await savePendingAsset({
          path,
          base64: compressed.base64,
          mime: compressed.mime,
          dataUrl: compressed.dataUrl
        });
        draftProjectScreenshots.push(path);
      }
      syncPathBoxAndThumbs();
      showToast("Screenshot dikompres & siap di-publish.");
      e.target.value = "";
    });

    view.querySelector("#cms-proj-new")?.addEventListener("click", () => {
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      renderProjectsSection(view);
    });
    view.querySelector("#cms-proj-cancel")?.addEventListener("click", () => {
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      renderProjectsSection(view);
    });

    view.querySelectorAll("[data-move-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [i, d] = btn.getAttribute("data-move-proj").split(":").map(Number);
        if (moveItem(state.proyek, i, d)) {
          editingIndex.proyek = -1;
          persistDraft("Urutan proyek diperbarui.");
          renderProjectsSection(view);
        }
      });
    });

    view.querySelectorAll("[data-edit-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.proyek = Number(btn.getAttribute("data-edit-proj"));
        const target = state.proyek[editingIndex.proyek];
        draftProjectScreenshots = Array.isArray(target?.screenshots) ? [...target.screenshots] : [];
        renderProjectsSection(view);
      });
    });

    view.querySelectorAll("[data-del-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.proyek.splice(Number(btn.getAttribute("data-del-proj")), 1);
        editingIndex.proyek = -1;
        draftProjectScreenshots = [];
        persistDraft("Proyek dihapus dari draft.");
        renderProjectsSection(view);
      });
    });

    view.querySelector("#cms-form-proyek")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const judul = view.querySelector("#proj-judul").value.trim();
      const ringkas = view.querySelector("#proj-ringkas").value.trim();
      const deskripsi = view.querySelector("#proj-desc").value.trim() || ringkas;
      const screenshots = view.querySelector("#proj-paths").value.split("\n").map((s) => s.trim()).filter(Boolean);

      const payload = {
        id: item?.id || slugify(judul),
        judul,
        deskripsiSingkat: ringkas,
        deskripsi,
        peran: view.querySelector("#proj-peran").value.trim(),
        fiturUtama: view.querySelector("#proj-fitur").value.split("\n").map((s) => s.trim()).filter(Boolean),
        teknologi: view.querySelector("#proj-tech").value.split(",").map((s) => s.trim()).filter(Boolean),
        screenshots,
        linkDemo: view.querySelector("#proj-demo").value.trim(),
        linkGithub: view.querySelector("#proj-github").value.trim()
      };

      if (idx >= 0) state.proyek[idx] = payload;
      else state.proyek.unshift(payload);

      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      persistDraft(idx >= 0 ? "Proyek diperbarui." : "Proyek ditambahkan ke draft.");
      renderProjectsSection(view);
    });
  }

  // =========================================================
  // 3. Pengalaman Kerja
  // =========================================================
  function renderExperienceSection(view) {
    const idx = editingIndex.pengalaman;
    const item = idx >= 0 && state.pengalaman[idx] ? state.pengalaman[idx] : null;

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">KELOLA PENGALAMAN</span>
          <h1 class="admin-page-title">Pengalaman Kerja (${state.pengalaman.length})</h1>
          <p class="admin-page-sub">Tambah, edit, atau atur urutan riwayat kerja, magang, atau organisasi.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="cms-exp-new">+ Form Pengalaman Baru</button>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Pengalaman</h3></div>
          <div class="cms-list">
            ${
              state.pengalaman.length === 0
                ? `<p class="cms-help">Belum ada pengalaman.</p>`
                : state.pengalaman
                    .map(
                      (exp, i) => `
                        <div class="cms-item">
                          <div class="cms-item-info">
                            <strong>${escapeHtml(exp.posisi || "-")}</strong>
                            <span>${escapeHtml(exp.instansi || "-")} &bull; ${escapeHtml(exp.periode || "-")}</span>
                          </div>
                          <div class="cms-item-actions">
                            <button type="button" class="btn btn-outline btn-xs" data-move-exp="${i}:-1">&uarr;</button>
                            <button type="button" class="btn btn-outline btn-xs" data-move-exp="${i}:1">&darr;</button>
                            <button type="button" class="btn btn-outline btn-xs" data-edit-exp="${i}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-del-exp="${i}">Hapus</button>
                          </div>
                        </div>
                      `
                    )
                    .join("")
            }
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>${item ? "Edit Pengalaman" : "Tambah Pengalaman Baru"}</h3></div>
          <form class="cms-form" id="cms-form-exp">
            <div class="form-field">
              <label for="exp-posisi">Posisi / Jabatan *</label>
              <input class="cms-input" id="exp-posisi" required value="${escapeHtml(item?.posisi || "")}" placeholder="Contoh: Web Developer">
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="exp-instansi">Instansi / Perusahaan *</label>
                <input class="cms-input" id="exp-instansi" required value="${escapeHtml(item?.instansi || "")}" placeholder="PT Meraki Cipta Rasa">
              </div>
              <div class="form-field">
                <label for="exp-periode">Periode *</label>
                <input class="cms-input" id="exp-periode" required value="${escapeHtml(item?.periode || "")}" placeholder="Maret 2026 – September 2026">
              </div>
            </div>
            <div class="form-field">
              <label for="exp-poin">Poin Pekerjaan (1 poin per baris)</label>
              <textarea class="cms-textarea" id="exp-poin" rows="6">${escapeHtml((item?.poin || (item?.deskripsi ? [item.deskripsi] : [])).join("\n"))}</textarea>
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Simpan Pengalaman"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-exp-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    view.querySelector("#cms-exp-new")?.addEventListener("click", () => {
      editingIndex.pengalaman = -1;
      renderExperienceSection(view);
    });
    view.querySelector("#cms-exp-cancel")?.addEventListener("click", () => {
      editingIndex.pengalaman = -1;
      renderExperienceSection(view);
    });
    view.querySelectorAll("[data-move-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [i, d] = btn.getAttribute("data-move-exp").split(":").map(Number);
        if (moveItem(state.pengalaman, i, d)) {
          editingIndex.pengalaman = -1;
          persistDraft("Urutan pengalaman diperbarui.");
          renderExperienceSection(view);
        }
      });
    });
    view.querySelectorAll("[data-edit-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.pengalaman = Number(btn.getAttribute("data-edit-exp"));
        renderExperienceSection(view);
      });
    });
    view.querySelectorAll("[data-del-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pengalaman.splice(Number(btn.getAttribute("data-del-exp")), 1);
        editingIndex.pengalaman = -1;
        persistDraft("Pengalaman dihapus dari draft.");
        renderExperienceSection(view);
      });
    });
    view.querySelector("#cms-form-exp")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        posisi: view.querySelector("#exp-posisi").value.trim(),
        instansi: view.querySelector("#exp-instansi").value.trim(),
        periode: view.querySelector("#exp-periode").value.trim(),
        poin: view.querySelector("#exp-poin").value.split("\n").map((s) => s.trim()).filter(Boolean)
      };
      if (idx >= 0) state.pengalaman[idx] = payload;
      else state.pengalaman.unshift(payload);
      editingIndex.pengalaman = -1;
      persistDraft(idx >= 0 ? "Pengalaman diperbarui." : "Pengalaman ditambahkan ke draft.");
      renderExperienceSection(view);
    });
  }

  // =========================================================
  // 4. Sertifikat
  // =========================================================
  function renderCertificatesSection(view) {
    const idx = editingIndex.sertifikat;
    const item = idx >= 0 && state.sertifikat[idx] ? state.sertifikat[idx] : null;

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">KELOLA SERTIFIKAT</span>
          <h1 class="admin-page-title">Sertifikat (${state.sertifikat.length})</h1>
          <p class="admin-page-sub">Upload file sertifikat (gambar otomatis dikompres atau PDF) tanpa perlu edit kode manual.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="cms-cert-new">+ Form Sertifikat Baru</button>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Sertifikat</h3></div>
          <div class="cms-list">
            ${
              state.sertifikat.length === 0
                ? `<p class="cms-help">Belum ada sertifikat.</p>`
                : state.sertifikat
                    .map(
                      (c, i) => `
                        <div class="cms-item">
                          <div class="cms-item-info">
                            <strong>${escapeHtml(c.nama || "Tanpa Nama")}</strong>
                            <span>${escapeHtml(c.penerbit || "-")} &bull; ${escapeHtml(c.tahun || "-")} &bull; ${escapeHtml(c.kategori || "Lainnya")}</span>
                          </div>
                          <div class="cms-item-actions">
                            <button type="button" class="btn btn-outline btn-xs" data-edit-cert="${i}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-del-cert="${i}">Hapus</button>
                          </div>
                        </div>
                      `
                    )
                    .join("")
            }
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>${item ? "Edit Sertifikat" : "Tambah Sertifikat Baru"}</h3></div>
          <form class="cms-form" id="cms-form-cert">
            <div class="form-field">
              <label for="cert-nama">Nama Sertifikat *</label>
              <input class="cms-input" id="cert-nama" required value="${escapeHtml(item?.nama || "")}" placeholder="Contoh: Belajar Dasar Pemrograman Web">
            </div>
            <div class="form-field">
              <label for="cert-penerbit">Penerbit *</label>
              <input class="cms-input" id="cert-penerbit" required value="${escapeHtml(item?.penerbit || "")}" placeholder="Contoh: Dicoding Indonesia">
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="cert-tahun">Tahun *</label>
                <input class="cms-input" type="number" id="cert-tahun" required value="${escapeHtml(item?.tahun || new Date().getFullYear())}">
              </div>
              <div class="form-field">
                <label for="cert-tanggal">Tanggal (untuk urutan)</label>
                <input class="cms-input" type="date" id="cert-tanggal" value="${escapeHtml(item?.tanggal || "")}">
              </div>
            </div>
            <div class="form-field">
              <label for="cert-kategori">Kategori *</label>
              <input class="cms-input" id="cert-kategori" required value="${escapeHtml(item?.kategori || "")}" placeholder="Web Development / Artificial Intelligence">
            </div>
            <div class="form-field">
              <label for="cert-upload">Upload File Sertifikat (Gambar / PDF)</label>
              <input class="cms-input" type="file" id="cert-upload" accept="image/*,.pdf,application/pdf">
              <label for="cert-file" style="margin-top:0.35rem;">Path File Relatif *</label>
              <input class="cms-input" id="cert-file" required value="${escapeHtml(item?.file || "")}" placeholder="assets/sertifikat/nama-sertifikat.pdf">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Simpan Sertifikat"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-cert-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    view.querySelector("#cert-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const nama = view.querySelector("#cert-nama")?.value.trim();
      const baseSlug = slugify(nama || file.name.replace(/\.[^.]+$/, ""));

      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const res = await readFileAsBase64(file);
        const path = `assets/sertifikat/${baseSlug}.pdf`;
        await savePendingAsset({ path, base64: res.base64, mime: "application/pdf", dataUrl: res.dataUrl });
        view.querySelector("#cert-file").value = path;
        showToast("File PDF sertifikat siap di-publish.");
      } else {
        const compressed = await compressImageFile(file, 1400, 0.84);
        const path = `assets/sertifikat/${baseSlug}.${compressed.ext}`;
        await savePendingAsset({ path, base64: compressed.base64, mime: compressed.mime, dataUrl: compressed.dataUrl });
        view.querySelector("#cert-file").value = path;
        showToast("Gambar sertifikat dikompres & siap di-publish.");
      }
      e.target.value = "";
    });

    view.querySelector("#cms-cert-new")?.addEventListener("click", () => {
      editingIndex.sertifikat = -1;
      renderCertificatesSection(view);
    });
    view.querySelector("#cms-cert-cancel")?.addEventListener("click", () => {
      editingIndex.sertifikat = -1;
      renderCertificatesSection(view);
    });
    view.querySelectorAll("[data-edit-cert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.sertifikat = Number(btn.getAttribute("data-edit-cert"));
        renderCertificatesSection(view);
      });
    });
    view.querySelectorAll("[data-del-cert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sertifikat.splice(Number(btn.getAttribute("data-del-cert")), 1);
        editingIndex.sertifikat = -1;
        persistDraft("Sertifikat dihapus dari draft.");
        renderCertificatesSection(view);
      });
    });
    view.querySelector("#cms-form-cert")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        nama: view.querySelector("#cert-nama").value.trim(),
        penerbit: view.querySelector("#cert-penerbit").value.trim(),
        tahun: Number(view.querySelector("#cert-tahun").value) || new Date().getFullYear(),
        tanggal: view.querySelector("#cert-tanggal").value.trim(),
        kategori: view.querySelector("#cert-kategori").value.trim() || "Lainnya",
        file: view.querySelector("#cert-file").value.trim()
      };
      if (idx >= 0) state.sertifikat[idx] = payload;
      else state.sertifikat.unshift(payload);
      editingIndex.sertifikat = -1;
      persistDraft(idx >= 0 ? "Sertifikat diperbarui." : "Sertifikat ditambahkan ke draft.");
      renderCertificatesSection(view);
    });
  }

  // =========================================================
  // 5. Pendidikan
  // =========================================================
  function renderEducationSection(view) {
    const idx = editingIndex.pendidikan;
    const item = idx >= 0 && state.pendidikan[idx] ? state.pendidikan[idx] : null;

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">KELOLA PENDIDIKAN</span>
          <h1 class="admin-page-title">Pendidikan (${state.pendidikan.length})</h1>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="cms-edu-new">+ Form Pendidikan Baru</button>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Pendidikan</h3></div>
          <div class="cms-list">
            ${state.pendidikan
              .map(
                (edu, i) => `
                  <div class="cms-item">
                    <div class="cms-item-info">
                      <strong>${escapeHtml(edu.institusi || "-")}</strong>
                      <span>${escapeHtml(edu.keterangan || "-")} &bull; ${escapeHtml(edu.periode || "-")}</span>
                    </div>
                    <div class="cms-item-actions">
                      <button type="button" class="btn btn-outline btn-xs" data-edit-edu="${i}">Edit</button>
                      <button type="button" class="btn btn-danger btn-xs" data-del-edu="${i}">Hapus</button>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>${item ? "Edit Pendidikan" : "Tambah Pendidikan"}</h3></div>
          <form class="cms-form" id="cms-form-edu">
            <div class="form-field">
              <label for="edu-institusi">Sekolah / Universitas *</label>
              <input class="cms-input" id="edu-institusi" required value="${escapeHtml(item?.institusi || "")}">
            </div>
            <div class="form-field">
              <label for="edu-ket">Jurusan / Keterangan *</label>
              <input class="cms-input" id="edu-ket" required value="${escapeHtml(item?.keterangan || "")}">
            </div>
            <div class="form-field">
              <label for="edu-periode">Periode *</label>
              <input class="cms-input" id="edu-periode" required value="${escapeHtml(item?.periode || "")}" placeholder="2023 – 2027">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Simpan Pendidikan"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-edu-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    view.querySelector("#cms-edu-new")?.addEventListener("click", () => {
      editingIndex.pendidikan = -1;
      renderEducationSection(view);
    });
    view.querySelector("#cms-edu-cancel")?.addEventListener("click", () => {
      editingIndex.pendidikan = -1;
      renderEducationSection(view);
    });
    view.querySelectorAll("[data-edit-edu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.pendidikan = Number(btn.getAttribute("data-edit-edu"));
        renderEducationSection(view);
      });
    });
    view.querySelectorAll("[data-del-edu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pendidikan.splice(Number(btn.getAttribute("data-del-edu")), 1);
        editingIndex.pendidikan = -1;
        persistDraft("Pendidikan dihapus dari draft.");
        renderEducationSection(view);
      });
    });
    view.querySelector("#cms-form-edu")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        institusi: view.querySelector("#edu-institusi").value.trim(),
        keterangan: view.querySelector("#edu-ket").value.trim(),
        periode: view.querySelector("#edu-periode").value.trim()
      };
      if (idx >= 0) state.pendidikan[idx] = payload;
      else state.pendidikan.unshift(payload);
      editingIndex.pendidikan = -1;
      persistDraft(idx >= 0 ? "Pendidikan diperbarui." : "Pendidikan ditambahkan.");
      renderEducationSection(view);
    });
  }

  // =========================================================
  // 6. Keahlian
  // =========================================================
  function renderSkillsSection(view) {
    const groups = [
      { key: "teknis", label: "Keahlian Teknis" },
      { key: "operasional", label: "Keahlian Operasional" },
      { key: "softSkill", label: "Soft Skill" }
    ];

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">KELOLA KEAHLIAN</span>
          <h1 class="admin-page-title">Keahlian</h1>
          <p class="admin-page-sub">Klik label keahlian untuk menghapus, atau tambahkan beberapa sekaligus dipisah koma.</p>
        </div>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Keahlian</h3></div>
          ${groups
            .map(
              (g) => `
                <div class="skill-group">
                  <h4 class="skill-group-title">${g.label}</h4>
                  <div class="cms-chip-list">
                    ${(state.keahlian[g.key] || [])
                      .map(
                        (s, i) => `<button type="button" class="cms-chip-remove" data-skill-group="${g.key}" data-skill-idx="${i}">${escapeHtml(s)} &times;</button>`
                      )
                      .join("")}
                  </div>
                </div>
              `
            )
            .join("")}
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>Tambah Keahlian Baru</h3></div>
          <form class="cms-form" id="cms-form-skill">
            <div class="form-field">
              <label for="skill-group">Kategori</label>
              <select class="cms-select" id="skill-group">
                <option value="teknis">Teknis</option>
                <option value="operasional">Operasional</option>
                <option value="softSkill">Soft Skill</option>
              </select>
            </div>
            <div class="form-field">
              <label for="skill-name">Nama Keahlian (pisah koma untuk banyak sekaligus) *</label>
              <input class="cms-input" id="skill-name" required placeholder="Contoh: React, Tailwind CSS, Git">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">+ Tambah Keahlian</button>
            </div>
          </form>
        </div>
      </div>
    `;

    view.querySelectorAll("[data-skill-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-skill-group");
        state.keahlian[key].splice(Number(btn.getAttribute("data-skill-idx")), 1);
        persistDraft("Keahlian dihapus.");
        renderSkillsSection(view);
      });
    });

    view.querySelector("#cms-form-skill")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const key = view.querySelector("#skill-group").value;
      const items = view.querySelector("#skill-name").value.split(",").map((s) => s.trim()).filter(Boolean);
      items.forEach((item) => {
        if (!state.keahlian[key].includes(item)) state.keahlian[key].push(item);
      });
      persistDraft("Keahlian ditambahkan ke draft.");
      renderSkillsSection(view);
    });
  }

  // =========================================================
  // 7. Profil & Kontak
  // =========================================================
  function renderProfileSection(view) {
    const p = state.profil || {};

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">IDENTITAS &amp; KONTAK</span>
          <h1 class="admin-page-title">Profil &amp; Kontak</h1>
        </div>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head"><h3>Data Profil Utama</h3></div>
          <form class="cms-form" id="cms-form-profil">
            <div class="form-row-2">
              <div class="form-field">
                <label for="prof-nama">Nama Lengkap *</label>
                <input class="cms-input" id="prof-nama" required value="${escapeHtml(p.nama || "")}">
              </div>
              <div class="form-field">
                <label for="prof-brand">Nama Brand Navbar</label>
                <input class="cms-input" id="prof-brand" value="${escapeHtml(p.brand || "")}">
              </div>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="prof-peran">Peran / Headline</label>
                <input class="cms-input" id="prof-peran" value="${escapeHtml(p.peran || "")}">
              </div>
              <div class="form-field">
                <label for="prof-domisili">Domisili</label>
                <input class="cms-input" id="prof-domisili" value="${escapeHtml(p.domisili || "")}">
              </div>
            </div>
            <div class="form-field">
              <label for="prof-status">Teks Status Pill (kosongkan untuk otomatis)</label>
              <input class="cms-input" id="prof-status" value="${escapeHtml(p.status || "")}" placeholder="Terbuka untuk peluang • Pamulang">
            </div>
            <div class="form-field">
              <label for="prof-desc">Ringkasan Profil</label>
              <textarea class="cms-textarea" id="prof-desc" rows="4">${escapeHtml(p.deskripsi || "")}</textarea>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="prof-foto-upload">Upload Foto Baru (kompres ke foto.jpg)</label>
                <input class="cms-input" type="file" id="prof-foto-upload" accept="image/*">
              </div>
              <div class="form-field">
                <label for="prof-cv">Path File CV</label>
                <input class="cms-input" id="prof-cv" value="${escapeHtml(p.cv || "")}">
              </div>
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">Simpan Profil</button>
            </div>
          </form>
        </div>

        <div class="cms-box">
          <div class="cms-box-head"><h3>Daftar Kontak (${state.kontak.length})</h3></div>
          <div class="cms-list" style="margin-bottom:1rem;">
            ${state.kontak
              .map(
                (c, i) => `
                  <div class="cms-item">
                    <div class="cms-item-info">
                      <strong>${escapeHtml(c.label || "-")}</strong>
                      <span>${escapeHtml(c.url || "Teks saja")}</span>
                    </div>
                    <div class="cms-item-actions">
                      <button type="button" class="btn btn-danger btn-xs" data-del-contact="${i}">Hapus</button>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>

          <form class="cms-form" id="cms-form-contact">
            <div class="form-field">
              <label for="cont-label">Label Kontak Baru *</label>
              <input class="cms-input" id="cont-label" required placeholder="Contoh: GitHub: @raihannusantara-sketch">
            </div>
            <div class="form-field">
              <label for="cont-url">URL / Link (opsional)</label>
              <input class="cms-input" id="cont-url" placeholder="https://github.com/... atau mailto:...">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">+ Tambah Kontak</button>
            </div>
          </form>
        </div>
      </div>
    `;

    view.querySelector("#prof-foto-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const compressed = await compressImageFile(file, 640, 0.82, true);
      const path = "assets/img/foto.jpg";
      await savePendingAsset({ path, base64: compressed.base64, mime: "image/jpeg", dataUrl: compressed.dataUrl });
      state.profil.foto = path;
      persistDraft("Foto profil dikompres & siap di-publish.");
      e.target.value = "";
    });

    view.querySelector("#cms-form-profil")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.profil = {
        ...state.profil,
        nama: view.querySelector("#prof-nama").value.trim(),
        brand: view.querySelector("#prof-brand").value.trim(),
        peran: view.querySelector("#prof-peran").value.trim(),
        domisili: view.querySelector("#prof-domisili").value.trim(),
        status: view.querySelector("#prof-status").value.trim(),
        deskripsi: view.querySelector("#prof-desc").value.trim(),
        cv: view.querySelector("#prof-cv").value.trim()
      };
      persistDraft("Profil disimpan ke draft.");
    });

    view.querySelectorAll("[data-del-contact]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.kontak.splice(Number(btn.getAttribute("data-del-contact")), 1);
        persistDraft("Kontak dihapus.");
        renderProfileSection(view);
      });
    });

    view.querySelector("#cms-form-contact")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.kontak.push({
        label: view.querySelector("#cont-label").value.trim(),
        url: view.querySelector("#cont-url").value.trim()
      });
      persistDraft("Kontak ditambahkan ke draft.");
      renderProfileSection(view);
    });
  }

  // =========================================================
  // 8. Publish & Backup
  // =========================================================
  function downloadTextFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderPublishSection(view) {
    const pendingList = Array.from(pendingAssets.keys());

    view.innerHTML = `
      <div class="admin-page-head">
        <div>
          <span class="section-kicker">PUBLIKASI &amp; BACKUP</span>
          <h1 class="admin-page-title">Publish ke GitHub Pages</h1>
          <p class="admin-page-sub">Kirim semua perubahan konten &amp; file gambar/PDF langsung ke repository GitHub Anda dalam 1 klik.</p>
        </div>
      </div>

      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Koneksi &amp; Auto-Publish GitHub</h3>
          </div>
          ${
            ghSession
              ? `
                <p class="cms-help" style="margin-bottom:0.8rem;">
                  Terhubung sebagai repository <code>${escapeHtml(ghSession.owner)}/${escapeHtml(ghSession.repo)}</code> (branch <code>${escapeHtml(ghSession.branch)}</code>).
                </p>
                <div class="admin-log" style="margin-bottom:0.9rem;">
                  <strong>Antrean Publish:</strong> <code>js/data.js</code>${pendingList.length > 0 ? `, ${pendingList.map((p) => `<code>${escapeHtml(p)}</code>`).join(", ")}` : " (tidak ada file aset baru)"}.
                </div>
                <div class="publish-actions">
                  <button type="button" class="btn btn-primary btn-sm" id="pub-now-btn" ${isPublishing ? "disabled" : ""}>
                    ${isPublishing ? "Sedang Mengirim..." : "Publish ke GitHub Sekarang"}
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" id="pub-pull-btn">Ambil Data Terbaru dari GitHub</button>
                  <button type="button" class="btn btn-danger btn-sm" id="pub-disconnect-btn">Putuskan Koneksi</button>
                </div>
              `
              : `
                <p class="cms-help" style="margin-bottom:0.9rem;">
                  Belum terhubung ke GitHub. Tempel Kunci Akses GitHub Anda sekali saja agar bisa langsung Publish tanpa coding.
                </p>
                <form class="cms-form" id="pub-connect-form">
                  <div class="form-field">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                      <label for="pub-token">Kunci Akses GitHub *</label>
                      <a href="https://github.com/settings/tokens/new?scopes=repo&description=Portofolio+Raihan+CMS" target="_blank" rel="noopener noreferrer" class="btn-link">
                        Ambil Kunci Akses (1 Klik) &nearr;
                      </a>
                    </div>
                    <input class="cms-input" type="password" id="pub-token" required placeholder="ghp_... atau github_pat_...">
                  </div>
                  <details class="admin-guide">
                    <summary>Pengaturan Repository (raihannusantara-sketch/portofolio-raihan)</summary>
                    <div class="form-row-2" style="margin-top:0.75rem;">
                      <div class="form-field">
                        <label for="pub-owner">Username</label>
                        <input class="cms-input" id="pub-owner" value="raihannusantara-sketch" required>
                      </div>
                      <div class="form-field">
                        <label for="pub-repo">Repository</label>
                        <input class="cms-input" id="pub-repo" value="portofolio-raihan" required>
                      </div>
                    </div>
                    <div class="form-field" style="margin-top:0.65rem;">
                      <label for="pub-branch">Branch</label>
                      <input class="cms-input" id="pub-branch" value="main" required>
                    </div>
                  </details>
                  <div class="cms-form-actions">
                    <button type="submit" class="btn btn-primary btn-sm">Hubungkan GitHub</button>
                  </div>
                </form>
              `
          }
        </div>

        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Simpan Lokal &amp; Backup JSON</h3>
          </div>
          <p class="cms-help" style="margin-bottom:0.9rem;">
            Alternatif untuk menyimpan file <code>js/data.js</code> secara lokal atau membuat salinan cadangan JSON.
          </p>
          <div class="publish-actions">
            <button type="button" class="btn btn-outline btn-sm" id="cms-save-datajs">Simpan ke js/data.js</button>
            <button type="button" class="btn btn-outline btn-sm" id="cms-download-datajs">Download data.js</button>
            <button type="button" class="btn btn-outline btn-sm" id="cms-export-json">Export JSON</button>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              Import JSON
              <input type="file" id="cms-import-json" accept="application/json" hidden>
            </label>
            <button type="button" class="btn btn-danger btn-sm" id="cms-reset-default">Reset Draft</button>
          </div>
        </div>
      </div>
    `;

    view.querySelector("#pub-now-btn")?.addEventListener("click", publishToGithub);
    view.querySelector("#pub-pull-btn")?.addEventListener("click", () => {
      if (ghSession) pullDataJsFromGithub(ghSession).catch((e) => showToast(e.message));
    });
    view.querySelector("#pub-disconnect-btn")?.addEventListener("click", () => {
      clearSessionConfig();
      enterDashboard("local");
      showToast("Koneksi GitHub diputuskan.");
    });

    view.querySelector("#pub-connect-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cfg = {
        owner: view.querySelector("#pub-owner").value.trim(),
        repo: view.querySelector("#pub-repo").value.trim(),
        branch: view.querySelector("#pub-branch").value.trim() || "main",
        token: view.querySelector("#pub-token").value.trim()
      };
      try {
        await verifyGithubAccess(cfg);
        ghSession = cfg;
        saveSessionConfig(cfg, true);
        updateSyncIndicators();
        renderPublishSection(view);
        showToast("Berhasil terhubung ke GitHub!");
      } catch (err) {
        showToast(err.message);
      }
    });

    view.querySelector("#cms-save-datajs")?.addEventListener("click", async () => {
      const content = buildDataJsContent(state);
      if (typeof window.showSaveFilePicker === "function") {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: "data.js",
            types: [{ description: "JavaScript File", accept: { "text/javascript": [".js"] } }]
          });
          const writable = await handle.createWritable();
          await writable.write(content);
          await writable.close();
          showToast("File data.js berhasil disimpan!");
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      downloadTextFile("data.js", content, "text/javascript;charset=utf-8");
      showToast("data.js didownload.");
    });

    view.querySelector("#cms-download-datajs")?.addEventListener("click", () => {
      downloadTextFile("data.js", buildDataJsContent(state), "text/javascript;charset=utf-8");
      showToast("File data.js didownload.");
    });

    view.querySelector("#cms-export-json")?.addEventListener("click", () => {
      downloadTextFile("portofolio-backup.json", JSON.stringify(state, null, 2), "application/json;charset=utf-8");
      showToast("Backup JSON didownload.");
    });

    view.querySelector("#cms-import-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = normalizeData(JSON.parse(String(reader.result)));
          persistDraft("Backup JSON dimuat ke draft.");
          renderPublishSection(view);
        } catch (_) {
          showToast("File JSON tidak valid.");
        }
      };
      reader.readAsText(file);
    });

    view.querySelector("#cms-reset-default")?.addEventListener("click", async () => {
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch (_) {}
      await clearPendingAssets();
      state = normalizeData(baseData);
      updateSyncIndicators();
      renderPublishSection(view);
      showToast("Draft direset sesuai data bawaan.");
    });
  }

  // =========================================================
  // Boot & Event Listeners
  // =========================================================
  function setupBootEvents() {
    initTheme("gate-theme-toggle");
    const initialTheme = document.documentElement.getAttribute("data-theme") || "dark";
    const adminThemeIcon = document.getElementById("admin-theme-icon");
    if (adminThemeIcon) adminThemeIcon.innerHTML = initialTheme === "light" ? "&#9790;" : "&#9788;";
    const adminThemeBtn = document.getElementById("admin-theme-toggle");
    if (adminThemeBtn) {
      adminThemeBtn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        const next = current === "dark" ? "light" : "dark";
        PORTFOLIO_SHARED.applyTheme(next);
        const adminIcon = document.getElementById("admin-theme-icon");
        if (adminIcon) adminIcon.innerHTML = next === "light" ? "&#9790;" : "&#9788;";
      });
    }

    document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("login-error");
      const btn = document.getElementById("btn-login-github");
      if (errEl) errEl.hidden = true;

      const cfg = {
        owner: document.getElementById("login-owner").value.trim(),
        repo: document.getElementById("login-repo").value.trim(),
        branch: document.getElementById("login-branch").value.trim() || "main",
        token: document.getElementById("login-token").value.trim()
      };
      const remember = document.getElementById("login-remember").checked;

      if (btn) {
        btn.disabled = true;
        btn.textContent = "Memverifikasi...";
      }

      try {
        await verifyGithubAccess(cfg);
        ghSession = cfg;
        saveSessionConfig(cfg, remember);
        if (!hasUnsavedDraft()) {
          await pullDataJsFromGithub(cfg, true).catch(() => {});
        }
        enterDashboard("github");
        showToast("Berhasil masuk ke Admin Dashboard!");
      } catch (err) {
        if (errEl) {
          errEl.textContent = err && err.message ? err.message : "Gagal terhubung ke GitHub.";
          errEl.hidden = false;
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Masuk Admin";
        }
      }
    });

    document.getElementById("btn-login-local")?.addEventListener("click", () => {
      try {
        localStorage.setItem(MODE_KEY, "local");
      } catch (_) {}
      enterDashboard("local");
    });

    document.getElementById("btn-quick-publish")?.addEventListener("click", publishToGithub);

    document.getElementById("btn-admin-logout")?.addEventListener("click", () => {
      clearSessionConfig();
      document.getElementById("admin-app").hidden = true;
      document.getElementById("admin-gate").hidden = false;
      const tokenEl = document.getElementById("login-token");
      if (tokenEl) tokenEl.value = "";
      showToast("Anda telah keluar dari Admin Dashboard.");
    });

    document.querySelectorAll("#admin-nav .admin-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        goToSection(btn.getAttribute("data-section") || "overview");
      });
    });
  }

  (async () => {
    await loadPendingAssetsFromDb();
    setupBootEvents();
    await tryAutoResume();
  })();
});
