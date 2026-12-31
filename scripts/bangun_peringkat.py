#!/usr/bin/env python3
"""Peringkat sitasi jurnal dan penulis tanpa sitasi sendiri.

Jurnal : sitasi ke artikel jurnal, dikurangi sitasi dari artikel di jurnal yang sama.
Penulis: sitasi ke artikelnya di jurnal terindeks, dikurangi sitasi dari karya mana pun
         di OpenAlex yang juga ia tulis.
"""
import collections
import json
import os
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, NAMA_HUKUM_ISLAM, ambil, tulis_csv_jurnal  # noqa: E402

PERIODE = ("semua", "jendela")
JUMLAH_PENULIS = 100


def pendek(u):
    return u.rsplit("/", 1)[-1]


def semua_karya(saring, select):
    """Semua hasil untuk satu saringan: cursor bila ada kunci, paging biasa bila tidak."""
    if os.environ.get("OPENALEX_API_KEY", "").strip():
        cursor = "*"
        while cursor:
            d = ambil("works", filter=saring, select=select, per_page=100, cursor=cursor)
            yield from d["results"]
            cursor = d["meta"].get("next_cursor") if d["results"] else None
        return
    hal = 1
    while True:
        d = ambil("works", filter=saring, select=select, per_page=100, page=hal, sort="publication_date")
        if d["meta"]["count"] > 10000:
            raise RuntimeError("Hasil melebihi 10.000; diperlukan OPENALEX_API_KEY.")
        yield from d["results"]
        if hal * 100 >= d["meta"]["count"]:
            return
        hal += 1


def kelompok_jurnal(jurnal, maks=8000):
    """Kelompok jurnal dengan total karya di bawah batas paging dan maksimal 100 ID."""
    isi, total = [], 0
    for j in sorted(jurnal, key=lambda j: -j["karya"]):
        if isi and (total + j["karya"] > maks or len(isi) == 100):
            yield isi
            isi, total = [], 0
        isi.append(j["id"])
        total += j["karya"]
    if isi:
        yield isi


def ambil_korpus(jurnal):
    kolom = "id,publication_year,cited_by_count,authorships,referenced_works,primary_location"

    def satu(ids):
        keluar = []
        for w in semua_karya(f"primary_location.source.id:{'|'.join(ids)},type:article|review,"
                             "is_retracted:false,is_paratext:false", kolom):
            penulis = {}
            for a in w.get("authorships") or []:
                if (a.get("author") or {}).get("id"):
                    inst = a.get("institutions") or []
                    penulis[pendek(a["author"]["id"])] = (
                        a["author"].get("display_name"), a["author"].get("orcid"),
                        inst[0]["display_name"] if inst else None)
            keluar.append({"id": pendek(w["id"]), "tahun": w.get("publication_year") or 0,
                           "sitasi": w["cited_by_count"],
                           "jurnal": pendek(w["primary_location"]["source"]["id"]),
                           "penulis": penulis,
                           "rujukan": {pendek(r) for r in w.get("referenced_works") or []}})
        return keluar

    with ThreadPoolExecutor(4) as ex:
        korpus = {w["id"]: w for bagian in ex.map(satu, list(kelompok_jurnal(jurnal))) for w in bagian}
    return korpus


def periode_dari(tahun, jendela):
    return PERIODE if jendela[0] <= tahun <= jendela[1] else PERIODE[:1]


def hitung_jurnal(korpus, jendela):
    h = {p: collections.defaultdict(lambda: [0, 0, 0]) for p in PERIODE}  # artikel, sitasi, sendiri
    for w in korpus.values():
        for p in periode_dari(w["tahun"], jendela):
            h[p][w["jurnal"]][0] += 1
            h[p][w["jurnal"]][1] += w["sitasi"]
        for r in w["rujukan"]:
            t = korpus.get(r)
            if t and t["jurnal"] == w["jurnal"] and r != w["id"]:
                for p in periode_dari(t["tahun"], jendela):
                    h[p][t["jurnal"]][2] += 1
    return h


