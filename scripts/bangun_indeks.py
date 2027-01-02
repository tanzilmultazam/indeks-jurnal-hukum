#!/usr/bin/env python3
"""Membangun Indeks Jurnal Hukum Indonesia dari API OpenAlex (hanya pustaka standar).

Alur: ambil kandidat -> klasifikasi -> kurasi manual -> kelengkapan metadata -> tulis berkas.
Kunci API dibaca dari variabel lingkungan OPENALEX_API_KEY (opsional, disarankan).
"""
import csv
import http.client
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
API = "https://api.openalex.org"
KOLOM = ("id,display_name,issn_l,issn,host_organization_name,works_count,cited_by_count,"
         "summary_stats,is_oa,is_in_doaj,is_suspected_hijacked,listed_in,apc_prices,"
         "homepage_url,counts_by_year,first_publication_year,last_publication_year,topics")

NAMA_HUKUM = re.compile(
    r"\b(hukum|law|laws|legal\w*|yuridi\w*|yuris\w*|juris\w*|yustisi\w*|justisi\w*|justici\w*|"
    r"notari\w*|kenotariatan|konstitusi|constitution\w*|lex|legislasi|peradilan|yudisial|"
    r"ius|iuris|justitia\w*|yustitia\w*|judicial|rechts\w*|syari\W?ah|syariah|sharia|ahkam|fiqh|fikih)\b", re.I)
# Skema topik OpenAlex menempatkan hukum Islam di luar bidang Law. Untuk jurnal yang
# namanya jelas menyebut hukum Islam, topik studi Islam terkait ikut dihitung.
NAMA_HUKUM_ISLAM = re.compile(
    r"\b(ahkam|fiqh|fikih|ahwal|syakh?shiy\w*)\b"
    r"|(?=.*\b(hukum|law)\b)(?=.*\b(islam\w*|syari\W?ah|sharia|shariah|keluarga|muamalah|mu.amala[ht])\b)", re.I)
PROSIDING = re.compile(r"\b(prosiding|proceedings?|conference|seminar nasional)\b", re.I)

# Tiap indikator dihitung sebagai porsi artikel dalam jendela lima tahun.
INDIKATOR = {
    "doi": "has_doi:true",
    "abstrak": "has_abstract:true",
    "referensi": "has_references:true",
    "orcid": "has_orcid:true",
    "afiliasi": "institutions_distinct_count:>0",
    "lisensi": "primary_location.license:!null",
}


class KuotaHabis(RuntimeError):
    pass


def ambil(jalur, **param):
    kunci = os.environ.get("OPENALEX_API_KEY", "").strip()
    url = f"{API}/{jalur}?{urllib.parse.urlencode(param)}"
    kepala = {"User-Agent": "indeks-jurnal-hukum (github.com/tanzilmultazam/indeks-jurnal-hukum)"}
    if kunci:
        kepala["Authorization"] = f"Bearer {kunci}"
    for coba in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=kepala), timeout=60) as r:
                time.sleep(0.12)
                return json.load(r)
        except urllib.error.HTTPError as e:
            isi = e.read().decode("utf-8", "replace")[:400]
            if e.code == 429 and coba >= 3:
                raise KuotaHabis(f"Kuota OpenAlex habis (429): {isi}") from e
            if e.code != 429 and e.code < 500:
                raise RuntimeError(f"HTTP {e.code} untuk {url}: {isi}") from e
        except (OSError, http.client.HTTPException, ValueError) as e:  # termasuk unduhan yang terputus
            print(f"  ulang ({e})", file=sys.stderr)
        time.sleep(2 ** coba)
    raise RuntimeError(f"Gagal mengambil {url}")


def ambil_kandidat(cfg):
    """Semua jurnal Indonesia yang memuat topik hukum.

    Paging biasa dibatasi 10.000 hasil dan cursor memerlukan kunci, jadi rentang
    works_count dipersempit setiap 100 halaman. Cara ini berjalan dengan atau tanpa kunci.
    """
    atas, hasil, total = None, {}, None
    while True:
        rentang = f"{cfg['min_karya']}-{atas}" if atas is not None else f">{cfg['min_karya'] - 1}"
        saring = (f"country_code:{cfg['negara']},type:journal,"
                  f"topics.subfield.id:{cfg['subbidang_hukum']},works_count:{rentang}")
        baru = 0
        for hal in range(1, 101):
            d = ambil("sources", filter=saring, sort="works_count:desc,display_name",
                      per_page=100, page=hal, select=KOLOM)
            total = d["meta"]["count"] if total is None else total
            for s in d["results"]:
                baru += s["id"] not in hasil
                hasil[s["id"]] = s
            if len(d["results"]) < 100:
                print(f"Kandidat: {len(hasil)} dari {total}")
                if len(hasil) < total * 0.99:
                    raise RuntimeError("Kandidat tidak lengkap; pembaruan dibatalkan.")
                return list(hasil.values())
        terendah = d["results"][-1]["works_count"]
        if not baru or terendah == atas:
            raise RuntimeError("Paging tidak maju; pembaruan dibatalkan.")
        atas = terendah


