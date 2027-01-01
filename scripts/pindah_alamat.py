#!/usr/bin/env python3
"""Mengganti alamat situs dan repositori di seluruh kode, saat NusaLex dipasang di tempat lain.

  python3 scripts/pindah_alamat.py --situs https://nusalex.contoh.org/ --repo https://github.com/akun/nama-repo

Alamat yang sekarang dibaca dari site/aplikasi.js, jadi skrip ini bisa dijalankan berulang kali.
"""
import argparse
import re
from pathlib import Path

AKAR = Path(__file__).resolve().parents[1]
BERKAS = ["site/aplikasi.js", "site/index.html", "site/inggris.js", "scripts/*.py"]


def baca(teks, nama):
    return re.search(rf'^const {nama} = "([^"]+)"', teks, re.M)[1]


def ganti(akar, situs=None, repo=None):
    teks, tukar = (akar / "site/aplikasi.js").read_text(encoding="utf-8"), []
    for baru, nama in ((situs, "ALAMAT"), (repo, "REPO")):
        if baru:
            if not re.match(r"https?://[^\s\"'<>]+$", baru):
                raise SystemExit(f"Alamat tidak sah: {baru}")
            baru = baru.rstrip("/") + ("/" if nama == "ALAMAT" else "")
            tukar.append((baca(teks, nama).split("://")[1], baru.split("://")[1], baca(teks, nama), baru))
    berubah = []
    for pola in BERKAS:
        for f in sorted(akar.glob(pola)):
            lama = isi = f.read_text(encoding="utf-8")
            for pendek, pendek_baru, penuh, penuh_baru in tukar:
                isi = isi.replace(penuh, penuh_baru).replace(pendek, pendek_baru)
            if isi != lama:
                f.write_text(isi, encoding="utf-8")
                berubah.append(str(f.relative_to(akar)))
    return berubah


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--situs", help="alamat situs yang baru")
    p.add_argument("--repo", help="alamat repositori GitHub yang baru, untuk tautan laporan koreksi")
    a = p.parse_args()
    if not (a.situs or a.repo):
        p.error("isi --situs, --repo, atau keduanya")
    print("Diubah:", ", ".join(ganti(AKAR, a.situs, a.repo)) or "tidak ada")
