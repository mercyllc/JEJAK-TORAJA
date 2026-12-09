/**
 * Single-source configuration for the 600m x 600m 3D Tongkonan Exploration Map.
 *
 * Coordinate System Mapping (Blender top-down plan -> Three.js glTF +Y Up):
 *  - Map dimensions : 600m x 600m centered at origin (0, 0), spanning [-300m, +300m]
 *  - North (N)      : Left side of plan  -> Three.js -X axis  ([-1, 0, 0])
 *  - South (S)      : Right side of plan -> Three.js +X axis  ([+1, 0, 0])
 *  - East (E)       : Top of plan (+Y Blender)    -> Three.js -Z axis ([0, 0, -1])
 *  - West (W)       : Bottom of plan (-Y Blender) -> Three.js +Z axis ([0, 0, +1])
 *
 * Spawn Point (Orange circle on user diagram):
 *  - Located in lower-right quadrant: slightly right of vertical axis (+X)
 *    and ~60% down along the lower vertical axis (+Z in Three.js / -Y in Blender).
 *  - Ground elevation (Y) is resolved automatically via downward raycast onto
 *    the loaded .glb mesh or procedural terrain surface.
 */

export interface CulturalHotspotInfo {
  id: string;
  title: string;
  category: string;
  description: string;
}

export const EXPLORATION_MAP_CONFIG = {
  /**
   * Dedicated folder for your permanent 600m x 600m Blender .glb map:
   *   public/models/map/tongkonan_map.glb
   * You can also specify a custom filename inside public/models/map/manifest.json.
   * Once detected in this folder, the map is locked as the permanent 3D world automatically.
   */
  mapFolderBaseUrl: '/models/map/',
  mapManifestUrl: '/models/map/manifest.json',
  defaultGlbUrl: '/models/map/hutan-toraja-500m.glb',
  legacyGlbUrl: '/models/tongkonan_map.glb',

  mapSize: 600,
  halfExtent: 300,
  walkableHalfExtent: 294,

  /**
   * North direction vector in Three.js world space (Left = -X per reference diagram).
   */
  northAxis: [-1, 0, 0] as const,

  /**
   * Spawn coordinates matching the red circle on the map diagram:
   *  - x: -115m (along North -X axis, ~46% from center toward North edge on 500m map)
   *  - z: 0m    (centered on the horizontal N–S axis)
   *  - initialYawRad: -Math.PI / 2 -> camera forward (+1, 0, 0) facing center Tongkonan plaza
   */
  spawn: {
    x: -115,
    z: 0,
    fallbackGroundY: 0,
    eyeHeight: 1.42,
    initialYawRad: -Math.PI / 2,
    initialPitchRad: -0.04,
  },

  /**
   * Central Rumah Adat Tongkonan plaza at map origin (0, 0).
   * Initial navigation arrow points here from spawn and hides once player arrives within 20m.
   */
  tongkonanCenter: {
    x: 0,
    z: 0,
    arrivalRadius: 20,
  },

  /**
   * Return Gate (blue pentagon on the map diagram):
   *  - Located on the far right (+X / South) along the horizontal axis (z = 0)
   *  - Opens and appears on the minimap once all 7 photo quests are completed
   */
  returnGate: {
    x: 228,
    z: 0,
    triggerRadius: 16,
  },

  movement: {
    walkSpeed: 8.0,
    sprintSpeed: 17.5,
    jumpVelocity: 8.0,
    gravity: 21.0,
    damping: 10.5,
    maxStepUp: 1.35,
  },

  /**
   * Minecraft-style render distance & GPU/CPU performance targets (70–90+ FPS).
   */
  performance: {
    defaultRenderDistance: 165,
    renderDistancePresets: [120, 165, 220] as const,
    fogNearRatio: 0.52,
    cullCheckMoveThreshold: 2.5,
    shadowUpdateMoveThreshold: 10,
    shadowFrustumHalf: 56,
    shadowMapSize: 1024,
    maxPixelRatio: 1.25,
  },
} as const;

