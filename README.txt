================================================================================
                                 JEJAK TORAJA
     Kisah Interaktif & Eksplorasi 3D Warisan Budaya Rumah Adat Tongkonan
================================================================================

Jejak Toraja adalah aplikasi web interaktif bertema edukasi budaya Tana Toraja
yang menggabungkan narasi visual 2D, eksplorasi lingkungan 3D menggunakan
Three.js, serta simulasi dokumentasi lapangan melalui smartphone dalam game.

Pemain berperan sebagai mahasiswa yang menjalankan tugas kelompok penyusunan
"Album Laporan Tongkonan", mulai dari perjalanan awal, penjelajahan langsung
di area hutan dan rumah adat Tongkonan 3D, pengambilan 7 foto dokumentasi
arsitektur budaya, hingga perjalanan pulang dan presentasi laporan.


--------------------------------------------------------------------------------
FITUR UTAMA
--------------------------------------------------------------------------------
1. Mode Cerita Interaktif (2D Visual Story)
   - Alur narasi bercabang dengan pilihan dialog, nama pemain kustom,
     catatan dialog (Dialogue Log), indeks bab, serta penyimpanan progres
     otomatis di browser (localStorage).

2. Eksplorasi 3D Lingkungan Toraja & Rumah Adat Tongkonan
   - Peta 3D hutan Toraja (hutan-toraja-500m.glb), model bangunan rumah adat
     Tongkonan solid (bangunan_tongkonan.glb) yang dapat dinaiki tangganya dan
     dimasuki ruangannya tanpa menembus dinding maupun atap, serta NPC Pemandu
     Wisata (indonesia-guide-2nd.glb).
   - Dilengkapi kompas & mini-map, efek atmosfer dataran tinggi (Custom GLSL
     Shader), distance culling, pengaturan render distance, FOV, bayangan,
     kabut, dan mode wireframe.

3. Smartphone Dalam Game (WhatsApp, Kamera & Galeri)
   - Simulasi grup WhatsApp "Kelompok Tongkonan" dan chat pribadi berurutan
     bersama Iksan, Alip, Zahra, dan Ilmi.
   - Kamera HP mendukung mode kamera belakang & depan (selfie), potret &
     lanskap, zoom, filter warna (Natural, Senja, Mono), serta penyimpanan
     hasil foto ke Galeri.
   - Validasi Foto 3D Otomatis: saat pemain mengambil dan mengirim foto ke
     WhatsApp, sistem melakukan raycasting dan proyeksi frustum 3D pada area
     viewfinder kamera untuk memastikan objek yang difoto sesuai misi. Jika
     bagian yang difoto tidak sesuai, teman kelompok akan membalas agar pemain
     mengambil ulang bagian yang tepat.

4. Edukasi Budaya & Penutup Cerita
   - Setiap foto misi yang di-ACC membuka layar pengetahuan budaya 2D yang
     menjelaskan makna arsitektur dan filosofi bagian Tongkonan tersebut.
   - Setelah 7/7 foto selesai, Gerbang Pulang terbuka di peta 3D menuju adegan
     perjalanan pulang, presentasi/sidang laporan, dan epilog.

5. Dukungan Perangkat Desktop & Mobile
   - Mode Desktop menggunakan keyboard + mouse (Pointer Lock / free-look).
   - Mode Mobile menyediakan kontrol analog sentuh, tombol lari, tombol
     lompat, dan interaksi sentuh layar.


--------------------------------------------------------------------------------
DAFTAR 7 MISI FOTO DOKUMENTASI TONGKONAN
--------------------------------------------------------------------------------
1. Foto 1 (Iksan - Arsitektur)        : Tampak Depan Tongkonan
2. Foto 2 (Iksan - Arsitektur)        : Atap Melengkung Tongkonan
3. Foto 3 (Alip  - Fungsi & Konstruksi): Lumbung Padi (Alang) / Area Depan
4. Foto 4 (Alip  - Fungsi & Konstruksi): Tiang & Kolong Rumah (Sulluk Banua)
5. Foto 5 (Zahra - Simbol & Makna)    : Ukiran Dinding Depan (Passura)
6. Foto 6 (Ilmi  - Dokumentasi)       : Deretan Tanduk Kerbau & Kabongo
7. Foto 7 (Ilmi  - Dokumentasi)       : Foto Bersama Pemandu Wisata (Guide)


