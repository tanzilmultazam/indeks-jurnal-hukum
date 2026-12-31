#!/usr/bin/env python3
"""Melacak alamat situs jurnal dari tautan artikel terbarunya di OpenAlex.

Hanya untuk jurnal terindeks yang alamatnya belum pasti (bukan dari koreksi manual atau DOAJ).
Hasil disimpan di data/situs_artikel.csv dan dipakai oleh perbarui_situs.py.
"""
import csv
import datetime as dt
import json
import re
import sys
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, KuotaHabis, ambil, tulis_csv  # noqa: E402

BERKAS = AKAR / "data/situs_artikel.csv"
KEPALA = ["openalex_id", "situs", "dukungan", "artikel_bertautan", "alasan", "tanggal"]
BUKAN_JURNAL = re.compile(r"(^|\.)(doi\.org|zenodo\.org|neliti\.com|researchgate\.net|academia\.edu|ssrn\.com|"
                          r"kemdik\w*\.go\.id|kemdikbud\.go\.id|core\.ac\.uk|semanticscholar\.org|archive\.org)$")
POLA = re.compile(r"^(.*?/index\.php/[^/]+|.*?/index\.php|/[^/]+(?:/[^/]+)?|)/(?:article|issue)/(?:view|download)", re.I)


def akar(url):
    """Halaman depan jurnal OJS dari tautan artikelnya, atau None bila polanya tidak dikenal."""
    b = urlsplit(url or "")
    host = b.netloc.lower()
    if b.scheme not in ("http", "https") or not host or BUKAN_JURNAL.search(host.split(":")[0]):
        return None
    m = POLA.match(b.path)
    return f"{b.scheme}://{host}{m.group(1)}" if m else None


def kunci(url):
    """Bentuk baku untuk membandingkan dua alamat."""
    b = urlsplit(url or "")
    jalur = re.sub(r"/(index|home)?/*$", "", b.path.lower())
    return b.netloc.lower().removeprefix("www.") + jalur.replace("/index.php", "")


def sepakati(tautan, minimal=3, porsi=0.6):
    """(alamat, dukungan, jumlah) bila mayoritas artikel menunjuk ke alamat yang sama."""
    akar_semua = [a for a in map(akar, tautan) if a]
    if not akar_semua:
        return None
    k, n = Counter(map(kunci, akar_semua)).most_common(1)[0]
    if n < minimal or n < porsi * len(akar_semua):
        return None
    pilihan = [a for a in akar_semua if kunci(a) == k]
    return sorted(pilihan, key=lambda a: (not a.startswith("https"), pilihan.index(a)))[0], n, len(akar_semua)


def hidup(url):
    """True terbuka, False jelas mati (domain hilang atau 404/410), None tidak pasti."""
    try:
        p = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (NusaLex; pemeriksa alamat jurnal)"})
        with urllib.request.urlopen(p, timeout=25):
            return True
    except urllib.error.HTTPError as e:
        return False if e.code in (404, 410) else None
    except urllib.error.URLError as e:
        return False if "Name or service not known" in str(e) or "No address associated" in str(e) else None
    except (OSError, ValueError):
        return None


def putuskan(baru, lama, cek=hidup):
    """Alasan memakai alamat baru, atau None bila tidak layak dipakai."""
    if lama and kunci(baru) == kunci(lama):
        return "sama dengan OpenAlex"
    status = cek(baru)
    if status is False:
        return None
    if status:
        return "terbuka"
    # Situs bisa menolak pemeriksa dari luar negeri; pakai hanya bila alamat lama tidak lebih baik.
    return "tidak dapat diperiksa" if not lama or not cek(lama) else None


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    with (AKAR / "data/koreksi_situs.csv").open(encoding="utf-8", newline="") as f:
        manual = {b["openalex_id"] for b in csv.DictReader(f)}
    simpan = {}
    if BERKAS.exists():
        with BERKAS.open(encoding="utf-8", newline="") as f:
            simpan = {b["openalex_id"]: [b[k] for k in KEPALA] for b in csv.DictReader(f)}
    asal = {j["id"]: j.get("situs_openalex") or (j["situs"] if j.get("situs_sumber", "openalex") == "openalex" else None)
            for j in d["jurnal"]}
    target = [j["id"] for j in d["jurnal"]
              if j["terindeks"] and j["id"] not in manual and j.get("situs_sumber") != "doaj"]

    calon, diperiksa = {}, 0
    try:
        for i in target:
            r = ambil("works", filter=f"primary_location.source.id:{i}", sort="publication_date:desc",
                      per_page=15, select="primary_location")
            diperiksa += 1
            tautan = []
            for w in r["results"]:
                l = w.get("primary_location") or {}
                tautan.append(next((u for u in (l.get("pdf_url"), l.get("landing_page_url")) if akar(u)), None))
            hasil = sepakati(tautan)
            simpan.pop(i, None)
            if hasil:
                calon[i] = hasil
    except KuotaHabis as e:
        print(f"::warning::Kuota habis setelah {diperiksa} dari {len(target)} jurnal: {str(e)[:120]}")

    hari = dt.datetime.now(dt.timezone.utc).date().isoformat()
    with ThreadPoolExecutor(12) as ex:
        alasan = dict(zip(calon, ex.map(lambda i: putuskan(calon[i][0], asal.get(i)), calon)))
    for i, (url, n, dari) in calon.items():
        if alasan[i]:
            simpan[i] = [i, url, n, dari, alasan[i], hari]
    tulis_csv(BERKAS, KEPALA, [simpan[i] for i in sorted(simpan)])
    print(f"::notice::Lacak: {diperiksa}/{len(target)} jurnal, {len(calon)} bersepakat, "
          f"{dict(Counter(str(a) for a in alasan.values()))}")


if __name__ == "__main__":
    main()
