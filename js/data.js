// Data portofolio statis (semua path relatif agar berjalan di GitHub Pages & saat index.html dibuka langsung)

const PORTFOLIO_DATA = {
  profil: {
    brand: "Raihan Nusantara",
    nama: "Raihan Nusantara",
    peran: "S1 Teknik Informatika",
    domisili: "Pamulang, Tangerang Selatan",
    deskripsi:
      "Saya adalah individu yang memiliki ketertarikan pada teknologi, pengembangan digital, dan pemecahan masalah. Dengan latar belakang pendidikan S1 Teknik Informatika, saya terbiasa mengembangkan ide menjadi solusi yang praktis dan fungsional.\n\n" +
      "Saya memiliki pengalaman dalam mengerjakan proyek pengembangan aplikasi berbasis web serta memahami proses kerja dan pengelolaan operasional. Saya senang mempelajari hal baru, terbuka terhadap tantangan, dan selalu berusaha memberikan hasil terbaik dalam setiap pekerjaan.\n\n" +
      "Bagi saya, setiap pengalaman merupakan kesempatan untuk berkembang, meningkatkan kemampuan, dan menciptakan sesuatu yang bermanfaat.",
    foto: "assets/img/foto.jpg",
    cv: "assets/cv/cv.html"
  },

  kontak: [
    { label: "Email: raihannusantara@gmail.com", url: "mailto:raihannusantara@gmail.com" },
    { label: "Telepon: 085693088633", url: "tel:085693088633" },
    { label: "Domisili: Pamulang, Tangerang Selatan", url: "" }
  ],

  pengalaman: [
    {
      posisi: "Web Developer",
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
      periode: "2022 – 2027"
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
      "Python",
      "C++",
      "Laravel",
      "Django",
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
    {
      id: "ute-journey",
      judul: "UTE Journey — Trading Journal Platform",
      deskripsiSingkat:
        "Aplikasi web trading journal multi-user untuk mencatat transaksi, menganalisis performa, mengelola target bulanan, dan menghitung ukuran lot.",
      deskripsi:
        "UTE Journey membantu trader mengevaluasi aktivitas trading melalui pencatatan detail setiap transaksi, analitik performa dan kalender trading. Aplikasi ini juga menyediakan kalkulator risiko, target bulanan, serta ekspor laporan.",
      peran: "Pengembang aplikasi web",
      fiturUtama: [
        "Pencatatan transaksi beserta strategi, emosi, evaluasi, dan screenshot chart.",
        "Dashboard analitik dengan win rate, profit factor, equity curve, dan ringkasan performa.",
        "Kalender trading, kalkulator ukuran lot dan risiko, serta target bulanan.",
        "Ekspor catatan transaksi ke CSV dan laporan ke PDF."
      ],
      teknologi: ["PHP", "JavaScript", "FullCalendar"],
      screenshots: ["https://utejourney.my-board.org/assets/img/dashboard-preview.png"],
      linkDemo: "https://utejourney.my-board.org/",
      linkGithub: ""
    }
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
