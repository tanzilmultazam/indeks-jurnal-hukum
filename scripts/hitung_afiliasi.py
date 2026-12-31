#!/usr/bin/env python3
"""Porsi penulis yang berafiliasi dengan lembaga penerbit jurnalnya sendiri.

Lembaga penerbit dikenali dari domain situs (.ac.id/.go.id) dan nama penerbit, lalu dicocokkan dengan
data lembaga OpenAlex. Penulis dihitung per artikel: orang yang menulis tiga artikel dihitung tiga kali.
"""
import json
import os
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, KuotaHabis, ambil  # noqa: E402
from bangun_peringkat import kelompok_jurnal, pendek, semua_karya  # noqa: E402
from kelompok_penerbit import domain, nama_indonesia  # noqa: E402
from susun_penerbit import PADANAN  # noqa: E402

LUARAN = AKAR / "site/data/afiliasi.json"
LUARAN_LEMBAGA = AKAR / "site/data/afiliasi_penulis.json"  # dimuat hanya di profil jurnal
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


def peta_rumah(jurnal, lembaga):
    """ID jurnal ke (himpunan ID lembaga OpenAlex, himpunan nama baku penerbit)."""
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
    ids, teks = defaultdict(set), defaultdict(set)
    for j in jurnal:
        k = j.get("pn") or j["id"]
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
    return {j["id"]: (ids[k], teks[k] | {n for i in ids[k] for n in lain[i]}) for j in jurnal for k in [j.get("pn") or j["id"]]}


def hitung(karya, rumah):
    """Per jurnal: [penulis dari penerbit sendiri, penulis yang afiliasinya tercatat, semua penulis]."""
    h = defaultdict(lambda: [0, 0, 0])
    for w in karya:
        j = pendek(w["primary_location"]["source"]["id"])
        if j not in rumah:
            continue
        ids, nama = rumah[j]
        pola = re.compile(r"\b(?:" + "|".join(map(re.escape, sorted(nama))) + r")\b") if nama else None
        for a in w.get("authorships") or []:
            inst = {pendek(x["id"]) for x in a.get("institutions") or [] if x.get("id")}
            teks = [baku(t) for t in a.get("raw_affiliation_strings") or [] if t]
            h[j][2] += 1
            if not inst and not teks:
                continue
            h[j][1] += 1
            h[j][0] += bool(inst & ids or (pola and any(pola.search(t) for t in teks)))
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
    for w in karya:
        x = h[pendek(w["primary_location"]["source"]["id"])]
        for a in w.get("authorships") or []:
            n = {i["display_name"] for i in a.get("institutions") or [] if i.get("display_name")}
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
    semua = [j for j in d["jurnal"] if j["terindeks"]]
    jurnal = [j for j in semua if j.get("jenis") in JENIS]
    lembaga, cursor = [], "*"
    while cursor:
        r = ambil("institutions", filter="country_code:id", per_page=100, cursor=cursor,
                  select="id,display_name,display_name_alternatives,homepage_url")
        lembaga += r["results"]
        cursor = r["meta"].get("next_cursor") if r["results"] else None
    rumah = peta_rumah(jurnal, lembaga)

    def satu(ids):
        saring = (f"primary_location.source.id:{'|'.join(ids)},type:article|review,is_retracted:false,is_paratext:false,"
                  f"publication_year:{dari}-{sampai}")
        karya = list(semua_karya(saring, "id,authorships,primary_location"))
        return dict(hitung(karya, {i: rumah[i] for i in ids if i in rumah})), dict(hitung_negara(karya)), dict(hitung_lembaga(karya))

    hasil, negara, asal = {}, {}, {}
    with ThreadPoolExecutor(4) as ex:
        for h, n, k in ex.map(satu, list(kelompok_jurnal(semua))):
            hasil.update(h)
            asal.update(k)
            negara.update({i: [*x[:3], x[3].most_common()] for i, x in n.items()})
    # Nol penulis dari lembaga yang tidak dikenali OpenAlex lebih mungkin gagal cocok daripada benar-benar nol.
    hasil = {i: h for i, h in hasil.items() if h[0] or rumah[i][0]}
    LUARAN.write_text(json.dumps({"diperbarui": d["diperbarui"], "jendela": [dari, sampai], "jurnal": dict(sorted(hasil.items())),
                                  "negara": dict(sorted(negara.items())), "lembaga": True},
                                 separators=(",", ":")), encoding="utf-8")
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
