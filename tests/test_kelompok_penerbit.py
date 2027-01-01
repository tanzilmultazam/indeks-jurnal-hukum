import shutil
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from kelompok_penerbit import domain, kelompokkan, nama_indonesia  # noqa: E402
from susun_penerbit import susun  # noqa: E402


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


@pytest.mark.skipif(not shutil.which("node"), reason="memerlukan node")
def test_domain_bersama_tidak_menyatukan_penerbit():
    g = kelompokkan([j("1", "Lembaga A", "https://a.hosting.or.id"), j("2", "Lembaga B", "https://b.hosting.or.id"),
                     j("3", "IAIN Salatiga", "https://x.iainsalatiga.ac.id"), j("4", "UIN Salatiga", "https://y.uinsalatiga.ac.id")])
    assert g["1"] != g["2"] and g["3"] == g["4"]


@pytest.mark.skipif(not shutil.which("node"), reason="memerlukan node")
def test_penerbit_sama_dengan_halaman_penerbit():
    """Uji sitasi dan halaman penerbit memakai pengelompokan yang sama."""
    import json
    jurnal = json.loads((Path(__file__).resolve().parents[1] / "site/data/jurnal.json").read_text(encoding="utf-8"))["jurnal"]
    susun(jurnal, nama_indonesia(sorted({x["penerbit"] for x in jurnal if x["penerbit"]})))
    ada = [x for x in jurnal if x.get("pn")]
    g = kelompokkan(ada)
    pasangan = {(g[x["id"]], x["pn"]) for x in ada}
    assert len(pasangan) == len({a for a, _ in pasangan}) == len({a for _, a in pasangan})
