#!/usr/bin/env python3
"""Penulis menurut lembaganya, untuk halaman lembaga di situs (site/data/lembaga.json).

Lembaga seorang penulis adalah afiliasi yang paling sering tercatat di artikelnya di jurnal terindeks, sama dengan di profilnya.
Ditulis bersama daftar per bidang (scripts/peringkat_bidang.py). Dijalankan sendiri hanya bila perlu, karena mengambil ulang semua artikel.
"""
import collections
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from bangun_peringkat import ID_LEMBAGA, NEGARA_LEMBAGA, ambil_korpus, periksa_kuota, rapikan_penulis  # noqa: E402
from jenis_penerbit import baca_koreksi, tentukan  # noqa: E402
from kelompok_penerbit import nama_indonesia  # noqa: E402
from susun_penerbit import kode  # noqa: E402

MIN_PENULIS = 5  # lembaga yang lebih kecil hanya dimuat bila punya penulis berprofil


def hitung(korpus, jendela, peta):
    """{lembaga: [penulis di jendela, penulis semua tahun, artikel di jendela]}"""
    sering, aktif, artikel = collections.defaultdict(collections.Counter), set(), collections.Counter()
    for w in korpus.values():
        dalam = jendela[0] <= w["tahun"] <= jendela[1]
        for a, (_, _, i) in w["penulis"].items():
            if i:
                sering[a][peta[i]] += 1
            if dalam:
                aktif.add(a)
        if dalam:
            artikel.update({peta[i] for _, _, i in w["penulis"].values() if i})
    hasil = collections.defaultdict(lambda: [0, 0, 0])
    for a, c in sering.items():
        x = hasil[c.most_common(1)[0][0]]
        x[1] += 1
        x[0] += a in aktif
    for n, k in artikel.items():
        hasil[n][2] = k
    return dict(hasil)


def jumlah_penulis(korpus, jendela):
    """[penulis di jendela, penulis semua tahun], termasuk yang afiliasinya tidak tercatat."""
    semua = {a for w in korpus.values() for a in w["penulis"]}
    return [len({a for w in korpus.values() if jendela[0] <= w["tahun"] <= jendela[1] for a in w["penulis"]}), len(semua)]


def berprofil(peta_nama):
    """Nama lembaga yang punya sedikitnya satu penulis berprofil di situs."""
    d = json.loads((AKAR / "site/data/peringkat.json").read_text(encoding="utf-8"))["orang"].values()
    berkas = AKAR / "site/data/profil/nama.json"
    lain = [x[2] for x in json.loads(berkas.read_text(encoding="utf-8"))] if berkas.exists() else []
    semua = {o["afiliasi"] for o in d if o["afiliasi"]} | {x for x in lain if x}
    return set(peta_nama(semua).values())


POLA_TERJEMAH = re.compile(r" University$|^(State |Islamic )?University of |^Muhammadiyah University of ")


def tulis_asing(negara):
    """Nama kampus luar negeri, agar site/lembaga.js tidak menerjemahkannya. Nama lama dipertahankan."""
    berkas = AKAR / "site/lembaga_asing.js"
    lama = set(json.loads(re.search(r"\[.*\]", berkas.read_text(encoding="utf-8"), re.S)[0])) if berkas.exists() else set()
    asing = {n for n, k in negara.items() if n and k and k != "ID" and POLA_TERJEMAH.search(n)}
    lokal = {n for n, k in negara.items() if k == "ID"}
    daftar = json.dumps(sorted((lama | asing) - lokal), ensure_ascii=False, separators=(",", ":"))
    berkas.write_text(f'"use strict";\n// Ditulis otomatis oleh scripts/lembaga_penulis.py.\nconst LEMBAGA_ASING = new Set({daftar});\n'
                      "if (typeof module !== \"undefined\") module.exports = { LEMBAGA_ASING };\n", encoding="utf-8")


def tulis(korpus, jendela, negara):
    """`korpus` harus sudah dirapikan (profil ganda digabung)."""
    tulis_asing(negara)
    kembar = {n: sorted(i) for n, i in ID_LEMBAGA.items() if len(i) > 1}
    if kembar:
        print(f"::warning::Lembaga berbeda bernama sama, periksa untuk data/nama_lembaga.csv: {kembar}")
    def ke_indonesia(s):
        return nama_indonesia(sorted(s))
    peta = ke_indonesia({i for w in korpus.values() for _, _, i in w["penulis"].values() if i})
    asal, koreksi = {}, baca_koreksi(AKAR / "data/jenis_penerbit.csv")
    for i, n in peta.items():
        asal.setdefault(n, (i, negara.get(i)))
    punya, kunci, baris = berprofil(ke_indonesia), set(), []
    for n, (kini, semua, artikel) in sorted(hitung(korpus, jendela, peta).items(), key=lambda x: (-x[1][0], x[0])):
        if semua < MIN_PENULIS and n not in punya:
            continue
        k = kode(n) or "lembaga"
        while k in kunci:
            k += "-2"
        kunci.add(k)
        i, ng = asal[n]
        baris.append([k, n, "luar" if ng and ng != "ID" else tentukan(i, koreksi=koreksi), kini, semua, artikel, ng])
    (AKAR / "site/data/lembaga.json").write_text(json.dumps({"jendela": jendela, "penulis": jumlah_penulis(korpus, jendela), "lembaga": baris}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"::notice::Lembaga penulis: {jumlah_penulis(korpus, jendela)} penulis, {len(baris)} lembaga, {len(punya)} punya penulis berprofil, teratas {[(b[1], b[3]) for b in baris[:5]]}")


def main():
    periksa_kuota()
    d = json.loads((AKAR / "site/data/jurnal.json").read_text(encoding="utf-8"))
    jurnal = [j for j in d["jurnal"] if j["terindeks"]]
    korpus = ambil_korpus(jurnal)
    if len(korpus) < 0.7 * sum(j["karya"] for j in jurnal):
        raise RuntimeError("Korpus tidak lengkap; data lama dipertahankan.")
    rapikan_penulis(korpus)
    tulis(korpus, d["jendela"], NEGARA_LEMBAGA)


if __name__ == "__main__":
    main()
