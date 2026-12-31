#!/usr/bin/env python3
"""Membuat badge SVG tiap jurnal ke site/badge/ (dijalankan saat situs diterbitkan).

  badge/<id>.svg            kelas Lex; bila belum dinilai, sama dengan badge terindeks
  badge/<id>-terindeks.svg  hanya menyatakan jurnal terindeks, tanpa kelas

Jurnal yang tidak (lagi) terindeks tetap mendapat berkas berwarna abu-abu, sehingga badge
yang terlanjur dipasang tidak menampilkan status lama atau gambar rusak.
"""
import csv
import json
import shutil
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
LEX = {1: ("A", "#e9b949", "#2b1d00"), 2: ("B", "#9b1430", "#fff"),
       3: ("C", "#28527a", "#fff"), 4: ("D", "#dde2ea", "#2f3646")}
BULAN = "Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des".split()


def svg(judul, baris, kanan, latar, dasar="#7f0d22", huruf="#fff", redup="#f6dfe3"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="260" height="80" viewBox="0 0 260 80" role="img" aria-label="{judul}">
<title>{judul}</title>
<clipPath id="s"><rect width="260" height="80" rx="10"/></clipPath>
<g clip-path="url(#s)" font-family="Arial,Helvetica,sans-serif"><rect width="260" height="80" fill="{dasar}"/>
<text x="14" y="33" font-size="23" font-weight="700" fill="{huruf}" textLength="94" lengthAdjust="spacingAndGlyphs">NusaLex</text>
<text x="14" y="51" font-size="10.5" fill="{redup}" textLength="152" lengthAdjust="spacingAndGlyphs">Indeks Jurnal Hukum Indonesia</text>
<text x="14" y="67" font-size="10.5" fill="{redup}">{baris}</text>
<rect x="182" width="78" height="80" fill="{latar}"/>{kanan}</g>
<rect x=".5" y=".5" width="259" height="79" rx="9.5" fill="none" stroke="#000" stroke-opacity=".18"/></svg>
'''


def tengah(teks, y, ukuran, warna, tebal=700):
    return (f'<text x="221" y="{y}" text-anchor="middle" font-size="{ukuran}" '
            f'font-weight="{tebal}" fill="{warna}">{teks}</text>')


def badge_kelas(t, jendela):
    h, latar, warna = LEX[t]
    return svg(f"NusaLex: Lex {h}, pengaruh sitasi {jendela[0]}–{jendela[1]}",
               f"Pengaruh sitasi {jendela[0]}–{jendela[1]}",
               tengah("Lex", 22, 13, warna) + tengah(h, 64, 44, warna), latar)


def badge_terindeks(tanggal):
    th, bl, _ = tanggal.split("-")
    centang = '<path d="M208 31l9 9 17-19" fill="none" stroke="#7f0d22" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    return svg("NusaLex: jurnal terindeks", f"Data {BULAN[int(bl) - 1]} {th}",
               centang + tengah("Terindeks", 64, 13, "#7f0d22"), "#fff")


def badge_luar():
    return svg("NusaLex: jurnal ini tidak terindeks saat ini", "Lihat situs NusaLex",
               tengah("Tidak", 37, 13, "#2f3646") + tengah("terindeks", 54, 13, "#2f3646"),
               "#dde2ea", "#eef0f4", "#3a4150", "#565d6e")


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    p = AKAR / "site/data/peringkat.json"
    pr = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    kelas = {b[0]: b[6] for b in pr.get("pengaruh", [])}
    tujuan = AKAR / "site/badge"
    shutil.rmtree(tujuan, ignore_errors=True)
    tujuan.mkdir(parents=True)
    indeks = {j["id"] for j in d["jurnal"] if j["terindeks"]}
    umum, luar = badge_terindeks(d["diperbarui"]), badge_luar()
    for i in indeks:
        (tujuan / f"{i}-terindeks.svg").write_text(umum, encoding="utf-8")
        isi = badge_kelas(kelas[i], pr["jendela"]) if i in kelas else umum
        (tujuan / f"{i}.svg").write_text(isi, encoding="utf-8")
    with (AKAR / "data/audit_klasifikasi.csv").open(encoding="utf-8", newline="") as f:
        lain = {b["openalex_id"] for b in csv.DictReader(f)} - indeks
    for i in lain:
        (tujuan / f"{i}.svg").write_text(luar, encoding="utf-8")
        (tujuan / f"{i}-terindeks.svg").write_text(luar, encoding="utf-8")
    print(f"Badge: {len(indeks)} jurnal terindeks, {len(lain)} tidak terindeks")


if __name__ == "__main__":
    main()
