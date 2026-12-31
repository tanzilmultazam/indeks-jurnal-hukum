#!/usr/bin/env python3
"""Memasang peringkat SINTA: dari OpenAlex, dilengkapi catatan di data/sinta.csv.

Daftar SINTA di OpenAlex hanya memuat jurnal yang akreditasinya mencakup tahun edisi daftar itu.
Jurnal yang masanya lewat hilang dari sana, padahal situs SINTA masih menampilkan peringkatnya.
Karena itu peringkat terakhir disimpan di sini bersama tahun akhirnya ("sampai").
"""
import csv
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, tulis_csv, tulis_csv_jurnal  # noqa: E402

KOLOM = ["openalex_id", "nama", "peringkat", "sampai", "edisi", "sumber"]


def baca(berkas):
    if not berkas.exists():
        return {}
    with berkas.open(encoding="utf-8", newline="") as f:
        baris = list(csv.DictReader(f))
    for b in baris:
        if not (re.fullmatch(r"[1-6]", b["peringkat"]) and re.fullmatch(r"(20\d\d)?", b["sampai"]) and re.fullmatch(r"20\d\d-\d\d-\d\d", b["edisi"])):
            raise ValueError(f"Data SINTA tidak sah: {b}")
    if len({b["openalex_id"] for b in baris}) != len(baris):
        raise ValueError("ID jurnal ganda di data SINTA")
    return {b["openalex_id"]: b for b in baris}


def terapkan(jurnal, catatan, edisi):
    """Mengisi j["akreditasi"] = [peringkat, tahun akhir bila sudah lewat] dan mengembalikan catatan terbaru."""
    baru = dict(catatan)
    for j in jurnal:
        b, s = catatan.get(j["id"]), j.get("sinta")
        # Hasil pemeriksaan di situs SINTA menang sampai OpenAlex memuat edisi yang lebih baru.
        periksa = b and b["sumber"] == "situs SINTA" and (not edisi or b["edisi"] >= edisi)
        if s and edisi and not periksa:
            b = {"openalex_id": j["id"], "peringkat": str(s), "sampai": "", "edisi": edisi, "sumber": "OpenAlex"}
        elif b and not s and edisi and not b["sampai"] and edisi > b["edisi"]:
            # Hilang dari daftar terbaru: masa akreditasinya mencakup tahun edisi terakhir yang memuatnya.
            b = {**b, "sampai": b["edisi"][:4]}
        if b:
            baru[j["id"]] = {**b, "nama": j["nama"]}
        j["akreditasi"] = [int(b["peringkat"]), int(b["sampai"]) if b["sampai"] else None] if b else None
    return baru


def main():
    berkas, simpan = AKAR / "site/data/jurnal.json", AKAR / "data/sinta.csv"
    d = json.loads(berkas.read_text(encoding="utf-8"))
    catatan = terapkan(d["jurnal"], baca(simpan), d.get("versi_sinta"))
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tulis_csv(simpan, KOLOM, [[b[k] for k in KOLOM] for _, b in sorted(catatan.items())])
    peringkat = AKAR / "site/data/peringkat.json"
    tulis_csv_jurnal(d, json.loads(peringkat.read_text(encoding="utf-8")) if peringkat.exists() else {})
    ada = [j["akreditasi"] for j in d["jurnal"] if j["akreditasi"]]
    print(f"::notice::SINTA: {len(ada)} berperingkat, {sum(bool(a[1]) for a in ada)} di antaranya sudah lewat masanya")


if __name__ == "__main__":
    main()
