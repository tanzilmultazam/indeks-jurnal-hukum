#!/usr/bin/env python3
"""Bidang tulisan tiap penulis di peringkat, dibaca dari judul karyanya (uji coba).

Masukan:  site/data/peringkat.json dan site/data/profil/ (daftar penulis), data/kamus_bidang.json (kata kunci 20 bidang).
Keluaran: site/data/bidang.json. Kolom tiap penulis:
          [karya hukum yang bidangnya terbaca, karya hukum, karya lain, [[bidang, persen], ...] (3 teratas),
           [karya terbaca pada tiga tahun terakhir, [[bidang, persen], ...]] atau null]
Karya dihitung sebagai karya hukum bila terbit di jurnal terindeks atau bertopik hukum di OpenAlex.
Karya yang menyentuh beberapa bidang dibagi rata, jadi jumlah persentase semua bidang 100.
"""
import collections
import datetime
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from bangun_peringkat import muat_bukan_karya, pendek, semua_karya  # noqa: E402

MIN_KARYA = 5
ATAS = 3


def muat_kamus():
    return {b: re.compile(k, re.I) for b, k in json.loads((AKAR / "data/kamus_bidang.json").read_text(encoding="utf-8")).items()}


def bidang(judul, kamus):
    return [i for i, r in enumerate(kamus.values()) if r.search(judul)]


def porsi(daftar):
    """Persentase tiap bidang, terbesar dulu. daftar: bidang tiap karya, tanpa yang kosong."""
    h = collections.Counter()
    for b in daftar:
        for i in b:
            h[i] += 1 / len(b)
    return [[i, round(100 * v / len(daftar))] for i, v in sorted(h.items(), key=lambda x: (-x[1], x[0]))]


def ringkas(karya, tahun_ini):
    """karya: [(judul dinormalkan, tahun, hukum?, [bidang])]; judul yang sama dihitung sekali."""
    unik = {}
    for k in sorted(karya, key=lambda k: (not k[2], k[1], k[0])):
        unik.setdefault(k[0], k)
    hukum = [k for k in unik.values() if k[2]]
    baca = [k for k in hukum if k[3]]
    if len(baca) < MIN_KARYA:
        return None
    baru = [k[3] for k in baca if k[1] >= tahun_ini - 2]
    return [len(baca), len(hukum), len(unik) - len(hukum), porsi([k[3] for k in baca])[:ATAS],
            [len(baru), porsi(baru)[:ATAS]] if MIN_KARYA <= len(baru) < len(baca) else None]


def karya_hukum(w, indeks, topik):
    t = w.get("primary_topic") or {}
    sumber = ((w.get("primary_location") or {}).get("source") or {}).get("id") or ""
    return (pendek(sumber) in indeks or ((t.get("subfield") or {}).get("display_name") == "Law")
            or pendek(t.get("id") or "") in topik)


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    cfg = json.loads((AKAR / "config.json").read_text(encoding="utf-8"))
    data = json.loads((AKAR / "site/data/peringkat.json").read_text(encoding="utf-8"))["orang"]
    for berkas in sorted((AKAR / "site/data/profil").glob("*.json")):  # penulis yang hanya ada di daftar per bidang
        for a, x in json.loads(berkas.read_text(encoding="utf-8")).items():
            if "o" in x:
                data.setdefault(a, x["o"])
    orang = sorted(data)
    utama = {x: a for a in orang for x in (a, *data[a].get("gabung", []))}  # profil ber-ORCID sama digabung
    indeks = {j["id"] for j in d["jurnal"] if j["terindeks"]}
    topik = set(cfg["topik_hukum_tambahan"]) | set(cfg["topik_hukum_islam"])
    bukan = muat_bukan_karya()
    kamus, tahun_ini = muat_kamus(), datetime.date.fromisoformat(d["diperbarui"]).year

    def satu(ids):
        h, mau = collections.defaultdict(list), set(ids)
        for w in semua_karya(f"authorships.author.id:{'|'.join(ids)},type:article|review,is_retracted:false,is_paratext:false",
                             "id,display_name,publication_year,primary_topic,primary_location,authorships"):
            judul = " ".join((w.get("display_name") or "").split())
            if not judul:
                continue
            k = (re.sub(r"\W+", "", judul.lower()), w.get("publication_year") or 0, karya_hukum(w, indeks, topik), bidang(judul, kamus))
            for a in {pendek((a.get("author") or {}).get("id") or "") for a in w.get("authorships") or []} & mau:
                if (a, pendek(w["id"])) not in bukan:
                    h[utama[a]].append(k)
        return h

    semua, cari = collections.defaultdict(list), sorted(utama)
    with ThreadPoolExecutor(4) as ex:
        for h in ex.map(satu, [cari[i:i + 50] for i in range(0, len(cari), 50)]):
            for a, k in h.items():
                semua[a].extend(k)
    if len(semua) < 0.9 * len(orang):
        raise RuntimeError(f"Karya hanya ditemukan untuk {len(semua)} dari {len(orang)} penulis; data lama dipertahankan.")
    hasil = {a: r for a in orang if (r := ringkas(semua.get(a, []), tahun_ini))}
    (AKAR / "site/data/bidang.json").write_text(json.dumps(
        {"diperbarui": d["diperbarui"], "sejak": tahun_ini - 2, "bidang": list(kamus), "penulis": hasil},
        ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::Bidang tulisan: {len(hasil)} dari {len(orang)} penulis, {sum(map(len, semua.values()))} karya penulis dibaca")


if __name__ == "__main__":
    main()
