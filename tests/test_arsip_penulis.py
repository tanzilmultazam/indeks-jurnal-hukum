import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import arsip_penulis as a  # noqa: E402


def sumber(orang, umum=(), pecahan=None):
    b = {"peringkat.json": {"jendela": [2021, 2025], "orang": {x: {"nama": x} for x in orang}, "penulis": {"semua": [[x, 1, 9, 0, n] for x, n in umum]}},
         "penulis.json": {x: {"nilai": [1]} for x in orang}, "bidang/isi.json": {"jendela": [2021, 2025], "bidang": [["pidana", "Pidana", 2]]},
         "profil/01.json": pecahan or {}}
    return b.get


def test_profil_menyatukan_daftar_umum_dan_bidang():
    x = {"A101": {"o": {"nama": "A101"}, "d": {}, "b": [[0, 7]]}, "A201": {"ke": "A101"}}
    h, g = a.profil(sumber(["A101", "B"], [("B", 5), ("A101", 5)], x))
    assert h["A101"]["p"] == [["semua", 1], ["pidana", "Pidana", 7]] and h["B"]["p"] == [["semua", 1]] and g == {"A201"}


def test_susun_keluar_kembali_digabung_dan_dihapus():
    lama = {x: {"o": x} for x in ["TETAP", "KELUAR", "GABUNG", "MINTA"]}
    arsip = {"KEMBALI": {"o": 1, "keluar": "2027-01-03"}, "DIAM": {"o": 2, "keluar": "2027-01-03"}, "MINTA2": {"o": 3, "keluar": "2027-01-03"}}
    h = a.susun(lama, {"TETAP": 1, "KEMBALI": 1}, {"GABUNG"}, arsip, {"MINTA", "MINTA2"}, "2027-02-03")
    assert h == {"DIAM": {"o": 2, "keluar": "2027-01-03"}, "KELUAR": {"o": "KELUAR", "keluar": "2027-02-03"}}
