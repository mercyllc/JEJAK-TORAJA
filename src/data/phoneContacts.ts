/**
 * Data & skrip dialog WhatsApp + Sistem Misi 7 Foto Album Laporan Tongkonan.
 * - Grup "Kelompok Tongkonan 🏠" aktif lebih dulu saat tiba di Tongkonan (setelah Ending 1).
 * - Setelah misi utama diterima di grup, 4 chat pribadi (Iksan, Alip, Zahra, Ilmi) terbuka.
 * - Setiap chat memiliki Pilihan A (langsung terima) dan Pilihan B (ngobrol santai lalu
 *   lawan bicara mengarahkan balik ke quest & balasan terakhir pemain terkirim otomatis).
 * - Setiap foto yang dikirim divalidasi otomatis terhadap objek 3D yang tertangkap di kamera.
 */

export type PhoneThreadId =
  | 'group_tongkonan'
  | 'dm_iksan'
  | 'dm_alip'
  | 'dm_zahra'
  | 'dm_ilmi';

export interface PhoneChatMessage {
  id: string;
  senderName: string;
  text: string;
  time: string;
  isPlayer?: boolean;
  isSystemQuest?: boolean;
  questSubtext?: string;
  isQuestComplete?: boolean;
  photoDataUrl?: string;
  photoCaption?: string;
}

export interface ChatScriptLine {
  senderName: string;
  text: string;
  isPlayer?: boolean;
  isAutoSent?: boolean;
}

export interface ChatChoiceOption {
  id: 'A' | 'B';
  label: string;
  replies: ChatScriptLine[];
}

export interface PhotoQuestTask {
  id: string;
  photoNumber: number; // 1..7 sesuai rekap pembagian foto
  threadId: Exclude<PhoneThreadId, 'group_tongkonan'>;
  ownerName: string;
  sectionLabel: string;
  title: string;
  shortLabel: string;
  hint: string;
  accReply: string;
}

export interface PhoneThreadScript {
  id: PhoneThreadId;
  name: string;
  initials: string;
  avatarBg: string;
  isGroup: boolean;
  statusText: string;
  openingLines: ChatScriptLine[];
  choices: [ChatChoiceOption, ChatChoiceOption];
  questBannerTitle: string;
  questBannerSubtext?: string;
  allDoneReply?: string;
}

export interface CapturedPhonePhoto {
  id: string;
  dataUrl: string;
  takenAt: string;
  facing: 'rear' | 'front';
  orientation: 'portrait' | 'landscape';
  filterLabel: string;
  zoom: number;
  matchedTaskIds?: string[];
}

export function interpolatePlayerName(text: string, playerName: string): string {
  const safeName = playerName.trim() || 'Mahasiswa';
  return text.replace(/\[Nama Pemain\]/g, safeName);
}

/**
 * Rekap 7 foto misi utama "Album Laporan Tongkonan" (berurutan 1..7 mengikuti urutan DM):
 * - Iksan (Arsitektur): Foto 1 (tampak depan), Foto 2 (atap)
 * - Alip (Fungsi & konstruksi): Foto 3 (alang), Foto 4 (tiang/kolong)
 * - Zahra (Simbol & makna): Foto 5 (ukiran dinding depan)
 * - Ilmi (Dokumentasi): Foto 6 (tanduk kerbau), Foto 7 (bersama guide)
 */