def ambil_salah_negara(cfg):
    """Jurnal Indonesia yang negaranya kosong atau keliru di OpenAlex (contoh: Jurnal Media Hukum UMY tercatat Spanyol).

    Dikenali dari akreditasi SINTA atau kata 'hukum' di namanya. Porsi topik hukumnya tetap diuji seperti jurnal lain.
    """
    luar = f"country_code:!{cfg['negara']},type:journal,topics.subfield.id:{cfg['subbidang_hukum']},works_count:>{cfg['min_karya'] - 1}"
    hasil = {}
    for ciri in ("listed_in:" + "|".join(f"sinta-s{i}" for i in range(1, 7)), "display_name.search:hukum"):
        for hal in range(1, 101):
            d = ambil("sources", filter=f"{luar},{ciri}", per_page=100, page=hal, select=KOLOM + ",country_code")
            for s in d["results"]:
                if s.get("issn") and s.get("country_code") not in {"MY", "BN", "SG"}:
                    hasil[s["id"]] = s
            if len(d["results"]) < 100:
                break
    print(f"Negara keliru atau kosong: {len(hasil)}")
    return list(hasil.values())


def porsi_hukum(sumber, cfg):
    topik = sumber.get("topics") or []
    total = sum(t["count"] for t in topik)
    if not total:
        return 0.0
    tambahan = set(cfg["topik_hukum_tambahan"])
    if NAMA_HUKUM_ISLAM.search(sumber.get("display_name") or ""):
        tambahan |= set(cfg["topik_hukum_islam"])
    hukum = sum(t["count"] for t in topik
                if t["subfield"]["id"].rsplit("/", 1)[-1] == cfg["subbidang_hukum"]
                or t["id"].rsplit("/", 1)[-1] in tambahan)
    return hukum / total


def klasifikasi(nama, porsi, cfg):
    """Mengembalikan 'inti', 'terkait', atau None."""
    if PROSIDING.search(nama):
        return None
    bernama = bool(NAMA_HUKUM.search(nama))
    if porsi >= cfg["porsi_inti"] or (bernama and porsi >= cfg["porsi_inti_dengan_nama"]):
        return "inti"
    if porsi >= cfg["porsi_terkait"] or (bernama and porsi >= cfg["porsi_terkait_dengan_nama"]):
        return "terkait"
    return None


def tahun_aktif(hari, cfg):
    """Tahun terbit terakhir yang masih dianggap aktif: tahun lalu, atau dua tahun lalu pada awal tahun.

    Tanpa kelonggaran ini, tiap Januari jurnal yang artikel terbarunya belum tercatat di OpenAlex langsung keluar dari indeks.
    """
    return hari.year - (2 if hari.month <= cfg["bulan_tenggang"] else 1)


def catatan_status(j, cfg, aktif):
    """Alasan sebuah jurnal belum memenuhi syarat dasar. Kosong berarti memenuhi."""
    c = []
    if not j["issn"]:
        c.append("ISSN tidak tercatat di OpenAlex")
    if (j["terakhir"] or 0) < aktif:
        c.append(f"Tidak ada karya tercatat sejak {j['terakhir'] or 'tahun yang tidak diketahui'}")
    if j["n"] < cfg["min_artikel_jendela"]:
        c.append(f"Hanya {j['n']} artikel tercatat dalam {cfg['jendela_tahun']} tahun")
    if j["dicurigai"]:
        c.append("Ditandai OpenAlex sebagai dugaan jurnal bajakan")
    return c


def baca_koreksi_nama():
    """Nama lengkap jurnal yang terpotong di OpenAlex (data/koreksi_nama.csv)."""
    with open(AKAR / "data/koreksi_nama.csv", encoding="utf-8", newline="") as f:
        return {b["openalex_id"]: b["nama"] for b in csv.DictReader(f)}


