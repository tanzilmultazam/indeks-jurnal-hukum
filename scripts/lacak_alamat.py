#!/usr/bin/env python3
"""Mengutip alamat penerbit dari situs jurnal, untuk jurnal terbitan asosiasi, yayasan, dan swasta.

Hasil mentah disimpan di data/alamat_lacak.csv untuk diperiksa. Provinsi yang sudah dipastikan dicatat di data/provinsi_penerbit.csv.
"""
import csv
import html
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402

BERKAS = AKAR / "data/alamat_lacak.csv"
KAMPUS = {"ptn", "pts"}
PENANDA = re.compile(r"\b(?:jl\.?|jln\.?|jalan|alamat|address|sekretariat|secretariat|street|kab(?:upaten|\.)|kota|perum(?:ahan)?)\b", re.I)
KODE_POS = re.compile(r"\b[1-9]\d{4}\b")


def teks_halaman(isi):
    isi = re.sub(r"<(script|style|noscript)\b.*?</\1>|<!--.*?-->", " ", isi, flags=re.S | re.I)
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", isi)).split())


def kutipan(teks, n=3):
    """Potongan di sekitar penanda alamat; yang memuat jalan dan kode pos didahulukan."""
    ada = []
    for m in PENANDA.finditer(teks):
        a, b = max(0, m.start() - 40), m.end() + 170
        if ada and a < ada[-1][1] - 60:
            continue
        k = teks[a:b]
        nilai = 2 * bool(re.search(r"\bj(?:l|ln|alan)\b", k, re.I)) + 2 * bool(KODE_POS.search(k)) + bool(re.search(r"alamat|address|indonesia", k, re.I))
        ada.append((nilai, b, k))
    hasil = []
    for nilai, _, k in sorted(ada, key=lambda x: -x[0]):
        if nilai >= 2 and k not in hasil:
            hasil.append(k)
    return " || ".join(hasil[:n])


def buka(url):
    p = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; NusaLex; +https://github.com/tanzilmultazam/indeks-jurnal-hukum)"})
    with urllib.request.urlopen(p, timeout=25) as r:
        return teks_halaman(r.read(3_000_000).decode("utf-8", "replace"))


def dari_situs(j):
    if not (j["situs"] or "").startswith("http"):
        return "", "tanpa alamat situs"
    dasar, galat = re.sub(r"/index/?$", "", j["situs"].rstrip("/")), ""
    for alamat in (dasar + "/about/contact", dasar, dasar + "/about"):
        try:
            k = kutipan(buka(alamat))
            if k:
                return alamat, k
        except (OSError, ValueError) as e:
            galat = f"gagal: {str(e)[:60]}"
    return "", galat or "tidak ditemukan"


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    perlu = [j for j in d["jurnal"] if j["terindeks"] and j.get("jenis") not in KAMPUS]
    with ThreadPoolExecutor(12) as ex:
        hasil = list(ex.map(dari_situs, perlu))
    with BERKAS.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["pn", "openalex_id", "nama", "penerbit", "halaman", "kutipan"])
        w.writerows(sorted([j.get("pn", ""), j["id"], j["nama"], j["penerbit"], a, k] for j, (a, k) in zip(perlu, hasil)))
    print(f"::notice::Alamat: {sum(bool(a) for a, _ in hasil)} dari {len(perlu)} jurnal")


if __name__ == "__main__":
    main()
