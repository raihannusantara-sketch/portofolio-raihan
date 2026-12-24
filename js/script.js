document.addEventListener("DOMContentLoaded", () => {
  const {
    DRAFT_KEY,
    cloneData,
    normalizeData,
    escapeHtml,
    isNonEmptyString,
    isPdfFile,
    initTheme
  } = PORTFOLIO_SHARED;

  const MAX_INITIAL_CERTS = 6;
  const params = new URLSearchParams(window.location.search);
  const isPreviewDraft = params.get("preview") === "draft";

  const baseData = typeof PORTFOLIO_DATA !== "undefined" ? cloneData(PORTFOLIO_DATA) : PORTFOLIO_SHARED.getEmptyData();
  const state = loadPublicData();

  let activeCertCategory = "Semua";
  let showAllCerts = false;

  function loadPublicData() {
    if (isPreviewDraft) {
      try {
        const draft = localStorage.getItem(DRAFT_KEY);
        if (draft) return normalizeData(JSON.parse(draft));
      } catch (_) {}
    }
    return normalizeData(baseData);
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
    if (roleEl) roleEl.textContent = profil.peran || "S1 Teknik Informatika";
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
      container.innerHTML = `<div class="empty-state"><p>Belum ada data pengalaman.</p></div>`;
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
      container.innerHTML = `<div class="empty-state"><p>Belum ada proyek yang ditampilkan.</p></div>`;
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
      listEl.innerHTML = `<div class="empty-state"><p>Belum ada sertifikat.</p></div>`;
      if (moreWrap) moreWrap.hidden = true;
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
      container.innerHTML = `<span class="tag">Kontak belum tersedia</span>`;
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

  // 6. Modal & Navigasi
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
  }

  initTheme();
  renderProfile();
  renderExperience();
  renderEducationAndSkills();
  renderProjects();
  renderCertificates();
  renderContacts();
  setupInteractions();
});
