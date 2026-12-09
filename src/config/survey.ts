import type { DefenseGrade } from '../data/reportDefenseQuiz.ts';

/**
 * Tautan Google Form untuk survei penilaian game Jejak Toraja.
 * Ganti URL di bawah ini dengan tautan Google Form asli milik tim kamu.
 */
export const GAME_SURVEY_FORM_URL = 'https://forms.gle/W8frUqPQZazBuMHg9';

export const GAME_SURVEY_META = {
  title: 'Terima Kasih Telah Menjelajahi Tongkonan',
  subtitle: 'Perjalanan Selesai · Survei Evaluasi Permainan',
  description:
    'Masukan dan penilaianmu sangat berarti untuk evaluasi pengembangan game edukasi budaya 3D Jejak Toraja. Luangkan waktu sejenak untuk mengisi kuesioner singkat melalui Google Form di bawah ini.',
  estimatedDuration: 'Estimasi pengisian 1–2 menit',
} as const;

export interface DefenseResultSummary {
  grade: DefenseGrade;
  predicate: string;
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
}
