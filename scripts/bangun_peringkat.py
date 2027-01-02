#!/usr/bin/env python3
"""Peringkat sitasi jurnal dan penulis tanpa sitasi sendiri.

Jurnal : sitasi ke artikel jurnal, dikurangi sitasi dari artikel di jurnal yang sama.
Penulis: sitasi ke artikelnya di jurnal terindeks, dikurangi sitasi dari karya mana pun di
         OpenAlex yang ditulis oleh salah satu penulis artikel itu (definisi Ioannidis dkk. 2019).
         Ukuran utamanya membagi sitasi menurut tahun terbit dan jumlah penulis
         (Waltman dan van Eck 2015).
"""
import collections
import csv
import functools
import json
import os
import random
import re
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, KuotaHabis, ambil, tulis_csv_jurnal  # noqa: E402
from kelompok_penerbit import kelompokkan  # noqa: E402

PERIODE = ("semua", "jendela")
JUMLAH_PENULIS = 1000
KUOTA_MINIMAL = 0.7  # dolar, termasuk saldo prabayar; perhitungan 2 Januari 2027 dengan 1.000 penulis memakai 0,62


def pendek(u):
    return u.rsplit("/", 1)[-1]


@functools.cache
def baca_lepas_afiliasi():
    """Aturan data/lepas_afiliasi.csv: [(ID lembaga atau *, pola teks afiliasi, pengecualian atau None)]."""
    with open(AKAR / "data/lepas_afiliasi.csv", encoding="utf-8", newline="") as f:
        return [(b["openalex_id"], re.compile(b["pola"], re.I), re.compile(b["kecuali"], re.I) if b["kecuali"] else None)
                for b in csv.DictReader(f)]


def lepas_afiliasi(karya, aturan=None):
    """Lepaskan lembaga yang keliru dicocokkan. Lembaga hanya hilang bila semua teks afiliasi yang mendasarinya kena aturan."""
    aturan = baca_lepas_afiliasi() if aturan is None else aturan
    for a in karya.get("authorships") or []:
        teks = collections.defaultdict(list)
        for f in a.get("affiliations") or []:
            for i in f.get("institution_ids") or []:
                teks[pendek(i)].append(f.get("raw_affiliation_string") or "")

        def kena(i, t):
            return any(k in ("*", i) and p.search(t) and not (x and x.search(t)) for k, p, x in aturan)
        buang = {i for i, daftar in teks.items() if all(kena(i, t) for t in daftar)}
        if buang:
            a["institutions"] = [x for x in a.get("institutions") or [] if pendek(x.get("id") or "") not in buang]
    return karya


def semua_karya(saring, select):
    """Semua karya untuk satu saringan, setelah afiliasi yang keliru dilepas (data/lepas_afiliasi.csv)."""
    for w in _unduh_karya(saring, select):
        yield lepas_afiliasi(w)


def _unduh_karya(saring, select):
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


NEGARA_LEMBAGA = {}  # nama lembaga di OpenAlex -> kode negara; terisi saat korpus diambil
ID_LEMBAGA = collections.defaultdict(set)  # nama -> ID, untuk menemukan lembaga berbeda yang namanya sama


def baca_nama_lembaga():
    """Nama pengganti untuk lembaga yang namanya sama persis dengan lembaga lain (data/nama_lembaga.csv)."""
    with open(AKAR / "data/nama_lembaga.csv", encoding="utf-8", newline="") as f:
        return {b["openalex_id"]: (b["nama"], b["negara"]) for b in csv.DictReader(f)}


def nama_lembaga(inst, ganti):
    return ganti.get(pendek(inst.get("id") or ""), (inst.get("display_name"),))[0]