def bersih_per_karya(korpus):
    """Sitasi tiap artikel tanpa sitasi dari jurnal yang sama."""
    sendiri = collections.Counter(
        r for w in korpus.values() for r in w["rujukan"]
        if r != w["id"] and r in korpus and korpus[r]["jurnal"] == w["jurnal"])
    return {i: max(0, w["sitasi"] - sendiri[i]) for i, w in korpus.items()}


def bobot_teratas(nilai, porsi=0.1):
    """Bobot keanggotaan 10% teratas; nilai seri di ambang dibagi rata agar porsinya tepat."""
    urut = sorted(nilai, reverse=True)
    kuota = porsi * len(urut)
    ambang = urut[min(len(urut) - 1, int(kuota))]
    di_atas = sum(v > ambang for v in urut)
    seri = sum(v == ambang for v in urut)
    pecahan = max(0.0, min(1.0, (kuota - di_atas) / seri))
    return lambda v: 1.0 if v > ambang else pecahan if v == ambang else 0.0


def tingkat(bawah, atas, tinggi):
    """1 jauh di atas, 2 di atas, 3 sekitar, 4 di bawah rata-rata; berdasarkan rentang, bukan titik."""
    if bawah >= tinggi:
        return 1
    if bawah > 1:
        return 2
    return 4 if atas < 1 else 3


def asal_sitasi(korpus):
    """Untuk tiap artikel: jumlah sitasi dari tiap jurnal terindeks lain."""
    asal = collections.defaultdict(collections.Counter)
    for w in korpus.values():
        for r in w["rujukan"]:
            t = korpus.get(r)
            if t and t["jurnal"] != w["jurnal"]:
                asal[r][w["jurnal"]] += 1
    return asal


def hitung_asal(korpus, jendela, cfg):
    """Dari jurnal mana sitasi berasal, dan pengaruh jurnal tanpa dua penyitasi terbesarnya."""
    bersih, asal = bersih_per_karya(korpus), asal_sitasi(korpus)
    total, sumber = collections.Counter(), collections.defaultdict(collections.Counter)
    for i, w in korpus.items():
        if jendela[0] <= w["tahun"] <= jendela[1]:
            total[w["jurnal"]] += bersih[i]
            sumber[w["jurnal"]].update(asal[i])
    urut = {j: sorted(c.items(), key=lambda x: (-x[1], x[0])) for j, c in sumber.items()}
    dua = {j: {s for s, _ in u[:2]} for j, u in urut.items()}
    # Pengurangan yang sama diterapkan pada semua jurnal, sehingga rata-ratanya tetap sebanding.
    sisa = {i: max(0, bersih[i] - sum(n for s, n in asal[i].items() if s in dua.get(w["jurnal"], ())))
            for i, w in korpus.items()}
    hasil = {}
    for b in hitung_pengaruh(korpus, jendela, cfg, sisa):
        j = b[0]
        hasil[j] = {"total": total[j], "indeks": sum(sumber[j].values()), "jumlah": len(sumber[j]),
                    "atas": [list(x) for x in urut.get(j, [])[:5]], "tanpa2": [b[2], b[3], b[4], b[6]]}
    return hasil


