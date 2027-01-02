#!/usr/bin/env python3
"""Mengelompokkan penerbit jurnal dan afiliasi penulis: PTN, PTS, lembaga negara, nonpemerintah, swasta.

Urutan: data/jenis_penerbit.csv (koreksi manual), nama lembaga, domain situs, lalu petunjuk lemah dalam nama.
Yang tetap tidak jelas dibiarkan kosong. OpenAlex tidak menyediakan pengelompokan ini.
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR, tulis_csv_jurnal  # noqa: E402

JENIS = ("ptn", "pts", "negara", "nonpemerintah", "swasta")

# Perguruan tinggi negeri yang namanya tidak memuat kata "Negeri" (tanpa kata Universitas/University).
PTN = {x.lower() for x in """Airlangga|Andalas|Bangka Belitung|Bengkulu|Borneo Tarakan|Brawijaya|Cenderawasih|Diponegoro|Gadjah Mada
Halu Oleo|Hasanuddin|Indonesia|Jambi|Jember|Jenderal Soedirman|Khairun|Lambung Mangkurat|Lampung|Malikussaleh|Maritim Raja Ali Haji
Mataram|Mulawarman|Musamus|Musamus Merauke|Nusa Cendana|Padjadjaran|Palangka Raya|Papua|Pattimura|Pendidikan Ganesha|Pendidikan Indonesia
Pertahanan|Pertahanan Republik Indonesia|Riau|Sam Ratulangi|Samudra|Sebelas Maret|Sembilanbelas November Kolaka|Siliwangi|Singaperbangsa
Singaperbangsa Karawang|Sriwijaya|Sulawesi Barat|West Sulawesi|Sultan Ageng Tirtayasa|Sumatera Utara|North Sumatra|Syiah Kuala|Tadulako
Tanjungpura|Terbuka|Teuku Umar|Tidar|Timor|Trunojoyo|Trunojoyo Madura|Udayana|Trunodjoyo Madura|IPB|Indonesia Open
Islam Internasional Indonesia""".replace("\n", "|").split("|")}
PTN_LAIN = {"ganesha university of education", "indonesia defense university", "maritime university of raja ali haji", "badan penerbit fhui",
            "sunan kalijaga islamic university", "bandung institute of technology", "institut teknologi bandung", "institut teknologi sepuluh nopember",
            "sumatera institute of technology", "institut teknologi sumatera", "indonesia university of education", "institut pertanian bogor",
            "politeknik manufaktur bandung", "jakarta state polytechnic",
            # kedinasan
            "politeknik ilmu pemasyarakatan", "sekolah tinggi ilmu kepolisian", "akademi kepolisian", "politeknik agraria stpn", "politeknik stia lan jakarta",
            "politeknik kesejahteraan sosial", "politeknik keuangan negara stan", "politeknik perkeretaapian indonesia",
            "politeknik transportasi darat indonesia - sttd", "politeknik ketenagakerjaan", "politeknik penerbangan indonesia curug",
            "sekolah tinggi ilmu pelayaran jakarta", 'sekolah tinggi multi media "mmtc" yogyakarta'}
NEGARA_LAIN = {"national research and innovation agency", "badan riset dan inovasi nasional", "indonesian institute of sciences",
               "lembaga ilmu pengetahuan indonesia", "komisi nasional hak asasi manusia", "badan pengawas pemilihan umum", "badan pusat statistik",
               "komisi pemilihan umum republik indonesia", "pusat pelaporan dan analisis transaksi keuangan", "badan pengawas obat dan makanan",
               "komisi pemberantasan korupsi", "research and development agency of east java province"}
PTS_LAIN = {"lspr institute of communication and business", "perbanas institute", "institute of transportation and logistic trisakti",
            "informatics and business institute darmajaya", "islamic institute of ddi sidnreng rappang", "stikom interstudi"}
DOMAIN_PTN = re.compile(r"(^|\.)(uin[a-z-]*|iain(?!u)[a-z-]*|iahn[a-z-]*|stain-?(madina|dirundeng|majene)|radenintan|radenfatah|metrouniv|walisongo|ar-raniry|syekhnurjati"
                        r"|ui|ugm|unair|undip|unnes|unpad|ub|usk|unsrat|unhas|uns|unud|unila|unri|unja|unsri|usu|unand|unram|unej|unsoed|untan|ulm|unmul|untad|uho"
                        r"|unpatti|undana|uncen|unib|untirta|unsika|unesa|uny|um|unm|ung|unp|upi|undiksha|unimal|trunojoyo|utu|ut|ubt|borneo|upnvj|upnjatim|upnyk"
                        r"|unkhair|unmus|ubb|untidar|uhnsugriwa|poltekim|jurnalius)\.ac\.id$|uinjambi\.ac\.id$")


def dari_nama(nama):
    """Jenis yang tersurat dalam nama lembaga."""
    n = " ".join((nama or "").split())
    k = n.lower()
    if not n:
        return ""
    if k in NEGARA_LAIN:
        return "negara"
    if k in PTS_LAIN:
        return "pts"
    if re.search(r"^institut seni indonesia\b|^politeknik (pelayaran|kesehatan kemenkes)\b|^poltekkes kemenkes\b", k):
        return "ptn"
    if re.search(r"\b(kementerian|mahkamah|komisi yudisial|komisi pengawas|puslitbang|badan (strategi kebijakan|pembinaan|pemeriksa|riset)|dewan perwakilan|direktorat jenderal|^bank indonesia$"
                 r"|constitutional court|audit board|ministry of)\b", k):
        return "negara"
    if re.search(r"\b(universitas|institut|sekolah tinggi|politeknik)\b.*\bnegeri\b|^(stain|iain|uin)\b|\(uin\)|\bstate\b.*\b(university|institute|college)\b"
                 r"|\b(university|college)\b.*\bstate\b|\bpembangunan nasional veteran\b|^politeknik imigrasi|state islamic|islamic state", k) or k in PTN_LAIN:
        return "ptn"
    m = re.search(r"\buniversitas (.+)$", k)
    inti = m[1] if m else None
    if not inti and (m := re.search(r"^university of (.+)$", k) or re.search(r"^(?:faculty of .+? )?(.+?) university( press)?$", k)):
        inti = m[1]
    if inti:
        return "ptn" if inti.strip() in PTN else "pts"
    if re.search(r"^(institut|sekolah tinggi|stai|stis|stih|stmik|politeknik|ma'had aly)\b|\b(stih|insuri)\b|^uir press$|university", k):
        return "pts"
    if re.search(r"^(ikip|stkip|stikes|stie|stei|stia|akademi)\b", k):
        return "pts"
    if re.search(r"^(yayasan|asosiasi|perkumpulan|ikatan|komunitas|aspirasi masyarakat|masyarakat|majelis|lppi yayasan)\b|\bfoundation\b", k):
        return "nonpemerintah"
    if re.search(r"^(pt|cv)\b", k):
        return "swasta"
    return ""


def dari_domain(url):
    """Domain .id tertentu hanya diberikan kepada jenis lembaga tertentu."""
    h = (urlparse(url or "").hostname or "").lower()
    if h.endswith(".go.id"):
        return "negara"
    if h.endswith(".ac.id"):
        return "ptn" if DOMAIN_PTN.search(h) else "pts"
    if h.endswith(".or.id"):
        return "nonpemerintah"
    if h.endswith(".co.id"):
        return "swasta"
    return ""


def dari_petunjuk(nama, situs=None):
    """Petunjuk lemah: kata dalam nama penerbit, lalu kata dalam alamat situs."""
    k, h = (nama or "").lower(), (urlparse(situs or "").hostname or "").lower()
    if re.search(r"\b(institute|institut|center|centre|laboratory|lembaga|pusat|research|peneliti)\b", k):
        return "nonpemerintah"
    if re.search(r"\b(publisher|publishing|press|publikasi|group|grup)\b", k):
        return "swasta"
    if re.search(r"institut|research|riset|yayasan", h):
        return "nonpemerintah"
    if re.search(r"publisher|publishing", h):
        return "swasta"
    return ""


def tentukan(nama, situs=None, koreksi=None, sid=None):
    for kunci in (sid, nama):
        if kunci and koreksi and kunci in koreksi:
            return koreksi[kunci]
    return dari_nama(nama) or dari_domain(situs) or dari_petunjuk(nama, situs)


def baca_asing():
    """Lembaga luar negeri menurut data lembaga penulis terakhir (site/data/lembaga.json)."""
    berkas = AKAR / "site/data/lembaga.json"
    return {x[1] for x in json.loads(berkas.read_text(encoding="utf-8"))["lembaga"] if x[2] == "luar"} if berkas.exists() else set()


def jenis_afiliasi(nama, koreksi, asing):
    """Jenis afiliasi penulis: sama dengan jenis penerbit, ditambah "luar" untuk lembaga luar negeri."""
    return "luar" if nama in asing else tentukan(nama, koreksi=koreksi)


def baca_koreksi(berkas):
    """Kunci berupa ID jurnal OpenAlex atau nama lembaga persis seperti di OpenAlex. Jenis kosong berarti sengaja tidak dikelompokkan."""
    with berkas.open(encoding="utf-8", newline="") as f:
        baris = list(csv.DictReader(f))
    for b in baris:
        if b["jenis"] and b["jenis"] not in JENIS:
            raise ValueError(f"Jenis tidak dikenal: {b}")
        if not (b["alasan"] or "").strip():
            raise ValueError(f"Alasan wajib diisi: {b}")
    return {b["kunci"].strip(): b["jenis"] for b in baris}


def tulis(berkas, isi):
    berkas.write_text(json.dumps(isi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    koreksi = baca_koreksi(AKAR / "data/jenis_penerbit.csv")
    berkas, p = AKAR / "site/data/jurnal.json", AKAR / "site/data/peringkat.json"
    d = json.loads(berkas.read_text(encoding="utf-8"))
    for j in d["jurnal"]:
        j["jenis"] = tentukan(j["penerbit"], j["situs"], koreksi, j["id"])
    tulis(berkas, d)
    peringkat = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    asing = baca_asing()
    for o in peringkat.get("orang", {}).values():
        o["jenis"] = jenis_afiliasi(o["afiliasi"], koreksi, asing)
    if peringkat:
        tulis(p, peringkat)
    tulis_csv_jurnal(d, peringkat)
    hitung = Counter(j["jenis"] or "belum" for j in d["jurnal"] if j["terindeks"])
    print(f"::notice::Jenis penerbit: {dict(hitung)}")


if __name__ == "__main__":
    main()
