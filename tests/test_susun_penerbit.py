import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from susun_penerbit import pilih_nama, susun  # noqa: E402


def test_pilih_nama():
    assert pilih_nama(["Airlangga University Press", "Airlangga University Press", "Universitas Airlangga"]) == "Universitas Airlangga"
    assert pilih_nama(["Institut Agama Islam Negeri Bengkulu", "Universitas Islam Negeri Fatmawati Sukarno Bengkulu"]).startswith("Universitas")


def test_susun_menyatukan_domain_kampus_saja():
    def j(i, p, s, t=True):
        return {"id": i, "penerbit": p, "situs": s, "terindeks": t}
    d = [j("A", "Airlangga University Press", "https://a.unair.ac.id"), j("B", "Universitas Airlangga", "https://b.unair.ac.id"),
         j("C", "LPKD", "https://x.lpkd.or.id"), j("D", "Universitas Widya Karya", "https://y.lpkd.or.id"),
         j("E", None, None), j("F", "LPKD", None, False)]
    n = susun(d, {x["penerbit"]: x["penerbit"] for x in d if x["penerbit"]})
    assert [x.get("pn") for x in d] == ["universitas-airlangga"] * 2 + ["lpkd", "universitas-widya-karya", None, None]
    assert n["lpkd"] == "LPKD"
    assert [x.get("pl") for x in d] == [None] * 5 + ["lpkd"]
