import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bangun_indeks import AKAR  # noqa: E402
from pasang_apjhi import baca, terapkan  # noqa: E402


def test_terapkan_dan_mencabut_tanda_lama():
    d = [{"id": "S1"}, {"id": "S2", "apjhi": True, "scopus": ["1", "Q1"]}, {"id": "S3"}]
    terapkan(d, {"S1": {"scopus_sourceid": "21", "sjr": "Q2"}, "S3": {"scopus_sourceid": "", "sjr": ""}})
    assert [(j["apjhi"], j["scopus"]) for j in d] == [(True, ["21", "Q2"]), (False, None), (True, None)]


def test_berkas_sah(tmp_path):
    b = baca(AKAR / "data/apjhi.csv")
    assert sum(bool(x["scopus_sourceid"]) for x in b.values()) >= 1
    p = tmp_path / "x.csv"
    p.write_text("openalex_id,nama,scopus_sourceid,sjr\nS1,A,12,Q9\n")
    with pytest.raises(ValueError):
        baca(p)
