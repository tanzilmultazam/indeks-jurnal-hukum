#!/usr/bin/env python3
"""Memperbaiki alamat situs jurnal, karena alamat di OpenAlex sering tertinggal.

Urutan kepercayaan: data/koreksi_situs.csv, DOAJ, data/situs_artikel.csv (tautan artikel terbaru),
lalu OpenAlex.
"""
import csv
import json
import sys
import time
import urllib.request
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, tulis_csv_jurnal  # noqa: E402


def sah(url):
    return isinstance(url, str) and url.lower().startswith(("http://", "https://"))


def dari_doaj(issn):
    """Alamat situs menurut DOAJ, atau None bila gagal atau tidak ada."""
    for i in issn:
        try:
            permintaan = urllib.request.Request(f"https://doaj.org/api/search/journals/issn:{i}",
                                                headers={"User-Agent": "NusaLex (github.com/tanzilmultazam/indeks-jurnal-hukum)"})
            with urllib.request.urlopen(permintaan, timeout=30) as r:
                hasil = json.load(r).get("results") or []
            time.sleep(0.6)
            for h in hasil:
                url = ((h.get("bibjson") or {}).get("ref") or {}).get("journal")
                if sah(url):
                    return url.strip()
        except (OSError, ValueError) as e:
            print(f"DOAJ {i}: {e}", file=sys.stderr)
            time.sleep(2)
    return None


def terapkan(jurnal, koreksi, cari=dari_doaj, artikel=None):
    artikel = artikel or {}
    for j in jurnal:
        if j.get("situs_sumber", "openalex") == "openalex":
            j["situs_openalex"] = j["situs"]
        if j["id"] in koreksi:
            j["situs"], j["situs_sumber"] = koreksi[j["id"]], "kurasi"
            continue
        url = cari(j["issn"]) if j["doaj"] else None
        if url:
            j["situs"], j["situs_sumber"] = url, "doaj"
        elif j.get("situs_sumber") == "doaj" and j["doaj"]:
            pass  # DOAJ sedang gagal: pertahankan hasil sebelumnya
        elif j["id"] in artikel:
            j["situs"], j["situs_sumber"] = artikel[j["id"]], "artikel"
        else:
            j["situs"], j["situs_sumber"] = j.get("situs_openalex"), "openalex"
    return Counter(j["situs_sumber"] for j in jurnal)


def baca_koreksi(berkas):
    with berkas.open(encoding="utf-8", newline="") as f:
        k = {b["openalex_id"].strip(): b["situs"].strip() for b in csv.DictReader(f)}
    salah = [i for i, u in k.items() if not sah(u)]
    if salah:
        raise ValueError(f"Alamat tidak sah untuk {salah}")
    return k


def main():
    berkas = AKAR / "site/data/jurnal.json"
    d = json.loads(berkas.read_text(encoding="utf-8"))
    lama = {j["id"]: j["situs"] for j in d["jurnal"]}
    a = AKAR / "data/situs_artikel.csv"
    hitung = terapkan(d["jurnal"], baca_koreksi(AKAR / "data/koreksi_situs.csv"),
                      artikel=baca_koreksi(a) if a.exists() else {})
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    p = AKAR / "site/data/peringkat.json"
    tulis_csv_jurnal(d, json.loads(p.read_text(encoding="utf-8")) if p.exists() else {})
    ubah = sum(lama[j["id"]] != j["situs"] for j in d["jurnal"])
    print(f"::notice::Situs: {dict(hitung)}, {ubah} alamat berubah")


if __name__ == "__main__":
    main()
