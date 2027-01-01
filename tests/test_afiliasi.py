import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from hitung_afiliasi import baca_padanan, hitung, hitung_lembaga, hitung_negara, inti_lembaga, peta_rumah, ringkas_lembaga  # noqa: E402

L = [{"id": "https://openalex.org/I1", "display_name": "Muhammadiyah University of Sidoarjo", "homepage_url": "https://umsida.ac.id/"},
     {"id": "https://openalex.org/I2", "display_name": "Airlangga University", "homepage_url": "http://www.unair.ac.id"}]


def test_inti_lembaga():
    assert inti_lembaga("Fakultas Hukum, UIN Sunan Kalijaga") == "universitas islam negeri sunan kalijaga"


def test_peta_rumah_dari_nama_dan_domain():
    r = peta_rumah([{"id": "A", "penerbit": "Universitas Muhammadiyah Sidoarjo", "situs": None},
                    {"id": "B", "penerbit": "Airlangga University Press", "situs": "https://e-journal.unair.ac.id/x"},
                    {"id": "C", "penerbit": None, "situs": "https://x.com"}], L)
    assert r["A"][0] == {"I1"} and r["B"][0] == {"I2"} and r["C"] == (set(), set(), False)


def test_nama_lama_dan_baru_satu_penerbit():
    r = peta_rumah([{"id": "A", "pn": "x", "penerbit": "IAIN Metro", "situs": None}, {"id": "B", "pn": "x", "penerbit": "Universitas Airlangga", "situs": None}], L)
    assert r["A"] == r["B"] and r["A"][0] == {"I2"} and "institut agama islam negeri metro" in r["A"][1]


def test_hitung():
    def a(ids=(), teks=()):
        return {"institutions": [{"id": f"https://openalex.org/{i}"} for i in ids], "raw_affiliation_strings": list(teks)}
    w = [{"primary_location": {"source": {"id": "https://openalex.org/A"}},
          "authorships": [a(["I1"]), a(["I2"]), a(teks=["Fakultas Hukum, Universitas Muhammadiyah Sidoarjo, Indonesia"]), a()]}]
    assert hitung(w, {"A": ({"I1"}, {"universitas muhammadiyah sidoarjo"})})["A"] == [2, 3, 4]


def test_hitung_negara():
    w = [{"primary_location": {"source": {"id": "https://openalex.org/A"}},
          "authorships": [{"countries": ["ID"]}, {"countries": ["ID", "MY"]}, {"countries": ["MY"]}, {"countries": []}]}]
    x = hitung_negara(w)["A"]
    assert x[:3] == [3, 1, 4] and dict(x[3]) == {"ID": 2, "MY": 2}


def test_lembaga_penulis():
    def a(*n):
        return {"institutions": [{"display_name": x} for x in n]}
    x = hitung_lembaga([{"primary_location": {"source": {"id": "https://openalex.org/A"}}, "authorships": [a("U"), a("U", "V"), a()]}])
    assert ringkas_lembaga(x) == {"nama": ["U", "V"], "jurnal": {"A": [2, 3, 2, [[0, 2], [1, 1]]]}}


def test_padanan_lembaga():
    p = {"Kampus Q": (set(), {"stis kampus q"})}
    r = peta_rumah([{"id": "A", "penerbit": "Kampus Q", "situs": None}, {"id": "B", "penerbit": "Yayasan R", "situs": None}], L, p)
    assert r["A"][2] and "stis kampus q" in r["A"][1] and not r["B"][2]
    assert all(ids or nama for ids, nama in baca_padanan().values())
