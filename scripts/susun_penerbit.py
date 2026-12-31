#!/usr/bin/env python3
"""Menyatukan jurnal terindeks per penerbit untuk halaman penerbit di situs.

Jurnal disatukan bila nama penerbitnya sama atau situsnya berada di domain kampus/pemerintah yang sama.
Hasilnya: j["pn"] (kode penerbit) dan daftar nama penerbit di jurnal.json.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from kelompok_penerbit import domain, nama_indonesia  # noqa: E402

RESMI = (".ac.id", ".go.id")
# Domain berbeda milik penerbit yang sama (biasanya karena lembaganya berganti nama).
PADANAN = {"iainsalatiga.ac.id": "uinsalatiga.ac.id", "saburai.id": "saburai.ac.id"}


def pilih_nama(daftar):
    """Nama lembaga induk didahulukan dari nama unit, percetakan, atau nama lama."""
    def nilai(x):
        n, jumlah = x
        return (bool(re.match(r"Universitas|Institut|Sekolah Tinggi|Politeknik", n)) and "(" not in n and "Press" not in n,
                n.startswith("Universitas"), jumlah, len(n), n)
    return max(Counter(daftar).items(), key=nilai)[0]


def kode(nama):
    return re.sub(r"[^a-z0-9]+", "-", nama.lower()).strip("-")[:70]


def susun(jurnal, peta):
    """Mengisi j["pn"] pada jurnal terindeks yang penerbitnya tercatat; mengembalikan {kode: nama}."""
    induk = {}

    def akar(x):
        while induk.setdefault(x, x) != x:
            x = induk[x]
        return x

    ada = [j for j in jurnal if j["terindeks"] and j["penerbit"]]
    for j in jurnal:
        j.pop("pn", None)
    for j in ada:
        n = ("n", re.sub(r"[^a-z0-9]+", " ", peta[j["penerbit"]].lower()).strip())
        induk[akar(("j", j["id"]))] = akar(n)
        d = domain(j["situs"])
        d = PADANAN.get(d, d)
        if d and d.endswith(RESMI):
            induk[akar(("d", d))] = akar(n)
    grup = defaultdict(list)
    for j in ada:
        grup[akar(("j", j["id"]))].append(j)
    nama = {}
    for g in sorted(grup.values(), key=lambda g: (-len(g), min(j["id"] for j in g))):
        n = pilih_nama([peta[j["penerbit"]] for j in g])
        k = kode(n)
        while k in nama:
            k += "-2"
        nama[k] = n
        for j in g:
            j["pn"] = k
    return dict(sorted(nama.items()))


def main():
    berkas = AKAR / "site/data/jurnal.json"
    d = json.loads(berkas.read_text(encoding="utf-8"))
    d["penerbit"] = susun(d["jurnal"], nama_indonesia(sorted({j["penerbit"] for j in d["jurnal"] if j["penerbit"]})))
    berkas.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::{len(d['penerbit'])} penerbit dari {sum('pn' in j for j in d['jurnal'])} jurnal terindeks")


if __name__ == "__main__":
    main()
