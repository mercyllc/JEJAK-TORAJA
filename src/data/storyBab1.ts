import type { ChapterId, StoryNode } from '../types/game.ts';

export interface ChapterMeta {
  id: ChapterId;
  code: string;
  title: string;
  subtitle: string;
  entryNodeId: string;
}

export const STORY_CHAPTERS: ChapterMeta[] = [
  {
    id: 'scene_1',
    code: 'SCENE 1',
    title: 'Penjemputan di Rantepao',
    subtitle: 'Pinggir jalan di Rantepao pada pagi hari, disambut Kak Yosua di samping mobil.',
    entryNodeId: 's1_intro',
  },
  {
    id: 'scene_2',
    code: 'SCENE 2',
    title: 'Di Perjalanan',
    subtitle: 'Menyusuri jalan berkelok di antara sawah terasering dan perbukitan Toraja.',
    entryNodeId: 's2_intro',
  },
  {
    id: 'scene_3',
    code: 'SCENE 3',
    title: 'Gerbang Kampung Adat',
    subtitle: 'Gapura kampung adat dengan deretan atap melengkung menghadap satu arah.',
    entryNodeId: 's3_intro',
  },
  {
    id: 'scene_4',
    code: 'SCENE 4',
    title: 'Jalan Menuju Halaman Tongkonan',
    subtitle: 'Jalan setapak mendekati rumah adat dan lumbung padi (alang) yang saling berhadapan.',
    entryNodeId: 's4_intro',
  },
  {
    id: 'scene_5',
    code: 'SCENE 5',
    title: 'Tiba di Tongkonan',
    subtitle: 'Halaman depan Tongkonan dengan atap melengkung besar, dinding berukir, dan tanduk kerbau.',
    entryNodeId: 's5_intro',
  },
];

export const INITIAL_STORY_NODE_ID = 's1_intro';

export const ENDING_1_META = {
  badge: 'TANA TORAJA',
  title: 'TIBA DI TONGKONAN',
  closingText:
    'Perjalananmu sampai di Tongkonan telah selesai. Sekarang waktunya menggali lebih dalam rahasia rumah adat Toraja.',
} as const;

export function resolveStoryText(template: string, playerName: string): string {
  const safeName = playerName.trim() || 'Raka';
  return template.replaceAll('{playerName}', safeName);
}

