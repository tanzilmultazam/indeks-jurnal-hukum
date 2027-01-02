#!/bin/sh
# Pembaruan bulanan di server sendiri, tanpa GitHub Actions. Urutannya sama dengan .github/workflows/perbarui.yml.
# Perlu Python 3.12 ke atas, Node.js, dan kunci OpenAlex:  OPENALEX_API_KEY=... sh scripts/perbarui_semua.sh
cd "$(dirname "$0")/.." || exit 1
[ -n "$OPENALEX_API_KEY" ] || { echo "OPENALEX_API_KEY belum diisi"; exit 1; }
wajib() { python3 "scripts/$1.py" || { echo "GAGAL: $1; pembaruan dihentikan"; exit 1; }; }
boleh() { python3 "scripts/$1.py" || echo "GAGAL: $1; data lama tetap dipakai"; }
wajib bangun_indeks
boleh lacak_situs
wajib perbarui_situs
boleh lacak_penerbit
wajib perbarui_penerbit
boleh pasang_cabang
boleh bangun_peringkat
# Jalankan scripts/peringkat_bidang.py lalu scripts/bidang_penulis.py terpisah pada hari berikutnya, agar kuota harian OpenAlex cukup.
wajib pasang_apjhi
wajib pasang_sinta
wajib jenis_penerbit
wajib susun_penerbit
boleh hitung_afiliasi
boleh arsip_penulis  # perlu folder Git: membandingkan dengan commit terakhir
wajib buat_badge
echo "Selesai. Isi folder site/ siap disajikan."
