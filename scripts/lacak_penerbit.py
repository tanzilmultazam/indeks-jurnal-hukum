#!/usr/bin/env python3
"""Mencari nama penerbit di Crossref, DOAJ, dan situs jurnal, untuk jurnal yang penerbitnya kosong di OpenAlex.

Hasil mentah disimpan di data/penerbit_lacak.csv. Pemasangannya dilakukan perbarui_penerbit.py.
"""
import csv
import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402

BERKAS = AKAR / "data/penerbit_lacak.csv"
KOLOM = ["openalex_id", "nama", "issn", "crossref", "doaj", "situs"]


def ambil(url):
    """Isi JSON, {} bila tidak ditemukan, None bila gagal."""
    for jeda in (2, 5, 0):
        try:
            p = urllib.request.Request(url, headers={"User-Agent": "NusaLex (https://github.com/tanzilmultazam/indeks-jurnal-hukum)"})
            with urllib.request.urlopen(p, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
        except (OSError, ValueError):
            pass
        time.sleep(jeda)
    print(f"Gagal: {url}", file=sys.stderr)
    return None


def dari_crossref(d):
    return " ".join(((d or {}).get("message") or {}).get("publisher", "").split())


def dari_doaj(d):
    for h in (d or {}).get("results") or []:
        nama = ((h.get("bibjson") or {}).get("publisher") or {}).get("name")
        if nama:
            return " ".join(nama.split())
    return ""


def cari(issn, pola, baca):
    for i in issn:
        nama = baca(ambil(pola.format(i)))
        time.sleep(0.3)
        if nama:
            return nama
    return ""


PENANDA = re.compile(r"(?:publisher|penerbit|diterbitkan oleh|published by|dikelola oleh|managed by|organized by)\b[\s:|\-]*(.{3,130})", re.I)


def kutipan(isi, n=5):
    """Potongan teks halaman yang menyebut penerbit, untuk diperiksa manusia."""
    isi = re.sub(r"<(script|style)\b.*?</\1>|<!--.*?-->", " ", isi, flags=re.S | re.I)
    teks = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", isi)).split())
    hasil = []
    for m in PENANDA.finditer(teks):
        k = " ".join(m[0].split())[:150]
        if k not in hasil and not re.search(r"platform|public knowledge|neither the publisher|the publisher'?s?\b (?:is|and|remain)", k, re.I):
            hasil.append(k)
    return " || ".join(hasil[:n])


def dari_situs(url):
    if not (url or "").startswith("http"):
        return ""
    dasar = re.sub(r"/index/?$", "", url.rstrip("/"))
    for alamat in (dasar, dasar + "/about"):
        try:
            p = urllib.request.Request(alamat, headers={"User-Agent": "Mozilla/5.0 (compatible; NusaLex; +https://github.com/tanzilmultazam/indeks-jurnal-hukum)"})
            with urllib.request.urlopen(p, timeout=25) as r:
                k = kutipan(r.read(3_000_000).decode("utf-8", "replace"))
            if k:
                return k
        except (OSError, ValueError) as e:
            print(f"Situs {alamat}: {e}", file=sys.stderr)
    return ""


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    lama = {}
    if BERKAS.exists():
        with BERKAS.open(encoding="utf-8", newline="") as f:
            lama = {b["openalex_id"]: b for b in csv.DictReader(f)}
    k = AKAR / "data/koreksi_penerbit.csv"  # yang sudah diperiksa manusia tidak dicari lagi
    sudah = set()
    if k.exists():
        with k.open(encoding="utf-8", newline="") as f:
            sudah = {b["kunci"] for b in csv.DictReader(f) if b["penerbit"]}
    perlu = [j for j in d["jurnal"] if j["terindeks"] and not j.get("penerbit_openalex", j["penerbit"]) and j["id"] not in sudah]
    with ThreadPoolExecutor(8) as ex:
        situs = dict(zip([j["id"] for j in perlu], ex.map(dari_situs, [j["situs"] for j in perlu])))
    for j in perlu:
        b = lama.get(j["id"], {})
        crossref, doaj = b.get("crossref", ""), b.get("doaj", "")
        if not crossref:
            crossref = cari(j["issn"], "https://api.crossref.org/journals/{}", dari_crossref)
            doaj = cari(j["issn"], "https://doaj.org/api/search/journals/issn:{}", dari_doaj)
        lama[j["id"]] = {"openalex_id": j["id"], "nama": j["nama"], "issn": ";".join(j["issn"]), "crossref": crossref,
                         "doaj": doaj, "situs": situs[j["id"]] or b.get("situs", "")}
    with BERKAS.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, KOLOM, lineterminator="\n")
        w.writeheader()
        w.writerows(sorted(lama.values(), key=lambda b: b["openalex_id"]))
    print(f"::notice::Penerbit: {len(lama)} dicari, {sum(bool(b['crossref'] or b['doaj']) for b in lama.values())} ditemukan")


if __name__ == "__main__":
    main()
