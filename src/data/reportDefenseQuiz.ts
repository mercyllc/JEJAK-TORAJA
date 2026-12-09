import lecturerPortrait from '../assets/images/char_dosen_penguji_1795864028999.jpg';
import endingAPlusBg from '../assets/images/ending_grade_aplus_1795864030401.jpg';
import endingABg from '../assets/images/ending_grade_a_1795864031346.jpg';
import endingBBg from '../assets/images/ending_grade_b_1795864032985.jpg';
import endingCBg from '../assets/images/ending_grade_low_1795864034093.jpg';
import endingDBg from '../assets/images/story_bg_gerbang_1795699730610.jpg';

export type QuizOptionId = 'A' | 'B' | 'C';

export interface ReportDefenseOption {
  id: QuizOptionId;
  text: string;
}

export interface ReportDefenseQuestion {
  id: string;
  number: number;
  topic: string;
  question: string;
  options: ReportDefenseOption[];
  correctOptionId: QuizOptionId;
  explanation: string;
}

export type DefenseGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

export interface ReportDefenseEnding {
  grade: DefenseGrade;
  predicate: string;
  sceneTitle: string;
  sceneLocation: string;
  backdrop: string;
  backdropAlt: string;
  scrimClassName: string;
  gradeColorClassName: string;
  accentBorderClassName: string;
  lecturerHeadline: string;
  lecturerPraise: string;
  endingNarrative: string;
}

export const DEFENSE_STAGE_ASSETS = {
  roomBackdrop: '/assets/images/defense_classroom_bg.png',
  lecturerPortrait,
  lecturerName: 'Dr. Hendra',
  lecturerRole: 'Dosen Penguji Arsitektur & Budaya Nusantara',
} as const;

export const REPORT_DEFENSE_QUESTIONS: ReportDefenseQuestion[] = [
  {
    id: 'orientasi-bangunan',
    number: 1,
    topic: 'Orientasi Bangunan',
    question:
      'Dari foto tampak depan yang kamu ambil, rumah adat Tongkonan selalu dibangun menghadap ke arah utara. Menurut kosmologi Toraja, apa alasan utama di balik orientasi tersebut?',
    options: [
      {
        id: 'A',
        text: 'Menghindari terpaan angin dingin dari pegunungan selatan',
      },
      {
        id: 'B',
        text: 'Menghormati Puang Matua yang bersemayam di utara (Ulunna Lino)',
      },
      {
        id: 'C',
        text: 'Menyambut cahaya matahari pagi untuk mengeringkan hasil panen',
      },
    ],
    correctOptionId: 'B',
    explanation:
      'Tongkonan menghadap utara (Ulunna Lino) sebagai penghormatan kepada Puang Matua agar penghuninya senantiasa mendapat berkah.',
  },
  {
    id: 'fungsi-alang',
    number: 2,
    topic: 'Fungsi Alang (Lumbung Padi)',
    question:
      'Kamu juga memotret Alang yang berdiri sejajar dan berhadapan dengan Tongkonan. Selain menyimpan hasil panen padi, apa peran sosial Alang dalam kepercayaan Aluk Todolo?',
    options: [
      {
        id: 'A',
        text: 'Menyelesaikan masalah keluarga secara jujur di hadapan roh padi',
      },
      {
        id: 'B',
        text: "Menyimpan seluruh tanduk kerbau dari upacara adat Rambu Solo'",
      },
      {
        id: 'C',
        text: 'Menjadi ruang tidur khusus bagi anggota keluarga inti di selatan',
      },
    ],
    correctOptionId: 'A',
    explanation:
      'Alang digunakan untuk menyelesaikan persoalan keluarga secara jujur karena padi diyakini memiliki roh.',
  },
  {
    id: 'tanduk-kerbau',
    number: 3,
    topic: 'Tanduk Kerbau di Tiang Depan',
    question:
      'Pada tiang depan (tulak somba) terlihat deretan tanduk kerbau yang tersusun bertumpuk secara vertikal. Apa makna utama dari banyaknya tanduk kerbau tersebut?',
    options: [
      {
        id: 'A',
        text: 'Menunjukkan jumlah generasi keluarga yang pernah menghuni rumah tersebut',
      },
      {
        id: 'B',
        text: 'Menjaga keseimbangan struktur tiang depan agar atap tetap kokoh',
      },
      {
        id: 'C',
        text: 'Menunjukkan status sosial keluarga serta banyaknya ritual adat terlaksana',
      },
    ],
    correctOptionId: 'C',
    explanation:
      'Deretan tanduk kerbau mencerminkan kemampuan ekonomi, status sosial keluarga, dan jumlah ritual adat yang telah digelar.',
  },
  {
    id: 'ukiran-passura',
    number: 4,
    topic: "Ukiran Dinding Depan (Passura')",
    question:
      "Di dinding depan Tongkonan, ukiran Pa'manuk Londong (ayam jantan) selalu ditempatkan di atas ukiran Pa'barre Allo (matahari). Apa makna filosofis dari posisi tersebut?",
    options: [
      {
        id: 'A',
        text: 'Kehidupan masyarakat Toraja selalu berada di bawah hukum adat',
      },
      {
        id: 'B',
        text: 'Kekayaan dan kemakmuran keluarga berasal dari ternak peliharaan',
      },
      {
        id: 'C',
        text: 'Waktu bercocok tanam di sawah ditentukan oleh arah matahari',
      },
    ],
    correctOptionId: 'A',
    explanation:
      "Posisi Pa'manuk Londong di atas Pa'barre Allo bermakna bahwa kehidupan masyarakat Toraja selalu berada di bawah otoritas aturan adat.",
  },
  {
    id: 'konstruksi-tanpa-paku',
    number: 5,
    topic: 'Konstruksi Tanpa Paku',
    question:
      'Saat kamu mengambil foto dari kolong rumah (Sulluk Banua), terlihat sambungan kayu tanpa paku besi. Apa keunggulan teknis dari sistem sambungan pasak dan lubang (purus-lubang) pada Tongkonan?',
    options: [
      {
        id: 'A',
        text: 'Meringankan beban atap bambu saat curah hujan sedang tinggi',
      },
      {
        id: 'B',
        text: 'Memberikan fleksibilitas struktur sehingga bangunan lebih tahan terhadap gempa',
      },
      {
        id: 'C',
        text: 'Memudahkan proses pewarnaan alami pada seluruh dinding papan kayu',
      },
    ],
    correctOptionId: 'B',
    explanation:
      'Sistem sambungan pasak-lubang (purus-lubang) tanpa paku dengan pondasi batu alam menghasilkan struktur fleksibel yang tahan gempa.',
  },
];

