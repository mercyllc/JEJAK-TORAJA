/**
 * Materi edukasi budaya Rumah Adat Tongkonan untuk Scene 2D Penjelasan Foto.
 * Dipetakan 1-ke-1 dengan 7 tugas foto pada PHOTO_QUEST_TASKS.
 */

export interface TongkonanKnowledgeTerm {
  term: string;
  meaning: string;
}

export interface TongkonanKnowledgeEntry {
  taskId: string;
  photoNumber: number;
  title: string;
  subtitle: string;
  sectionLabel: string;
  requestorName: string;
  primaryText: string;
  additionalNote: string;
  terms: TongkonanKnowledgeTerm[];
}

export const TONGKONAN_KNOWLEDGE_BY_TASK_ID: Record<string, TongkonanKnowledgeEntry> = {
  foto_1_tampak_depan: {
    taskId: 'foto_1_tampak_depan',
    photoNumber: 1,
    title: 'Tampak Depan Keseluruhan',
    subtitle: 'Orientasi Menghadap Utara & Bentuk Umum',
    sectionLabel: 'Arsitektur',
    requestorName: 'Iksan',
    primaryText:
      'Rumah adat Tongkonan selalu dibangun dengan orientasi menghadap ke arah utara atau Ulunna Lino (kepala dunia) sebagai bentuk penghormatan kepada Puang Matua yang diyakini bersemayam di utara agar seluruh penghuninya senantiasa memperoleh berkah (Aziawati et al., 2024). Secara visual, bangunan rumah panggung ini memiliki siluet geometris yang seimbang dan terbagi atas tiga struktur utama, yaitu bagian kaki bertiang kayu (Sulluk Banua), bagian badan yang memuat ruang-ruang berjajar (Kale Banua), serta bagian atap bambu yang dominan (Rattiang Banua) (Aldana & Sunarmi, 2021).',
    additionalNote:
      'Mengambil foto dari jarak jauh di halaman memperlihatkan skala monumental longa (bagian atap yang menjorok tinggi ke depan) yang ditopang tiang tulak somba. Selain bermakna kosmologis, orientasi membujur utara–selatan juga berfungsi secara mikroklimat untuk meminimalkan paparan panas matahari langsung dari timur dan barat pada fasad utama rumah.',
    terms: [
      { term: 'Ulunna Lino', meaning: 'Orientasi ke utara (kepala dunia) sebagai penghormatan kepada Puang Matua' },
      { term: 'Tiga Struktur Utama', meaning: 'Sulluk Banua (kaki), Kale Banua (badan), dan Rattiang Banua (atap)' },
    ],
  },

  foto_2_alang: {
    taskId: 'foto_2_alang',
    photoNumber: 3,
    title: 'Alang / Lumbung Padi',
    subtitle: 'Hubungan Rumah dan Lumbung & Kecukupan Pangan',
    sectionLabel: 'Fungsi & Konstruksi',
    requestorName: 'Alip',
    primaryText:
      'Dalam tata ruang permukiman Toraja, Alang (lumbung padi) selalu berdiri sejajar di sisi utara dan menghadap ke selatan sehingga saling berhadapan langsung dengan Tongkonan, melambangkan hubungan pasangan suami-istri yang tak terpisahkan dalam menjaga kehidupan keluarga (Ramma et al., 2024; Rio et al., 2025). Selain berfungsi menyimpan hasil panen padi sebagai simbol kecukupan pangan dan kemakmuran, Alang juga berperan sebagai ruang sosial untuk menerima tamu serta menyelesaikan persoalan keluarga secara jujur karena padi diyakini memiliki roh dalam kepercayaan Aluk Todolo (Rombe et al., 2022).',
    additionalNote:
      'Secara teknis, tiang penyangga Alang umumnya dibuat dari batang pohon palem (banga) yang bulat dan berpermukaan licin agar hama seperti tikus tidak dapat memanjat masuk ke ruang penyimpanan padi. Jumlah Alang yang berjajar di depan sebuah Tongkonan juga kerap mencerminkan luas lahan sawah serta tingkat kemakmuran rumpun keluarga pemiliknya.',
    terms: [
      { term: 'Alang', meaning: 'Lumbung padi di sisi utara yang berhadapan langsung dengan Tongkonan' },
      { term: 'Tiang Banga', meaning: 'Batang pohon palem licin untuk mencegah hama memanjat ke ruang padi' },
    ],
  },

  foto_3_atap: {
    taskId: 'foto_3_atap',
    photoNumber: 2,
    title: 'Atap Melengkung',
    subtitle: 'Atap Seperti Perahu & Simbol Leluhur',
    sectionLabel: 'Arsitektur',
    requestorName: 'Iksan',
    primaryText:
      "Bagian atap Tongkonan (Rattiang Banua) yang tersusun dari bilah bambu tumpang tindih dan melengkung menjulang di kedua ujungnya dimaknai sebagai abstraksi bentuk perahu yang digunakan leluhur suku Toraja saat berlayar menyusuri Sungai Sa'dan (Aldana & Sunarmi, 2021; Rio et al., 2025). Lengkungan menyerupai lunas perahu ini juga berkaitan dengan keyakinan bahwa roh orang yang telah wafat akan berlayar menuju alam roh (Puya), sementara sebagian masyarakat turut menafsirkannya sebagai simbol tanduk kerbau yang melambangkan harta benda (Aldana & Sunarmi, 2021).",
    additionalNote:
      'Pemotretan dari sudut rendah (mendongak) menonjolkan lengkungan atap yang seolah menunjuk ke langit, memperkuat kesan sakral antara manusia dan Sang Pencipta. Dalam kajian arsitektur tradisional Nusantara, tipologi atap pelana melengkung ini memiliki kekerabatan budaya dengan rumah adat lain seperti Rumah Gadang dan Rumah Bolon yang sama-sama berakar dari tradisi maritim Austronesia.',
    terms: [
      { term: 'Rattiang Banua', meaning: 'Atap bilah bambu melengkung menyerupai perahu leluhur' },
      { term: 'Puya', meaning: 'Alam roh tempat tujuan perjalanan arwah dalam keyakinan Toraja' },
    ],
  },

  foto_4_tanduk: {
    taskId: 'foto_4_tanduk',
    photoNumber: 6,
    title: 'Tanduk Kerbau di Tiang Depan',
    subtitle: "Status Keluarga & Upacara Rambu Solo'",
    sectionLabel: 'Dokumentasi',
    requestorName: 'Ilmi',
    primaryText:
      "Deretan tanduk kerbau yang dipasang bertumpuk secara vertikal pada tiang depan (tulak somba) Tongkonan berasal dari kerbau yang dikorbankan dalam rangkaian upacara adat, khususnya upacara pemakaman Rambu Solo' (Aldana & Sunarmi, 2021; Aziawati et al., 2024). Semakin banyak tanduk kerbau yang terpasang, semakin tinggi pula kemampuan ekonomi dan hierarki sosial keluarga pemilik rumah, sekaligus menjadi catatan visual atas jumlah ritual adat penghormatan leluhur yang telah diselenggarakan (Aldana & Sunarmi, 2021; Ashari et al., 2025).",
    additionalNote:
      'Dalam tradisi Toraja, tidak semua kerbau bernilai setara; jenis tertentu seperti Tedong Bonga (kerbau belang) memiliki nilai sosial dan prestise yang jauh lebih tinggi dibandingkan kerbau hitam biasa. Rentang tanduk yang lebar dan tersusun rapi hingga ke atas tiang juga dipandang sebagai wujud bakti serta penghormatan terbesar anak-cucu kepada orang tua atau leluhur yang telah berpulang.',
    terms: [
      { term: 'Tulak Somba', meaning: 'Tiang utama bagian depan tempat deretan tanduk kerbau disusun vertikal' },
      { term: 'Tedong Bonga', meaning: "Kerbau belang bernilai prestise tinggi dalam upacara Rambu Solo'" },
    ],
  },

  foto_5_ukiran: {
    taskId: 'foto_5_ukiran',
    photoNumber: 5,
    title: 'Ukiran Dinding Depan',
    subtitle: "Motif Pa'tedong, Pa'barre Allo, Pa'manuk Londong & Empat Warna",
    sectionLabel: 'Simbol & Makna',
    requestorName: 'Zahra',
    primaryText:
      "Dinding depan Tongkonan dihiasi ragam ukiran tradisional (passura') yang sarat filosofi, meliputi Pa'tedong (kepala kerbau) sebagai simbol kesejahteraan dan kemakmuran, Pa'barre allo (matahari bersinar) sebagai lambang sumber kehidupan dan persatuan, serta Pa'manuk londong (ayam jantan) yang diletakkan di atas Pa'barre allo sebagai lambang kepemimpinan bijaksana dan kepatuhan pada hukum adat (Aldana & Sunarmi, 2021; Aziawati et al., 2024). Motif-motif pahatan tersebut diwarnai menggunakan empat warna khas Toraja, yakni merah, putih, hitam, dan kuning, yang masing-masing mengandung makna adat mendalam (Rio et al., 2025).",
    additionalNote:
      'Secara tradisional menggunakan pigmen alami dari tanah liat, batu, dan arang, empat warna utama ukiran Toraja memiliki makna khusus: hitam melambangkan kematian dan kedukaan, merah melambangkan darah serta kehidupan manusia, kuning melambangkan anugerah dan kekuasaan Sang Pencipta (Puang Matua), sedangkan putih melambangkan tulang, kesucian, dan ketulusan hati.',
    terms: [
      { term: "Passura'", meaning: "Ukiran filosofis seperti Pa'tedong, Pa'barre allo, dan Pa'manuk londong" },
      { term: 'Empat Warna Adat', meaning: 'Hitam (kedukaan), Merah (kehidupan), Kuning (anugerah), Putih (kesucian)' },
    ],
  },

  foto_6_kolong: {
    taskId: 'foto_6_kolong',
    photoNumber: 4,
    title: 'Tiang dan Kolong Rumah',
    subtitle: 'Konstruksi Tanpa Paku & Tiga Lapisan Semesta',
    sectionLabel: 'Fungsi & Konstruksi',
    requestorName: 'Alip',
    primaryText:
      'Konstruksi bagian kolong dan badan Tongkonan memanfaatkan teknik sambungan kayu saling mengunci menggunakan pasak dan lubang (pin and hole atau tumpang sari) tanpa paku besi, yang tidak hanya melambangkan persatuan tetapi juga memberikan fleksibilitas struktural agar bangunan tahan terhadap gempa bumi (Dendo et al., t.t.; Rio et al., 2025). Berdasarkan kosmologi Aluk Todolo, susunan vertikal Tongkonan merepresentasikan tiga lapisan alam semesta (mikrokosmos), yaitu kolong rumah (Sulluk Banua) sebagai Dunia Bawah yang disangga Pong Tulak Padang, badan rumah (Kale Banua) sebagai Dunia Tengah tempat manusia hidup, dan atap (Rattiang Banua) sebagai Dunia Atas tempat bersemayamnya Puang Matua (Aldana & Sunarmi, 2021).',
    additionalNote:
      'Keunggulan praktis lain dari sistem sambungan tanpa paku ini adalah kemudahan proses bongkar-pasang (knock-down) ketika komponen kayu yang lapuk perlu diganti atau saat rumah harus direnovasi tanpa merusak struktur utama. Mengamati dari posisi rendah di kolong rumah juga memperlihatkan secara langsung cara balok horizontal (roroan) dan batu umpak mendistribusikan beban berat bangunan secara merata tanpa menanam tiang ke dalam tanah yang lembap.',
    terms: [
      { term: 'Pasak & Lubang', meaning: 'Sambungan kayu tumpang sari tanpa paku yang fleksibel dan tahan gempa' },
      { term: 'Roroan & Batu Umpak', meaning: 'Balok horizontal dan alas batu untuk distribusi beban dan cegah lembap' },
    ],
  },

  foto_7_guide: {
    taskId: 'foto_7_guide',
    photoNumber: 7,
    title: 'Foto Bersama Kak Yosua',
    subtitle: 'Penutup & Kesan Perjalanan',
    sectionLabel: 'Dokumentasi',
    requestorName: 'Ilmi',
    primaryText:
      'Pengalaman mengenal Tongkonan secara langsung maupun melalui media edukasi interaktif terbukti mampu menumbuhkan keterlibatan emosional, rasa bangga, serta apresiasi yang lebih mendalam terhadap pelestarian warisan budaya lokal (Dendo et al., t.t.; Putra & Huda, 2026). Pemahaman menyeluruh atas sejarah dan nilai simbolis Tongkonan menjadi fondasi penting agar generasi muda tetap terhubung dengan identitas budayanya di tengah arus modernisasi (Aziawati et al., 2024).',
    additionalNote:
      'Kehadiran sosok pemandu seperti Kak Yosua dalam sesi foto penutup di depan Tongkonan menghidupkan pengalaman perjalanan budaya ini. Momen penutup ini menjadi ruang refleksi personal untuk mengabadikan kesan perjalanan sekaligus menegaskan bahwa warisan budaya terus lestari melalui interaksi hangat antarmanusia, bukan semata-mata melalui bangunan fisiknya.',
    terms: [
      { term: 'Apresiasi Budaya', meaning: 'Pemahaman nilai sejarah dan simbolis Tongkonan bagi generasi muda' },
      { term: 'Kenangan Toraja', meaning: 'Momen penutup perjalanan bersama Kak Yosua di halaman Tongkonan' },
    ],
  },
};
