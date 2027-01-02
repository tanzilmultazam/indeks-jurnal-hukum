import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import bidang_penulis as b  # noqa: E402


def nama(judul):
    k = b.muat_kamus()
    return [list(k)[i] for i in b.bidang(judul, k)]


def test_potongan_kata_tidak_terbaca_sebagai_bidang():
    for j in ("Studi di Kabupaten Aceh Barat", "Kolaborasi dan distribusi", "Pelanggaran lalu lintas", "Ketika fakta bicara"):
        assert nama(j) == []


def test_bidang_dari_judul():
    assert nama("Akta notaris") == ["Perdata & kontrak"]
    assert nama("Hak Cipta di Media Sosial") == ["Kekayaan intelektual", "Siber & teknologi"]


def test_ringkas():
    k = [(f"a{i}", 2020, True, [0]) for i in range(4)] + [("a0", 2021, True, [0])]  # judul ganda dihitung sekali
    assert b.ringkas(k, 2026) is None
    k += [("b", 2025, True, [0, 1]), ("c", 2025, True, []), ("d", 2025, False, [2])]
    assert b.ringkas(k, 2026) == [5, 6, 1, [[0, 90], [1, 10]], None]
    k += [(f"n{i}", 2026, True, [1]) for i in range(4)]
    assert b.ringkas(k, 2026)[4] == [5, [[1, 90], [0, 10]]]


def test_karya_hukum():
    w = {"primary_topic": {"id": "https://openalex.org/T1", "subfield": {"display_name": "Education"}}, "primary_location": {"source": None}}
    assert not b.karya_hukum(w, {"S1"}, {"T2"})
    assert b.karya_hukum(w, {"S1"}, {"T1"})
    assert b.karya_hukum({"primary_topic": None, "primary_location": {"source": {"id": "https://openalex.org/S1"}}}, {"S1"}, set())