def ambil_korpus(jurnal):
    kolom = "id,display_name,publication_year,cited_by_count,authorships,referenced_works,primary_location"
    ganti = baca_nama_lembaga()

    def satu(ids):
        keluar = []
        for w in semua_karya(f"primary_location.source.id:{'|'.join(ids)},type:article|review,"
                             "is_retracted:false,is_paratext:false", kolom):
            penulis, daftar = {}, w.get("authorships") or []
            for a in daftar:
                if (a.get("author") or {}).get("id"):
                    inst = a.get("institutions") or []
                    if inst:
                        n = nama_lembaga(inst[0], ganti)
                        k = pendek(inst[0].get("id") or "")
                        NEGARA_LEMBAGA[n] = ganti[k][1] if k in ganti else inst[0].get("country_code")
                        if k not in ganti:
                            ID_LEMBAGA[n].add(k)
                    penulis[pendek(a["author"]["id"])] = (
                        a["author"].get("display_name"), a["author"].get("orcid"),
                        nama_lembaga(inst[0], ganti) if inst else None)
            keluar.append({"id": pendek(w["id"]), "tahun": w.get("publication_year") or 0,
                           "sitasi": w["cited_by_count"],
                           "jurnal": pendek(w["primary_location"]["source"]["id"]),
                           "judul": " ".join((w.get("display_name") or "Tanpa judul").split()),
                           "penulis": penulis, "n_penulis": len(daftar),
                           "pertama": next((pendek(a["author"]["id"]) for a in daftar if a.get("author_position") == "first"
                                            and (a.get("author") or {}).get("id")), None),
                           "rujukan": {pendek(r) for r in w.get("referenced_works") or []}})
        return keluar

    with ThreadPoolExecutor(4) as ex:
        korpus = {w["id"]: w for bagian in ex.map(satu, list(kelompok_jurnal(jurnal))) for w in bagian}
    return korpus


NAMA_UMUM = {"muhammad", "mohammad", "mochammad", "mochamad", "muhamad", "mohamad", "moch", "moh", "muh", "ahmad", "achmad", "abdul",
             "siti", "nur", "dewi", "putri", "putra", "sri", "dan", "bin", "binti"}


def nama_cocok(x, y):
    """Punya sedikitnya satu kata khas yang sama. Kata umum seperti Muhammad saja tidak cukup."""
    x, y = kata_nama(x), kata_nama(y)
    return bool((x - NAMA_UMUM) & (y - NAMA_UMUM)) or (bool(x) and x == y)


def muat_bukan_karya():
    """Pasangan (profil, karya) yang keliru ditempelkan OpenAlex dan sudah diperiksa (data/bukan_karya.csv)."""
    with open(AKAR / "data/bukan_karya.csv", encoding="utf-8", newline="") as f:
        return {(b["profil"], b["karya"]) for b in csv.DictReader(f)}


def lepas_bukan_karya(korpus, bukan):
    """Lepas penulis dari artikel yang bukan karyanya. Jumlah penulis artikel tidak berubah."""
    for a, i in bukan:
        if i in korpus and korpus[i]["penulis"].pop(a, None) and korpus[i]["pertama"] == a:
            korpus[i]["pertama"] = None


def kata_nama(nama):
    """Kata di nama, tanpa gelar, inisial, dan tanda baca."""
    polos = unicodedata.normalize("NFKD", nama or "").encode("ascii", "ignore").decode().lower()
    return {k for k in re.findall(r"[a-z]+", polos) if len(k) > 2}


