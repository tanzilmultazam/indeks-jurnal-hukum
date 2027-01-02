#!/usr/bin/env python3
"""Penulis per bidang hukum (uji coba): hingga 500 penulis yang konsisten menulis di tiap bidang.

Syarat:   minimal MIN_ARTIKEL artikel di bidang itu pada periode penilaian, dan minimal MIN_PORSI persen
          dari artikelnya yang bidangnya terbaca. Bidang dibaca dari judul (data/kamus_bidang.json).
Urutan:   sitasi berbagi tanpa sitasi sendiri, sama dengan peringkat penulis, hanya dari artikel di bidang itu.
          Artikel yang menyentuh beberapa bidang dibagi rata.
Keluaran: site/data/bidang/isi.json dan satu berkas tiap bidang. Kolom: id, nama, afiliasi, ORCID, artikel di bidang,
          nilai, batas bawah, batas atas, persen artikelnya di bidang itu.
          Laman semua penulis di daftar ini ada di site/data/profil/<dua angka terakhir ID>.json:
          {id: {"o": identitas, "d": rincian, "b": [[nomor bidang, peringkat], ...]}}, atau {id lama: {"ke": id utama}}.
Dijalankan terpisah dari pembaruan bulanan, setelah kuota harian OpenAlex terisi lagi.
"""
import collections
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from bangun_peringkat import (ambil_korpus, karya_penulis, nilai_bagi, periksa_kuota, peringkat_penulis, rapikan_penulis,  # noqa: E402
                              rata_tahun, rentang_jumlah, sendiri_karya, susun_profil)
from bidang_penulis import bidang, muat_kamus  # noqa: E402
from jenis_penerbit import baca_asing, baca_koreksi, jenis_afiliasi  # noqa: E402
import bangun_peringkat  # noqa: E402
import lembaga_penulis  # noqa: E402

MAKS, MIN_ARTIKEL, MIN_PORSI = 500, 3, 25


def alamat(nama):
    return re.sub(r"[^a-z0-9]+", "-", nama.lower()).strip("-")


def kandidat(korpus, jendela, kamus):
    """Hasil: {bidang: {penulis: ([artikel di bidang], persen)}} untuk yang memenuhi syarat, dan bidang tiap artikel."""
    isi, milik = {}, collections.defaultdict(list)
    for i in sorted(korpus):
        w = korpus[i]
        if jendela[0] <= w["tahun"] <= jendela[1] and (b := bidang(w["judul"], kamus)):
            isi[i] = b
            for a in w["penulis"]:
                milik[a].append(i)
    hasil = collections.defaultdict(dict)
    for a, k in milik.items():
        bobot, per = collections.Counter(), collections.defaultdict(list)
        for i in k:
            for b in isi[i]:
                bobot[b] += 1 / len(isi[i])
                per[b].append(i)
        for b, daftar in per.items():
            porsi = 100 * bobot[b] / len(k)
            if len(daftar) >= MIN_ARTIKEL and porsi >= MIN_PORSI:
                hasil[b][a] = (daftar, round(porsi))
    return hasil, isi


def susun(korpus, jendela, kamus, ambil_sendiri, maks=MAKS, bootstrap=1000):
    calon, isi = kandidat(korpus, jendela, kamus)
    rata, sendiri = rata_tahun(korpus), {}

    def nilai(i, bersih):
        w = korpus[i]
        return nilai_bagi(w, max(0, w["sitasi"] - (sendiri[i] if bersih else 0)), rata) / len(isi[i])

    def lengkapi(ids):
        baru = {i for i in ids if i not in sendiri}
        perlu = {i for i in baru if korpus[i]["sitasi"]}
        h = ambil_sendiri(perlu) if perlu else {}
        sendiri.update((i, h.get(i, 0)) for i in baru)

    hasil = {}
    for b in range(len(kamus)):
        c = calon.get(b, {})

        def hitung(bagian):
            lengkapi({i for a in bagian for i in c[a][0]})
            return {a: sum(nilai(i, True) for i in c[a][0]) for a in bagian}

        atas = peringkat_penulis({a: sum(nilai(i, False) for i in k) for a, (k, _) in c.items()}, hitung, maks)
        baris = []
        for a in atas:
            v = [nilai(i, True) for i in c[a][0]]
            baris.append([a, len(v), round(sum(v), 1), *rentang_jumlah(v, a, bootstrap), c[a][1]])
        hasil[b] = baris
    return hasil, sendiri


def peringkat_di_bidang(hasil):
    """Peringkat tiap penulis di tiap bidang; nilai yang sama mendapat nomor yang sama, seperti di situs."""
    posisi = collections.defaultdict(list)
    for b, h in hasil.items():
        no, lalu = 0, None
        for i, x in enumerate(h, 1):
            if x[2] != lalu:
                no, lalu = i, x[2]
            posisi[x[0]].append([b, no])
    return posisi


