// Data portofolio statis (semua path relatif agar berjalan di GitHub Pages & saat index.html dibuka langsung)

const PORTFOLIO_DATA = {
  profil: {
    brand: "Raihan Nusantara",
    nama: "Raihan Nusantara",
    peran: "Undergraduate Teknik Informatika",
    domisili: "Pamulang, Tangerang Selatan",
    deskripsi:
      "Mahasiswa Teknik Informatika Universitas Pamulang dengan pengalaman di bidang gudang, logistik, pengelolaan stok, dan pengumpulan data lapangan. Terbiasa memeriksa jumlah, kualitas, dan kondisi barang sesuai prosedur serta memenuhi tenggat waktu. Memiliki bekal pengembangan aplikasi internal berbasis web (PHP, MySQL, Bootstrap) yang membantu pengolahan data operasional. Teliti, cepat belajar, dan nyaman bekerja dalam tim.",
    foto: "assets/img/foto.jpg",
    cv: "assets/cv/cv.pdf"
  },

  kontak: [
    { label: "Email: raihannusantara@gmail.com", url: "mailto:raihannusantara@gmail.com" },
    { label: "Telepon: 085693088633", url: "tel:085693088633" },
    { label: "Domisili: Pamulang, Tangerang Selatan", url: "" }
  ],

  pengalaman: [
    {
      posisi: "Web Developer Intern",
      instansi: "PT Meraki Cipta Rasa",
      periode: "Maret 2026 – September 2026",
      poin: [
        "Membantu pengembangan dan pemeliharaan aplikasi berbasis web untuk mendukung kebutuhan operasional internal perusahaan.",
        "Membuat dan mengelola fitur aplikasi menggunakan PHP, MySQL, HTML, CSS, dan Bootstrap.",
        "Melakukan pengelolaan database, termasuk penyimpanan, penginputan, serta pengolahan data melalui MySQL.",
        "Membantu merancang tampilan antarmuka aplikasi agar mudah digunakan oleh pengguna.",
        "Melakukan pengujian fitur serta membantu memperbaiki kendala atau bug pada aplikasi.",
        "Berkoordinasi dengan pihak terkait untuk menyesuaikan pengembangan aplikasi dengan kebutuhan operasional perusahaan."
      ]
    },
    {
      posisi: "Staff Gudang & Packing",
      instansi: "PT Meraki Cipta Rasa",
      periode: "Agustus 2024 – Desember 2025",
      poin: [
        "Membantu proses operasional gudang, termasuk penyiapan pesanan dan pengelolaan barang sebelum pengiriman.",
        "Melakukan pengecekan jumlah, kualitas, dan kondisi barang untuk memastikan kesesuaian dengan pesanan.",
        "Membantu proses packing, penataan barang, serta memastikan produk siap dikirim sesuai standar operasional perusahaan.",
        "Berkoordinasi dengan tim operasional untuk mendukung kelancaran proses produksi dan pengiriman barang."
      ]
    },
    {
      posisi: "Surveyor",
      instansi: "Lembaga Survei Indonesia",
      periode: "April 2023 – September 2023",
      poin: [
        "Mengumpulkan data lapangan melalui wawancara dengan kuesioner, memastikan data akurat, lengkap, dan sesuai prosedur survei.",
        "Menyusun dan menyerahkan hasil survei sesuai target dan tenggat waktu yang ditetapkan."
      ]
    },
    {
      posisi: "Event Crew – Persiapan Logistik",
      instansi: "Bank Indonesia",
      periode: "Juni 2022 – Desember 2022",
      poin: [
        "Membantu persiapan dan distribusi kebutuhan logistik sebelum acara berlangsung.",
        "Memastikan perlengkapan acara tersedia, tertata, dan siap digunakan sesuai jadwal, serta berkoordinasi dengan tim untuk kelancaran acara."
      ]
    }
  ],

  pendidikan: [
    {
      institusi: "Universitas Pamulang",
      keterangan: "S1 Teknik Informatika | IPK 3.00",
      periode: "2022 – Sekarang"
    },
    {
      institusi: "MAN 11 Jakarta",
      keterangan: "Pendidikan Menengah Atas",
      periode: "2019 – 2022"
    }
  ],

  keahlian: {
    teknis: [
      "PHP",
      "MySQL",
      "HTML",
      "CSS",
      "JavaScript",
      "Bootstrap",
      "Pengelolaan Database",
      "Pengembangan Aplikasi Web",
      "Microsoft Office"
    ],
    operasional: [
      "Pengelolaan Stok & Logistik Barang",
      "Penyiapan Pesanan & Packing",
      "Penataan Barang Gudang",
      "Pengecekan Kualitas & Jumlah Barang",
      "Administrasi Dasar",
      "Pengumpulan & Pengolahan Data"
    ],
    softSkill: [
      "Koordinasi Tim",
      "Kerja Sama Tim",
      "Teliti",
      "Disiplin",
      "Bertanggung Jawab",
      "Memenuhi Tenggat Waktu",
      "Cepat Belajar & Adaptif"
    ]
  },

  proyek: [
    // Belum ada data proyek di assets/proyek/. Tambahkan info.txt & screenshot di assets/proyek/<nama-proyek>/ lalu daftarkan di sini.
  ],

  sertifikat: [
    {
      nama: "Seminar dan Diseminasi: Transformasi Penelitian Cerdas melalui Integrasi Artificial Intelligence, Data Science dan IoT",
      penerbit: "Fakultas Ilmu Komputer Universitas Pamulang",
      tahun: 2026,
      tanggal: "2026-12-02",
      kategori: "AI, Data Science & IoT",
      file: "assets/sertifikat/sertifikat-seminar-ai-datascience-iot-desember-2026.pdf"
    },
    {
      nama: "Seminar Nasional: Ready for What's Next — \"Preparing Future Talent for the Artificial Intelligence Era\"",
      penerbit: "Program Studi Teknik Informatika S-1 Universitas Pamulang",
      tahun: 2026,
      tanggal: "2026-11-25",
      kategori: "Artificial Intelligence",
      file: "assets/sertifikat/sertifikat-future-talent-ai-era-november-2026.pdf"
    },
    {
      nama: "Seminar Nasional: Empowering 21st Century Digital Talents — \"Professional Discipline for Ethical Artificial Intelligence and Critical Thinking in Informatics\"",
      penerbit: "Program Studi Teknik Informatika S-1 Universitas Pamulang",
      tahun: 2026,
      tanggal: "2026-06-11",
      kategori: "Artificial Intelligence",
      file: "assets/sertifikat/sertifikat-ethical-ai-critical-thinking-juni-2026.pdf"
    },
    {
      nama: "Seminar: Beyond Technical Skills — \"Leadership, Creativity, and Digital Personal Branding in the Era of Artificial Intelligence\"",
      penerbit: "Program Studi Teknik Informatika S1 Universitas Pamulang",
      tahun: 2025,
      tanggal: "2025-12-18",
      kategori: "Leadership & Personal Branding",
      file: "assets/sertifikat/sertifikat-beyond-technical-skills-desember-2025.pdf"
    },
    {
      nama: "Seminar: Digital Entrepreneurship Innovation — \"Kreativitas Tanpa Batas sebagai Strategi Ampuh Nge-hitz di Era Digital\"",
      penerbit: "Program Studi Teknik Informatika Universitas Pamulang",
      tahun: 2024,
      tanggal: "2024-06-06",
      kategori: "Digital Entrepreneurship",
      file: "assets/sertifikat/sertifikat-digital-entrepreneurship-juni-2024.pdf"
    },
    {
      nama: "Seminar: The Implementation of Artificial Intelligence in System Engineering and Technology in Industrial Revolution 5.0",
      penerbit: "Program Studi Teknik Informatika Universitas Pamulang (SNISIS)",
      tahun: 2023,
      tanggal: "2023-10-19",
      kategori: "Artificial Intelligence",
      file: "assets/sertifikat/sertifikat-seminar-ai-snisis-2023.pdf"
    },
    {
      nama: "Seminar: The Power of Artificial Intelligence Systems for Brings Indonesia to the Industry 5.0",
      penerbit: "Program Studi Teknik Informatika Universitas Pamulang (SNISIS)",
      tahun: 2023,
      tanggal: "2023-03-16",
      kategori: "Artificial Intelligence",
      file: "assets/sertifikat/sertifikat-seminar-ai-industry-5-maret-2023.pdf"
    }
  ]
};
