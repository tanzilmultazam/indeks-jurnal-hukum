import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from edisi import hitung_edisi, peta_provinsi, provinsi_penerbit  # noqa: E402

L = [{"id": "x/I1", "geo": {"city": "Sidoarjo", "region": "East Java"}}, {"id": "x/I2", "geo": {"city": "Ciputat", "region": "West Java"}},
     {"id": "x/I3", "geo": {"city": "Sidoarjo", "region": None}}, {"id": "x/I4", "geo": {}}]


def test_provinsi():
    assert peta_provinsi(L) == {"I1": "Jawa Timur", "I2": "Banten", "I3": "Jawa Timur", "I4": None}


def test_edisi():
    def w(tahun, v, n, *a):
        return {"publication_year": tahun, "biblio": {"volume": v, "issue": n}, "primary_location": {"source": {"id": "x/A"}},
                "authorships": [{"institutions": [{"id": f"x/{i}"}], "countries": [c]} for i, c in a]}
    karya = [w(2026, "14", "2", ("I1", "ID"), ("I2", "ID")), w(2026, "14", "2", ("I3", "ID"), ("M", "MY")), w(2025, "13", "1", ("U", "US")),
             w(2024, None, None, ("I1", "ID")), w(2023, "11", "1", ("I1", "ID")), w(2031, "99", "1")]
    nama = {}
    h = hitung_edisi(karya, {"A": ({"I1"}, True)}, lambda j, a: a["institutions"][0]["id"] == "x/I1", peta_provinsi(L),
                     lambda p: nama.setdefault(p, len(nama)), 2026)["A"]
    assert [b[:4] for b in h["e"]] == [["14", "2", 2026, 2], ["13", "1", 2025, 1], ["", "", 2024, 1]]
    assert h["e"][0][4:9] == [4, 4, 1, 3, 1] and h["e"][0][10] == ["ID", "MY"]  # I3 seprovinsi, I2 beda provinsi, M luar negeri
    assert h["t"][:6] == [4, 6, 6, 2, 4, 1] and h["t"][7] == ["ID", "MY", "US"]
    assert hitung_edisi(karya, {}, lambda j, a: False, {}, len, 2026)["A"]["t"][3] == -1


def test_provinsi_penerbit(tmp_path):
    f = tmp_path / "p.csv"
    f.write_text("kunci,provinsi,dasar\nCV X,Bali,situs\nS9,Riau,situs\n")
    j = [{"id": "S1", "penerbit": "CV X", "pn": "x"}, {"id": "S2", "penerbit": "X Press", "pn": "x"}, {"id": "S9", "penerbit": None},
         {"id": "S3", "penerbit": "Kementerian Y", "jenis": "negara"}, {"id": "S4", "penerbit": "Kantor Wilayah Z", "jenis": "negara"}]
    assert provinsi_penerbit(j, f) == {"S1": "Bali", "S2": "Bali", "S9": "Riau", "S3": "DKI Jakarta"}


def test_data_provinsi_sah():
    assert provinsi_penerbit([], Path(__file__).resolve().parents[1] / "data/provinsi_penerbit.csv") == {}


def test_batam_di_kepulauan_riau():
    assert peta_provinsi([{"id": "x/I1", "geo": {"city": "Batam", "region": "Riau"}}]) == {"I1": "Kepulauan Riau"}
