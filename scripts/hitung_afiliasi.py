#!/usr/bin/env python3
"""Porsi penulis yang berafiliasi dengan lembaga penerbit jurnalnya sendiri.

Lembaga penerbit dikenali dari domain situs (.ac.id/.go.id) dan nama penerbit, lalu dicocokkan dengan
data lembaga OpenAlex. Penulis dihitung per artikel: orang yang menulis tiga artikel dihitung tiga kali.
"""
import csv
import datetime as dt
import json
import os
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, KuotaHabis, ambil  # noqa: E402
from bangun_peringkat import NEGARA_LEMBAGA, baca_nama_lembaga, kelompok_jurnal, nama_lembaga, pendek, semua_karya  # noqa: E402
from edisi import hitung_edisi, peta_provinsi, provinsi_penerbit  # noqa: E402
from kelompok_penerbit import PADANAN, domain, nama_indonesia  # noqa: E402
from lembaga_penulis import tulis_asing  # noqa: E402

LUARAN = AKAR / "site/data/afiliasi.json"
LUARAN_LEMBAGA = AKAR / "site/data/afiliasi_penulis.json"  # dimuat hanya di profil jurnal
LUARAN_EDISI = AKAR / "site/data/edisi.json"  # dimuat hanya di profil jurnal
JUMLAH_LEMBAGA = 20
JENIS = {"ptn", "pts", "negara"}  # asosiasi, yayasan, dan perusahaan bukan tempat dosen berafiliasi
KUOTA_MINIMAL = 0.2


def baku(s):
    """Bentuk baku nama lembaga: huruf kecil, singkatan umum dipanjangkan, tanpa tanda baca."""
    s = re.sub(r"\((?:uin|iain|stain)\)", " ", (s or "").lower())
    s = re.sub(r"[^a-z0-9]+", " ", s.replace("k.h.", "kh")).strip()
    for a, b in (("uin", "universitas islam negeri"), ("iain", "institut agama islam negeri"),
                 ("stain", "sekolah tinggi agama islam negeri"), ("stih", "sekolah tinggi ilmu hukum"), ("univ", "universitas")):
        s = re.sub(rf"\b{a}\b", b, s)
    return s


def inti_lembaga(nama):
    """Membuang bagian unit: 'Fakultas Hukum Universitas X' menjadi 'universitas x'."""
    s = baku(nama)
    m = re.search(r"\b(universitas|institut|sekolah tinggi|politeknik|akademi|mahkamah|kementerian|badan|komisi) .+", s)
    return m[0] if m else s


def baca_padanan(berkas=AKAR / "data/padanan_lembaga.csv"):
    """{nama penerbit: (ID lembaga OpenAlex, nama lain)} untuk lembaga yang tidak dikenali otomatis."""
    with berkas.open(encoding="utf-8", newline="") as f:
        return {b["penerbit"]: (set(filter(None, b["id_openalex"].split("|"))), {baku(n) for n in b["nama"].split("|") if n}) for b in csv.DictReader(f)}


def peta_rumah(jurnal, lembaga, padanan=None):
    """ID jurnal ke (himpunan ID lembaga OpenAlex, himpunan nama baku penerbit, lembaganya dikenali)."""
    per_domain, per_nama = defaultdict(set), defaultdict(set)
    nama = nama_indonesia(sorted({x["display_name"] for x in lembaga} | {j["penerbit"] for j in jurnal if j["penerbit"]}))
    for x in lembaga:
        i = pendek(x["id"])
        if domain(x.get("homepage_url")):
            per_domain[domain(x["homepage_url"])].add(i)
        for n in {x["display_name"], nama[x["display_name"]], *(x.get("display_name_alternatives") or [])}:
            if len(baku(n)) > 8:
                per_nama[baku(n)].add(i)
    # Jurnal satu penerbit berbagi identitas, sehingga nama lama dan nama baru lembaganya sama-sama dikenali.
    ids, teks, pasti = defaultdict(set), defaultdict(set), set()
    for j in jurnal:
        k = j.get("pn") or j["id"]
        if padanan and j["penerbit"] in padanan:
            pasti.add(k)
            ids[k] |= padanan[j["penerbit"]][0]
            teks[k] |= padanan[j["penerbit"]][1]
        for p in filter(None, [j["penerbit"], nama.get(j["penerbit"])]):
            for n in {baku(p), inti_lembaga(p)}:
                ids[k] |= per_nama.get(n, set())
                if len(n.split()) > 1:
                    teks[k].add(n)
        d = domain(j["situs"])
        if d and d.endswith((".ac.id", ".go.id")):
            for x in {d, PADANAN.get(d, d)}:
                ids[k] |= per_domain.get(x, set())
    # Nama lain lembaganya (termasuk bahasa Inggris) juga dicari di teks afiliasi.
    lain = defaultdict(set)
    for n, daftar in per_nama.items():
        for i in daftar:
            if len(n.split()) > 2:
                lain[i].add(n)
    return {j["id"]: (ids[k], teks[k] | {n for i in ids[k] for n in lain[i]}, bool(ids[k]) or k in pasti) for j in jurnal for k in [j.get("pn") or j["id"]]}


