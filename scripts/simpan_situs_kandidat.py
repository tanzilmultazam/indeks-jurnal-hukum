#!/usr/bin/env python3
"""Simpan ISSN dan situs semua jurnal yang disaring, bahan validasi pemilihan oleh ahli."""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, ambil  # noqa: E402


def main():
    with open(AKAR / "data/audit_klasifikasi.csv", encoding="utf-8") as f:
        ids = [b["openalex_id"] for b in csv.DictReader(f)]
    with open(AKAR / "data/uji/situs_kandidat.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["openalex_id", "issn", "situs", "penerbit"])
        for i in range(0, len(ids), 50):
            d = ambil("sources", filter="openalex:" + "|".join(ids[i:i + 50]), per_page=50,
                      select="id,issn,homepage_url,host_organization_name")
            for s in d["results"]:
                w.writerow([s["id"].rsplit("/", 1)[-1], " ".join(s["issn"] or []), s["homepage_url"] or "", s["host_organization_name"] or ""])


if __name__ == "__main__":
    main()