def baca_kurasi(berkas):
    if not berkas.exists():
        return {}
    keluar = {}
    with berkas.open(encoding="utf-8", newline="") as f:
        for b in csv.DictReader(f):
            k = (b.get("keputusan") or "").strip().lower()
            if k not in {"inti", "terkait", "keluar"}:
                raise ValueError(f"Keputusan kurasi tidak dikenal: {b}")
            if not (b.get("alasan") or "").strip():
                raise ValueError(f"Kurasi wajib beralasan: {b}")
            keluar[b["openalex_id"].strip().rsplit("/", 1)[-1]] = {
                "keputusan": k, "alasan": b["alasan"].strip(), "tanggal": (b.get("tanggal") or "").strip()}
    return keluar


def ringkas(s, kategori, porsi):
    daftar = s.get("listed_in") or []
    sinta = sorted(int(x[-1]) for x in daftar if re.fullmatch(r"sinta-s[1-6]", x))
    st = s.get("summary_stats") or {}
    apc = (s.get("apc_prices") or [None])[0]
    return {
        "id": s["id"].rsplit("/", 1)[-1],
        "nama": " ".join(s["display_name"].split()),
        "issn": s.get("issn") or [],
        "penerbit": s.get("host_organization_name"),
        "situs": s.get("homepage_url"),
        "kategori": kategori,
        "porsi": round(porsi, 3),
        "sinta": sinta[0] if sinta else None,
        "doaj": bool(s.get("is_in_doaj")),
        "dicurigai": bool(s.get("is_suspected_hijacked")),
        "apc": [apc["price"], apc["currency"]] if apc else None,
        "karya": s["works_count"],
        "sitasi": s["cited_by_count"],
        "h": st.get("h_index"),
        "sitasi2": round(st.get("2yr_mean_citedness") or 0, 2),
        "awal": s.get("first_publication_year"),
        "terakhir": s.get("last_publication_year"),
        "tahunan": [[c["year"], c["works_count"], c["cited_by_count"]]
                    for c in sorted(s.get("counts_by_year") or [], key=lambda c: c["year"])][-10:],
        "topik": [t["display_name"] for t in (s.get("topics") or [])[:5]],
    }


def hitung_metadata(jurnal, dari, sampai):
    """Satu panggilan group_by untuk 100 jurnal sekaligus per indikator."""
    for j in jurnal:
        j["n"], j["meta"] = 0, dict.fromkeys(INDIKATOR, 0)
    peta = {j["id"]: j for j in jurnal}
    ids = list(peta)
    for i in range(0, len(ids), 100):
        dasar = (f"primary_location.source.id:{'|'.join(ids[i:i + 100])},"
                 f"publication_year:{dari}-{sampai},type:article|review")
        for nama, saring in {"n": None, **INDIKATOR}.items():
            d = ambil("works", filter=dasar + (f",{saring}" if saring else ""),
                      group_by="primary_location.source.id", per_page=100)
            for g in d["group_by"]:
                j = peta.get(g["key"].rsplit("/", 1)[-1])
                if j is None:
                    continue
                if nama == "n":
                    j["n"] = g["count"]
                else:
                    j["meta"][nama] = g["count"]
    for j in jurnal:
        j["meta"] = {k: round(100 * v / j["n"]) for k, v in j["meta"].items()} if j["n"] else None


def tulis_csv(berkas, kepala, baris):
    with berkas.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(kepala)
        w.writerows(baris)


LEX = {1: "A", 2: "B", 3: "C", 4: "D"}


