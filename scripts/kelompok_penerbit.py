#!/usr/bin/env python3
"""Mengenali jurnal yang diterbitkan lembaga yang sama, dari nama penerbit atau domain situsnya."""
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlparse

LEMBAGA = Path(__file__).resolve().parents[1] / "site/lembaga.js"
RESMI = (".ac.id", ".go.id")  # hanya domain ini yang pasti milik satu lembaga; domain lain sering dipakai bersama
# Domain berbeda milik penerbit yang sama (biasanya karena lembaganya berganti nama).
PADANAN = {"iainsalatiga.ac.id": "uinsalatiga.ac.id", "saburai.id": "saburai.ac.id"}
BUKAN_LEMBAGA = {"my.id", "web.id", "blogspot.com", "wordpress.com", "github.io"}


def nama_indonesia(nama):
    """Memakai pemetaan yang sama dengan situs, agar 'University of Mataram' = 'Universitas Mataram'."""
    kode = ("const {lembaga}=require(process.argv[1]);"
            "const n=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(n.map(lembaga)))")
    hasil = subprocess.run(["node", "-e", kode, str(LEMBAGA)], input=json.dumps(nama), capture_output=True, text=True, check=True)
    return dict(zip(nama, json.loads(hasil.stdout)))


def domain(url):
    h = (urlparse(url or "").hostname or "").lower().split(".")
    if len(h) < 2:
        return None
    n = 3 if len(h) > 2 and h[-1] == "id" and h[-2] in {"ac", "or", "co", "go", "sch", "my", "web"} else 2
    d = ".".join(h[-n:])
    return None if d in BUKAN_LEMBAGA or d.startswith(("www.",)) else d


def kelompokkan(jurnal):
    """Peta ID jurnal ke nomor kelompok penerbit; jurnal yang berbagi nama atau domain resmi masuk satu kelompok.

    Aturannya sama dengan halaman penerbit (susun_penerbit.py), agar "penerbit yang sama" berarti sama di seluruh situs.
    """
    peta = nama_indonesia(sorted({j["penerbit"] for j in jurnal if j["penerbit"]}))
    induk = {}

    def akar(x):
        while induk.setdefault(x, x) != x:
            induk[x] = x = induk[induk[x]]
        return x

    for j in jurnal:
        kunci = [("j", j["id"])]
        if j["penerbit"]:
            kunci.append(("n", re.sub(r"[^a-z0-9]+", " ", peta[j["penerbit"]].lower()).strip()))
        d = domain(j["situs"])
        d = PADANAN.get(d, d)
        if d and d.endswith(RESMI):
            kunci.append(("d", d))
        for k in kunci[1:]:
            induk[akar(k)] = akar(kunci[0])
    return {j["id"]: akar(("j", j["id"])) for j in jurnal}
