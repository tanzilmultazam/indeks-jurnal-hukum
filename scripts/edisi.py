"""Keberagaman asal penulis per edisi, untuk tiga tahun terbit terakhir tiap jurnal. Dipakai hitung_afiliasi.py."""
import csv
import re
from collections import Counter, defaultdict

ASIA_TENGGARA = {"BN", "KH", "LA", "MY", "MM", "PH", "SG", "TH", "TL", "VN"}  # selain Indonesia
JUMLAH_TAHUN = 3
PROVINSI = {
    "aceh": "Aceh", "north sumatra": "Sumatera Utara", "west sumatra": "Sumatera Barat", "riau": "Riau", "riau islands": "Kepulauan Riau",
    "jambi": "Jambi", "south sumatra": "Sumatera Selatan", "bangka belitung islands": "Kepulauan Bangka Belitung", "bangka belitung": "Kepulauan Bangka Belitung",
    "bangka–belitung islands": "Kepulauan Bangka Belitung", "bengkulu": "Bengkulu", "lampung": "Lampung", "banten": "Banten", "jakarta": "DKI Jakarta", "west java": "Jawa Barat", "central java": "Jawa Tengah",
    "yogyakarta": "DI Yogyakarta", "special region of yogyakarta": "DI Yogyakarta", "east java": "Jawa Timur", "bali": "Bali",
    "west nusa tenggara": "Nusa Tenggara Barat", "east nusa tenggara": "Nusa Tenggara Timur", "west kalimantan": "Kalimantan Barat",
    "central kalimantan": "Kalimantan Tengah", "south kalimantan": "Kalimantan Selatan", "east kalimantan": "Kalimantan Timur",
    "north kalimantan": "Kalimantan Utara", "north sulawesi": "Sulawesi Utara", "gorontalo": "Gorontalo", "central sulawesi": "Sulawesi Tengah",
    "west sulawesi": "Sulawesi Barat", "south sulawesi": "Sulawesi Selatan", "southeast sulawesi": "Sulawesi Tenggara", "maluku": "Maluku",
    "north maluku": "Maluku Utara", "papua": "Papua", "west papua": "Papua Barat", "southwest papua": "Papua Barat Daya",
    "south papua": "Papua Selatan", "central papua": "Papua Tengah", "highland papua": "Papua Pegunungan"}
# Wilayah yang masih dicatat di provinsi lama.
KOTA = {k: "Banten" for k in ("ciputat", "tangerang", "south tangerang", "tangerang selatan", "serang", "cilegon", "pandeglang", "rangkasbitung", "pamulang", "serpong")}
KOTA |= {k: "Kepulauan Riau" for k in ("batam", "tanjungpinang", "tanjung pinang")}
KOTA |= {"sorong": "Papua Barat Daya", "merauke": "Papua Selatan", "nabire": "Papua Tengah", "timika": "Papua Tengah", "wamena": "Papua Pegunungan",
         "tarakan": "Kalimantan Utara", "tanjung selor": "Kalimantan Utara", "majene": "Sulawesi Barat", "mamuju": "Sulawesi Barat", "polewali": "Sulawesi Barat"}


def peta_provinsi(lembaga):
    """ID lembaga ke provinsi. Bila provinsinya kosong, dipakai provinsi lembaga lain di kota yang sama."""
    asal, kota = {}, defaultdict(Counter)
    for x in lembaga:
        g = x.get("geo") or {}
        k = (g.get("city") or "").strip().lower()
        p = KOTA.get(k) or PROVINSI.get(re.sub(r"\s+(province|region)$", "", (g.get("region") or "").strip().lower()))
        asal[x["id"].rsplit("/", 1)[-1]] = (p, k)
        if p and k:
            kota[k][p] += 1
    return {i: p or (kota[k].most_common(1)[0][0] if kota.get(k) else None) for i, (p, k) in asal.items()}


def provinsi_rumah(ids, provinsi):
    c = Counter(p for i in ids if (p := provinsi.get(i)))
    return c.most_common(1)[0][0] if c else None


