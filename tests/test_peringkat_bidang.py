import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import peringkat_bidang as b  # noqa: E402

J = (2021, 2025)
KAMUS = b.muat_kamus()


def w(judul, sitasi, *penulis, tahun=2023):
    return {"judul": judul, "sitasi": sitasi, "tahun": tahun, "jurnal": "S1", "penulis": {a: (a, None, None) for a in penulis}, "n_penulis": len(penulis)}


def korpus():
    k = {f"P{i}": w("Tindak pidana korupsi", 10, "AHLI") for i in range(3)}
    k.update({f"Q{i}": w("Tindak pidana korupsi", 50, "SERBA") for i in range(3)})       # pidana hanya 3 dari 13
    k.update({f"R{i}": w("Hak cipta lagu", 1, "SERBA") for i in range(10)})
    k.update({f"T{i}": w("Hak cipta di media sosial", 4, "DUA") for i in range(4)})      # dua bidang, dibagi rata
    k.update({f"L{i}": w("Tindak pidana korupsi", 99, "LAMA", tahun=2015) for i in range(5)})
    return k


def test_hanya_yang_konsisten_di_bidangnya():
    c, _ = b.kandidat(korpus(), J, KAMUS)
    nama = list(KAMUS)
    assert set(c[nama.index("Pidana")]) == {"AHLI"}
    assert set(c[nama.index("Kekayaan intelektual")]) == {"SERBA", "DUA"}
    assert c[nama.index("Siber & teknologi")]["DUA"][1] == 50


def test_nilai_tanpa_sitasi_sendiri_dan_dibagi_bidang():
    k = korpus()
    h, _ = b.susun(k, J, KAMUS, lambda ids: {"P0": 10}, bootstrap=50)
    nama, rata = list(KAMUS), sum(x["sitasi"] for x in k.values() if x["tahun"] == 2023) / 20
    ahli = h[nama.index("Pidana")][0]
    assert ahli[0] == "AHLI" and ahli[1] == 3 and ahli[2] == round(20 / rata, 1) and ahli[5] == 100
    dua = next(x for x in h[nama.index("Siber & teknologi")] if x[0] == "DUA")
    assert dua[2] == round(16 / rata / 2, 1)


def test_peringkat_dan_berkas_laman():
    posisi = b.peringkat_di_bidang({0: [["A1101", 3, 9.0], ["A1202", 3, 5.0], ["A1303", 3, 5.0]], 1: [["A1202", 3, 1.0]]})
    assert posisi["A1202"] == [[0, 2], [1, 1]] and posisi["A1303"] == [[0, 2]]
    o = {a: {"nama": a} for a in posisi}
    p = b.pecah_profil(o, o, posisi, {"A7799": "A1101", "A8888": "A0"})
    assert p["02"]["A1202"]["b"] == [[1, 1], [0, 2]] and p["99"] == {"A7799": {"ke": "A1101"}} and "88" not in p


def test_daftar_nama_memuat_posisi_terbaik():
    o, r = {"A1": {"nama": "Ani", "afiliasi": "Universitas Airlangga"}}, {"A1": {"nilai": [6, 4.4, 2, 6, 0]}}
    assert b.daftar_nama(o, r, {"A1": [[3, 40], [5, 7]]}) == [["A1", "Ani", "Universitas Airlangga", "ptn", 6, 4.4, 5, 7]]


def test_alamat():
    assert b.alamat("Anak, perempuan & kelompok rentan") == "anak-perempuan-kelompok-rentan"
    assert len({b.alamat(n) for n in KAMUS}) == len(KAMUS)