export const CULTURAL_HOTSPOTS: Record<string, CulturalHotspotInfo> = {
  tongkonan_roof: {
    id: 'tongkonan_roof',
    title: 'Atap Perahu (Rattiang Banua)',
    category: 'Arsitektur Tongkonan',
    description:
      'Atap melengkung menyerupai perahu yang menjulang ke Utara dan Selatan. Secara filosofis mengingatkan perjalanan leluhur masyarakat Toraja yang diyakini berlayar dari arah Utara.',
  },
  tongkonan_walls: {
    id: 'tongkonan_walls',
    title: "Dinding Ukiran Pa'ssura'",
    category: 'Ornamen Tradisional',
    description:
      "Ukiran khas Toraja dengan empat warna sakral: hitam, merah, kuning, dan putih. Setiap motif seperti Pa'barre Allo menyimpan makna kosmologi, status sosial, dan doa kesuburan.",
  },
  tongkonan_pillar: {
    id: 'tongkonan_pillar',
    title: 'Tiang Tulak Somba & Tanduk Kerbau',
    category: 'Simbol Adat',
    description:
      'Tiang utama penopang ujung atap yang dihiasi deretan tanduk kerbau (tedong) serta kepala kerbau ukiran (kabongo\'), melambangkan kehormatan keluarga dan upacara adat Rambu Solo\'.',
  },
  alang_granary: {
    id: 'alang_granary',
    title: 'Lumbung Padi (Alang Sura\')',
    category: 'Kompleks Kampung Adat',
    description:
      'Berdiri tepat berhadapan dengan Tongkonan di sisi Utara. Tiang batangnya dibuat licin dari pohon palem agar hama tidak dapat memanjat ke tempat penyimpanan hasil panen keluarga.',
  },
  ceremonial_torch: {
    id: 'ceremonial_torch',
    title: 'Obor Adat Toraja',
    category: 'Tradisi Kampung Adat',
    description:
      'Obor penyambut tamu di pelataran adat yang menerangi jalan menuju rumah Tongkonan sekaligus melambangkan kehangatan penerimaan keluarga.',
  },
  sulluk_banua: {
    id: 'sulluk_banua',
    title: 'Kolong Rumah (Sulluk Banua)',
    category: 'Konstruksi Tradisional',
    description:
      'Ruang kolong bertiang kayu dengan sambungan pasak dan lubang (purus-lubang) tanpa paku besi di atas batu alas, menjadikan struktur bangunan fleksibel dan tahan gempa.',
  },
  spawn_marker: {
    id: 'spawn_marker',
    title: 'Gerbang Kedatangan',
    category: 'Orientasi Wilayah',
    description:
      'Titik awal perjalanan berada di sisi Utara menghadap langsung ke arah kompleks Rumah Adat Tongkonan di tengah lembah dataran tinggi.',
  },
  return_gate: {
    id: 'return_gate',
    title: 'Gerbang Pulang Kampung Adat',
    category: 'Batas Kampung',
    description:
      'Gerbang kayu adat Toraja di sisi Selatan yang menjadi jalur kepulangan setelah seluruh dokumentasi Tongkonan selesai dikumpulkan.',
  },
  north_monolith: {
    id: 'north_monolith',
    title: 'Penanda Arah Utara (Ulunna Lino)',
    category: 'Kosmologi Toraja',
    description:
      'Dalam kosmologi Toraja, arah Utara (Ulunna Lino) adalah arah suci tempat bersemayamnya Puang Matua. Karena itu setiap Rumah Adat Tongkonan selalu dibangun menghadap ke Utara.',
  },
  tour_guide: {
    id: 'tour_guide',
    title: 'Dimas — Pemandu Wisata Toraja',
    category: 'Pemandu Lapangan',
    description:
      'Pemandu lokal yang menemani perjalananmu mengenal arsitektur, ukiran Pa\'ssura\', dan filosofi Rumah Adat Tongkonan di dataran tinggi Tana Toraja.',
  },
};

/**
 * Matches Blender-exported .glb mesh names automatically to Toraja cultural & landmark info
 * so Raycasting delivers authentic educational narratives without exposing raw mesh names.
 */
export function matchHotspotByMeshName(name: string): CulturalHotspotInfo | null {
  const lower = name.toLowerCase();
  if (/atap|roof|rattiang|bambu_atap/.test(lower)) return CULTURAL_HOTSPOTS.tongkonan_roof;
  if (/alang|lumbung|granary|padi/.test(lower)) return CULTURAL_HOTSPOTS.alang_granary;
  if (/sulluk|kolong|pasak|purus|pondasi|foundation|batu_alas|undercroft/.test(lower)) {
    return CULTURAL_HOTSPOTS.sulluk_banua;
  }
  if (/tanduk|horn|tulak|somba|kerbau|kabongo|pillar|tiang/.test(lower)) {
    return CULTURAL_HOTSPOTS.tongkonan_pillar;
  }
  if (/ukir|passura|dinding|wall|tongkonan|rumah|house/.test(lower)) {
    return CULTURAL_HOTSPOTS.tongkonan_walls;
  }
  if (/obor|torch|flame|lentera/.test(lower)) return CULTURAL_HOTSPOTS.ceremonial_torch;
  if (/menhir|utara|north|rante/.test(lower)) return CULTURAL_HOTSPOTS.north_monolith;
  if (/centralplatform|platformdeck/.test(lower)) {
    return {
      id: 'central_platform',
      title: 'Pelataran Utama Tongkonan',
      category: 'Kompleks Adat',
      description:
        'Pelataran tengah yang menjadi pusat aktivitas keluarga, pertemuan adat, dan titik orientasi antara Tongkonan dan lumbung Alang.',
    };
  }
  if (/fernbrookpond|water/.test(lower)) {
    return {
      id: 'fernbrook_pond',
      title: 'Telaga Dataran Tinggi',
      category: 'Bentang Alam Toraja',
      description:
        'Perairan alami di lembah dataran tinggi yang menjadi sumber air bagi lingkungan kampung adat dan persawahan di sekitarnya.',
    };
  }
  if (/landmark_/.test(lower)) {
    const label = name
      .replace(/^Landmark_/i, '')
      .replace(/_Solid$/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      id: lower,
      title: label,
      category: 'Penanda Wilayah',
      description: `Bagian dari lanskap dataran tinggi Toraja yang mengelilingi kawasan kampung adat Tongkonan.`,
    };
  }
  return null;
}

/**
 * Computes compass bearing in degrees [0, 360) where:
 *  - 0°   = North (N)  -> Three.js -X (-1, 0, 0)
 *  - 90°  = East  (E)  -> Three.js -Z (0, 0, -1)
 *  - 180° = South (S)  -> Three.js +X (+1, 0, 0)
 *  - 270° = West  (W)  -> Three.js +Z (0, 0, +1)
 */
export function computeCompassBearing(forwardX: number, forwardZ: number): number {
  const northComponent = -forwardX; // dot(forward, [-1, 0, 0])
  const eastComponent = -forwardZ; // dot(forward, [0, 0, -1])
  const rad = Math.atan2(eastComponent, northComponent);
  return ((THREE_RAD_TO_DEG * rad) % 360 + 360) % 360;
}

const THREE_RAD_TO_DEG = 180 / Math.PI;