def hitung_pengaruh(korpus, jendela, cfg, bersih=None):
    """Rata-rata sitasi ternormalisasi per tahun, porsi 10% teratas, dan rentang bootstrap 95%."""
    bersih = bersih or bersih_per_karya(korpus)
    per_tahun = collections.defaultdict(list)
    for i, w in korpus.items():
        if jendela[0] <= w["tahun"] <= jendela[1]:
            per_tahun[w["tahun"]].append(bersih[i])
    rata = {t: sum(v) / len(v) for t, v in per_tahun.items()}
    atas10 = {t: bobot_teratas(v) for t, v in per_tahun.items()}
    skor, top = collections.defaultdict(list), collections.Counter()
    for i in sorted(korpus):
        w = korpus[i]
        if rata.get(w["tahun"]):
            skor[w["jurnal"]].append(bersih[i] / rata[w["tahun"]])
            top[w["jurnal"]] += atas10[w["tahun"]](bersih[i])
    hasil = []
    for j, v in skor.items():
        n = len(v)
        if n < cfg["min_artikel"]:
            continue
        acak, b = random.Random(j), cfg["bootstrap"]  # benih tetap: hasil dapat diulang
        ulang = sorted(sum(acak.choices(v, k=n)) / n for _ in range(b))
        lo, hi = ulang[int(0.025 * b)], ulang[int(0.975 * b)]
        hasil.append([j, n, round(sum(v) / n, 2), round(lo, 2), round(hi, 2),
                      round(100 * top[j] / n, 1), tingkat(lo, hi, cfg["batas_tinggi"])])
    # Kolom: id, artikel, skor, batas bawah, batas atas, % di 10% teratas, tingkat
    return sorted(hasil, key=lambda b: (b[6], -b[2], b[0]))


def kotor_penulis(korpus, jendela):
    h = {p: collections.defaultdict(lambda: [0, 0]) for p in PERIODE}
    for w in korpus.values():
        for a in w["penulis"]:
            for p in periode_dari(w["tahun"], jendela):
                h[p][a][0] += 1
                h[p][a][1] += w["sitasi"]
    return h


def sendiri_penulis(ids, korpus, jendela):
    """Sitasi sendiri tiap penulis, dihitung dari seluruh karyanya di OpenAlex."""
    ids = list(ids)

    def satu(bagian):
        cari, h, lihat = set(bagian), collections.Counter(), set()
        for w in semua_karya(f"authorships.author.id:{'|'.join(bagian)},has_references:true",
                             "id,authorships,referenced_works"):
            if w["id"] in lihat:
                continue
            lihat.add(w["id"])
            punya = cari & {pendek(a["author"]["id"]) for a in w.get("authorships") or []
                            if (a.get("author") or {}).get("id")}
            for r in {pendek(r) for r in w.get("referenced_works") or []} - {pendek(w["id"])}:
                t = korpus.get(r)
                if t:
                    for a in punya & t["penulis"].keys():
                        for p in periode_dari(t["tahun"], jendela):
                            h[p, a] += 1
        return h

    total = collections.Counter()
    with ThreadPoolExecutor(4) as ex:
        for h in ex.map(satu, [ids[i:i + 20] for i in range(0, len(ids), 20)]):
            total.update(h)
    return total


def peringkat_penulis(kotor, ambil_sendiri, n=JUMLAH_PENULIS, langkah=150):
    """N teratas yang pasti benar.

    Sitasi bersih tidak pernah melebihi sitasi kotor, jadi pencarian berhenti ketika
    kandidat berikutnya tidak mungkin lagi menyusul urutan ke-N.
    """
    urut = sorted(kotor, key=lambda a: (-kotor[a][1], a))
    bersih, i = {}, 0
    while i < len(urut):
        bagian = urut[i:i + langkah]
        s = ambil_sendiri(bagian)
        for a in bagian:
            bersih[a] = (max(0, kotor[a][1] - s[a]), s[a])
        i += langkah
        batas = sorted((b[0] for b in bersih.values()), reverse=True)
        if i >= len(urut) or (len(batas) >= n and batas[n - 1] >= kotor[urut[i]][1]):
            break
    return sorted(bersih.items(), key=lambda x: (-x[1][0], x[0]))[:n]


def identitas(korpus, ids):
    nama, inst = {}, collections.defaultdict(collections.Counter)
    for w in korpus.values():
        for a, (n, o, i) in w["penulis"].items():
            if a in ids:
                nama[a] = (n, o or nama.get(a, (None, None))[1])
                if i:
                    inst[a][i] += 1
    return {a: {"nama": nama[a][0], "orcid": nama[a][1],
                "afiliasi": inst[a].most_common(1)[0][0] if inst[a] else None} for a in nama}