--------------------------------------------------------------------------------
TEKNOLOGI YANG DIGUNAKAN
--------------------------------------------------------------------------------
- Frontend Framework : React 19 + TypeScript
- Build Tool         : Vite 8
- 3D Engine          : Three.js (GLTFLoader, DRACOLoader, PointerLockControls)
- Styling            : Tailwind CSS v4
- Animasi UI         : Motion
- Ikon               : Lucide React


--------------------------------------------------------------------------------
STRUKTUR DIREKTORI
--------------------------------------------------------------------------------
jejak-toraja/
├── index.html                  # Entry point HTML
├── package.json                # Konfigurasi paket & skrip npm
├── tsconfig.json               # Konfigurasi TypeScript
├── vite.config.ts              # Konfigurasi Vite
├── public/
│   ├── assets/                 # Gambar latar, karakter, dan aset visual
│   └── models/
│       └── map/
│           ├── hutan-toraja-500m.glb      # Model peta 3D lingkungan Toraja
│           ├── bangunan_tongkonan.glb     # Model 3D rumah adat Tongkonan
│           ├── indonesia-guide-2nd.glb    # Model 3D pemandu wisata
│           └── manifest.json              # Konfigurasi peta & titik spawn
└── src/
    ├── main.js                 # Engine 3D Three.js, fisika/kolisi & deteksi foto
    ├── App.tsx                 # Pengatur alur layar utama aplikasi
    ├── components/             # Komponen UI (Menu, Story, HP, Overlay, Mobile)
    ├── config/                 # Konfigurasi aset, peta 3D, dan pengaturan default
    ├── data/                   # Data cerita, kontak WA, misi foto & budaya
    ├── engine/                 # Wrapper stage 3D & efek suara
    ├── styles/                 # Gaya tambahan aplikasi
    ├── three/                  # Modul utilitas Three.js
    └── types/                  # Definisi tipe TypeScript


--------------------------------------------------------------------------------
PRASYARAT & CARA MENJALANKAN
--------------------------------------------------------------------------------
Prasyarat:
- Node.js versi 18 atau lebih baru
- npm (bawaan Node.js)

Langkah Instalasi & Menjalankan:

1. Clone repositori ini:
   git clone https://github.com/mercyllc/JEJAK-TORAJA.git
   cd JEJAK-TORAJA

2. Instal seluruh dependensi:
   npm install

3. Jalankan server pengembangan (berjalan di http://localhost:3000):
   npm run dev

4. Build untuk produksi:
   npm run build

5. Pratinjau hasil build produksi:
   npm run preview

6. Pemeriksaan tipe TypeScript:
   npm run lint


--------------------------------------------------------------------------------
KONTROL PERMAINAN
--------------------------------------------------------------------------------
Mode Desktop (dapat diubah di menu Pengaturan):
- W / A / S / D  : Bergerak maju, kiri, mundur, kanan
- Mouse          : Menggerakkan sudut pandang kamera (sensitivitas default 0.70)
- Shift          : Berlari (Sprint)
- Space          : Melompat
- Klik Kiri      : Berinteraksi / menginspeksi objek budaya
- Tombol HP / UI : Membuka & menutup Smartphone (WhatsApp, Kamera, Galeri)
- Esc            : Membuka menu jeda / melepas kursor mouse

Mode Mobile:
- Analog Kiri    : Menggerakkan karakter
- Geser Layar    : Mengatur arah pandang kamera
- Tombol Lari    : Berlari
- Tombol Lompat  : Melompat
- Tombol HP      : Membuka Smartphone dalam game


--------------------------------------------------------------------------------
CATATAN PENGEMBANGAN
--------------------------------------------------------------------------------
- Progres cerita, nama pemain, dan preferensi pengaturan disimpan secara lokal
  pada localStorage browser.
- Apabila ingin mengganti model 3D bangunan atau peta, letakkan berkas .glb di
  dalam folder public/models/map/ lalu sesuaikan konfigurasinya pada
  public/models/map/manifest.json dan src/main.js.