def penguji(rumah):
    """Fungsi (jurnal, penulis) -> True bila penulisnya berafiliasi dengan lembaga penerbit jurnal itu."""
    pola = {j: re.compile(r"\b(?:" + "|".join(map(re.escape, sorted(nama))) + r")\b") if nama else None for j, (_, nama, *_) in rumah.items()}

    def uji(j, a):
        if j not in rumah:
            return False
        if any(x.get("id") and pendek(x["id"]) in rumah[j][0] for x in a.get("institutions") or []):
            return True
        return bool(pola[j] and any(pola[j].search(baku(t)) for t in a.get("raw_affiliation_strings") or [] if t))
    return uji


def hitung(karya, rumah):
    """Per jurnal: [penulis dari penerbit sendiri, penulis yang afiliasinya tercatat, semua penulis]."""
    h, sendiri = defaultdict(lambda: [0, 0, 0]), penguji(rumah)
    for w in karya:
        j = pendek(w["primary_location"]["source"]["id"])
        if j not in rumah:
            continue
        for a in w.get("authorships") or []:
            h[j][2] += 1
            h[j][1] += bool(a.get("institutions") or a.get("raw_affiliation_strings"))
            h[j][0] += sendiri(j, a)
    return h


def hitung_negara(karya):
    """Per jurnal: [penulis yang negaranya tercatat, di antaranya tanpa afiliasi Indonesia, semua penulis, {negara: penulis}].

    Penulis dengan afiliasi di dua negara dihitung di keduanya.
    """
    h = defaultdict(lambda: [0, 0, 0, Counter()])
    for w in karya:
        x = h[pendek(w["primary_location"]["source"]["id"])]
        for a in w.get("authorships") or []:
            n = {c for c in a.get("countries") or [] if c}
            x[2] += 1
            if n:
                x[0] += 1
                x[1] += "ID" not in n
                x[3].update(n)
    return h


def hitung_lembaga(karya):
    """Per jurnal: [penulis yang lembaganya dikenali, semua penulis, {lembaga: penulis}]; dua lembaga dihitung di keduanya."""
    h = defaultdict(lambda: [0, 0, Counter()])
    ganti = baca_nama_lembaga()
    for w in karya:
        x = h[pendek(w["primary_location"]["source"]["id"])]
        for a in w.get("authorships") or []:
            n = {nama_lembaga(i, ganti) for i in a.get("institutions") or [] if i.get("display_name")}
            NEGARA_LEMBAGA.update({i["display_name"]: i.get("country_code") for i in a.get("institutions") or [] if i.get("display_name") in n})
            x[0] += bool(n)
            x[1] += 1
            x[2].update(n)
    return h


def ringkas_lembaga(hitungan):
    """Nama lembaga ditulis sekali lalu dirujuk dengan nomor, agar berkasnya kecil."""
    nama, isi = {}, {}
    for i, (n, semua, c) in sorted(hitungan.items()):
        teratas = sorted(c.items(), key=lambda x: (-x[1], x[0]))[:JUMLAH_LEMBAGA]
        isi[i] = [n, semua, len(c), [[nama.setdefault(k, len(nama)), m] for k, m in teratas]]
    return {"nama": list(nama), "jurnal": isi}


