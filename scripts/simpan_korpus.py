#!/usr/bin/env python3
"""Simpan sitasi bersih tiap artikel dalam jendela penilaian, bahan uji kepekaan ambang.

Keluaran: data/uji/artikel.csv.gz (artikel, jurnal, tahun, sitasi tanpa jurnal yang sama).
"""
import csv
import gzip
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from bangun_peringkat import ambil_korpus, bersih_per_karya, periksa_kuota  # noqa: E402


def main():
    periksa_kuota()
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    korpus = ambil_korpus(jurnal)
    if len(korpus) < 0.7 * sum(j["karya"] for j in jurnal):
        raise RuntimeError("Korpus tidak lengkap.")
    bersih, (awal, akhir) = bersih_per_karya(korpus), d["jendela"]
    teks = io.StringIO()
    w = csv.writer(teks, lineterminator="\n")
    w.writerow(["artikel", "jurnal", "tahun", "sitasi_bersih"])
    n = 0
    for i in sorted(korpus):
        if awal <= korpus[i]["tahun"] <= akhir:
            w.writerow([i, korpus[i]["jurnal"], korpus[i]["tahun"], bersih[i]])
            n += 1
    (AKAR / "data/uji").mkdir(exist_ok=True)
    (AKAR / "data/uji/artikel.csv.gz").write_bytes(gzip.compress(teks.getvalue().encode(), mtime=0))
    print(f"::notice::{n} artikel disimpan")


if __name__ == "__main__":
    main()
