# NusaLex: Indeks Jurnal Hukum Indonesia

Direktori jurnal hukum Indonesia yang disusun otomatis dari [OpenAlex](https://openalex.org). Tiap jurnal ditampilkan bersama kelas pengaruh sitasi (Lex A sampai D), status DOAJ, dan kelengkapan metadatanya (DOI, abstrak, referensi, ORCID, afiliasi, lisensi).

Indeks ini bukan akreditasi dan tidak menilai mutu telaah sejawat.

## Isi repositori

| Lokasi | Isi |
|---|---|
| `config.json` | Semua ambang klasifikasi dan syarat dasar |
| `data/kurasi.csv` | Keputusan manual yang mengalahkan hasil otomatis |
| `data/koreksi_nama.csv` | Nama lengkap jurnal yang terpotong di OpenAlex, dengan dasarnya |
| `data/koreksi_situs.csv` | Alamat situs jurnal yang dikoreksi manual |
| `data/apjhi.csv` | Jurnal anggota APJHI, dari APJHI |
| `data/scopus.csv` | Status Scopus (Source List November 2026) dan kuartil SJR 2025, dicocokkan menurut ISSN |
| `data/sinta.csv` | Peringkat SINTA terakhir tiap jurnal, dari OpenAlex dan situs SINTA |
| `data/cabang.csv` | Koreksi manual cabang hukum (hukum Islam atau lainnya) |
| `site/data/peta_dunia.json` | Bentuk negara untuk peta penulis, dari Natural Earth (domain publik) lewat world-atlas, dibuat `scripts/susun_peta_dunia.mjs` |
| `site/data/peta.json` | Bentuk 38 provinsi untuk halaman Peta, dari paket npm indonesia-geodata 0.1.3 (MIT), dibuat `scripts/susun_peta.py` |
| `data/padanan_lembaga.csv` | Nama lain lembaga penerbit yang tidak dikenali otomatis, untuk menghitung penulis internal |
| `data/provinsi_penerbit.csv` | Provinsi penerbit yang tidak tersedia di OpenAlex |
| `data/koreksi_penerbit.csv` | Nama penerbit yang sudah diperiksa, dengan dasarnya |
| `data/penerbit_lacak.csv` | Hasil mentah pencarian penerbit di Crossref, DOAJ, dan situs jurnal (otomatis) |
| `data/nama_lembaga.csv` | Pemisah lembaga berbeda yang namanya sama di OpenAlex: nama dan negara per ID |
| `data/lepas_afiliasi.csv` | Afiliasi yang keliru dicocokkan OpenAlex, dilepas di semua perhitungan. `pola` dan `kecuali` adalah ekspresi reguler pada teks afiliasi; `*` berarti semua lembaga |
| `data/bukan_karya.csv` | Karya yang keliru ditempelkan OpenAlex ke seorang penulis |
| `data/gabung_penulis.csv` | Profil penulis terpecah yang digabungkan manual, dengan dasarnya |
| `data/hapus_penulis.csv` | Permintaan hapus arsip penulis |
| `data/jenis_penerbit.csv` | Koreksi manual jenis penerbit (PTN, PTS, lembaga negara, nonpemerintah, swasta) |
| `data/situs_artikel.csv` | Alamat situs yang dilacak dari artikel terbaru (otomatis) |
| `data/audit_klasifikasi.csv` | Hasil klasifikasi seluruh kandidat, termasuk yang ditolak |
| `data/topik.csv` | Topik OpenAlex pada jurnal yang masuk |
| `scripts/bangun_indeks.py` | Pengambilan dan pengolahan data (Python 3.12, tanpa dependensi) |
| `scripts/bangun_peringkat.py` | Pengaruh sitasi per artikel (ternormalisasi per tahun, dengan rentang bootstrap) serta total sitasi jurnal dan penulis, tanpa sitasi sendiri |
| `scripts/jenis_penerbit.py` | Mengelompokkan penerbit dan afiliasi penulis dari nama, domain situs, dan koreksi manual |
| `scripts/susun_penerbit.py` | Menyatukan jurnal per penerbit untuk halaman penerbit dan uji sitasi penerbit yang sama |
| `scripts/hitung_afiliasi.py`, `scripts/edisi.py` | Penulis internal, afiliasi, negara, dan keberagaman penulis per edisi |
| `scripts/peringkat_bidang.py`, `scripts/bidang_penulis.py` | Penulis per bidang hukum dan bidang tulisan tiap penulis, dari `data/kamus_bidang.json` |
| `scripts/lembaga_penulis.py` | Penulis per universitas dan lembaga, serta daftar lembaga luar negeri (`site/lembaga_asing.js`) |
| `scripts/arsip_penulis.py` | Arsip profil penulis yang keluar dari semua daftar |
| `scripts/pasang_sinta.py`, `scripts/pasang_apjhi.py` | Memasang peringkat SINTA, status Scopus, dan keanggotaan APJHI |
| `site/` | Situs statis; data di `site/data/jurnal.json` dan `jurnal.csv` |

## Pembaruan

Alur kerja **Perbarui indeks** berjalan tanggal 3 setiap bulan, dan setiap kali `config.json`, `data/kurasi.csv`, atau `scripts/bangun_indeks.py` berubah. **Susun penulis per bidang** berjalan pada hari yang sama pukul 11.17 WIB, setelah kuota harian OpenAlex terisi lagi. Alur lain memperbarui bagiannya sendiri. Cara hitung yang berlaku dijelaskan di halaman Metode situs; bila kode diubah, halaman itu ikut diubah.

Peringkat sitasi memerlukan kunci API OpenAlex. Daftar jurnal dapat dibangun tanpa kunci, tetapi kuotanya kecil dan dapat habis dipakai bersama. Buat kunci gratis di <https://openalex.org/settings/api>, lalu simpan di *Settings > Secrets and variables > Actions* dengan nama `OPENALEX_API_KEY`. Jangan menaruh kunci di berkas mana pun.

## Badge

`scripts/buat_badge.py` membuat badge SVG tiap jurnal saat situs diterbitkan (`badge/<id>.svg` dan `badge/<id>-terindeks.svg`). Kode pasangnya tersedia di halaman profil jurnal. Berkasnya tidak disimpan di repositori.

## Memasang di tempat lain

Lihat [PANDUAN_PASANG.md](PANDUAN_PASANG.md). `scripts/pindah_alamat.py` mengganti alamat situs dan repositori, dan `scripts/perbarui_semua.sh` memperbarui data tanpa GitHub Actions.

## Kurasi

Tambahkan satu baris ke `data/kurasi.csv`:

```csv
openalex_id,keputusan,alasan,penilai,tanggal
S0000000000,keluar,Jurnal pengabdian masyarakat,Nama penilai,2027-01-15
```

`keputusan` berisi `inti`, `terkait`, atau `keluar`. Alasan wajib diisi dan akan tampil di halaman jurnal. Penilai sebaiknya tidak memutus jurnal yang ia kelola sendiri.

## Menjalankan di komputer sendiri

```sh
python scripts/bangun_indeks.py
python -m http.server -d site
```

Pengujian: `pip install pytest && pytest`.

## Sumber data

Data OpenAlex berlisensi CC0. Kelas Lex adalah istilah indeks ini, bukan akreditasi pemerintah.

## Hak cipta

© 2026 Mochammad Tanzil Multazam ([ORCID](https://orcid.org/0000-0002-6373-1199)). Dibuat untuk Asosiasi Pengelola Jurnal Hukum Indonesia (APJHI). Hak cipta mencakup rancangan, kode program, dan teks. Data mengikuti ketentuan sumbernya, dan logo serta nama APJHI milik APJHI.

## Bahasa

Situs tersedia dalam bahasa Indonesia (bawaan) dan Inggris (`?lang=en`). Teks pendek Inggris ada di `site/aplikasi.js`, berdampingan dengan teks Indonesianya. Halaman Metode dan Tentang versi Inggris ada di `site/inggris.js`. Setiap perubahan teks Indonesia perlu diikuti di versi Inggrisnya.