def cari_profil_ganda(korpus):
    """Profil OpenAlex yang ORCID-nya sama. Hasil: (gabung: {id lain: id utama}, kasus untuk dilaporkan).

    Tidak digabung bila namanya tidak punya kata yang sama (ORCID bisa salah tempel),
    atau bila kedua profil tampil bersama di satu artikel (berarti dua orang).
    Profil utama adalah yang artikelnya paling banyak di jurnal terindeks.
    """
    jumlah, nama, per_orcid = collections.Counter(), {}, collections.defaultdict(set)
    for w in korpus.values():
        for a, (n, o, _) in w["penulis"].items():
            jumlah[a] += 1
            nama[a] = n
            if o:
                per_orcid[o].add(a)
    per_orcid = {o: s for o, s in per_orcid.items() if len(s) > 1}
    banyak = set().union(*per_orcid.values()) if per_orcid else set()
    bersama = set()
    for w in korpus.values():
        ada = sorted(banyak & w["penulis"].keys())
        bersama.update((x, y) for i, x in enumerate(ada) for y in ada[i + 1:])
    gabung, kasus = {}, []
    for o, s in sorted(per_orcid.items()):
        utama, *lain = sorted(s, key=lambda a: (-jumlah[a], a))
        for a in lain:
            if a in gabung:  # profil dengan dua ORCID berbeda
                continue
            satu = [utama, *(x for x, u in gabung.items() if u == utama)]
            if any(tuple(sorted((a, x))) in bersama for x in satu):
                putusan = "tidak digabung: tampil bersama di satu artikel"
            elif not nama_cocok(nama[a], nama[utama]):
                putusan = "tidak digabung: nama berbeda"
            elif utama in gabung:
                putusan = "tidak digabung: profil utama sudah ikut profil lain"
            else:
                putusan = "digabung"
                gabung[a] = utama
            kasus.append([o, utama, nama[utama], jumlah[utama], a, nama[a], jumlah[a], putusan])
    return gabung, kasus


def tambah_gabung_manual(korpus, gabung, kasus, manual):
    """Profil tanpa ORCID yang penggabungannya sudah diperiksa orang (data/gabung_penulis.csv: profil_lain, profil_utama, nama, dasar)."""
    jumlah = collections.Counter(a for w in korpus.values() for a in w["penulis"])
    for m in manual:
        lain, utama = m["profil_lain"], gabung.get(m["profil_utama"], m["profil_utama"])
        # Profil lain yang karyanya di luar jurnal terindeks tetap dicatat, karena ikut dibaca scripts/bidang_penulis.py.
        if not jumlah[utama] or lain in gabung or lain == utama:
            continue
        for a in [a for a, u in gabung.items() if u == lain]:
            gabung[a] = utama
        gabung[lain] = utama
        kasus.append(["", utama, m["nama"], jumlah[utama], lain, m["nama"], jumlah[lain], "digabung manual"])


def gabungkan_profil(korpus, gabung):
    """Ganti ID profil lain dengan ID utamanya di semua artikel. Jumlah penulis artikel tidak berubah."""
    nama_utama = {}
    for w in korpus.values():
        for a, isi in w["penulis"].items():
            if a not in gabung:
                nama_utama.setdefault(a, isi[:2])
    for w in korpus.values():
        if w["penulis"].keys() & gabung.keys():
            w["penulis"] = {gabung.get(a, a): ((*nama_utama.get(gabung[a], (n, o)), i) if a in gabung else (n, o, i))
                            for a, (n, o, i) in w["penulis"].items()}
        w["pertama"] = gabung.get(w["pertama"], w["pertama"])


def rapikan_penulis(korpus):
    """Lepas karya yang keliru ditempelkan, lalu gabungkan profil milik orang yang sama."""
    lepas_bukan_karya(korpus, muat_bukan_karya())
    gabung, kasus = cari_profil_ganda(korpus)
    with open(AKAR / "data/gabung_penulis.csv", encoding="utf-8", newline="") as f:
        tambah_gabung_manual(korpus, gabung, kasus, list(csv.DictReader(f)))
    gabungkan_profil(korpus, gabung)
    return gabung, kasus, {k[0]: k[1] for k in kasus if k[7] == "digabung"}


def simpan_profil_ganda(kasus):
    with open(AKAR / "data/profil_ganda.csv", "w", newline="", encoding="utf-8") as f:
        t = csv.writer(f, lineterminator="\n")
        t.writerow(["orcid", "profil_utama", "nama_utama", "artikel_utama", "profil_lain", "nama_lain", "artikel_lain", "putusan"])
        t.writerows(kasus)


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


