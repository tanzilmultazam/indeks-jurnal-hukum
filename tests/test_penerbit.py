import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bangun_indeks import AKAR  # noqa: E402
from lacak_penerbit import dari_crossref, dari_doaj, kutipan  # noqa: E402
from perbarui_penerbit import baca_koreksi, terapkan  # noqa: E402


def jurnal(i, penerbit):
    return {"id": i, "penerbit": penerbit, "terindeks": True}


def test_urutan_sumber_dan_dapat_diulang():
    d = [jurnal("S1", "Lama"), jurnal("S2", "Lama"), jurnal("S3", None), jurnal("S4", None), jurnal("S5", "Keliru")]
    k, lacak = {"S1": "Benar", "Keliru": ""}, {"S3": {"crossref": "Dari Crossref", "doaj": ""}}
    for _ in range(2):
        terapkan(d, k, lacak)
        assert [j["penerbit"] for j in d] == ["Benar", "Lama", "Dari Crossref", None, None]
    assert [j["penerbit_sumber"] for j in d] == ["kurasi", "openalex", "crossref", None, None]


def test_pembacaan_sumber():
    assert dari_crossref({"message": {"publisher": " A  B "}}) == "A B"
    assert dari_crossref(None) == dari_doaj({}) == ""
    assert "STIH X & Y" in kutipan("<script>publisher: z</script><td>Publisher</td><td>: STIH X &amp; Y</td>")


def test_berkas_koreksi_sah():
    assert baca_koreksi(AKAR / "data/koreksi_penerbit.csv")
