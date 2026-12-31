#!/usr/bin/env python3
"""Mencari nama penerbit di Crossref dan DOAJ untuk jurnal yang penerbitnya kosong di OpenAlex.

Hasil mentah disimpan di data/penerbit_lacak.csv. Pemasangannya dilakukan perbarui_penerbit.py.
"""
import csv
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402

BERKAS = AKAR / "data/penerbit_lacak.csv"
KOLOM = ["openalex_id", "nama", "issn", "crossref", "doaj"]


def ambil(url):
    """Isi JSON, {} bila tidak ditemukan, None bila gagal."""
    for jeda in (2, 5, 0):
        try:
            p = urllib.request.Request(url, headers={"User-Agent": "NusaLex (https://github.com/tanzilmultazam/indeks-jurnal-hukum)"})
            with urllib.request.urlopen(p, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
        except (OSError, ValueError):
            pass
        time.sleep(jeda)
    print(f"Gagal: {url}", file=sys.stderr)
    return None


def dari_crossref(d):
    return " ".join(((d or {}).get("message") or {}).get("publisher", "").split())


def dari_doaj(d):
    for h in (d or {}).get("results") or []:
        nama = ((h.get("bibjson") or {}).get("publisher") or {}).get("name")
        if nama:
            return " ".join(nama.split())
    return ""


def cari(issn, pola, baca):
    for i in issn:
        nama = baca(ambil(pola.format(i)))
        time.sleep(0.3)
        if nama:
            return nama
    return ""


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    lama = {}
    if BERKAS.exists():
        with BERKAS.open(encoding="utf-8", newline="") as f:
            lama = {b["openalex_id"]: b for b in csv.DictReader(f)}
    for j in d["jurnal"]:
        if not j["terindeks"] or j.get("penerbit_openalex", j["penerbit"]):
            continue
        b = lama.get(j["id"], {})
        lama[j["id"]] = {"openalex_id": j["id"], "nama": j["nama"], "issn": ";".join(j["issn"]),
                         "crossref": cari(j["issn"], "https://api.crossref.org/journals/{}", dari_crossref) or b.get("crossref", ""),
                         "doaj": cari(j["issn"], "https://doaj.org/api/search/journals/issn:{}", dari_doaj) or b.get("doaj", "")}
    with BERKAS.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, KOLOM, lineterminator="\n")
        w.writeheader()
        w.writerows(sorted(lama.values(), key=lambda b: b["openalex_id"]))
    print(f"::notice::Penerbit: {len(lama)} dicari, {sum(bool(b['crossref'] or b['doaj']) for b in lama.values())} ditemukan")


if __name__ == "__main__":
    main()
