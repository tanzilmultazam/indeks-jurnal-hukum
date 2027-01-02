import json
import sys
from pathlib import Path

import pytest

AKAR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AKAR / "scripts"))
import bangun_indeks as b  # noqa: E402

CFG = json.loads((AKAR / "config.json").read_text())


def topik(tid, sub, n):
    return {"id": f"https://openalex.org/{tid}", "display_name": tid, "count": n,
            "subfield": {"id": f"https://openalex.org/subfields/{sub}", "display_name": sub}}


def test_porsi_hukum_menghitung_subbidang_dan_topik_tambahan():
    s = {"topics": [topik("T1", 3308, 60), topik("T12332", 3320, 20), topik("T9", 3304, 20)]}
    assert b.porsi_hukum(s, CFG) == pytest.approx(0.8)
    assert b.porsi_hukum({"topics": []}, CFG) == 0


@pytest.mark.parametrize("nama,porsi,hasil", [
    ("Rechtsidee", 0.8, "inti"),
    ("Jurnal Hukum X", 0.45, "inti"),
    ("Jurnal Ilmu Sosial", 0.45, "terkait"),
    ("Jurnal Hukum dan Pendidikan", 0.25, "terkait"),
    ("Jurnal Pendidikan", 0.25, None),
    ("Prosiding Seminar Hukum", 0.95, None),
    ("Lawu Journal", 0.3, None),
])
def test_klasifikasi(nama, porsi, hasil):
    assert b.klasifikasi(nama, porsi, CFG) == hasil


def test_topik_islam_hanya_untuk_nama_hukum_islam():
    t = [topik("T11365", 1402, 70), topik("T1", 3308, 30)]
    porsi = lambda nama: b.porsi_hukum({"display_name": nama, "topics": t}, CFG)
    assert porsi("Al-Uqud: Jurnal Hukum Ekonomi Syari'ah") == 1
    assert porsi("Jurnal Ekonomi Syariah") == pytest.approx(0.3)
    assert porsi("Jurnal Hukum Bisnis") == pytest.approx(0.3)


def test_catatan_status():
    ok = {"issn": ["1234-5678"], "terakhir": 2026, "n": 50, "dicurigai": False}
    assert b.catatan_status(ok, CFG, 2026) == []
    assert len(b.catatan_status({"issn": [], "terakhir": 2020, "n": 1, "dicurigai": True}, CFG, 2026)) == 4


def test_awal_tahun_ada_kelonggaran():
    import datetime as dt
    assert b.tahun_aktif(dt.date(2026, 12, 31), CFG) == 2025
    assert b.tahun_aktif(dt.date(2027, 1, 2), CFG) == 2025
    assert b.tahun_aktif(dt.date(2027, 7, 3), CFG) == 2026


def test_kurasi_wajib_beralasan(tmp_path):
    f = tmp_path / "k.csv"
    f.write_text("openalex_id,keputusan,alasan,penilai,tanggal\nS1,keluar,,x,2026-01-01\n")
    with pytest.raises(ValueError):
        b.baca_kurasi(f)


def test_paging_melewati_batas_10000(monkeypatch):
    semua = [{"id": f"https://openalex.org/S{i}", "works_count": 20000 - i // 2} for i in range(12345)]

    def palsu(jalur, **p):
        r = p["filter"].split("works_count:")[1]
        data = semua if r[0] == ">" else [s for s in semua if s["works_count"] <= int(r.split("-")[1])]
        assert p["page"] * p["per_page"] <= 10000
        a = (p["page"] - 1) * 100
        return {"meta": {"count": len(data)}, "results": data[a:a + 100]}

    monkeypatch.setattr(b, "ambil", palsu)
    assert len(b.ambil_kandidat(CFG)) == 12345


def test_salah_negara_tanpa_malaysia_dan_tanpa_issn(monkeypatch):
    isi = [{"id": "A", "issn": ["1"], "country_code": "ES"}, {"id": "B", "issn": ["2"], "country_code": "MY"},
           {"id": "C", "issn": None, "country_code": None}, {"id": "D", "issn": ["3"], "country_code": None}]
    monkeypatch.setattr(b, "ambil", lambda jalur, **p: {"results": isi})
    assert [s["id"] for s in b.ambil_salah_negara(CFG)] == ["A", "D"]


def test_metadata_menjadi_persen(monkeypatch):
    def palsu(jalur, **p):
        n = 25 if "has_orcid" in p["filter"] else 50
        return {"group_by": [{"key": "https://openalex.org/S1", "count": n}]}
    monkeypatch.setattr(b, "ambil", palsu)
    j = [{"id": "S1"}, {"id": "S2"}]
    b.hitung_metadata(j, 2021, 2025)
    assert j[0]["n"] == 50 and j[0]["meta"]["orcid"] == 50 and j[0]["meta"]["doi"] == 100
    assert j[1]["n"] == 0 and j[1]["meta"] is None


def test_nama_terpotong_dilengkapi():
    from bangun_indeks import baca_koreksi_nama
    assert baca_koreksi_nama()["S4210193838"] == "Padjadjaran Jurnal Ilmu Hukum (Journal of Law)"
