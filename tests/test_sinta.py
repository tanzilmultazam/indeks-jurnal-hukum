import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from pasang_sinta import baca, terapkan  # noqa: E402

J = lambda s: [{"id": "S1", "nama": "A", "sinta": s}]
B = lambda **k: {"S1": {"openalex_id": "S1", "nama": "A", "peringkat": "2", "sampai": "", "edisi": "2026-09-29", "sumber": "OpenAlex", **k}}


@pytest.mark.parametrize("sinta,catatan,edisi,hasil", [
    (3, {}, "2026-09-29", [3, None]),
    (None, {}, "2026-09-29", None),
    (None, B(sampai="2025", sumber="situs SINTA"), "2026-09-29", [2, 2025]),
    (None, B(), "2027-01-20", [2, 2026]),  # hilang dari edisi baru: masanya lewat
    (None, B(), "2026-09-29", [2, None]),
    (None, B(), None, [2, None]),
    (1, B(sumber="situs SINTA"), "2026-09-29", [2, None]),  # koreksi manual menang
    (1, B(sumber="situs SINTA"), "2027-01-20", [1, None]),  # sampai ada edisi baru
    (4, B(sampai="2025"), "2027-01-20", [4, None]),  # diakreditasi ulang
])
def test_terapkan(sinta, catatan, edisi, hasil):
    j = J(sinta)
    terapkan(j, catatan, edisi)
    assert j[0]["akreditasi"] == hasil


def test_data_sah():
    assert baca(Path(__file__).resolve().parents[1] / "data/sinta.csv")