export const PHOTO_QUEST_TASKS: PhotoQuestTask[] = [
  {
    id: 'foto_1_tampak_depan',
    photoNumber: 1,
    threadId: 'dm_iksan',
    ownerName: 'Iksan',
    sectionLabel: 'Arsitektur',
    title: 'Foto 1: Tampak Depan Tongkonan',
    shortLabel: 'Foto 1 · Tampak Depan',
    hint: 'Ambil dari agak jauh biar bentuk rumah terlihat utuh.',
    accReply: 'Mantap! Foto tampak depannya masuk, ACC buat bagian arsitektur 👍',
  },
  {
    id: 'foto_3_atap',
    photoNumber: 2,
    threadId: 'dm_iksan',
    ownerName: 'Iksan',
    sectionLabel: 'Arsitektur',
    title: 'Foto 2: Atap Melengkung',
    shortLabel: 'Foto 2 · Atap Melengkung',
    hint: 'Sorot lengkungan atap khas Tongkonan.',
    accReply: 'Sip, foto atapnya jelas banget! ACC langsung masuk laporan 🔥',
  },
  {
    id: 'foto_2_alang',
    photoNumber: 3,
    threadId: 'dm_alip',
    ownerName: 'Alip',
    sectionLabel: 'Fungsi & Konstruksi',
    title: 'Foto 3: Lumbung Padi (Alang)',
    shortLabel: 'Foto 3 · Lumbung (Alang)',
    hint: 'Foto lumbung padi (alang) di depan rumah.',
    accReply: 'Keren, foto lumbung alangnya oke banget! ACC ya 👍',
  },
  {
    id: 'foto_6_kolong',
    photoNumber: 4,
    threadId: 'dm_alip',
    ownerName: 'Alip',
    sectionLabel: 'Fungsi & Konstruksi',
    title: 'Foto 4: Tiang & Kolong Rumah',
    shortLabel: 'Foto 4 · Tiang & Kolong',
    hint: 'Pastikan struktur tiang dan kolong terlihat jelas.',
    accReply: 'Pas banget buat bahan analisis konstruksiku! ACC bro 🙌',
  },
  {
    id: 'foto_5_ukiran',
    photoNumber: 5,
    threadId: 'dm_zahra',
    ownerName: 'Zahra',
    sectionLabel: 'Simbol & Makna',
    title: 'Foto 5: Ukiran Dinding Depan',
    shortLabel: 'Foto 5 · Ukiran Dinding',
    hint: 'Usahakan dari dekat dan lurus biar warna motifnya terlihat.',
    accReply: 'Bagus banget, detailnya masuk! ACC buat bagian simbol dan makna 🙌',
  },
  {
    id: 'foto_4_tanduk',
    photoNumber: 6,
    threadId: 'dm_ilmi',
    ownerName: 'Ilmi',
    sectionLabel: 'Dokumentasi',
    title: 'Foto 6: Tanduk Kerbau',
    shortLabel: 'Foto 6 · Tanduk Kerbau',
    hint: 'Foto susunan tanduk kerbau di tiang depan.',
    accReply: 'Oke siap! Foto tanduk kerbaunya udah aku ACC buat dokumentasi 👍',
  },
  {
    id: 'foto_7_guide',
    photoNumber: 7,
    threadId: 'dm_ilmi',
    ownerName: 'Ilmi',
    sectionLabel: 'Dokumentasi',
    title: 'Foto 7: Foto Bersama Guide',
    shortLabel: 'Foto 7 · Bersama Guide',
    hint: 'Bisa pakai kamera Selfie atau Belakang sebagai bukti kunjungan.',
    accReply: 'Cakep buat penutup laporan! Foto bukti kunjungannya ACC 🎉',
  },
];