def provinsi_penerbit(jurnal, berkas):
    """{ID jurnal: provinsi} dari data/provinsi_penerbit.csv; berlaku untuk semua jurnal penerbit yang sama.

    Lembaga negara tingkat pusat yang tidak dicatat di sana dianggap berada di DKI Jakarta.
    """
    with berkas.open(encoding="utf-8", newline="") as f:
        catatan = {b["kunci"]: b["provinsi"] for b in csv.DictReader(f)}
    salah = set(catatan.values()) - set(PROVINSI.values())
    if salah:
        raise ValueError(f"Provinsi tidak dikenal: {salah}")
    langsung = {j["id"]: catatan.get(j["id"]) or catatan.get(j["penerbit"]) for j in jurnal}
    grup = {j["pn"]: langsung[j["id"]] for j in jurnal if j.get("pn") and langsung[j["id"]]}
    hasil = {}
    for j in jurnal:
        p = langsung[j["id"]] or grup.get(j.get("pn"))
        if not p and j.get("jenis") == "negara" and not re.search(r"kantor wilayah|daerah|pengadilan", (j["penerbit"] or "").lower()):
            p = "DKI Jakarta"
        if p:
            hasil[j["id"]] = p
    return hasil


class Hitungan:
    def __init__(self):
        self.artikel = self.penulis = self.tercatat = self.internal = 0
        self.luar, self.provinsi, self.negara = set(), set(), set()

    def baris(self, provinsi, rumah, dikenal, nomor):
        """[artikel, penulis, afiliasi tercatat, internal, lembaga luar, di antaranya beda provinsi, [provinsi], [negara]]; -1 = tidak dapat dihitung."""
        beda = sum(1 for i in self.luar if provinsi.get(i) and provinsi[i] != rumah) if rumah else -1
        return [self.artikel, self.penulis, self.tercatat, self.internal if dikenal else -1, len(self.luar), beda,
                sorted(nomor(p) for p in self.provinsi), sorted(self.negara, key=lambda c: (c != "ID", c not in ASIA_TENGGARA, c))]


def hitung_edisi(karya, rumah, dari_sendiri, provinsi, nomor, tahun_kini, tetapan=None):
    """Per jurnal: {"p": provinsi penerbit, "t": total tiga tahun, "e": [[volume, nomor, tahun, *angka], …]} dari yang terbaru.

    tetapan: {jurnal: provinsi penerbit} yang ditentukan di luar OpenAlex; didahulukan.
    """
    per = defaultdict(list)
    for w in karya:
        if w.get("publication_year") and w["publication_year"] <= tahun_kini:
            per[w["primary_location"]["source"]["id"].rsplit("/", 1)[-1]].append(w)
    hasil = {}
    for j, daftar in per.items():
        akhir = max(w["publication_year"] for w in daftar)
        ids, dikenal = rumah.get(j, (set(), False))
        asal = (tetapan or {}).get(j) or provinsi_rumah(ids, provinsi)
        edisi, tahun, total = defaultdict(Hitungan), defaultdict(Counter), Hitungan()
        for w in daftar:
            if w["publication_year"] <= akhir - JUMLAH_TAHUN:
                continue
            b = w.get("biblio") or {}
            v, n = (str(b.get(k) or "").strip() for k in ("volume", "issue"))
            kunci = (v, n, 0 if v or n else w["publication_year"])
            tahun[kunci][w["publication_year"]] += 1
            for h in (edisi[kunci], total):
                h.artikel += 1
                for a in w.get("authorships") or []:
                    inst = [x for x in a.get("institutions") or [] if x.get("id")]
                    h.penulis += 1
                    h.tercatat += bool(inst or a.get("raw_affiliation_strings"))
                    h.internal += dari_sendiri(j, a)
                    h.negara.update(c for c in a.get("countries") or [] if c)
                    for x in inst:
                        i = x["id"].rsplit("/", 1)[-1]
                        if i not in ids:
                            h.luar.add(i)
                        if provinsi.get(i):
                            h.provinsi.add(provinsi[i])
        dikenal = dikenal or total.internal > 0
        baris = [[v, n, tahun[k].most_common(1)[0][0], *edisi[k].baris(provinsi, asal, dikenal, nomor)] for k in edisi for v, n, _ in [k]]
        angka = lambda s: int(m[0]) if (m := re.search(r"\d+", s)) else 0  # noqa: E731
        baris.sort(key=lambda b: (-b[2], -angka(b[0]), -angka(b[1]), b[1]))
        hasil[j] = {"p": nomor(asal) if asal else -1, "t": total.baris(provinsi, asal, dikenal, nomor), "e": baris}
    return hasil