def tulis_csv_jurnal(isi, peringkat):
    """CSV publik: identitas, status, kelas Lex, dan kelengkapan metadata."""
    dari, sampai = isi["jendela"]
    nilai = {b[0]: b for b in peringkat.get("pengaruh", [])}
    cabang = peringkat.get("nilai_cabang", {})
    bersih = {b[0]: b[4] for b in peringkat.get("jurnal", {}).get("semua", [])}
    baris = []
    for j in isi["jurnal"]:
        b = nilai.get(j["id"])
        baris.append([j["id"], j["nama"], ";".join(j["issn"]), j["penerbit"], j.get("jenis", ""), j["kategori"],
                      "ya" if j["terindeks"] else "tidak", "; ".join(j["catatan"]), j["porsi"],
                      LEX[b[6]] if b else "", b[2] if b else "", b[3] if b else "", b[4] if b else "",
                      j.get("cabang", ""), cabang[j["id"]][1] if j["id"] in cabang else "",
                      "ya" if j["doaj"] else "tidak", "ya" if j.get("apjhi") else "",
                      *[x or "" for x in j.get("akreditasi") or ["", ""]],
                      *(j.get("scopus") or ["", ""]), j["karya"], j["sitasi"],
                      bersih.get(j["id"], ""), j["h"], j["n"],
                      *[(j["meta"] or {}).get(k) for k in INDIKATOR], j["situs"]])
    tulis_csv(AKAR / "site/data/jurnal.csv",
              ["openalex_id", "nama", "issn", "penerbit", "jenis_penerbit", "kategori", "terindeks", "catatan", "porsi_hukum",
               "kelas_lex", "nilai_pengaruh", "rentang_bawah", "rentang_atas", "cabang", "nilai_sesama_cabang", "doaj", "anggota_apjhi", "sinta", "sinta_sampai", "scopus_sourceid", "sjr", "karya", "sitasi", "sitasi_tanpa_sendiri",
               "h_index", f"artikel_{dari}_{sampai}", *[f"pct_{k}" for k in INDIKATOR], "situs"], baris)


def main():
    cfg = json.loads((AKAR / "config.json").read_text(encoding="utf-8"))
    hari = dt.datetime.now(dt.timezone.utc).date()
    sampai = hari.year - 1
    dari = sampai - cfg["jendela_tahun"] + 1
    kurasi, nama_lengkap = baca_kurasi(AKAR / "data/kurasi.csv"), baca_koreksi_nama()

    jurnal, audit, topik = [], [], {}
    for s in {s["id"]: s for s in ambil_kandidat(cfg) + ambil_salah_negara(cfg)}.values():
        sid = s["id"].rsplit("/", 1)[-1]
        porsi = porsi_hukum(s, cfg)
        kategori = klasifikasi(s["display_name"], porsi, cfg)
        k = kurasi.get(sid)
        if k:
            kategori = None if k["keputusan"] == "keluar" else k["keputusan"]
        audit.append([sid, " ".join(s["display_name"].split()), round(porsi, 3), kategori or "keluar",
                      "manual" if k else "otomatis", s["works_count"]])
        if kategori:
            j = ringkas(s, kategori, porsi)
            j["nama"] = nama_lengkap.get(sid, j["nama"])
            if k:
                j["kurasi"] = k
            jurnal.append(j)
            for t in s.get("topics") or []:
                e = topik.setdefault(t["id"].rsplit("/", 1)[-1],
                                     [t["display_name"], t["subfield"]["display_name"], 0])
                e[2] += t["count"]

    hitung_metadata(jurnal, dari, sampai)
    for j in jurnal:
        j["catatan"] = catatan_status(j, cfg, tahun_aktif(hari, cfg))
        j["terindeks"] = j["kategori"] == "inti" and not j["catatan"]
    jurnal.sort(key=lambda j: (j["nama"].casefold(), j["id"]))
    audit.sort(key=lambda b: (-b[2], b[0]))
    if len(jurnal) < 100:
        raise RuntimeError(f"Hanya {len(jurnal)} jurnal; kemungkinan data rusak, berkas lama dipertahankan.")

    try:
        versi_sinta = ambil("source-lists/sinta-s1").get("list_version")
    except KuotaHabis:
        raise
    except RuntimeError:
        versi_sinta = None

    isi = {"diperbarui": hari.isoformat(), "jendela": [dari, sampai], "versi_sinta": versi_sinta,
           "ambang": cfg, "jumlah_kandidat": len(audit), "jurnal": jurnal}
    (AKAR / "site/data").mkdir(parents=True, exist_ok=True)
    (AKAR / "site/data/jurnal.json").write_text(
        json.dumps(isi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    berkas = AKAR / "site/data/peringkat.json"
    tulis_csv_jurnal(isi, json.loads(berkas.read_text(encoding="utf-8")) if berkas.exists() else {})
    tulis_csv(AKAR / "data/audit_klasifikasi.csv",
              ["openalex_id", "nama", "porsi_hukum", "kategori", "sumber_keputusan", "karya"], audit)
    tulis_csv(AKAR / "data/topik.csv", ["topik_id", "topik", "subbidang", "jumlah"],
              sorted(([k, *v] for k, v in topik.items()), key=lambda b: (-b[3], b[0])))
    print(f"Selesai: {len(jurnal)} jurnal, {sum(j['terindeks'] for j in jurnal)} terindeks.")


if __name__ == "__main__":
    main()