export const PHONE_THREAD_SCRIPTS: Record<PhoneThreadId, PhoneThreadScript> = {
  group_tongkonan: {
    id: 'group_tongkonan',
    name: 'Kelompok Tongkonan 🏠',
    initials: 'KT',
    avatarBg: '#0b8457',
    isGroup: true,
    statusText: 'Iksan, Alip, Zahra, Ilmi, Kamu',
    openingLines: [
      {
        senderName: 'Iksan',
        text: 'Gaes, udah pada sampai Toraja? Aku sama Alip udah di Rantepao nih.',
      },
      {
        senderName: 'Zahra',
        text: 'Aku masih cari narasumber buat wawancara. [Nama Pemain], kamu udah ketemu guide-nya belum?',
      },
      {
        senderName: 'Alip',
        text: 'Jangan lupa ya, laporan kita butuh foto Tongkonan yang lengkap. Dosennya minta dokumentasi.',
      },
      {
        senderName: 'Ilmi',
        text: 'Kamu kan yang paling dekat sama Tongkonan sekarang. Bisa kamu yang pegang album fotonya?',
      },
    ],
    choices: [
      {
        id: 'A',
        label: 'Siap, aku yang pegang album foto laporannya!',
        replies: [
          { senderName: 'Iksan', text: 'Mantap! Kamu emang bisa diandalkan 👍' },
          {
            senderName: 'Zahra',
            text: 'Nanti aku kirim detail foto yang dibutuhin tiap bagian ya.',
          },
        ],
      },
      {
        id: 'B',
        label: 'Wkwk kalian enak wawancara di tempat teduh, aku disuruh jalan panas-panasan 😅',
        replies: [
          {
            senderName: 'Alip',
            text: 'Hahaha gantian lain kali. Tapi kamu yang paling jago foto, bro.',
          },
          { senderName: 'Ilmi', text: 'Tenang, nanti kita bantu kasih daftar fotonya.' },
          { senderName: 'Zahra', text: 'Udah, kamu aja ya. Kami fokus wawancara.' },
          {
            senderName: 'Kamu',
            text: 'Hadeh, oke deh. Aku yang ambil. Kirim daftarnya ya!',
            isPlayer: true,
            isAutoSent: true,
          },
        ],
      },
    ],
    questBannerTitle: 'MISI DITERIMA: Album Tongkonan (0/7 foto)',
    questBannerSubtext: 'Cek chat pribadi Iksan, Alip, Zahra, dan Ilmi untuk daftar fotonya.',
  },

  dm_iksan: {
    id: 'dm_iksan',
    name: 'Iksan',
    initials: 'IK',
    avatarBg: '#b8540f',
    isGroup: false,
    statusText: 'Online',
    openingLines: [
      {
        senderName: 'Iksan',
        text: 'Bro, aku kebagian nulis arsitektur Tongkonan. Butuh dua foto: tampak depan keseluruhan sama atapnya yang melengkung. Bisa?',
      },
    ],
    choices: [
      {
        id: 'A',
        label: 'Bisa, Iksan. Tampak depan sama atap ya, siap.',
        replies: [
          {
            senderName: 'Iksan',
            text: 'Sip! Ambil dari agak jauh biar bentuknya kelihatan utuh.',
          },
        ],
      },
      {
        id: 'B',
        label: "Eh Iksan, di sini dingin banget ya. Kamu udah coba pa'piong belum?",
        replies: [
          {
            senderName: 'Iksan',
            text: 'Udah dong, enak banget! Eh, balik ke laporan ya. Kamu ambil tampak depan sama atap kan?',
          },
          {
            senderName: 'Kamu',
            text: 'Iya iya, siap. Aku yang ambil.',
            isPlayer: true,
            isAutoSent: true,
          },
        ],
      },
    ],
    questBannerTitle: 'QUEST DITERIMA (dari Iksan): Foto Tampak Depan dan Atap',
    questBannerSubtext: 'Ambil foto dari Kamera HP, lalu kirim di chat ini.',
    allDoneReply: 'Semua foto bagian arsitektur sudah lengkap! Makasih banyak bro 👍',
  },

  dm_alip: {
    id: 'dm_alip',
    name: 'Alip',
    initials: 'AL',
    avatarBg: '#0f766e',
    isGroup: false,
    statusText: 'Online',
    openingLines: [
      {
        senderName: 'Alip',
        text: 'Aku nulis soal fungsi dan konstruksi. Butuh foto lumbung di depan rumah (alang), sama tiang dan kolong rumahnya. Kolongnya agak susah, harus rendah ngambilnya hehe.',
      },
    ],
    choices: [
      {
        id: 'A',
        label: 'Oke Alip, lumbung sama kolong. Aku usahain.',
        replies: [
          {
            senderName: 'Alip',
            text: 'Mantap. Pastikan tiangnya kelihatan jelas ya, itu bahan analisisku.',
          },
        ],
      },
      {
        id: 'B',
        label: 'Alip, kopi Toraja di sini katanya enak. Udah coba?',
        replies: [
          {
            senderName: 'Alip',
            text: 'Udah, pahitnya pas! Eh, jangan lupa fotonya ya. Lumbung sama kolong dulu.',
          },
          {
            senderName: 'Kamu',
            text: 'Siap, aku ambil dua-duanya.',
            isPlayer: true,
            isAutoSent: true,
          },
        ],
      },
    ],
    questBannerTitle: 'QUEST DITERIMA (dari Alip): Foto Lumbung (Alang) dan Tiang/Kolong',
    questBannerSubtext: 'Ambil foto dari Kamera HP, lalu kirim di chat ini.',
    allDoneReply: 'Dua-duanya udah di-ACC! Bahan konstruksi aman, makasih ya 🙌',
  },

  dm_zahra: {
    id: 'dm_zahra',
    name: 'Zahra',
    initials: 'ZA',
    avatarBg: '#be185d',
    isGroup: false,
    statusText: 'Online',
    openingLines: [
      {
        senderName: 'Zahra',
        text: 'Aku pegang bagian simbol dan makna. Tolong fotoin ukiran dinding depan Tongkonan, motifnya harus kelihatan jelas ya. Itu inti laporanku.',
      },
    ],
    choices: [
      {
        id: 'A',
        label: 'Beres, Zahra. Aku fotoin ukirannya sampai detail.',
        replies: [
          {
            senderName: 'Zahra',
            text: 'Makasih! Kalau bisa dari dekat dan lurus, biar warnanya kelihatan.',
          },
        ],
      },
      {
        id: 'B',
        label: 'Zahra, pemandangan sawahnya cantik banget di sini. Kamu pasti suka.',
        replies: [
          {
            senderName: 'Zahra',
            text: 'Aku lihat fotonya, bagus banget! Tapi tolong, ukirannya dulu ya.',
          },
          {
            senderName: 'Kamu',
            text: 'Iya, ukirannya aku ambil. Tenang aja.',
            isPlayer: true,
            isAutoSent: true,
          },
        ],
      },
    ],
    questBannerTitle: 'QUEST DITERIMA (dari Zahra): Foto Ukiran Dinding Depan',
    questBannerSubtext: 'Ambil foto dari Kamera HP, lalu kirim di chat ini.',
    allDoneReply: 'Foto ukirannya udah aku simpan buat bagian simbol dan makna. Makasih banyak! 😊',
  },

  dm_ilmi: {
    id: 'dm_ilmi',
    name: 'Ilmi',
    initials: 'IL',
    avatarBg: '#4d7c0f',
    isGroup: false,
    statusText: 'Online',
    openingLines: [
      {
        senderName: 'Ilmi',
        text: 'Aku bagian dokumentasi dan penyusunan laporan. Butuh foto tanduk kerbau di tiang depan, sama foto kamu bareng guide sebagai bukti kunjungan.',
      },
    ],
    choices: [
      {
        id: 'A',
        label: 'Oke Ilmi, tanduk kerbau sama foto bareng guide. Siap.',
        replies: [
          {
            senderName: 'Ilmi',
            text: 'Sip! Foto bareng guide taruh paling akhir ya, buat penutup.',
          },
        ],
      },
      {
        id: 'B',
        label: 'Ilmi, sinyal di sini lumayan susah ya. Kamu kebagian sinyal bagus nggak?',
        replies: [
          {
            senderName: 'Ilmi',
            text: 'Lumayan lemot sih. Eh, tapi fotonya jangan lupa ya. Tanduk kerbau sama foto bareng guide.',
          },
          {
            senderName: 'Kamu',
            text: 'Iya, tenang. Aku yang urus.',
            isPlayer: true,
            isAutoSent: true,
          },
        ],
      },
    ],
    questBannerTitle: 'QUEST DITERIMA (dari Ilmi): Foto Tanduk Kerbau dan Foto Bersama Guide',
    questBannerSubtext: 'Ambil foto dari Kamera HP, lalu kirim di chat ini.',
    allDoneReply: 'Sip, dokumentasi tanduk kerbau sama foto bareng guide udah beres semua! 🎉',
  },
};

export const DIRECT_THREAD_ORDER: Exclude<PhoneThreadId, 'group_tongkonan'>[] = [
  'dm_iksan',
  'dm_alip',
  'dm_zahra',
  'dm_ilmi',
];
