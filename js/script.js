document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "raihan_portfolio_cms_v1";
  const THEME_KEY = "raihan_portfolio_theme";
  const CMS_HIDE_KEY = "raihan_portfolio_hide_nav_cms";
  const MAX_INITIAL_CERTS = 6;
  const isLocalEditor =
    window.location.protocol === "file:" ||
    ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

  const baseData = typeof PORTFOLIO_DATA !== "undefined" ? cloneData(PORTFOLIO_DATA) : getEmptyData();
  let state = loadState();
  let activeCertCategory = "Semua";
  let showAllCerts = false;
  let activeCmsTab = "proyek";
  let editingIndex = {
    proyek: -1,
    sertifikat: -1,
    pengalaman: -1,
    pendidikan: -1
  };
  let draftProjectScreenshots = [];
  let toastTimer = null;

  function getEmptyData() {
    return {
      profil: { brand: "RAIHAN", nama: "Raihan Nusantara", peran: "", status: "", deskripsi: "", foto: "assets/img/foto.jpg", cv: "assets/cv/cv.pdf" },
      kontak: [],
      pengalaman: [],
      pendidikan: [],
      keahlian: { teknis: [], operasional: [], softSkill: [] },
      proyek: [],
      sertifikat: []
    };
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeData(raw) {
    const empty = getEmptyData();
    const merged = Object.assign({}, empty, raw || {});
    merged.profil = Object.assign({}, empty.profil, merged.profil || {});
    merged.kontak = Array.isArray(merged.kontak) ? merged.kontak : [];
    merged.pengalaman = Array.isArray(merged.pengalaman) ? merged.pengalaman : [];
    merged.pendidikan = Array.isArray(merged.pendidikan) ? merged.pendidikan : [];
    merged.keahlian = Object.assign({}, empty.keahlian, merged.keahlian || {});
    merged.keahlian.teknis = Array.isArray(merged.keahlian.teknis) ? merged.keahlian.teknis : [];
    merged.keahlian.operasional = Array.isArray(merged.keahlian.operasional) ? merged.keahlian.operasional : [];
    merged.keahlian.softSkill = Array.isArray(merged.keahlian.softSkill) ? merged.keahlian.softSkill : [];
    merged.proyek = Array.isArray(merged.proyek) ? merged.proyek : [];
    merged.sertifikat = Array.isArray(merged.sertifikat) ? merged.sertifikat : [];
    return merged;
  }

  function loadState() {
    if (!isLocalEditor) return normalizeData(baseData);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return normalizeData(JSON.parse(saved));
      }
    } catch (_) {
      // Abaikan error storage (mis. private mode)
    }
    return normalizeData(baseData);
  }

  function hasLocalOverrides() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch (_) {
      return false;
    }
  }

  function persistState(message) {
    if (!isLocalEditor) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      showToast("Penyimpanan browser penuh. Simpan langsung ke js/data.js.");
    }
    renderAll();
    updateSyncStatus();
    if (message) showToast(message);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function isPdfFile(path) {
    return isNonEmptyString(path) && path.trim().toLowerCase().endsWith(".pdf");
  }

  function slugify(text) {
    return String(text || "item")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  }

  function showToast(text) {
    const toast = document.getElementById("cms-toast");
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  // Kompresi gambar di browser menggunakan Canvas agar ringan saat disimpan
  function compressImageFile(file, maxWidth = 1280, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Format gambar tidak didukung."));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/webp", quality);
          resolve(dataUrl.startsWith("data:image/webp") ? dataUrl : canvas.toDataURL("image/jpeg", quality));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  // Theme
  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const icon = document.getElementById("theme-icon");
    if (icon) icon.innerHTML = next === "light" ? "&#9790;" : "&#9788;";
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", next === "light" ? "#f1f1f1" : "#111719");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_) {}
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem(THEME_KEY) || "dark";
    } catch (_) {}
    applyTheme(saved);
  }

  function applyCmsButtonVisibility() {
    let hide = !isLocalEditor;
    if (isLocalEditor) {
      try {
        hide = localStorage.getItem(CMS_HIDE_KEY) === "1";
      } catch (error) {
        console.warn("Could not read CMS visibility preference.", error);
      }
    }
    const btn = document.getElementById("btn-open-cms");
    if (btn) btn.hidden = hide;
    const footerBtn = document.getElementById("footer-open-cms");
    if (footerBtn) footerBtn.hidden = hide;
    document.querySelectorAll(".cms-inline-trigger, [data-open-cms-tab]").forEach((el) => {
      el.hidden = hide;
    });
  }

  // 1. Profil & Hero
  function renderProfile() {
    const profil = state.profil || {};
    const brandTextEl = document.getElementById("nav-brand-text");
    const statusEl = document.getElementById("hero-status");
    const roleEl = document.getElementById("hero-role");
    const nameEl = document.getElementById("hero-name");
    const descEl = document.getElementById("hero-desc");
    const photoEl = document.getElementById("hero-photo");
    const fallbackEl = document.getElementById("avatar-fallback");
    const cvBtn = document.getElementById("btn-cv");
    const yearEl = document.getElementById("footer-year");
    const ownerEl = document.getElementById("footer-owner");
    const statsEl = document.getElementById("hero-stats");

    if (brandTextEl) brandTextEl.textContent = profil.brand || "RAIHAN";
    if (statusEl) {
      statusEl.textContent = isNonEmptyString(profil.status)
        ? profil.status
        : `Terbuka untuk peluang • ${profil.domisili || "Indonesia"}`;
    }
    if (roleEl) roleEl.textContent = profil.peran || "Web Developer";
    if (nameEl) {
      nameEl.textContent = profil.nama || "Raihan Nusantara";
      document.title = `${profil.nama || "Portofolio"} — Portofolio`;
    }
    if (descEl) descEl.textContent = profil.deskripsi || "";
    if (fallbackEl && isNonEmptyString(profil.nama)) {
      fallbackEl.textContent = profil.nama.trim().charAt(0).toUpperCase();
    }

    if (photoEl) {
      const frame = photoEl.closest(".avatar-frame");
      if (frame) frame.classList.remove("is-fallback");
      photoEl.onerror = () => {
        if (frame) frame.classList.add("is-fallback");
      };
      if (isNonEmptyString(profil.foto)) {
        photoEl.src = profil.foto;
      } else if (frame) {
        frame.classList.add("is-fallback");
      }
    }

    if (cvBtn) {
      if (isNonEmptyString(profil.cv)) {
        cvBtn.href = profil.cv;
        cvBtn.hidden = false;
      } else {
        cvBtn.hidden = true;
      }
    }

    if (statsEl) {
      const expCount = state.pengalaman.length;
      const projCount = getUniqueProjects().length;
      const certCount = state.sertifikat.length;
      statsEl.innerHTML = `
        <div class="stat-item"><strong>${expCount}</strong><span>Pengalaman Kerja</span></div>
        <div class="stat-item"><strong>${projCount}</strong><span>Proyek Web</span></div>
        <div class="stat-item"><strong>${certCount}</strong><span>Sertifikat</span></div>
      `;
    }

    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
    if (ownerEl) ownerEl.textContent = profil.nama || "Raihan Nusantara";
  }

  // 2. Pengalaman, Pendidikan & Keahlian
  function renderExperience() {
    const container = document.getElementById("pengalaman-list");
    if (!container) return;

    const items = state.pengalaman;
    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Belum ada data pengalaman.</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-cms-tab="pengalaman">+ Tambah Pengalaman</button>
        </div>
      `;
      bindDynamicCmsTriggers(container);
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const points = Array.isArray(item.poin) ? item.poin.filter(isNonEmptyString) : [];
        return `
          <article class="timeline-item">
            <div class="timeline-head">
              <h3 class="timeline-role">${escapeHtml(item.posisi || "Posisi")}</h3>
              ${isNonEmptyString(item.periode) ? `<span class="timeline-period">${escapeHtml(item.periode)}</span>` : ""}
            </div>
            ${isNonEmptyString(item.instansi) ? `<p class="timeline-org">${escapeHtml(item.instansi)}</p>` : ""}
            ${isNonEmptyString(item.deskripsi) ? `<p class="timeline-desc">${escapeHtml(item.deskripsi)}</p>` : ""}
            ${points.length > 0 ? `<ul class="timeline-points">${points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>` : ""}
          </article>
        `;
      })
      .join("");
  }

  function renderEducationAndSkills() {
    const eduContainer = document.getElementById("pendidikan-list");
    const skillContainer = document.getElementById("keahlian-list");

    if (eduContainer) {
      const eduItems = state.pendidikan;
      eduContainer.innerHTML =
        eduItems.length === 0
          ? `<p class="timeline-desc">Belum ada data pendidikan.</p>`
          : eduItems
              .map(
                (edu) => `
                  <div class="edu-item">
                    <div class="edu-head">
                      <strong>${escapeHtml(edu.institusi || "-")}</strong>
                      ${isNonEmptyString(edu.periode) ? `<span class="edu-period">${escapeHtml(edu.periode)}</span>` : ""}
                    </div>
                    ${isNonEmptyString(edu.keterangan) ? `<p class="edu-desc">${escapeHtml(edu.keterangan)}</p>` : ""}
                  </div>
                `
              )
              .join("");
    }

    if (skillContainer) {
      const skills = state.keahlian || {};
      const groups = [
        { title: "Teknis", items: skills.teknis },
        { title: "Operasional", items: skills.operasional },
        { title: "Soft Skill", items: skills.softSkill }
      ].filter((g) => Array.isArray(g.items) && g.items.length > 0);

      skillContainer.innerHTML =
        groups.length === 0
          ? `<p class="timeline-desc">Belum ada data keahlian.</p>`
          : groups
              .map(
                (g) => `
                  <div class="skill-group">
                    <h4 class="skill-group-title">${escapeHtml(g.title)}</h4>
                    <div class="tag-list">${g.items.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}</div>
                  </div>
                `
              )
              .join("");
    }
  }

  // 3. Proyek
  function getUniqueProjects() {
    const list = Array.isArray(state.proyek) ? state.proyek : [];
    const seen = new Set();
    return list.filter((item) => {
      const key = String(item.id || item.judul || "").trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function renderProjects() {
    const container = document.getElementById("proyek-list");
    if (!container) return;

    const projects = getUniqueProjects();
    if (projects.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Belum ada proyek yang ditampilkan. Klik tombol di bawah untuk menambah proyek pertama Anda.</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-cms-tab="proyek">+ Tambah Proyek</button>
        </div>
      `;
      bindDynamicCmsTriggers(container);
      return;
    }

    container.innerHTML = projects
      .map((project, index) => {
        const screenshots = Array.isArray(project.screenshots) ? project.screenshots.filter(isNonEmptyString) : [];
        const thumb = screenshots[0] || "";
        const tags = Array.isArray(project.teknologi) ? project.teknologi.filter(isNonEmptyString) : [];
        const summary = project.deskripsiSingkat || project.deskripsi || "";

        return `
          <article class="card">
            <div class="card-thumb">
              ${
                thumb
                  ? `<img src="${escapeHtml(thumb)}" alt="Screenshot ${escapeHtml(project.judul)}" loading="lazy">`
                  : `<div class="thumb-placeholder">Belum ada screenshot</div>`
              }
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(project.judul || "Tanpa Judul")}</h3>
              <p class="card-desc">${escapeHtml(summary)}</p>
              ${
                tags.length > 0
                  ? `<div class="tag-list">${tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div>`
                  : ""
              }
              <div class="card-actions">
                <button type="button" class="btn btn-primary btn-sm" data-project-index="${index}">Detail</button>
                ${isNonEmptyString(project.peran) ? `<span class="cms-help">${escapeHtml(project.peran)}</span>` : ""}
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll("img").forEach((img) => {
      img.addEventListener("error", () => {
        const parent = img.parentElement;
        if (parent) parent.innerHTML = `<div class="thumb-placeholder">Gambar tidak ditemukan</div>`;
      });
    });

    container.querySelectorAll("[data-project-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-project-index"));
        const project = projects[idx];
        if (project) openProjectModal(project);
      });
    });
  }

  function openProjectModal(project) {
    const modal = document.getElementById("proyek-modal");
    const body = document.getElementById("proyek-modal-body");
    if (!modal || !body) return;

    const screenshots = Array.isArray(project.screenshots) ? project.screenshots.filter(isNonEmptyString) : [];
    const features = Array.isArray(project.fiturUtama) ? project.fiturUtama.filter(isNonEmptyString) : [];
    const tags = Array.isArray(project.teknologi) ? project.teknologi.filter(isNonEmptyString) : [];
    const hasDemo = isNonEmptyString(project.linkDemo);
    const hasGithub = isNonEmptyString(project.linkGithub);

    body.innerHTML = `
      <h3 class="modal-title" id="proyek-modal-title">${escapeHtml(project.judul || "Detail Proyek")}</h3>
      ${isNonEmptyString(project.deskripsi || project.deskripsiSingkat) ? `<p>${escapeHtml(project.deskripsi || project.deskripsiSingkat)}</p>` : ""}

      ${
        screenshots.length > 0
          ? `
            <div class="gallery-main">
              <img src="${escapeHtml(screenshots[0])}" alt="Galeri ${escapeHtml(project.judul)}" id="modal-gallery-active">
            </div>
            ${
              screenshots.length > 1
                ? `<div class="gallery-thumbs">
                    ${screenshots
                      .map(
                        (src, idx) => `
                          <button type="button" class="gallery-thumb-btn ${idx === 0 ? "is-active" : ""}" data-gallery-src="${escapeHtml(src)}" aria-label="Lihat screenshot ${idx + 1}">
                            <img src="${escapeHtml(src)}" alt="Thumbnail ${idx + 1}">
                          </button>
                        `
                      )
                      .join("")}
                  </div>`
                : ""
            }
          `
          : ""
      }

      ${isNonEmptyString(project.peran) ? `<div class="modal-section"><h4>Peran Saya</h4><p>${escapeHtml(project.peran)}</p></div>` : ""}
      ${features.length > 0 ? `<div class="modal-section"><h4>Fitur Utama</h4><ul>${features.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul></div>` : ""}
      ${tags.length > 0 ? `<div class="modal-section"><h4>Teknologi</h4><div class="tag-list">${tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div></div>` : ""}
      ${
        hasDemo || hasGithub
          ? `<div class="modal-links">
              ${hasDemo ? `<a href="${escapeHtml(project.linkDemo)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Kunjungi Website</a>` : ""}
              ${hasGithub ? `<a href="${escapeHtml(project.linkGithub)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Link GitHub</a>` : ""}
            </div>`
          : ""
      }
    `;

    const mainImg = body.querySelector("#modal-gallery-active");
    const thumbBtns = body.querySelectorAll("[data-gallery-src]");
    thumbBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!mainImg) return;
        mainImg.src = btn.getAttribute("data-gallery-src") || "";
        thumbBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
      });
    });

    openModal(modal);
  }

  // 4. Sertifikat
  function getSortedCertificates() {
    const list = Array.isArray(state.sertifikat) ? [...state.sertifikat] : [];
    return list.sort((a, b) => {
      const dateA = isNonEmptyString(a.tanggal) ? Date.parse(a.tanggal) : Date.UTC(Number(a.tahun) || 0, 0, 1);
      const dateB = isNonEmptyString(b.tanggal) ? Date.parse(b.tanggal) : Date.UTC(Number(b.tahun) || 0, 0, 1);
      if (dateB !== dateA) return dateB - dateA;
      return (Number(b.tahun) || 0) - (Number(a.tahun) || 0);
    });
  }

  function renderCertificateFilters(certificates) {
    const filterBar = document.getElementById("sertifikat-filters");
    if (!filterBar) return;

    if (certificates.length === 0) {
      filterBar.innerHTML = "";
      return;
    }

    const categories = ["Semua"];
    certificates.forEach((cert) => {
      const cat = isNonEmptyString(cert.kategori) ? cert.kategori.trim() : "Lainnya";
      if (!categories.includes(cat)) categories.push(cat);
    });
    if (!categories.includes(activeCertCategory)) {
      activeCertCategory = "Semua";
    }

    filterBar.innerHTML = categories
      .map(
        (cat) => `
          <button
            type="button"
            class="filter-btn ${cat === activeCertCategory ? "is-active" : ""}"
            data-cert-category="${escapeHtml(cat)}"
            role="tab"
            aria-selected="${cat === activeCertCategory}"
          >${escapeHtml(cat)}</button>
        `
      )
      .join("");

    filterBar.querySelectorAll("[data-cert-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCertCategory = btn.getAttribute("data-cert-category") || "Semua";
        showAllCerts = false;
        renderCertificates();
      });
    });
  }

  function renderCertificates() {
    const listEl = document.getElementById("sertifikat-list");
    const moreWrap = document.getElementById("sertifikat-more-wrap");
    const moreBtn = document.getElementById("btn-sertifikat-more");
    if (!listEl) return;

    const sorted = getSortedCertificates();
    renderCertificateFilters(sorted);

    if (sorted.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <p>Belum ada sertifikat.</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-cms-tab="sertifikat">+ Tambah Sertifikat</button>
        </div>
      `;
      if (moreWrap) moreWrap.hidden = true;
      bindDynamicCmsTriggers(listEl);
      return;
    }

    const filtered = sorted.filter((cert) => {
      if (activeCertCategory === "Semua") return true;
      const cat = isNonEmptyString(cert.kategori) ? cert.kategori.trim() : "Lainnya";
      return cat === activeCertCategory;
    });

    const visible = showAllCerts ? filtered : filtered.slice(0, MAX_INITIAL_CERTS);

    listEl.innerHTML = visible
      .map((cert, idx) => {
        const filePath = cert.file || cert.gambar || "";
        const pdf = isPdfFile(filePath);
        const category = isNonEmptyString(cert.kategori) ? cert.kategori.trim() : "Lainnya";

        return `
          <button type="button" class="card cert-card" data-cert-index="${idx}">
            <div class="card-thumb">
              ${
                pdf
                  ? `<div class="thumb-placeholder pdf-preview">
                      <span class="pdf-badge">PDF</span>
                      <span class="pdf-preview-title">Dokumen Sertifikat</span>
                      <span class="pdf-preview-action">Klik untuk buka di tab baru &nearr;</span>
                    </div>`
                  : isNonEmptyString(filePath)
                    ? `<img src="${escapeHtml(filePath)}" alt="Sertifikat ${escapeHtml(cert.nama)}" loading="lazy">`
                    : `<div class="thumb-placeholder">Tanpa pratinjau</div>`
              }
            </div>
            <div class="card-body">
              <span class="cert-badge">${escapeHtml(category)}</span>
              <h3 class="card-title">${escapeHtml(cert.nama || "Tanpa Nama")}</h3>
              <div class="cert-meta">
                <span>${escapeHtml(cert.penerbit || "-")}</span>
                <strong>${escapeHtml(cert.tahun || "-")}</strong>
              </div>
            </div>
          </button>
        `;
      })
      .join("");

    listEl.querySelectorAll("img").forEach((img) => {
      img.addEventListener("error", () => {
        const parent = img.parentElement;
        if (parent) parent.innerHTML = `<div class="thumb-placeholder">Gambar tidak ditemukan</div>`;
      });
    });

    listEl.querySelectorAll("[data-cert-index]").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = Number(card.getAttribute("data-cert-index"));
        const cert = visible[idx];
        if (!cert) return;
        const filePath = cert.file || cert.gambar || "";
        if (isPdfFile(filePath)) {
          window.open(filePath, "_blank", "noopener,noreferrer");
        } else {
          openCertificateModal(cert, filePath);
        }
      });
    });

    if (moreWrap && moreBtn) {
      if (filtered.length > MAX_INITIAL_CERTS) {
        moreWrap.hidden = false;
        moreBtn.textContent = showAllCerts ? "Tampilkan lebih sedikit" : `Lihat semua (${filtered.length})`;
      } else {
        moreWrap.hidden = true;
      }
    }
  }

  function openCertificateModal(cert, filePath) {
    const modal = document.getElementById("sertifikat-modal");
    const body = document.getElementById("sertifikat-modal-body");
    if (!modal || !body) return;

    body.innerHTML = `
      <h3 class="modal-title" id="sertifikat-modal-title">${escapeHtml(cert.nama || "Sertifikat")}</h3>
      ${
        isNonEmptyString(filePath)
          ? `<img src="${escapeHtml(filePath)}" alt="Pratinjau ${escapeHtml(cert.nama)}" class="cert-zoom-img">`
          : `<div class="empty-state"><p>File gambar sertifikat tidak tersedia.</p></div>`
      }
      <p class="cert-zoom-meta">
        Penerbit: <strong>${escapeHtml(cert.penerbit || "-")}</strong> &bull;
        Tahun: <strong>${escapeHtml(cert.tahun || "-")}</strong>
        ${isNonEmptyString(cert.kategori) ? ` &bull; Kategori: <strong>${escapeHtml(cert.kategori)}</strong>` : ""}
      </p>
    `;

    openModal(modal);
  }

  // 5. Kontak
  function renderContacts() {
    const container = document.getElementById("kontak-links");
    if (!container) return;

    const links = state.kontak.filter((c) => isNonEmptyString(c.label) || isNonEmptyString(c.url));
    if (links.length === 0) {
      container.innerHTML = `<span class="tag">Tambahkan kontak lewat CMS Studio</span>`;
      return;
    }

    container.innerHTML = links
      .map((item) =>
        isNonEmptyString(item.url)
          ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">${escapeHtml(item.label || item.url)}</a>`
          : `<span class="contact-chip">${escapeHtml(item.label)}</span>`
      )
      .join("");
  }

  function renderAll() {
    renderProfile();
    renderExperience();
    renderEducationAndSkills();
    renderProjects();
    renderCertificates();
    renderContacts();
  }

  // =========================================================
  // 6. CMS STUDIO
  // =========================================================
  function updateSyncStatus() {
    if (!isLocalEditor) return;
    const el = document.getElementById("cms-sync-status");
    if (!el) return;
    el.textContent = hasLocalOverrides()
      ? "Ada perubahan lokal tersimpan di browser. Klik tab 'Publish / Backup' untuk simpan ke js/data.js."
      : "Sinkron dengan js/data.js. Klik tambah atau edit data di bawah.";
  }

  function openCms(tab = "proyek") {
    if (!isLocalEditor) return;
    const modal = document.getElementById("cms-modal");
    if (!modal) return;
    activeCmsTab = tab;
    if (tab === "proyek") {
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
    }
    updateSyncStatus();
    renderCmsTabs();
    renderCmsTabContent();
    openModal(modal);
  }

  function renderCmsTabs() {
    document.querySelectorAll("#cms-tabs .cms-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === activeCmsTab);
    });
  }

  function renderCmsTabContent() {
    const container = document.getElementById("cms-content");
    if (!container) return;

    if (activeCmsTab === "proyek") renderCmsProjects(container);
    else if (activeCmsTab === "sertifikat") renderCmsCertificates(container);
    else if (activeCmsTab === "pengalaman") renderCmsExperience(container);
    else if (activeCmsTab === "pendidikan") renderCmsEducation(container);
    else if (activeCmsTab === "keahlian") renderCmsSkills(container);
    else if (activeCmsTab === "profil") renderCmsProfile(container);
    else if (activeCmsTab === "publish") renderCmsPublish(container);
  }

  function renderCmsProjects(container) {
    const idx = editingIndex.proyek;
    const item = idx >= 0 && state.proyek[idx] ? state.proyek[idx] : null;
    if (item && draftProjectScreenshots.length === 0 && Array.isArray(item.screenshots)) {
      draftProjectScreenshots = [...item.screenshots];
    }

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Daftar Proyek (${state.proyek.length})</h3>
            <button type="button" class="btn btn-outline btn-xs" id="cms-proj-new">+ Baru</button>
          </div>
          <div class="cms-list">
            ${
              state.proyek.length === 0
                ? `<p class="cms-help">Belum ada proyek. Isi form di samping lalu klik Simpan Proyek.</p>`
                : state.proyek
                    .map(
                      (p, i) => `
                        <div class="cms-item">
                          <div class="cms-item-info">
                            <strong>${escapeHtml(p.judul || "Tanpa Judul")}</strong>
                            <span>${escapeHtml((p.teknologi || []).join(", ") || "Tanpa label teknologi")}</span>
                          </div>
                          <div class="cms-item-actions">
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
          <div class="cms-box-head">
            <h3>${item ? "Edit Proyek" : "Tambah Proyek"}</h3>
          </div>
          <form class="cms-form" id="cms-form-proyek">
            <div class="form-field">
              <label for="proj-judul">Judul Proyek *</label>
              <input class="cms-input" id="proj-judul" required value="${escapeHtml(item?.judul || "")}" placeholder="Contoh: Aplikasi Stok Gudang">
            </div>
            <div class="form-field">
              <label for="proj-desc">Deskripsi *</label>
              <textarea class="cms-textarea" id="proj-desc" required placeholder="Penjelasan singkat tujuan dan fungsi proyek">${escapeHtml(item?.deskripsi || item?.deskripsiSingkat || "")}</textarea>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="proj-peran">Peran Saya</label>
                <input class="cms-input" id="proj-peran" value="${escapeHtml(item?.peran || "")}" placeholder="Contoh: Fullstack Developer">
              </div>
              <div class="form-field">
                <label for="proj-tech">Teknologi (pisah koma)</label>
                <input class="cms-input" id="proj-tech" value="${escapeHtml((item?.teknologi || []).join(", "))}" placeholder="PHP, MySQL, Bootstrap">
              </div>
            </div>
            <div class="form-field">
              <label for="proj-fitur">Fitur Utama (1 fitur per baris)</label>
              <textarea class="cms-textarea" id="proj-fitur" placeholder="Login &amp; hak akses&#10;CRUD barang masuk &amp; keluar">${escapeHtml((item?.fiturUtama || []).join("\n"))}</textarea>
            </div>
            <div class="form-field">
              <label for="proj-upload">Upload Screenshot (otomatis dikompres)</label>
              <input class="cms-input" type="file" id="proj-upload" accept="image/*" multiple>
              <p class="cms-help">Atau tulis path relatif (1 per baris) di bawah jika file ditaruh manual di <code>assets/proyek/</code>.</p>
              <textarea class="cms-textarea" id="proj-paths" placeholder="assets/proyek/proyek-1/01.png">${escapeHtml(draftProjectScreenshots.filter((s) => !s.startsWith("data:")).join("\n"))}</textarea>
              <div class="cms-thumbs-preview" id="proj-thumbs-preview"></div>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="proj-demo">URL Website Proyek (opsional)</label>
                <input class="cms-input" id="proj-demo" value="${escapeHtml(item?.linkDemo || "")}" placeholder="https://...">
              </div>
              <div class="form-field">
                <label for="proj-github">Link GitHub (opsional)</label>
                <input class="cms-input" id="proj-github" value="${escapeHtml(item?.linkGithub || "")}" placeholder="https://github.com/...">
              </div>
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Tambah Proyek"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-proj-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    function renderThumbsPreview() {
      const wrap = container.querySelector("#proj-thumbs-preview");
      if (!wrap) return;
      wrap.innerHTML = draftProjectScreenshots
        .map(
          (src, i) => `
            <div class="cms-thumb-item">
              <img src="${escapeHtml(src)}" alt="Preview ${i + 1}">
              <button type="button" class="cms-thumb-del" data-del-shot="${i}" title="Hapus gambar">&times;</button>
            </div>
          `
        )
        .join("");

      wrap.querySelectorAll("[data-del-shot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const shotIdx = Number(btn.getAttribute("data-del-shot"));
          draftProjectScreenshots.splice(shotIdx, 1);
          const pathsInput = container.querySelector("#proj-paths");
          if (pathsInput) {
            pathsInput.value = draftProjectScreenshots.filter((s) => !s.startsWith("data:")).join("\n");
          }
          renderThumbsPreview();
        });
      });
    }

    renderThumbsPreview();

    container.querySelector("#proj-upload")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        const compressed = await compressImageFile(f, 1280, 0.8);
        draftProjectScreenshots.push(compressed);
      }
      renderThumbsPreview();
      e.target.value = "";
    });

    container.querySelector("#cms-proj-new")?.addEventListener("click", () => {
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      renderCmsProjects(container);
    });

    container.querySelector("#cms-proj-cancel")?.addEventListener("click", () => {
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      renderCmsProjects(container);
    });

    container.querySelectorAll("[data-edit-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.proyek = Number(btn.getAttribute("data-edit-proj"));
        const target = state.proyek[editingIndex.proyek];
        draftProjectScreenshots = Array.isArray(target?.screenshots) ? [...target.screenshots] : [];
        renderCmsProjects(container);
      });
    });

    container.querySelectorAll("[data-del-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delIdx = Number(btn.getAttribute("data-del-proj"));
        state.proyek.splice(delIdx, 1);
        editingIndex.proyek = -1;
        draftProjectScreenshots = [];
        persistState("Proyek dihapus.");
        renderCmsProjects(container);
      });
    });

    container.querySelector("#cms-form-proyek")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const judul = container.querySelector("#proj-judul").value.trim();
      const desc = container.querySelector("#proj-desc").value.trim();
      const peran = container.querySelector("#proj-peran").value.trim();
      const tech = container.querySelector("#proj-tech").value.split(",").map((s) => s.trim()).filter(Boolean);
      const fitur = container.querySelector("#proj-fitur").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const manualPaths = container.querySelector("#proj-paths").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const uploadedDataUrls = draftProjectScreenshots.filter((s) => s.startsWith("data:"));
      const screenshots = [...manualPaths, ...uploadedDataUrls];

      const payload = {
        id: item?.id || slugify(judul),
        judul,
        deskripsiSingkat: desc,
        deskripsi: desc,
        peran,
        fiturUtama: fitur,
        teknologi: tech,
        screenshots,
        linkDemo: container.querySelector("#proj-demo").value.trim(),
        linkGithub: container.querySelector("#proj-github").value.trim()
      };

      if (idx >= 0) {
        state.proyek[idx] = payload;
      } else {
        state.proyek.unshift(payload);
      }
      editingIndex.proyek = -1;
      draftProjectScreenshots = [];
      persistState(idx >= 0 ? "Proyek diperbarui." : "Proyek ditambahkan.");
      renderCmsProjects(container);
    });
  }

  function renderCmsCertificates(container) {
    const idx = editingIndex.sertifikat;
    const item = idx >= 0 && state.sertifikat[idx] ? state.sertifikat[idx] : null;
    let uploadedCertImage = item?.file && item.file.startsWith("data:") ? item.file : "";

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Daftar Sertifikat (${state.sertifikat.length})</h3>
            <button type="button" class="btn btn-outline btn-xs" id="cms-cert-new">+ Baru</button>
          </div>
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
          <div class="cms-box-head">
            <h3>${item ? "Edit Sertifikat" : "Tambah Sertifikat"}</h3>
          </div>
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
                <label for="cert-tanggal">Tanggal (opsional)</label>
                <input class="cms-input" type="date" id="cert-tanggal" value="${escapeHtml(item?.tanggal || "")}">
              </div>
            </div>
            <div class="form-field">
              <label for="cert-kategori">Kategori *</label>
              <input class="cms-input" id="cert-kategori" required value="${escapeHtml(item?.kategori || "")}" placeholder="Contoh: Web Development / Artificial Intelligence">
            </div>
            <div class="form-field">
              <label for="cert-upload">Upload Gambar Sertifikat (otomatis dikompres)</label>
              <input class="cms-input" type="file" id="cert-upload" accept="image/*">
              <label for="cert-file" style="margin-top:0.35rem;">Atau Path File Relatif (Gambar / PDF)</label>
              <input class="cms-input" id="cert-file" value="${escapeHtml(item?.file && !item.file.startsWith("data:") ? item.file : "")}" placeholder="assets/sertifikat/nama-file.pdf">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Tambah Sertifikat"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-cert-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector("#cert-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      uploadedCertImage = await compressImageFile(file, 1400, 0.82);
      showToast("Gambar sertifikat dikompres dan siap disimpan.");
    });

    container.querySelector("#cms-cert-new")?.addEventListener("click", () => {
      editingIndex.sertifikat = -1;
      renderCmsCertificates(container);
    });

    container.querySelector("#cms-cert-cancel")?.addEventListener("click", () => {
      editingIndex.sertifikat = -1;
      renderCmsCertificates(container);
    });

    container.querySelectorAll("[data-edit-cert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.sertifikat = Number(btn.getAttribute("data-edit-cert"));
        renderCmsCertificates(container);
      });
    });

    container.querySelectorAll("[data-del-cert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delIdx = Number(btn.getAttribute("data-del-cert"));
        state.sertifikat.splice(delIdx, 1);
        editingIndex.sertifikat = -1;
        persistState("Sertifikat dihapus.");
        renderCmsCertificates(container);
      });
    });

    container.querySelector("#cms-form-cert")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const manualPath = container.querySelector("#cert-file").value.trim();
      const payload = {
        nama: container.querySelector("#cert-nama").value.trim(),
        penerbit: container.querySelector("#cert-penerbit").value.trim(),
        tahun: Number(container.querySelector("#cert-tahun").value) || new Date().getFullYear(),
        tanggal: container.querySelector("#cert-tanggal").value.trim(),
        kategori: container.querySelector("#cert-kategori").value.trim() || "Lainnya",
        file: uploadedCertImage || manualPath
      };

      if (idx >= 0) state.sertifikat[idx] = payload;
      else state.sertifikat.unshift(payload);
      editingIndex.sertifikat = -1;
      persistState(idx >= 0 ? "Sertifikat diperbarui." : "Sertifikat ditambahkan.");
      renderCmsCertificates(container);
    });
  }

  function renderCmsExperience(container) {
    const idx = editingIndex.pengalaman;
    const item = idx >= 0 && state.pengalaman[idx] ? state.pengalaman[idx] : null;

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Pengalaman Kerja (${state.pengalaman.length})</h3>
            <button type="button" class="btn btn-outline btn-xs" id="cms-exp-new">+ Baru</button>
          </div>
          <div class="cms-list">
            ${state.pengalaman
              .map(
                (exp, i) => `
                  <div class="cms-item">
                    <div class="cms-item-info">
                      <strong>${escapeHtml(exp.posisi || "-")}</strong>
                      <span>${escapeHtml(exp.instansi || "-")} &bull; ${escapeHtml(exp.periode || "-")}</span>
                    </div>
                    <div class="cms-item-actions">
                      <button type="button" class="btn btn-outline btn-xs" data-edit-exp="${i}">Edit</button>
                      <button type="button" class="btn btn-danger btn-xs" data-del-exp="${i}">Hapus</button>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head">
            <h3>${item ? "Edit Pengalaman" : "Tambah Pengalaman"}</h3>
          </div>
          <form class="cms-form" id="cms-form-exp">
            <div class="form-field">
              <label for="exp-posisi">Posisi / Jabatan *</label>
              <input class="cms-input" id="exp-posisi" required value="${escapeHtml(item?.posisi || "")}">
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="exp-instansi">Instansi / Perusahaan *</label>
                <input class="cms-input" id="exp-instansi" required value="${escapeHtml(item?.instansi || "")}">
              </div>
              <div class="form-field">
                <label for="exp-periode">Periode *</label>
                <input class="cms-input" id="exp-periode" required value="${escapeHtml(item?.periode || "")}" placeholder="Jan 2025 – Des 2025">
              </div>
            </div>
            <div class="form-field">
              <label for="exp-poin">Poin Pekerjaan (1 poin per baris)</label>
              <textarea class="cms-textarea" id="exp-poin" rows="5">${escapeHtml((item?.poin || (item?.deskripsi ? [item.deskripsi] : [])).join("\n"))}</textarea>
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Tambah Pengalaman"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-exp-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector("#cms-exp-new")?.addEventListener("click", () => {
      editingIndex.pengalaman = -1;
      renderCmsExperience(container);
    });
    container.querySelector("#cms-exp-cancel")?.addEventListener("click", () => {
      editingIndex.pengalaman = -1;
      renderCmsExperience(container);
    });
    container.querySelectorAll("[data-edit-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.pengalaman = Number(btn.getAttribute("data-edit-exp"));
        renderCmsExperience(container);
      });
    });
    container.querySelectorAll("[data-del-exp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pengalaman.splice(Number(btn.getAttribute("data-del-exp")), 1);
        editingIndex.pengalaman = -1;
        persistState("Pengalaman dihapus.");
        renderCmsExperience(container);
      });
    });
    container.querySelector("#cms-form-exp")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const poin = container.querySelector("#exp-poin").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const payload = {
        posisi: container.querySelector("#exp-posisi").value.trim(),
        instansi: container.querySelector("#exp-instansi").value.trim(),
        periode: container.querySelector("#exp-periode").value.trim(),
        poin
      };
      if (idx >= 0) state.pengalaman[idx] = payload;
      else state.pengalaman.unshift(payload);
      editingIndex.pengalaman = -1;
      persistState(idx >= 0 ? "Pengalaman diperbarui." : "Pengalaman ditambahkan.");
      renderCmsExperience(container);
    });
  }

  function renderCmsEducation(container) {
    const idx = editingIndex.pendidikan;
    const item = idx >= 0 && state.pendidikan[idx] ? state.pendidikan[idx] : null;

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Daftar Pendidikan (${state.pendidikan.length})</h3>
            <button type="button" class="btn btn-outline btn-xs" id="cms-edu-new">+ Baru</button>
          </div>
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
          <div class="cms-box-head">
            <h3>${item ? "Edit Pendidikan" : "Tambah Pendidikan"}</h3>
          </div>
          <form class="cms-form" id="cms-form-edu">
            <div class="form-field">
              <label for="edu-institusi">Sekolah / Universitas *</label>
              <input class="cms-input" id="edu-institusi" required value="${escapeHtml(item?.institusi || "")}">
            </div>
            <div class="form-field">
              <label for="edu-ket">Jurusan / Keterangan *</label>
              <input class="cms-input" id="edu-ket" required value="${escapeHtml(item?.keterangan || "")}" placeholder="S1 Teknik Informatika | IPK 3.00">
            </div>
            <div class="form-field">
              <label for="edu-periode">Periode *</label>
              <input class="cms-input" id="edu-periode" required value="${escapeHtml(item?.periode || "")}" placeholder="2023 – 2027">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">${item ? "Simpan Perubahan" : "+ Tambah Pendidikan"}</button>
              ${item ? `<button type="button" class="btn btn-outline btn-sm" id="cms-edu-cancel">Batal</button>` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector("#cms-edu-new")?.addEventListener("click", () => {
      editingIndex.pendidikan = -1;
      renderCmsEducation(container);
    });
    container.querySelector("#cms-edu-cancel")?.addEventListener("click", () => {
      editingIndex.pendidikan = -1;
      renderCmsEducation(container);
    });
    container.querySelectorAll("[data-edit-edu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingIndex.pendidikan = Number(btn.getAttribute("data-edit-edu"));
        renderCmsEducation(container);
      });
    });
    container.querySelectorAll("[data-del-edu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pendidikan.splice(Number(btn.getAttribute("data-del-edu")), 1);
        editingIndex.pendidikan = -1;
        persistState("Pendidikan dihapus.");
        renderCmsEducation(container);
      });
    });
    container.querySelector("#cms-form-edu")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        institusi: container.querySelector("#edu-institusi").value.trim(),
        keterangan: container.querySelector("#edu-ket").value.trim(),
        periode: container.querySelector("#edu-periode").value.trim()
      };
      if (idx >= 0) state.pendidikan[idx] = payload;
      else state.pendidikan.unshift(payload);
      editingIndex.pendidikan = -1;
      persistState(idx >= 0 ? "Pendidikan diperbarui." : "Pendidikan ditambahkan.");
      renderCmsEducation(container);
    });
  }

  function renderCmsSkills(container) {
    const groups = [
      { key: "teknis", label: "Keahlian Teknis" },
      { key: "operasional", label: "Keahlian Operasional" },
      { key: "softSkill", label: "Soft Skill" }
    ];

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Daftar Keahlian (Klik untuk hapus)</h3>
          </div>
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
          <div class="cms-box-head">
            <h3>Tambah Keahlian Baru</h3>
          </div>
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
              <label for="skill-name">Nama Keahlian (bisa banyak, pisah koma) *</label>
              <input class="cms-input" id="skill-name" required placeholder="Contoh: Laravel, Tailwind CSS, Git">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">+ Tambah Keahlian</button>
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-skill-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-skill-group");
        const idx = Number(btn.getAttribute("data-skill-idx"));
        state.keahlian[key].splice(idx, 1);
        persistState("Keahlian dihapus.");
        renderCmsSkills(container);
      });
    });

    container.querySelector("#cms-form-skill")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const key = container.querySelector("#skill-group").value;
      const items = container.querySelector("#skill-name").value.split(",").map((s) => s.trim()).filter(Boolean);
      items.forEach((item) => {
        if (!state.keahlian[key].includes(item)) {
          state.keahlian[key].push(item);
        }
      });
      persistState("Keahlian ditambahkan.");
      renderCmsSkills(container);
    });
  }

  function renderCmsProfile(container) {
    const p = state.profil || {};
    let uploadedPhoto = p.foto && p.foto.startsWith("data:") ? p.foto : "";

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Edit Profil Utama</h3>
          </div>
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
                <label for="prof-status">Teks Status Pill</label>
                <input class="cms-input" id="prof-status" value="${escapeHtml(p.status || "")}" placeholder="Terbuka untuk peluang • Pamulang">
              </div>
            </div>
            <div class="form-field">
              <label for="prof-desc">Ringkasan Profil</label>
              <textarea class="cms-textarea" id="prof-desc" rows="4">${escapeHtml(p.deskripsi || "")}</textarea>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label for="prof-foto-upload">Ganti Foto (kompres otomatis)</label>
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
          <div class="cms-box-head">
            <h3>Daftar Kontak (${state.kontak.length})</h3>
          </div>
          <div class="cms-list" style="margin-bottom:1rem;">
            ${state.kontak
              .map(
                (c, i) => `
                  <div class="cms-item">
                    <div class="cms-item-info">
                      <strong>${escapeHtml(c.label || "-")}</strong>
                      <span>${escapeHtml(c.url || "Teks saja (tanpa link)")}</span>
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
              <input class="cms-input" id="cont-label" required placeholder="Contoh: GitHub: @raihan">
            </div>
            <div class="form-field">
              <label for="cont-url">URL / Link (kosongkan jika hanya info teks)</label>
              <input class="cms-input" id="cont-url" placeholder="https://github.com/username atau mailto:...">
            </div>
            <div class="cms-form-actions">
              <button type="submit" class="btn btn-primary btn-sm">+ Tambah Kontak</button>
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector("#prof-foto-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      uploadedPhoto = await compressImageFile(file, 640, 0.82);
      showToast("Foto profil dikompres dan siap disimpan.");
    });

    container.querySelector("#cms-form-profil")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.profil = {
        ...state.profil,
        nama: container.querySelector("#prof-nama").value.trim(),
        brand: container.querySelector("#prof-brand").value.trim(),
        peran: container.querySelector("#prof-peran").value.trim(),
        status: container.querySelector("#prof-status").value.trim(),
        deskripsi: container.querySelector("#prof-desc").value.trim(),
        foto: uploadedPhoto || (p.foto && !p.foto.startsWith("data:") ? p.foto : "assets/img/foto.jpg"),
        cv: container.querySelector("#prof-cv").value.trim()
      };
      persistState("Profil berhasil disimpan.");
    });

    container.querySelectorAll("[data-del-contact]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.kontak.splice(Number(btn.getAttribute("data-del-contact")), 1);
        persistState("Kontak dihapus.");
        renderCmsProfile(container);
      });
    });

    container.querySelector("#cms-form-contact")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.kontak.push({
        label: container.querySelector("#cont-label").value.trim(),
        url: container.querySelector("#cont-url").value.trim()
      });
      persistState("Kontak ditambahkan.");
      renderCmsProfile(container);
    });
  }

  function buildDataJsContent() {
    return `// Data portofolio statis (semua path relatif agar berjalan di GitHub Pages & saat index.html dibuka langsung)\n\nconst PORTFOLIO_DATA = ${JSON.stringify(state, null, 2)};\n`;
  }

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

  function renderCmsPublish(container) {
    let isHiddenNav = false;
    try {
      isHiddenNav = localStorage.getItem(CMS_HIDE_KEY) === "1";
    } catch (_) {}

    container.innerHTML = `
      <div class="cms-split">
        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Publish ke GitHub Pages (js/data.js)</h3>
          </div>
          <p class="cms-help" style="margin-bottom:0.9rem;">
            Perubahan di CMS langsung tersimpan otomatis di browser Anda. Supaya pengunjung lain di GitHub Pages juga melihat data terbaru, simpan hasilnya ke file <code>js/data.js</code>.
          </p>
          <div class="publish-actions">
            <button type="button" class="btn btn-primary btn-sm" id="cms-save-datajs">Simpan ke js/data.js</button>
            <button type="button" class="btn btn-outline btn-sm" id="cms-download-datajs">Download data.js</button>
          </div>
        </div>

        <div class="cms-box">
          <div class="cms-box-head">
            <h3>Backup, Restore &amp; Pengaturan</h3>
          </div>
          <div class="publish-actions" style="margin-bottom:0.9rem;">
            <button type="button" class="btn btn-outline btn-sm" id="cms-export-json">Export JSON</button>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              Import JSON
              <input type="file" id="cms-import-json" accept="application/json" hidden>
            </label>
            <button type="button" class="btn btn-danger btn-sm" id="cms-reset-default">Reset ke data.js bawaan</button>
          </div>

          <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="cms-toggle-hide-nav" ${isHiddenNav ? "checked" : ""}>
            Sembunyikan tombol "Kelola CMS" di navbar (tetap bisa dibuka lewat link footer atau <code>#cms</code>)
          </label>
        </div>
      </div>
    `;

    container.querySelector("#cms-save-datajs")?.addEventListener("click", async () => {
      const content = buildDataJsContent();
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
      showToast("data.js didownload — timpa ke folder js/data.js.");
    });

    container.querySelector("#cms-download-datajs")?.addEventListener("click", () => {
      downloadTextFile("data.js", buildDataJsContent(), "text/javascript;charset=utf-8");
      showToast("File data.js didownload.");
    });

    container.querySelector("#cms-export-json")?.addEventListener("click", () => {
      downloadTextFile("portofolio-backup.json", JSON.stringify(state, null, 2), "application/json;charset=utf-8");
      showToast("Backup JSON didownload.");
    });

    container.querySelector("#cms-import-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = normalizeData(parsed);
          persistState("Backup JSON berhasil dimuat.");
          renderCmsPublish(container);
        } catch (_) {
          showToast("File JSON tidak valid.");
        }
      };
      reader.readAsText(file);
    });

    container.querySelector("#cms-reset-default")?.addEventListener("click", () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      state = normalizeData(baseData);
      renderAll();
      updateSyncStatus();
      showToast("Data dikembalikan sesuai js/data.js bawaan.");
    });

    container.querySelector("#cms-toggle-hide-nav")?.addEventListener("change", (e) => {
      try {
        localStorage.setItem(CMS_HIDE_KEY, e.target.checked ? "1" : "0");
      } catch (_) {}
      applyCmsButtonVisibility();
    });
  }

  function bindDynamicCmsTriggers(root) {
    root.querySelectorAll("[data-open-cms-tab]").forEach((btn) => {
      if (!isLocalEditor) {
        btn.hidden = true;
        return;
      }
      btn.addEventListener("click", () => {
        openCms(btn.getAttribute("data-open-cms-tab") || "proyek");
      });
    });
  }

  // =========================================================
  // 7. MODAL & INTERAKSI GLOBAL
  // =========================================================
  function openModal(modal) {
    modal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeAllModals() {
    document.querySelectorAll(".modal-backdrop").forEach((modal) => {
      modal.hidden = true;
    });
    document.body.classList.remove("modal-open");
  }

  function setupInteractions() {
    const navToggle = document.getElementById("nav-toggle");
    const navMenu = document.getElementById("nav-menu");
    const moreBtn = document.getElementById("btn-sertifikat-more");
    const themeBtn = document.getElementById("theme-toggle");

    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
      });
    }

    if (navToggle && navMenu) {
      navToggle.addEventListener("click", () => {
        const isOpen = navMenu.classList.toggle("is-open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
      });

      navMenu.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", () => {
          navMenu.classList.remove("is-open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        showAllCerts = !showAllCerts;
        renderCertificates();
      });
    }

    document.getElementById("btn-open-cms")?.addEventListener("click", () => openCms("proyek"));
    document.getElementById("footer-open-cms")?.addEventListener("click", () => openCms("proyek"));

    document.querySelectorAll(".cms-inline-trigger").forEach((btn) => {
      btn.addEventListener("click", () => {
        openCms(btn.getAttribute("data-cms-tab") || "proyek");
      });
    });

    document.querySelectorAll("#cms-tabs .cms-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        activeCmsTab = tabBtn.getAttribute("data-tab") || "proyek";
        editingIndex = { proyek: -1, sertifikat: -1, pengalaman: -1, pendidikan: -1 };
        draftProjectScreenshots = [];
        renderCmsTabs();
        renderCmsTabContent();
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", closeAllModals);
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) closeAllModals();
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAllModals();
        if (navMenu && navToggle && navMenu.classList.contains("is-open")) {
          navMenu.classList.remove("is-open");
          navToggle.setAttribute("aria-expanded", "false");
        }
      }
    });

    const hash = window.location.hash.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (isLocalEditor && (hash === "#cms" || hash === "#admin" || params.has("cms") || params.has("admin"))) {
      openCms("proyek");
    }
  }

  initTheme();
  applyCmsButtonVisibility();
  renderAll();
  setupInteractions();
});