export function resolveDefenseCopy(template: string, playerName: string): string {
  const cleanName = playerName.trim() || 'Penjelajah';
  return template.replaceAll('{playerName}', cleanName);
}

export function getDefenseEndingForScore(
  correctCount: number
): ReportDefenseEnding {
  if (correctCount >= 5) {
    return {
      grade: 'A+',
      predicate: 'Predikat Istimewa · Pujian Tertinggi',
      sceneTitle: 'Pameran Budaya Nusantara Kampus',
      sceneLocation: 'Galeri Pameran Kampus · Pagi Cerah',
      backdrop: endingAPlusBg,
      backdropAlt: 'Galeri pameran budaya kampus dengan bingkai foto Tongkonan bercahaya hangat',
      scrimClassName:
        'bg-gradient-to-r from-[#120b05]/92 via-[#181007]/72 to-[#0e0905]/80',
      gradeColorClassName: 'text-[#fae09e]',
      accentBorderClassName: 'border-[#ecc87c]/55',
      lecturerHeadline: 'Sempurna! Semua Pertanyaan Terjawab Tanpa Cela',
      lecturerPraise:
        'Luar biasa, {playerName}! Seluruh lima pertanyaan terjawab benar tanpa satu pun kekeliruan. Penguasaanmu atas kosmologi Ulunna Lino, peran sosial Alang, simbol tanduk kerbau, filosofi passura\', hingga konstruksi purus-lubang tahan gempa benar-benar mengesankan. Dokumentasi dan laporanmu saya rekomendasikan langsung untuk tampil sebagai karya unggulan di Pameran Budaya Nusantara kampus!',
      endingNarrative:
        'Di ruang pameran yang bermandikan cahaya pagi, tujuh bingkai foto Tongkonan hasil perjalananmu terpajang rapi bersama catatan lapanganmu. Para mahasiswa dan dosen singgah satu per satu, turut merasakan keagungan warisan Tana Toraja melalui sudut pandangmu.',
    };
  }

  if (correctCount === 4) {
    return {
      grade: 'A',
      predicate: 'Sangat Memuaskan · Lulus dengan Apresiasi',
      sceneTitle: 'Apresiasi Senja di Halaman Kampus',
      sceneLocation: 'Pelataran Kampus · Langit Senja Emas',
      backdrop: endingABg,
      backdropAlt: 'Pelataran kampus saat matahari terbenam hangat dengan album laporan',
      scrimClassName:
        'bg-gradient-to-r from-[#140c07]/92 via-[#1b1109]/74 to-[#0d0805]/82',
      gradeColorClassName: 'text-[#f0c07d]',
      accentBorderClassName: 'border-[#dfaa66]/50',
      lecturerHeadline: 'Kerja Sangat Bagus dan Pemahaman Tajam',
      lecturerPraise:
        'Selamat, {playerName}! Empat dari lima pertanyaan berhasil kamu jawab dengan lugas dan tepat sasaran. Hanya satu hal kecil yang sedikit meleset, tetapi kedalaman pengamatanmu di lapangan sudah sangat layak meraih nilai A.',
      endingNarrative:
        'Di bawah langit senja keemasan halaman kampus, buku laporan bersampul kulitmu resmi disetujui tanpa revisi berat. Angin sore membawa pulang rasa lega sekaligus kebanggaan atas perjalanan risetmu ke Tana Toraja.',
    };
  }

  if (correctCount === 3) {
    return {
      grade: 'B',
      predicate: 'Baik · Fondasi Pengamatan Sudah Kuat',
      sceneTitle: 'Catatan Perpustakaan Senja',
      sceneLocation: 'Perpustakaan Kayu Kampus · Menjelang Malam',
      backdrop: endingBBg,
      backdropAlt: 'Ruang perpustakaan kayu bertemaram lampu meja kuningan dengan buku sketsa Tongkonan',
      scrimClassName:
        'bg-gradient-to-r from-[#0f1014]/92 via-[#171310]/78 to-[#0b0a0c]/86',
      gradeColorClassName: 'text-[#dec292]',
      accentBorderClassName: 'border-[#c8a873]/45',
      lecturerHeadline: 'Hasil Baik, Tinggal Memperdalam Beberapa Detail',
      lecturerPraise:
        'Usaha yang baik, {playerName}. Kamu sudah memahami inti besar rumah adat Tongkonan dengan tiga jawaban benar, meski dua pertanyaan lainnya masih perlu ketelitian lebih lanjut. Lengkapi sedikit catatan literaturmu agar pemaknaan budayanya semakin utuh.',
      endingNarrative:
        'Di sudut perpustakaan kayu yang tenang di bawah pendar lampu kuningan, kamu merapikan kembali sketsa dan catatan lapanganmu—menyadari bahwa di balik tiap ukiran dan sambungan kayu Tongkonan selalu tersimpan lapisan cerita yang layak digali lagi.',
    };
  }

  if (correctCount === 2) {
    return {
      grade: 'C',
      predicate: 'Cukup · Perlu Meninjau Ulang Catatan Lapangan',
      sceneTitle: 'Malam Revisi Bersama Kopi Toraja',
      sceneLocation: 'Ruang Belajar Kampus · Hujan Malam',
      backdrop: endingCBg,
      backdropAlt: 'Ruang belajar hangat saat hujan malam dengan catatan dan secangkir kopi Toraja',
      scrimClassName:
        'bg-gradient-to-r from-[#0c1016]/94 via-[#151212]/80 to-[#090a0d]/88',
      gradeColorClassName: 'text-[#dd9f73]',
      accentBorderClassName: 'border-[#c4875e]/45',
      lecturerHeadline: 'Sudah Berusaha, Mari Perkuat Pemahaman Materi',
      lecturerPraise:
        'Saya menghargai perjalanan lapanganmu, {playerName}, namun dari lima soal baru dua yang terjawab tepat sementara tiga lainnya masih tertukar. Jangan berkecil hati—baca kembali rincian penjelasan setiap foto sambil menikmati secangkir kopi Toraja, lalu coba pengujian ulang agar nilaimu melesat naik.',
      endingNarrative:
        'Rintik hujan membasahi kaca jendela ruang belajar sementara uap hangat kopi Toraja mengepul di samping buku catatanmu. Satu per satu konsep Tongkonan mulai terasa lebih jernih untuk sidang berikutnya.',
    };
  }

  return {
    grade: 'D',
    predicate: 'Perlu Pendalaman · Kembali Mengamati Tongkonan',
    sceneTitle: 'Kembali Menelusuri Jejak Tongkonan',
    sceneLocation: 'Gerbang Desa Toraja · Kabut Pagi',
    backdrop: endingDBg,
    backdropAlt: 'Gerbang desa adat Tana Toraja diselimuti kabut tipis',
    scrimClassName:
      'bg-gradient-to-r from-[#0a0e14]/94 via-[#12161d]/82 to-[#070a0f]/90',
    gradeColorClassName: 'text-[#e38a76]',
    accentBorderClassName: 'border-[#c67262]/45',
    lecturerHeadline: 'Masih Banyak Materi yang Perlu Dipelajari Kembali',
    lecturerPraise:
      'Belum waktunya menyerah, {playerName}. Hasil pengujian kali ini menunjukkan sebagian besar makna kosmologi, fungsi Alang, ukiran, dan struktur Tongkonan belum tertangkap dengan tepat. Pelajari kembali rincian jawabannya atau jelajahi ulang pelataran Tongkonan agar pengamatanmu jauh lebih siap saat diuji kembali.',
    endingNarrative:
      'Bayangan gerbang desa Tana Toraja yang berkabut tipis kembali hadir di ingatanmu—mengingatkan bahwa mengenal sebuah warisan budaya membutuhkan ketenangan, rasa ingin tahu, dan kesediaan untuk melihat lebih dekat sekali lagi.',
  };
}
