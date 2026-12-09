import type { GuideExpression, StoryBackdropKey } from '../types/game.ts';

/**
 * Centralized asset manifest for Jejak Toraja.
 * Add new scenes, characters, or 3D Tongkonan PBR textures here as the project scales.
 */
export const ASSETS = {
  // Toraja Tongkonan village photograph for Main Menu & Ending 1 vista
  mainMenuBackground: '/assets/images/tongkonan_menu_bg.jpg',

  // Hand-drawn visual novel illustrated backdrops for Scenes 1–5
  backdrops: {
    rantepao: '/src/assets/images/story_bg_rantepao_1795699652926.jpg',
    perjalanan: '/src/assets/images/story_bg_arrival_1795360391493.jpg',
    gerbang: '/src/assets/images/story_bg_gerbang_1795699730610.jpg',
    jalan_alang: '/src/assets/images/story_bg_trail_1795360401815.jpg',
    tongkonan: '/src/assets/images/story_bg_tongkonan_1795699659953.jpg',
    tongkonan_vista: '/assets/images/tongkonan_menu_bg.jpg',
  } satisfies Record<StoryBackdropKey, string>,

  // Hand-drawn 2D sprite for Kak Yosua (tour guide lokal Toraja) on chroma-key green
  characters: {
    yosua: {
      cheerful: '/src/assets/images/char_dimas_cheerful_1795360556824.jpg',
      sheepish: '/src/assets/images/char_dimas_sheepish_1795360428386.jpg',
      storytelling: '/src/assets/images/char_dimas_storytelling_1795360506979.jpg',
    } satisfies Record<GuideExpression, string>,
    hendra: {
      neutral: '/src/assets/images/char_hendra_neutral_1796175599985.jpg',
      react: '/src/assets/images/char_hendra_react_1796175600444.jpg',
    },
  },

  // Lecture hall classroom background for Report Defense quiz stage
  defenseClassroomBackground: '/assets/images/defense_classroom_bg.png',
} as const;
