import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bangun_indeks import AKAR  # noqa: E402
from pasang_apjhi import baca, terapkan  # noqa: E402


def test_terapkan_dan_mencabut_tanda_lama():
    d = [{"id": "S1"}, {"id": "S2", "apjhi": True, "scopus": ["1", "Q1"]}, {"id": "S3"}]
    terapkan(d, {"S1": {}, "S3": {}}, {"S1": {"scopus_sourceid": "21", "sjr": "Q2"}})
    assert [(j["apjhi"], j["scopus"]) for j in d] == [(True, ["21", "Q2"]), (False, None), (True, None)]


def test_berkas_sah(tmp_path):
    assert baca(AKAR / "data/apjhi.csv") and baca(AKAR / "data/scopus.csv")
    p = tmp_path / "x.csv"
    for salah in ("S1,A,12,Q9", "S1,A,,Q1", "S1,A,12,terima"):
        p.write_text(f"openalex_id,nama,scopus_sourceid,sjr\n{salah}\n")
        with pytest.raises(ValueError):
            baca(p)
