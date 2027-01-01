#!/usr/bin/env python3
"""Menentukan cabang tiap jurnal terindeks: hukum Islam atau hukum lainnya.

Dasarnya porsi artikel yang topik utamanya studi Islam (topik_hukum_islam di config.json), nama jurnal, lalu
koreksi manual di data/cabang.csv. Hasilnya j["porsi_islam"] dan j["cabang"]. Kelas Lex tidak memakai cabang.
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, NAMA_HUKUM_ISLAM, ambil  # noqa: E402

CABANG = {"islam", "umum"}
BUKAN_CABANG = re.compile(r"\buniversitas islam\b|\bfakultas syari\W?ah( dan hukum)?\b", re.I)  # nama lembaga, bukan bidang
NAMA_LAIN = re.compile(r"\b(kes)?yari\W?ah?a?n?\b|\bsyar\W?iah\b|\bsyariah\b|\bsharia\b|\bmazhab\b|\bislam\w*\b|\bwakaf\b", re.I)


def bernama_islam(nama):
    n = BUKAN_CABANG.sub(" ", nama)
    return bool(NAMA_HUKUM_ISLAM.search(n) or NAMA_LAIN.search(n))


def hitung_porsi(jurnal, jendela, topik):
    """Porsi artikel pada jendela penilaian yang topik utamanya studi Islam; satu panggilan untuk 100 jurnal."""
    peta = {j["id"]: j for j in jurnal}
    ids = list(peta)
    for j in jurnal:
        j["porsi_islam"] = 0
    for i in range(0, len(ids), 100):
        d = ambil("works", group_by="primary_location.source.id", per_page=100,
                  filter=f"primary_location.source.id:{'|'.join(ids[i:i + 100])},type:article|review,"
                         f"publication_year:{jendela[0]}-{jendela[1]},primary_topic.id:{'|'.join(topik)}")
        for g in d["group_by"]:
            j = peta.get(g["key"].rsplit("/", 1)[-1])
            if j and j["n"]:
                j["porsi_islam"] = round(min(1, g["count"] / j["n"]), 3)


def tentukan(j, cfg, koreksi):
    if j["id"] in koreksi:
        return koreksi[j["id"]]
    batas = cfg["porsi_bernama"] if bernama_islam(j["nama"]) else cfg["porsi"]
    return "islam" if j["porsi_islam"] >= batas else "umum"


def baca_koreksi(berkas):
    with berkas.open(encoding="utf-8", newline="") as f:
        baris = list(csv.DictReader(f))
    for b in baris:
        if b["cabang"] not in CABANG or not (b["alasan"] or "").strip():
            raise ValueError(f"Koreksi cabang tidak sah: {b}")
    return {b["openalex_id"]: b["cabang"] for b in baris}


def main():
    berkas = AKAR / "site/data/jurnal.json"
    d, cfg = json.loads(berkas.read_text(encoding="utf-8")), json.loads((AKAR / "config.json").read_text(encoding="utf-8"))
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    if any("porsi_islam" not in j for j in jurnal):
        hitung_porsi(jurnal, d["jendela"], cfg["topik_hukum_islam"])
    koreksi = baca_koreksi(AKAR / "data/cabang.csv")
    for j in jurnal:
        j["cabang"] = tentukan(j, cfg["cabang"], koreksi)
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::Cabang: {dict(Counter(j['cabang'] for j in jurnal))}")


if __name__ == "__main__":
    main()
