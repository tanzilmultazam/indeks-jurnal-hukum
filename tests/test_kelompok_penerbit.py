import shutil
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from kelompok_penerbit import domain, kelompokkan  # noqa: E402


def j(i, penerbit, situs):
    return {"id": i, "penerbit": penerbit, "situs": situs}


def test_domain():
    assert domain("https://jurnal.fh.unpad.ac.id/x") == "unpad.ac.id"
    assert domain("https://a.goodwoodpub.com") == "goodwoodpub.com"
    assert domain("https://al-arfa.my.id/") == "al-arfa.my.id"
    assert domain(None) is None


@pytest.mark.skipif(not shutil.which("node"), reason="memerlukan node")
def test_nama_dua_bahasa_dan_domain_yang_sama():
    g = kelompokkan([j("1", "University of Mataram", "https://a.unram.ac.id"), j("2", "Universitas Mataram", None),
                     j("3", None, "https://b.unram.ac.id"), j("4", "Universitas Jember", "https://unej.ac.id"), j("5", None, None), j("6", None, None)])
    assert g["1"] == g["2"] == g["3"] and len(set(g.values())) == 4