def hitung_asal(korpus, jendela, cfg, penerbit=None):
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
    penerbit = penerbit or {}
    sama, lepas = collections.Counter(), {}
    for i, w in korpus.items():
        p = penerbit.get(w["jurnal"])
        x = sum(n for s, n in asal[i].items() if p is not None and penerbit.get(s) == p)
        lepas[i] = max(0, bersih[i] - x)
        if jendela[0] <= w["tahun"] <= jendela[1]:
            sama[w["jurnal"]] += x
    luar = {b[0]: [b[2], b[3], b[4], b[6]] for b in hitung_pengaruh(korpus, jendela, cfg, lepas)}
    hasil = {}
    for b in hitung_pengaruh(korpus, jendela, cfg, sisa):
        j = b[0]
        hasil[j] = {"total": total[j], "indeks": sum(sumber[j].values()), "jumlah": len(sumber[j]),
                    "atas": [list(x) for x in urut.get(j, [])[:5]], "tanpa2": [b[2], b[3], b[4], b[6]],
                    "sama": sama[j], "tanpaP": luar[j]}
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


def hitung_cabang(korpus, jendela, cfg, cabang):
    """Nilai tiap jurnal terhadap rata-rata jurnal secabang: {id: [cabang, nilai, batas bawah, batas atas]}.

    Rumusnya sama dengan nilai utama; hanya pembandingnya yang dipersempit. Kelas Lex tidak memakainya.
    """
    bersih, hasil = bersih_per_karya(korpus), {}
    for c in sorted(set(cabang.values())):
        bagian = {i: w for i, w in korpus.items() if cabang.get(w["jurnal"]) == c}
        hasil.update({b[0]: [c, b[2], b[3], b[4]] for b in hitung_pengaruh(bagian, jendela, cfg, bersih)})
    return hasil


def karya_penulis(korpus):
    """ID artikel tiap penulis."""
    h = collections.defaultdict(list)
    for i in sorted(korpus):
        for a in korpus[i]["penulis"]:
            h[a].append(i)
    return h


def sendiri_karya(ids, korpus, gabung=None, orcid_utama=None):
    """Untuk tiap artikel: jumlah karya penyitasi di OpenAlex yang berbagi penulis dengannya."""
    ids, gabung, orcid_utama = sorted(ids), gabung or {}, orcid_utama or {}

    def kenali(p):
        """ID penulis penyitasi, disamakan dengan profil gabungannya."""
        a = pendek(p["id"])
        return gabung.get(a) or orcid_utama.get(p.get("orcid")) or a

    def satu(bagian):
        target, h, lihat = set(bagian), collections.Counter(), set()
        for w in semua_karya(f"cites:{'|'.join(bagian)}", "id,authorships,referenced_works"):
            if w["id"] in lihat:
                continue
            lihat.add(w["id"])
            penyitasi = {kenali(a["author"]) for a in w.get("authorships") or [] if (a.get("author") or {}).get("id")}
            for r in {pendek(r) for r in w.get("referenced_works") or []} & target:
                if penyitasi & korpus[r]["penulis"].keys():
                    h[r] += 1
        return h

    total = collections.Counter()
    with ThreadPoolExecutor(4) as ex:
        for h in ex.map(satu, [ids[i:i + 50] for i in range(0, len(ids), 50)]):
            total.update(h)
    return total


def rata_tahun(korpus):
    """Rata-rata sitasi artikel di jurnal terindeks per tahun terbit, sebagai pembanding."""
    per = collections.defaultdict(list)
    for w in korpus.values():
        per[w["tahun"]].append(w["sitasi"])
    return {t: sum(v) / len(v) for t, v in per.items()}


def nilai_bagi(w, sitasi, rata):
    """Sitasi sebuah artikel dibanding rata-rata tahunnya, lalu dibagi rata ke para penulisnya."""
    return sitasi / rata[w["tahun"]] / max(1, w["n_penulis"]) if rata.get(w["tahun"]) else 0.0


