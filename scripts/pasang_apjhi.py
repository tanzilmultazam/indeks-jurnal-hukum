#!/usr/bin/env python3
"""Memasang tanda anggota APJHI dan status Scopus dari data/apjhi.csv.

Datanya berasal dari APJHI dan hanya mencakup jurnal anggota. Jurnal tanpa status Scopus
di sini belum tentu tidak terindeks Scopus.
"""
import csv
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402

KUARTIL = {"Q1", "Q2", "Q3", "Q4", "baru"}


def baca(berkas):
    with berkas.open(encoding="utf-8", newline="") as f:
        baris = list(csv.DictReader(f))
    for b in baris:
        if b["scopus_sourceid"] and not (re.fullmatch(r"\d+", b["scopus_sourceid"]) and b["sjr"] in KUARTIL):
            raise ValueError(f"Data Scopus tidak lengkap: {b}")
    if len({b["openalex_id"] for b in baris}) != len(baris):
        raise ValueError("ID jurnal ganda di data APJHI")
    return {b["openalex_id"]: b for b in baris}


def terapkan(jurnal, anggota):
    for j in jurnal:
        b = anggota.get(j["id"])
        j["apjhi"] = bool(b)
        j["scopus"] = [b["scopus_sourceid"], b["sjr"]] if b and b["scopus_sourceid"] else None


def main():
    berkas, anggota = AKAR / "site/data/jurnal.json", baca(AKAR / "data/apjhi.csv")
    d = json.loads(berkas.read_text(encoding="utf-8"))
    terapkan(d["jurnal"], anggota)
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    hilang = anggota.keys() - {j["id"] for j in d["jurnal"]}
    print(f"::notice::APJHI: {sum(j['apjhi'] for j in d['jurnal'])} anggota, {sum(bool(j['scopus']) for j in d['jurnal'])} Scopus, "
          f"{len(hilang)} tidak ada di data")


if __name__ == "__main__":
    main()