def lapor_kelompok(korpus, jendela, islam):
    """Diagnostik: apakah jurnal hukum Islam menyitasi lebih banyak, dan dari mana sitasinya."""
    n, ruj, arus = collections.Counter(), collections.Counter(), collections.Counter()
    kena, luar = collections.Counter(), collections.Counter()
    bersih = bersih_per_karya(korpus)
    for i, w in korpus.items():
        if not jendela[0] <= w["tahun"] <= jendela[1]:
            continue
        a = w["jurnal"] in islam
        n[a] += 1
        kena[a] += bersih[i]
        ruj[a] += len(w["rujukan"])
    for w in korpus.values():
        for r in w["rujukan"]:
            t = korpus.get(r)
            if t and t["jurnal"] != w["jurnal"] and jendela[0] <= t["tahun"] <= jendela[1]:
                arus[w["jurnal"] in islam, t["jurnal"] in islam] += 1
    for a, nama in ((True, "Islam"), (False, "lain")):
        dalam = arus[True, a] + arus[False, a]
        print(f"::notice::Kelompok {nama}: {n[a]} artikel, {kena[a] / n[a]:.2f} sitasi/artikel, "
              f"{ruj[a] / n[a]:.1f} rujukan/artikel, sitasi dari indeks {dalam}, "
              f"dari jurnal hukum Islam {arus[True, a]}, di luar indeks {kena[a] - dalam}")


def main():
    print("::notice::Kunci OpenAlex " + ("terpasang" if os.environ.get("OPENALEX_API_KEY", "").strip() else "BELUM terpasang (secret OPENALEX_API_KEY kosong)"))
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    jendela = d["jendela"]
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    korpus = ambil_korpus(jurnal)
    harap = sum(j["karya"] for j in jurnal)
    print(f"::notice::Korpus {len(korpus)} artikel dari {harap} karya tercatat")
    if len(korpus) < 0.7 * harap:
        raise RuntimeError("Korpus tidak lengkap; peringkat lama dipertahankan.")

    cfg = json.loads((AKAR / "config.json").read_text(encoding="utf-8"))["pengaruh"]
    pengaruh = hitung_pengaruh(korpus, jendela, cfg)
    asal = hitung_asal(korpus, jendela, cfg)
    islam = {j["id"] for j in jurnal if NAMA_HUKUM_ISLAM.search(j["nama"])}
    lapor_kelompok(korpus, jendela, islam)
    hj = hitung_jurnal(korpus, jendela)
    kotor = kotor_penulis(korpus, jendela)
    ingat = {}

    def pembuat(p):
        def f(ids):
            baru = [a for a in ids if a not in ingat]
            s = sendiri_penulis(baru, korpus, jendela)
            for a in baru:
                ingat[a] = {q: s[q, a] for q in PERIODE}
            return {a: ingat[a][p] for a in ids}
        return f

    atas = {p: peringkat_penulis(kotor[p], pembuat(p)) for p in PERIODE}
    orang = identitas(korpus, {a for p in PERIODE for a, _ in atas[p]})
    hasil = {
        "diperbarui": d["diperbarui"], "jendela": jendela, "artikel": len(korpus),
        "pengaruh": pengaruh, "pengaruh_cfg": cfg, "asal": asal,
        # Kolom: id, artikel, sitasi total, sitasi sendiri, sitasi bersih
        "jurnal": {p: sorted(([k, n, s, x, max(0, s - x)] for k, (n, s, x) in hj[p].items() if n),
                             key=lambda b: (-b[4], b[0])) for p in PERIODE},
        "penulis": {p: [[a, *kotor[p][a], x, b] for a, (b, x) in atas[p]] for p in PERIODE},
        "orang": orang,
    }
    (AKAR / "site/data/peringkat.json").write_text(
        json.dumps(hasil, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tulis_csv_jurnal(d, hasil)
    print(f"::notice::Peringkat selesai, {len(ingat)} penulis diperiksa")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # tampil sebagai anotasi, lalu gagal
        print(f"::error::{type(e).__name__}: {str(e)[:300]}")
        raise
