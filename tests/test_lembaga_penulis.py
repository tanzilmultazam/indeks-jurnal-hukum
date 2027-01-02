import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from lembaga_penulis import hitung, jumlah_penulis  # noqa: E402


def test_hitung_memakai_afiliasi_tersering():
    def w(tahun, **p):
        return {"tahun": tahun, "penulis": {a: (a, None, i) for a, i in p.items()}}
    k = {"1": w(2022, A="U1", B="U2"), "2": w(2023, A="U1"), "3": w(2019, A="U2", C="U2"), "4": w(2024, D=None)}
    h = hitung(k, [2021, 2025], {"U1": "Satu", "U2": "Dua"})
    assert jumlah_penulis(k, [2021, 2025]) == [3, 4]
    assert h == {"Satu": [1, 1, 2], "Dua": [1, 2, 1]}


def test_lembaga_bernama_sama_dipisahkan():
    from bangun_peringkat import baca_nama_lembaga, nama_lembaga
    g = baca_nama_lembaga()
    assert nama_lembaga({"id": "https://openalex.org/I4210125886", "display_name": "Al-Azhar University"}, g) == "Universitas Al-Azhar Medan"
    assert nama_lembaga({"id": "https://openalex.org/I184834183", "display_name": "Al-Azhar University"}, g) == "Al-Azhar University"


def test_afiliasi_sekolah_dilepas_dari_kampus():
    from bangun_peringkat import lepas_afiliasi

    def sisa(*teks):
        ids = list(dict.fromkeys(i for _, daftar in teks for i in daftar))
        w = {"authorships": [{"institutions": [{"id": f"https://openalex.org/{i}"} for i in ids],
                              "affiliations": [{"raw_affiliation_string": t, "institution_ids": [f"https://openalex.org/{i}" for i in d]} for t, d in teks]}]}
        return [x["id"].split("/")[-1] for x in lepas_afiliasi(w)["authorships"][0]["institutions"]]
    medan, uai = "I4210125886", "I4405260208"
    assert sisa(("SMAS Al-Azhar Medan", [medan])) == []
    assert sisa(("SMAS Unggulan Al Azhar Medan", [medan]), ("Universitas Al-Azhar Medan", [medan])) == [medan]
    assert sisa(("Universitas Al-Azhar, Medan, Indonesia", [medan])) == [medan]
    assert sisa(("Fakultas Hukum Universitas Al-Azhar, Jakarta, Indonesia", [medan, uai])) == [uai]
    assert sisa(("SMP Lab. Universitas Negeri Malang", ["I102893293"])) == ["I102893293"]
    assert sisa(("Madrasah Aliyah Negeri 2 Tangerang, Indonesia", ["I4405274166"])) == []
    assert lepas_afiliasi({"authorships": [{"institutions": [{"id": "x/I1"}]}]})["authorships"][0]["institutions"] == [{"id": "x/I1"}]
