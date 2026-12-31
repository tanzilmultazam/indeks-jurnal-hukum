#!/usr/bin/env python3
"""Memasang tanda anggota APJHI (data/apjhi.csv) dan status Scopus (data/scopus.csv).

Status Scopus dicocokkan menurut ISSN dengan Scopus Source List November 2026; kuartil SJR 2025 dari SCImago.
"""
import csv
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402

KUARTIL = {"Q1", "Q2", "Q3", "Q4", "baru", "terima"}  # baru: belum berkuartil; terima: diterima, belum tayang


def baca(berkas):
    with berkas.open(encoding="utf-8", newline="") as f:
        baris = list(csv.DictReader(f))
    for b in baris:
        if "sjr" in b and not (b["sjr"] in KUARTIL and re.fullmatch(r"" if b["sjr"] == "terima" else r"\d+", b["scopus_sourceid"])):
            raise ValueError(f"Data Scopus tidak lengkap: {b}")
    if len({b["openalex_id"] for b in baris}) != len(baris):
        raise ValueError(f"ID jurnal ganda di {berkas.name}")
    return {b["openalex_id"]: b for b in baris}


def terapkan(jurnal, anggota, scopus):
    for j in jurnal:
        b = scopus.get(j["id"])
        j["apjhi"] = j["id"] in anggota
        j["scopus"] = [b["scopus_sourceid"], b["sjr"]] if b else None


def main():
    berkas = AKAR / "site/data/jurnal.json"
    anggota, scopus = baca(AKAR / "data/apjhi.csv"), baca(AKAR / "data/scopus.csv")
    d = json.loads(berkas.read_text(encoding="utf-8"))
    terapkan(d["jurnal"], anggota, scopus)
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::{sum(j['apjhi'] for j in d['jurnal'])} anggota APJHI, {sum(bool(j['scopus']) for j in d['jurnal'])} Scopus")


if __name__ == "__main__":
    main()