def pecah_profil(orang, rinci, posisi, gabung):
    """Bagi laman penulis ke 100 berkas kecil, agar satu laman tidak memuat semuanya."""
    pecah = collections.defaultdict(dict)
    for a in sorted(posisi):
        pecah[a[-2:]][a] = {"o": orang[a], "d": rinci[a], "b": sorted(posisi[a], key=lambda x: x[1])}
    for lain, utama in sorted(gabung.items()):
        if utama in posisi:
            pecah[lain[-2:]][lain] = {"ke": utama}
    return pecah


def daftar_nama(orang, rinci, posisi, koreksi=None, asing=frozenset()):
    """Daftar ringkas untuk pencarian penulis: ID, nama, afiliasi, jenis afiliasi, artikel, nilai, dan posisi terbaiknya di bidang."""
    return [[a, orang[a]["nama"], orang[a].get("afiliasi"), jenis_afiliasi(orang[a].get("afiliasi"), koreksi, asing), *rinci[a]["nilai"][:2],
             *min(posisi[a], key=lambda x: (x[1], x[0]))] for a in sorted(posisi)]


def main():
    periksa_kuota()
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    korpus = ambil_korpus(jurnal)
    if len(korpus) < 0.7 * sum(j["karya"] for j in jurnal):
        raise RuntimeError("Korpus tidak lengkap; daftar lama dipertahankan.")
    gabung, _, orcid_utama = rapikan_penulis(korpus)
    kamus = muat_kamus()
    hasil, sendiri = susun(korpus, d["jendela"], kamus, lambda ids: sendiri_karya(ids, korpus, gabung, orcid_utama))
    posisi = peringkat_di_bidang(hasil)
    # Penulis di peringkat umum sudah punya laman: pakai datanya. Sisanya disusun di sini.
    umum = json.loads((AKAR / "site/data/peringkat.json").read_text(encoding="utf-8"))
    rinci_umum = json.loads((AKAR / "site/data/penulis.json").read_text(encoding="utf-8"))
    milik, baru = karya_penulis(korpus), sorted(a for a in posisi if a not in umum["orang"] or a not in rinci_umum)
    kurang = {i for a in baru for i in milik[a]} - sendiri.keys()
    perlu = {i for i in kurang if korpus[i]["sitasi"]}
    h = sendiri_karya(perlu, korpus, gabung, orcid_utama) if perlu else {}
    sendiri.update((i, h.get(i, 0)) for i in kurang)
    _, orang, rinci = susun_profil(baru, korpus, milik, d["jendela"], umum["penulis_cfg"], sendiri)
    for lain, utama in sorted(gabung.items()):
        if utama in orang:
            orang[utama].setdefault("gabung", []).append(lain)
    for a in posisi:
        if a not in orang:
            orang[a], rinci[a] = umum["orang"][a], rinci_umum[a]
    folder, nama = AKAR / "site/data/bidang", list(kamus)
    folder.mkdir(exist_ok=True)

    def tulis(berkas, isi):
        (folder / f"{berkas}.json").write_text(json.dumps(isi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    for b, h in hasil.items():
        tulis(alamat(nama[b]), [[a, orang[a]["nama"], orang[a]["afiliasi"], orang[a]["orcid"], *sisa] for a, *sisa in h])
    tulis("isi", {"diperbarui": d["diperbarui"], "jendela": d["jendela"], "maks": MAKS, "min_artikel": MIN_ARTIKEL, "min_porsi": MIN_PORSI,
                  "bidang": [[alamat(nama[b]), nama[b], len(h)] for b, h in hasil.items()]})
    laman = AKAR / "site/data/profil"
    laman.mkdir(exist_ok=True)
    pecah = pecah_profil(orang, rinci, posisi, gabung)
    for n in range(100):  # berkas kosong tetap ditulis, agar data lama tidak tertinggal
        (laman / f"{n:02d}.json").write_text(json.dumps(pecah.get(f"{n:02d}", {}), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    lembaga_penulis.tulis(korpus, d["jendela"], bangun_peringkat.NEGARA_LEMBAGA)
    (laman / "nama.json").write_text(json.dumps(daftar_nama(orang, rinci, posisi, baca_koreksi(AKAR / "data/jenis_penerbit.csv"), baca_asing()), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::Penulis per bidang: {[len(h) for h in hasil.values()]}, {len(posisi)} penulis, {len(baru)} laman baru, {len(sendiri)} artikel diperiksa")


if __name__ == "__main__":
    main()
