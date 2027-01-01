# Memasang NusaLex di tempat lain

NusaLex adalah situs statis: tidak memerlukan basis data, PHP, atau server khusus. Semua datanya berupa berkas JSON dan CSV.

## Isi cadangan

| Nama | Isi | Untuk |
|---|---|---|
| `1_situs_siap_unggah/` | Situs lengkap dengan data dan badge | Langsung diunggah ke hosting mana pun |
| `2_kode_dan_data/` | Seluruh kode, data sumber, koreksi manual, dan alur kerja | Mengubah situs dan memperbarui datanya |
| `3_riwayat.bundle` | Repositori Git lengkap dengan riwayat perubahannya | Memulihkan repositori GitHub |
| `SHA256SUMS.txt` | Sidik jari tiap berkas | Memeriksa keutuhan: `sha256sum -c SHA256SUMS.txt` |

Kunci API OpenAlex **tidak** ada di cadangan ini. Kunci itu hanya tersimpan sebagai secret di GitHub.

## Cara A: hosting biasa (cPanel, Nginx, Apache)

1. Ganti alamatnya lebih dulu (lihat "Mengganti alamat"), atau lewati bila hanya untuk uji coba.
2. Unggah isi `1_situs_siap_unggah/` ke folder situs, misalnya `public_html`. Subfolder juga bisa.
3. Buka alamatnya. Tidak ada langkah lain.

Membuka `index.html` dengan klik dua kali tidak berfungsi, karena peramban memblokir data dari berkas lokal. Untuk mencoba di komputer sendiri:

```sh
python3 -m http.server -d 1_situs_siap_unggah
```

lalu buka <http://localhost:8000>.

## Cara B: GitHub Pages, dengan pembaruan otomatis (disarankan)

1. Buat repositori baru yang kosong dan publik di GitHub.
2. Pulihkan repositorinya:

   ```sh
   git clone -b main 3_riwayat.bundle nusalex
   cd nusalex
   git remote set-url origin https://github.com/AKUN/NAMA-REPO.git
   python3 scripts/pindah_alamat.py --situs https://AKUN.github.io/NAMA-REPO/ --repo https://github.com/AKUN/NAMA-REPO
   git commit -am "Pindah alamat"
   ```

3. Di GitHub, buka **Settings > Pages** dan pilih **GitHub Actions** sebagai sumbernya.
4. Di **Settings > Secrets and variables > Actions**, buat secret `OPENALEX_API_KEY`. Kuncinya gratis di <https://openalex.org/settings/api>.
5. Jalankan `git push -u origin main`. Situs terbit dalam satu atau dua menit.

Datanya lalu diperbarui sendiri tanggal 3 tiap bulan. Dorongan pertama juga dapat memicu perhitungan penuh, yang memakai lebih dari separuh kuota gratis harian OpenAlex.

## Mengganti alamat

Alamat situs dipakai di kode badge dan pratinjau tautan, sedangkan alamat repositori dipakai di tautan "Laporkan data keliru".

```sh
cd 2_kode_dan_data
python3 scripts/pindah_alamat.py --situs https://nusalex.contoh.org/
python3 scripts/buat_badge.py
```

Setelah itu, unggah isi `2_kode_dan_data/site/`, yang sekarang sudah memuat alamat baru dan badge.

## Pembaruan data tanpa GitHub

Perlu Python 3.12 ke atas dan Node.js. Tidak ada paket tambahan.

```sh
cd 2_kode_dan_data
OPENALEX_API_KEY=kunci_anda sh scripts/perbarui_semua.sh
```

Contoh jadwal cron, tanggal 3 pukul 03.17: `17 3 3 * * cd /alamat/2_kode_dan_data && OPENALEX_API_KEY=... sh scripts/perbarui_semua.sh`

## Yang perlu diperhatikan

- **Badge lama.** Badge yang sudah dipasang di situs jurnal tetap mengambil gambar dari alamat lama. Jangan matikan situs lama sebelum jurnal-jurnal itu mengganti kodenya, atau pakai domain tetap sejak awal.
- **Dua situs.** Bila situs lama dan baru sama-sama diperbarui dari OpenAlex pada hari berbeda, angkanya bisa sedikit berbeda.
- **Internet.** Huruf diambil dari Google Fonts, dan daftar artikel di kartu edisi diambil langsung dari OpenAlex. Bagian lain tetap berfungsi tanpa keduanya.
- **Data manual.** Status Scopus, SINTA dari situs SINTA, dan keanggotaan APJHI tidak diperbarui otomatis sepenuhnya. Berkasnya ada di `data/`.
- **Hak cipta.** Rancangan, kode, dan teks © 2026 Mochammad Tanzil Multazam. Logo dan nama APJHI milik APJHI. Data mengikuti ketentuan sumbernya.