def peringkat_penulis(atas, hitung, n=JUMLAH_PENULIS, langkah=100):
    """N teratas yang pasti benar.

    `atas` berisi nilai sebelum sitasi sendiri dikurangkan. Nilai bersih tidak pernah melebihinya,
    jadi pencarian berhenti ketika kandidat berikutnya tidak mungkin lagi menyusul urutan ke-N.
    """
    urut = sorted(atas, key=lambda a: (-atas[a], a))
    bersih, i = {}, 0
    while i < len(urut):
        bersih.update(hitung(urut[i:i + langkah]))
        i += langkah
        batas = sorted(bersih.values(), reverse=True)
        if i >= len(urut) or (len(batas) >= n and batas[n - 1] >= atas[urut[i]]):
            break
    return sorted(bersih, key=lambda a: (-bersih[a], a))[:n]


def indeks_h(sitasi):
    return sum(c >= i for i, c in enumerate(sorted(sitasi, reverse=True), 1))


def rentang_jumlah(v, benih, b):
    """Rentang bootstrap 95% untuk jumlah: seberapa bergantung nilai pada segelintir artikel."""
    acak, n = random.Random(benih), len(v)
    ulang = sorted(sum(acak.choices(v, k=n)) for _ in range(b))
    return round(ulang[int(0.025 * b)], 1), round(ulang[int(0.975 * b)], 1)


