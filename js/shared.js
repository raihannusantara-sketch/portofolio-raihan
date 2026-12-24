// Utilitas bersama untuk halaman publik (index.html) dan Admin Dashboard (admin.html)

const PORTFOLIO_SHARED = (() => {
  const THEME_KEY = "raihan_portfolio_theme";
  const DRAFT_KEY = "raihan_portfolio_cms_v1";

  function getEmptyData() {
    return {
      profil: {
        brand: "Raihan Nusantara",
        nama: "Raihan Nusantara",
        peran: "S1 Teknik Informatika",
        domisili: "Pamulang, Tangerang Selatan",
        status: "",
        deskripsi: "",
        foto: "assets/img/foto.jpg",
        cv: "assets/cv/cv.html"
      },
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
    return (
      String(text || "item")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "item"
    );
  }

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

  function initTheme(toggleBtnId = "theme-toggle") {
    let saved = "dark";
    try {
      saved = localStorage.getItem(THEME_KEY) || "dark";
    } catch (_) {}
    applyTheme(saved);

    const btn = document.getElementById(toggleBtnId);
    if (btn) {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
      });
    }
  }

  function buildDataJsContent(data) {
    return `// Data portofolio statis (semua path relatif agar berjalan di GitHub Pages & saat index.html dibuka langsung)\n\nconst PORTFOLIO_DATA = ${JSON.stringify(data, null, 2)};\n`;
  }

  function parseDataJsContent(jsText) {
    const match = String(jsText || "").match(/const\s+PORTFOLIO_DATA\s*=\s*(\{[\s\S]*\})\s*;?/);
    if (!match) {
      throw new Error("Format PORTFOLIO_DATA di js/data.js tidak dikenali.");
    }
    return normalizeData(JSON.parse(match[1]));
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file."));
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const commaIdx = dataUrl.indexOf(",");
        resolve({
          dataUrl,
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "",
          mime: file.type || "application/octet-stream"
        });
      };
      reader.readAsDataURL(file);
    });
  }

  function compressImageFile(file, maxWidth = 1280, quality = 0.82, preferJpeg = false) {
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
            const raw = String(reader.result || "");
            resolve({
              dataUrl: raw,
              base64: raw.split(",")[1] || "",
              ext: "jpg",
              mime: file.type || "image/jpeg"
            });
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          let dataUrl = preferJpeg ? canvas.toDataURL("image/jpeg", quality) : canvas.toDataURL("image/webp", quality);
          let ext = "webp";
          let mime = "image/webp";
          if (preferJpeg || !dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", quality);
            ext = "jpg";
            mime = "image/jpeg";
          }
          resolve({
            dataUrl,
            base64: dataUrl.split(",")[1] || "",
            ext,
            mime
          });
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  return {
    THEME_KEY,
    DRAFT_KEY,
    getEmptyData,
    cloneData,
    normalizeData,
    escapeHtml,
    isNonEmptyString,
    isPdfFile,
    slugify,
    applyTheme,
    initTheme,
    buildDataJsContent,
    parseDataJsContent,
    readFileAsBase64,
    compressImageFile
  };
})();