def main():
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    if os.environ.get("OPENALEX_API_KEY", "").strip():
        r = ambil("rate-limit").get("rate_limit") or {}
        sisa = r.get("daily_remaining_usd")
        print(f"::notice::Sisa kuota harian OpenAlex: {sisa} dolar, prabayar {r.get('prepaid_remaining_usd')}")
        if isinstance(sisa, (int, float)) and sisa + (r.get("prepaid_remaining_usd") or 0) < KUOTA_MINIMAL:
            raise KuotaHabis("Sisa kuota tidak cukup; hitungan afiliasi ditunda.")
    dari, sampai = d["jendela"]
    kini = max(sampai, dt.datetime.now(dt.timezone.utc).year)
    semua = [j for j in d["jurnal"] if j["terindeks"]]
    jurnal = [j for j in semua if j.get("jenis") in JENIS]
    lembaga, cursor = [], "*"
    while cursor:
        r = ambil("institutions", filter="country_code:id", per_page=100, cursor=cursor,
                  select="id,display_name,display_name_alternatives,homepage_url,geo")
        lembaga += r["results"]
        cursor = r["meta"].get("next_cursor") if r["results"] else None
    rumah = peta_rumah(jurnal, lembaga, baca_padanan())
    provinsi, edisi = peta_provinsi(lembaga), {}
    tetapan = provinsi_penerbit(semua, AKAR / "data/provinsi_penerbit.csv")
    nama_provinsi = {p: i for i, p in enumerate(sorted({p for p in provinsi.values() if p} | set(tetapan.values())))}
    contoh = set(filter(None, os.environ.get("CONTOH", "").split(",")))  # uji coba pada beberapa jurnal, tanpa menyimpan
    if contoh:
        semua = [j for j in semua if j["id"] in contoh]

    def satu(ids):
        saring = (f"primary_location.source.id:{'|'.join(ids)},type:article|review,is_retracted:false,is_paratext:false,"
                  f"publication_year:{dari}-{kini}")
        karya = list(semua_karya(saring, "id,authorships,primary_location,publication_year,biblio"))
        milik = {i: rumah[i] for i in ids if i in rumah}
        baru = hitung_edisi(karya, {i: (r[0], r[2]) for i, r in milik.items()}, penguji(milik), provinsi,
                            nama_provinsi.get, kini, tetapan)
        karya = [w for w in karya if w["publication_year"] <= sampai]
        return baru, dict(hitung(karya, milik)), dict(hitung_negara(karya)), dict(hitung_lembaga(karya))

    hasil, negara, asal = {}, {}, {}
    with ThreadPoolExecutor(4) as ex:
        for e, h, n, k in ex.map(satu, list(kelompok_jurnal(semua))):
            edisi.update(e)
            hasil.update(h)
            asal.update(k)
            negara.update({i: [*x[:3], x[3].most_common()] for i, x in n.items()})
    # Nol penulis dari lembaga yang tidak dikenali OpenAlex lebih mungkin gagal cocok daripada benar-benar nol.
    hasil = {i: h for i, h in hasil.items() if h[0] or rumah[i][2]}
    if contoh:
        print("CONTOH " + json.dumps({"provinsi": list(nama_provinsi), "jurnal": edisi}, ensure_ascii=False, separators=(",", ":")))
        print("CONTOH2 " + json.dumps(ringkas_lembaga(asal), ensure_ascii=False, separators=(",", ":")))
        print("Tanpa provinsi", sum(p is None for p in provinsi.values()), Counter((x.get("geo") or {}).get("region") for x in lembaga if not provinsi[pendek(x["id"])]).most_common(20))
        return
    tulis_asing(NEGARA_LEMBAGA)
    kosong = [j["nama"] for j in semua if j["id"] in edisi and edisi[j["id"]]["p"] < 0]
    print(f"::notice::Edisi: {sum(len(x['e']) for x in edisi.values())} edisi dari {len(edisi)} jurnal; provinsi penerbit kosong {len(kosong)}")
    print("Provinsi penerbit kosong:\n" + "\n".join(kosong))
    LUARAN_EDISI.write_text(json.dumps({"provinsi": list(nama_provinsi), "jurnal": dict(sorted(edisi.items()))}, ensure_ascii=False,
                                       separators=(",", ":")), encoding="utf-8")
    LUARAN.write_text(json.dumps({"diperbarui": d["diperbarui"], "jendela": [dari, sampai], "jurnal": dict(sorted(hasil.items())),
                                  "negara": dict(sorted(negara.items())), "lembaga": True, "edisi": True,
                                  "provinsi": {"nama": list(nama_provinsi), "jurnal": {i: x["p"] for i, x in sorted(edisi.items()) if x["p"] >= 0}}},
                                 ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    LUARAN_LEMBAGA.write_text(json.dumps({"jendela": [dari, sampai], **ringkas_lembaga(asal)}, ensure_ascii=False,
                                         separators=(",", ":")), encoding="utf-8")
    tanpa = [j["nama"] + " | " + (j["penerbit"] or "-") for j in jurnal if not rumah[j["id"]][0]]
    print(f"::notice::Afiliasi: {len(hasil)} jurnal, {len(lembaga)} lembaga; tanpa ID lembaga {len(tanpa)}")
    total = Counter()
    for x in negara.values():
        total.update(dict(x[3]))
    print(f"::notice::Negara: {len(negara)} jurnal, {len(total)} negara, teratas {total.most_common(15)}")
    print("Tanpa ID lembaga:\n" + "\n".join(tanpa))
    nol = [j["nama"] + " | " + (j["penerbit"] or "-") + f" {hasil[j['id']]}" for j in jurnal if j["id"] in hasil and hasil[j["id"]][1] >= 50 and not hasil[j["id"]][0]]
    print("Nol penulis sendiri:\n" + "\n".join(nol))
    print(Counter(min(9, int(10 * a / b)) for a, b, _ in hasil.values() if b >= 30))


if __name__ == "__main__":
    main()