def peringkat_semua_penulis(korpus, jendela, cfg, ambil_sendiri, n=JUMLAH_PENULIS):
    """Empat daftar: berbagi (utama), berbagi untuk penulis baru, dan dua daftar total sitasi."""
    milik, rata = karya_penulis(korpus), rata_tahun(korpus)
    dalam = {a: [i for i in k if jendela[0] <= korpus[i]["tahun"] <= jendela[1]] for a, k in milik.items()}
    sendiri = {}

    def bersih(i):
        return max(0, korpus[i]["sitasi"] - sendiri[i])

    def lengkapi(ids):
        baru = {i for i in ids if i not in sendiri}
        perlu = {i for i in baru if korpus[i]["sitasi"]}
        h = ambil_sendiri(perlu) if perlu else {}
        sendiri.update((i, h.get(i, 0)) for i in baru)

    def daftar(pilih, nilai, jumlah=n):
        """pilih: artikel yang dihitung tiap penulis; nilai: nilai artikel dari jumlah sitasinya."""
        def hitung(bagian):
            lengkapi({i for a in bagian for i in pilih[a]})
            return {a: sum(nilai(korpus[i], bersih(i)) for i in pilih[a]) for a in bagian}
        return peringkat_penulis({a: sum(nilai(korpus[i], korpus[i]["sitasi"]) for i in k) for a, k in pilih.items() if k}, hitung, jumlah)

    def bagi(w, c):
        return nilai_bagi(w, c, rata)

    cukup = {a: k for a, k in dalam.items() if len(k) >= cfg["min_artikel"]}
    baru = {a: k for a, k in cukup.items() if min(korpus[i]["tahun"] for i in milik[a]) >= jendela[0]}
    atas = {"bagi": daftar(cukup, bagi), "baru": daftar(baru, bagi, n // 2),
            "semua": daftar(milik, lambda w, c: c), "jendela": daftar(dalam, lambda w, c: c)}
    siapa = sorted(set().union(*atas.values()))
    lengkapi({i for a in siapa for i in milik[a]})
    baris, orang, rinci = susun_profil(siapa, korpus, milik, jendela, cfg, sendiri)
    return ({"bagi": [[a, *baris[a]["nilai"]] for a in atas["bagi"]], "baru": [[a, *baris[a]["nilai"]] for a in atas["baru"]],
             **{p: [[a, *baris[a][p]] for a in atas[p]] for p in PERIODE}}, orang, rinci, len(sendiri))


def susun_profil(siapa, korpus, milik, jendela, cfg, sendiri):
    """Angka, identitas, dan rincian laman tiap penulis. `sendiri` harus memuat semua artikel mereka."""
    rata = rata_tahun(korpus)
    dalam = {a: [i for i in milik[a] if jendela[0] <= korpus[i]["tahun"] <= jendela[1]] for a in siapa}

    def bersih(i):
        return max(0, korpus[i]["sitasi"] - sendiri[i])

    per_tahun = collections.defaultdict(list)
    for w in korpus.values():
        per_tahun[w["tahun"]].append(w["sitasi"])
    atas10 = {t: bobot_teratas(v) for t, v in per_tahun.items()}
    baris = {}
    for a in siapa:
        k, d = milik[a], dalam[a]
        v = [nilai_bagi(korpus[i], bersih(i), rata) for i in d]
        lo, hi = rentang_jumlah(v, a, cfg["bootstrap"]) if v else (0, 0)
        # Kolom: artikel, nilai berbagi, batas bawah, batas atas, % di 10% teratas
        nilai = [len(d), round(sum(v), 1), lo, hi,
                 round(100 * sum(atas10[korpus[i]["tahun"]](korpus[i]["sitasi"]) for i in d) / len(d)) if d else 0]
        baris[a] = {"nilai": nilai,
                    "semua": [len(k), sum(korpus[i]["sitasi"] for i in k), sum(sendiri[i] for i in k), sum(bersih(i) for i in k)],
                    "jendela": [len(d), sum(korpus[i]["sitasi"] for i in d), sum(sendiri[i] for i in d), sum(bersih(i) for i in d)]}
    orang = identitas(korpus, set(siapa))
    rinci = {}
    for a in siapa:
        k = milik[a]
        pertama = [i for i in k if korpus[i]["pertama"] == a]
        orang[a]["h"] = indeks_h([bersih(i) for i in k])
        orang[a]["awal"] = min(korpus[i]["tahun"] for i in k)
        rinci[a] = {
            "pertama": [len(pertama), sum(bersih(i) for i in pertama)],
            "sendirian": sum(korpus[i]["n_penulis"] == 1 for i in k),
            "rata_penulis": round(sum(korpus[i]["n_penulis"] for i in k) / len(k), 1),
            "tahun": sorted(collections.Counter(korpus[i]["tahun"] for i in k).items()),
            "jurnal": collections.Counter(korpus[i]["jurnal"] for i in k).most_common(5),
            "karya": [[i, korpus[i]["judul"][:220], korpus[i]["tahun"], korpus[i]["jurnal"], bersih(i), korpus[i]["n_penulis"]]
                      for i in sorted(k, key=lambda i: (-bersih(i), i))[:5]],
            **baris[a]}
    return baris, orang, rinci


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
    """Sitasi per artikel jurnal hukum Islam dan jurnal lain (ditampilkan di halaman Metode), beserta diagnostiknya."""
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
    return [round(kena[a] / n[a], 2) if n[a] else None for a in (True, False)]


def periksa_kuota():
    """Mencatat sisa kuota harian; berhenti lebih awal bila jelas tidak cukup."""
    try:
        r = ambil("rate-limit").get("rate_limit") or {}
    except Exception as e:  # pemeriksaan ini tidak boleh menggagalkan perhitungan
        print(f"::notice::Sisa kuota tidak terbaca ({type(e).__name__})")
        return
    angka = {k: v for k, v in r.items() if isinstance(v, (int, float)) and ("remaining" in k or "budget" in k or "used" in k)}
    print(f"::notice::Kuota OpenAlex: {angka}")
    sisa = r.get("daily_remaining_usd")
    if isinstance(sisa, (int, float)) and sisa + (r.get("prepaid_remaining_usd") or 0) < KUOTA_MINIMAL:
        raise RuntimeError(f"Sisa kuota {sisa} dolar tidak cukup; peringkat lama dipertahankan.")


def main():
    print("::notice::Kunci OpenAlex " + ("terpasang" if os.environ.get("OPENALEX_API_KEY", "").strip() else "BELUM terpasang (secret OPENALEX_API_KEY kosong)"))
    periksa_kuota()
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    jendela = d["jendela"]
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    korpus = ambil_korpus(jurnal)
    harap = sum(j["karya"] for j in jurnal)
    print(f"::notice::Korpus {len(korpus)} artikel dari {harap} karya tercatat")
    if len(korpus) < 0.7 * harap:
        raise RuntimeError("Korpus tidak lengkap; peringkat lama dipertahankan.")

    gabung, kasus, orcid_utama = rapikan_penulis(korpus)
    simpan_profil_ganda(kasus)
    print(f"::notice::Profil ganda: {len(gabung)} digabung, {len(kasus) - len(gabung)} tidak digabung")

    semua_cfg = json.loads((AKAR / "config.json").read_text(encoding="utf-8"))
    cfg, cfg_penulis = semua_cfg["pengaruh"], semua_cfg["penulis"]
    pengaruh = hitung_pengaruh(korpus, jendela, cfg)
    asal = hitung_asal(korpus, jendela, cfg, kelompokkan(jurnal))
    ubah = sum(asal[b[0]]["tanpaP"][3] != b[6] for b in pengaruh)
    print(f"::notice::Tanpa penerbit yang sama: {ubah} dari {len(pengaruh)} jurnal berubah kelas, "
          f"{sum(a['sama'] for a in asal.values())} dari {sum(a['total'] for a in asal.values())} sitasi")
    peta_cabang = {j["id"]: j["cabang"] for j in jurnal if j.get("cabang")}  # scripts/pasang_cabang.py
    nilai_cabang, cabang = {}, None
    if len(peta_cabang) == len(jurnal):
        nilai_cabang = hitung_cabang(korpus, jendela, cfg, peta_cabang)
        cabang = lapor_kelompok(korpus, jendela, {i for i, c in peta_cabang.items() if c == "islam"})
    hj = hitung_jurnal(korpus, jendela)
    berkas = AKAR / "site/data/peringkat.json"
    try:
        penulis, orang, rinci, periksa = peringkat_semua_penulis(korpus, jendela, cfg_penulis, lambda ids: sendiri_karya(ids, korpus, gabung, orcid_utama))
        for lain, utama in sorted(gabung.items()):
            if utama in orang:
                orang[utama].setdefault("gabung", []).append(lain)
    except KuotaHabis as e:
        # Bagian jurnal sudah lengkap: simpan itu dan pertahankan data penulis yang lama.
        lama = json.loads(berkas.read_text(encoding="utf-8"))
        if "bagi" not in lama["penulis"]:
            raise
        print(f"::warning::Data penulis lama dipertahankan: {str(e)[:200]}")
        penulis, orang, rinci, periksa = lama["penulis"], lama["orang"], None, 0
    hasil = {
        "diperbarui": d["diperbarui"], "jendela": jendela, "artikel": len(korpus),
        "pengaruh": pengaruh, "pengaruh_cfg": cfg, "asal": asal,
        "cabang": cabang,  # sitasi per artikel: [jurnal hukum Islam, jurnal lain]
        "nilai_cabang": nilai_cabang,
        # Kolom: id, artikel, sitasi total, sitasi sendiri, sitasi bersih
        "jurnal": {p: sorted(([k, n, s, x, max(0, s - x)] for k, (n, s, x) in hj[p].items() if n),
                             key=lambda b: (-b[4], b[0])) for p in PERIODE},
        # bagi dan baru: id, artikel, nilai, batas bawah, batas atas, % di 10% teratas
        # semua dan jendela: kolom yang sama dengan jurnal
        "penulis": penulis, "penulis_cfg": cfg_penulis, "orang": orang,
    }
    berkas.write_text(
        json.dumps(hasil, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    if rinci is not None:
        (AKAR / "site/data/penulis.json").write_text(
            json.dumps(rinci, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tulis_csv_jurnal(d, hasil)
    print(f"::notice::Peringkat selesai, {len(orang)} penulis ditampilkan, {periksa} artikel diperiksa")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # tampil sebagai anotasi, lalu gagal
        print(f"::error::{type(e).__name__}: {str(e)[:300]}")
        raise
