import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import perbarui_situs as p  # noqa: E402


def test_urutan_kepercayaan():
    def j(i, doaj, **x):
        return {"id": i, "doaj": doaj, "issn": [i], "situs": "http://lama", **x}
    d = [j("K", True), j("D", True), j("O", False), j("G", True), j("T", True, situs="https://doaj-lalu", situs_sumber="doaj")]
    p.terapkan(d, {"K": "https://benar"}, lambda issn: "https://doaj" if issn == ["D"] else None)
    assert [(x["situs"], x["situs_sumber"]) for x in d] == [
        ("https://benar", "kurasi"), ("https://doaj", "doaj"), ("http://lama", "openalex"),
        ("http://lama", "openalex"), ("https://doaj-lalu", "doaj")]


def test_koreksi_menolak_alamat_tidak_sah(tmp_path):
    f = tmp_path / "k.csv"
    f.write_text("openalex_id,situs,sumber,tanggal\nS1,javascript:alert(1),x,2026-12-31\n")
    try:
        p.baca_koreksi(f)
    except ValueError:
        return
    raise AssertionError


def test_alamat_artikel_dipakai_setelah_doaj_dan_dapat_kembali():
    d = [{"id": "A", "doaj": False, "issn": [], "situs": "http://lama"}]
    p.terapkan(d, {}, artikel={"A": "https://baru"})
    assert (d[0]["situs"], d[0]["situs_sumber"], d[0]["situs_openalex"]) == ("https://baru", "artikel", "http://lama")
    p.terapkan(d, {})
    assert (d[0]["situs"], d[0]["situs_sumber"]) == ("http://lama", "openalex")
