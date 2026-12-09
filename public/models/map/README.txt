================================================================
FOLDER PETA 3D PERMANEN (.GLB) — JEJAK TORAJA (600m x 600m)
================================================================

Cara menetapkan peta 3D buatan Blender kamu secara PERMANEN:

1. Salin file .glb berukuran 600m x 600m ke folder ini:
     public/models/map/tongkonan_map.glb

   (Jika nama file kamu berbeda, misalnya "desa_toraja.glb",
    taruh file tersebut di folder ini lalu ubah field "file"
    di dalam file manifest.json.)

2. Setelah file .glb diletakkan di sini, aplikasi akan OTOMATIS:
   - Memuat file .glb kamu secara permanen (termasuk kompresi Draco).
   - Menyembunyikan tombol sementara "Ganti Map (.glb)" di UI agar
     tampilan demo UAS bersih dan siap dipublikasikan.
   - Menempatkan pemain otomatis di titik spawn oranye (X: +45m, Z: +180m)
     dengan arah Utara (N) di sumbu -X dan ketinggian (Y) otomatis via raycast.
   - Mengaktifkan pencahayaan 3 sumber (HemisphereLight + DirectionalLight
     ShadowMap + SpotLight), PBR RoomEnvironment, PointerLockControls,
     Raycasting edukatif, Custom GLSL Shader Obor Adat, serta Render Distance
     165m (stabil >70 FPS) sesuai ketentuan Modul Proyek Akhir UAS 2026.
