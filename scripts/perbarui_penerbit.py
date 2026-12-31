#!/usr/bin/env python3
"""Memasang nama penerbit yang sudah diperiksa.

Urutan: data/koreksi_penerbit.csv, OpenAlex, lalu Crossref/DOAJ (data/penerbit_lacak.csv).
Crossref mencatat pendaftar DOI, yang tidak selalu sama dengan penerbit, jadi hanya dipakai bila yang lain kosong.
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402


def terapkan(jurnal, koreksi, lacak):
    for j in jurnal:
        asli = j.setdefault("penerbit_openalex", j["penerbit"])
        kunci = next((k for k in (j["id"], asli) if k and k in koreksi), None)
        b = lacak.get(j["id"], {})
        if kunci:
            j["penerbit"], j["penerbit_sumber"] = koreksi[kunci] or None, "kurasi"
        elif asli:
            j["penerbit"], j["penerbit_sumber"] = asli, "openalex"
        else:
            j["penerbit"], j["penerbit_sumber"] = b.get("crossref") or b.get("doaj") or None, "crossref"
        if not j["penerbit"]:
            j["penerbit_sumber"] = None
    return Counter(j["penerbit_sumber"] or "kosong" for j in jurnal if j["terindeks"])


def baca(berkas, kunci):
    if not berkas.exists():
        return {}
    with berkas.open(encoding="utf-8", newline="") as f:
        return {b[kunci].strip(): b for b in csv.DictReader(f)}


def baca_koreksi(berkas):
    isi = baca(berkas, "kunci")
    if tanpa := [k for k, b in isi.items() if not (b["dasar"] or "").strip()]:
        raise ValueError(f"Dasar koreksi wajib diisi: {tanpa}")
    return {k: b["penerbit"].strip() for k, b in isi.items()}


def main():
    berkas = AKAR / "site/data/jurnal.json"
    d = json.loads(berkas.read_text(encoding="utf-8"))
    hitung = terapkan(d["jurnal"], baca_koreksi(AKAR / "data/koreksi_penerbit.csv"), baca(AKAR / "data/penerbit_lacak.csv", "openalex_id"))
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::Penerbit: {dict(hitung)}")


if __name__ == "__main__":
    main()