export const STORY_NODES: Record<string, StoryNode> = {
  // =========================================================================
  // SCENE 1: Penjemputan di Rantepao
  // =========================================================================
  s1_intro: {
    id: 's1_intro',
    chapterId: 'scene_1',
    chapterCode: 'SCENE 1',
    chapterTitle: 'Penjemputan di Rantepao',
    speaker: 'Kak Yosua',
    text: "Salama'! Selamat datang di Toraja. Kamu pasti mahasiswa yang mau bikin laporan soal Tongkonan, ya? Saya Yosua, yang akan menemani kamu hari ini.",
    expression: 'cheerful',
    backdrop: 'rantepao',
    cameraMood: 'wide',
    choices: [
      {
        id: 'A',
        label: 'Iya, Kak! Saya {playerName}. Mohon bimbingannya ya.',
        nextNodeId: 's1_resp_a',
      },
      {
        id: 'B',
        label:
          'Betul, Kak. Kelompok kami lima orang, yang lain lagi urus wawancara dan dokumentasi.',
        nextNodeId: 's1_resp_b',
      },
    ],
  },

  s1_resp_a: {
    id: 's1_resp_a',
    chapterId: 'scene_1',
    chapterCode: 'SCENE 1',
    chapterTitle: 'Penjemputan di Rantepao',
    speaker: 'Kak Yosua',
    text: 'Wah, sopan sekali. Tenang, jangan kaku. Anggap saja jalan-jalan sambil belajar!',
    expression: 'cheerful',
    backdrop: 'rantepao',
    cameraMood: 'intimate',
    nextNodeId: 's2_intro',
  },

  s1_resp_b: {
    id: 's1_resp_b',
    chapterId: 'scene_1',
    chapterCode: 'SCENE 1',
    chapterTitle: 'Penjemputan di Rantepao',
    speaker: 'Kak Yosua',
    text: 'Pembagian tugas yang rapi! Berarti bagianmu hari ini mengamati langsung Tongkonan, ya. Pas sekali.',
    expression: 'storytelling',
    backdrop: 'rantepao',
    cameraMood: 'intimate',
    nextNodeId: 's2_intro',
  },

  // =========================================================================
  // SCENE 2: Di Perjalanan (Sawah dan Pegunungan)
  // =========================================================================
  s2_intro: {
    id: 's2_intro',
    chapterId: 'scene_2',
    chapterCode: 'SCENE 2',
    chapterTitle: 'Di Perjalanan (Sawah dan Pegunungan)',
    speaker: 'Kak Yosua',
    text: 'Sebelum sampai, saya ceritakan sedikit dulu. Kata "Tongkonan" berasal dari tongkon, yang artinya duduk. Dulu tempat keluarga berkumpul dan bermusyawarah. Jadi Tongkonan bukan sekadar rumah, tapi pusat keluarga besar.',
    expression: 'storytelling',
    backdrop: 'perjalanan',
    cameraMood: 'wide',
    choices: [
      {
        id: 'A',
        label: 'Jadi Tongkonan itu pusat adat keluarga ya, Kak?',
        nextNodeId: 's2_resp_a',
      },
      {
        id: 'B',
        label: 'Menarik! Boleh saya catat, Kak? Buat bahan laporan.',
        nextNodeId: 's2_resp_b',
      },
    ],
  },

  s2_resp_a: {
    id: 's2_resp_a',
    chapterId: 'scene_2',
    chapterCode: 'SCENE 2',
    chapterTitle: 'Di Perjalanan (Sawah dan Pegunungan)',
    speaker: 'Kak Yosua',
    text: 'Tepat! Dari situ aturan keluarga, upacara adat, dan silsilah dijaga turun-temurun.',
    expression: 'cheerful',
    backdrop: 'perjalanan',
    cameraMood: 'intimate',
    nextNodeId: 's3_intro',
  },

  s2_resp_b: {
    id: 's2_resp_b',
    chapterId: 'scene_2',
    chapterCode: 'SCENE 2',
    chapterTitle: 'Di Perjalanan (Sawah dan Pegunungan)',
    speaker: 'Kak Yosua',
    text: 'Silakan, catat saja. Nanti kalau ada yang terlewat, tanya saya lagi.',
    expression: 'cheerful',
    backdrop: 'perjalanan',
    cameraMood: 'intimate',
    nextNodeId: 's3_intro',
  },

  // =========================================================================
  // SCENE 3: Gerbang Kampung Adat
  // =========================================================================
  s3_intro: {
    id: 's3_intro',
    chapterId: 'scene_3',
    chapterCode: 'SCENE 3',
    chapterTitle: 'Gerbang Kampung Adat',
    speaker: 'Kak Yosua',
    text: 'Nah, lihat atap-atap yang melengkung itu. Bentuknya seperti perahu. Banyak yang percaya ini menggambarkan perjalanan nenek moyang orang Toraja. Coba perhatikan, rumah-rumahnya berjajar menghadap satu arah.',
    expression: 'storytelling',
    backdrop: 'gerbang',
    cameraMood: 'story',
    choices: [
      {
        id: 'A',
        label: 'Kenapa semuanya menghadap satu arah, Kak?',
        nextNodeId: 's3_resp_a',
      },
      {
        id: 'B',
        label: 'Wah, bentuk atapnya unik banget. Boleh saya foto dulu, Kak?',
        nextNodeId: 's3_resp_b',
      },
    ],
  },

  s3_resp_a: {
    id: 's3_resp_a',
    chapterId: 'scene_3',
    chapterCode: 'SCENE 3',
    chapterTitle: 'Gerbang Kampung Adat',
    speaker: 'Kak Yosua',
    text: 'Pertanyaan bagus! Tongkonan dibangun menghadap utara, arah yang dianggap suci dan dikaitkan dengan asal-usul leluhur. Sedangkan bagian belakangnya ke selatan.',
    expression: 'storytelling',
    backdrop: 'gerbang',
    cameraMood: 'intimate',
    nextNodeId: 's4_intro',
  },

  s3_resp_b: {
    id: 's3_resp_b',
    chapterId: 'scene_3',
    chapterCode: 'SCENE 3',
    chapterTitle: 'Gerbang Kampung Adat',
    speaker: 'Kak Yosua',
    text: 'Boleh! Tapi jangan masuk ke area yang dipagari ya, itu bagian dari kehormatan adat. Foto dari luar sudah cukup bagus.',
    expression: 'cheerful',
    backdrop: 'gerbang',
    cameraMood: 'intimate',
    nextNodeId: 's4_intro',
  },

  // =========================================================================
  // SCENE 4: Jalan Menuju Halaman Tongkonan
  // =========================================================================
  s4_intro: {
    id: 's4_intro',
    chapterId: 'scene_4',
    chapterCode: 'SCENE 4',
    chapterTitle: 'Jalan Menuju Halaman Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Di depan Tongkonan biasanya ada lumbung padi yang disebut alang. Letaknya berhadapan dengan rumah. Dulu itu simbol kecukupan pangan keluarga. Kita sudah dekat sekali sekarang.',
    expression: 'storytelling',
    backdrop: 'jalan_alang',
    cameraMood: 'ascending',
    choices: [
      {
        id: 'A',
        label: 'Berarti rumah dan lumbung itu satu kesatuan ya, Kak?',
        nextNodeId: 's4_resp_a',
      },
      {
        id: 'B',
        label: 'Saya jadi tidak sabar lihat ukirannya, Kak!',
        nextNodeId: 's4_resp_b',
      },
    ],
  },

  s4_resp_a: {
    id: 's4_resp_a',
    chapterId: 'scene_4',
    chapterCode: 'SCENE 4',
    chapterTitle: 'Jalan Menuju Halaman Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Betul. Keduanya saling melengkapi: rumah untuk hidup bersama, lumbung untuk menjaga hasil panen.',
    expression: 'cheerful',
    backdrop: 'jalan_alang',
    cameraMood: 'intimate',
    nextNodeId: 's5_intro',
  },

  s4_resp_b: {
    id: 's4_resp_b',
    chapterId: 'scene_4',
    chapterCode: 'SCENE 4',
    chapterTitle: 'Jalan Menuju Halaman Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Hehe, semangat sekali! Ukirannya penuh makna. Nanti saya jelaskan satu-satu di depan rumahnya.',
    expression: 'sheepish',
    backdrop: 'jalan_alang',
    cameraMood: 'intimate',
    nextNodeId: 's5_intro',
  },

  // =========================================================================
  // SCENE 5: Tiba di Tongkonan (Ending 1)
  // =========================================================================
  s5_intro: {
    id: 's5_intro',
    chapterId: 'scene_5',
    chapterCode: 'SCENE 5',
    chapterTitle: 'Tiba di Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Nah, {playerName}, kita sudah sampai. Inilah Tongkonan yang kamu cari. Silakan perhatikan baik-baik, ini bahan utama laporanmu.',
    expression: 'cheerful',
    backdrop: 'tongkonan',
    cameraMood: 'wide',
    choices: [
      {
        id: 'A',
        label: 'Terima kasih banyak, Kak. Saya mulai dari mengamati bagian atap dulu.',
        nextNodeId: 's5_resp_a',
      },
      {
        id: 'B',
        label: 'Kak, boleh dijelaskan dulu arti ukiran di dinding depannya?',
        nextNodeId: 's5_resp_b',
      },
    ],
  },

  s5_resp_a: {
    id: 's5_resp_a',
    chapterId: 'scene_5',
    chapterCode: 'SCENE 5',
    chapterTitle: 'Tiba di Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Pilihan bagus. Atap adalah ciri paling khas Tongkonan. Ayo, saya temani.',
    expression: 'cheerful',
    backdrop: 'tongkonan',
    cameraMood: 'intimate',
    isEndNode: true,
  },

  s5_resp_b: {
    id: 's5_resp_b',
    chapterId: 'scene_5',
    chapterCode: 'SCENE 5',
    chapterTitle: 'Tiba di Tongkonan',
    speaker: 'Kak Yosua',
    text: 'Dengan senang hati. Ukiran di sini bukan hiasan biasa, tiap motif punya pesan. Ayo kita mulai!',
    expression: 'storytelling',
    backdrop: 'tongkonan',
    cameraMood: 'intimate',
    isEndNode: true,
  },
};

export const STORY_PROGRESS_ORDER = [
  's1_intro',
  's1_resp_a',
  's1_resp_b',
  's2_intro',
  's2_resp_a',
  's2_resp_b',
  's3_intro',
  's3_resp_a',
  's3_resp_b',
  's4_intro',
  's4_resp_a',
  's4_resp_b',
  's5_intro',
  's5_resp_a',
  's5_resp_b',
] as const;
