import collections
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import bangun_peringkat as p  # noqa: E402

J = [2021, 2025]


def karya(i, jurnal, tahun, sitasi, penulis, rujukan=()):
    return {"id": i, "jurnal": jurnal, "tahun": tahun, "sitasi": sitasi,
            "penulis": {a: (a, None, None) for a in penulis}, "rujukan": set(rujukan)}


KORPUS = {w["id"]: w for w in [
    karya("W1", "S1", 2019, 10, ["A1", "A2"]),
    karya("W2", "S1", 2022, 5, ["A1"], ["W1"]),
    karya("W3", "S2", 2023, 0, ["A3"], ["W1", "W2"]),
    karya("W4", "S1", 2026, 0, ["A3"], ["W2", "W99"]),
]}


def test_jurnal_mengurangi_sitasi_dari_jurnal_sendiri():
    h = p.hitung_jurnal(KORPUS, J)
    assert h["semua"]["S1"] == [3, 15, 2]    # W2->W1 dan W4->W2
    assert h["jendela"]["S1"] == [1, 5, 1]   # hanya W2 terbit dalam jendela
    assert h["semua"]["S2"] == [1, 0, 0]


def test_penulis_mengurangi_karya_sendiri_termasuk_di_luar_korpus(monkeypatch):
    def w(i, a, r):
        return {"id": f"https://openalex.org/{i}", "referenced_works": [f"https://openalex.org/{x}" for x in r],
                "authorships": [{"author": {"id": f"https://openalex.org/{x}"}} for x in a]}
    data = [w("W2", ["A1"], ["W1"]), w("W50", ["A1", "A9"], ["W1", "W2"]), w("W51", ["A2"], ["W2"])]
    monkeypatch.setattr(p, "semua_karya", lambda *a: iter(data))
    s = p.sendiri_penulis(["A1", "A2"], KORPUS, J)
    assert s["semua", "A1"] == 3 and s["jendela", "A1"] == 1
    assert s["semua", "A2"] == 0             # W51 merujuk W2, yang bukan tulisan A2


def test_peringkat_penulis_tidak_melewatkan_kandidat():
    kotor = {"A": [1, 100], "B": [1, 90], "C": [1, 80], "D": [1, 5]}
    sendiri = collections.Counter({"A": 95, "B": 50})
    diminta = []

    def f(ids):
        diminta.extend(ids)
        return {a: sendiri[a] for a in ids}
    hasil = p.peringkat_penulis(kotor, f, n=2, langkah=1)
    assert [a for a, _ in hasil] == ["C", "B"]
    assert "D" not in diminta


def test_kelompok_jurnal_menghormati_batas():
    j = [{"id": f"S{i}", "karya": 300} for i in range(250)]
    k = list(p.kelompok_jurnal(j))
    assert sum(map(len, k)) == 250 and max(map(len, k)) <= 26


def test_bersih_per_karya():
    assert p.bersih_per_karya(KORPUS) == {"W1": 9, "W2": 4, "W3": 0, "W4": 0}


def test_bobot_teratas_tepat_10_persen_walau_seri():
    v = [5] * 3 + [1] * 17
    f = p.bobot_teratas(v)
    assert abs(sum(map(f, v)) - 2) < 1e-9 and f(1) == 0
    nol = [0] * 50
    assert abs(sum(map(p.bobot_teratas(nol), nol)) - 5) < 1e-9


def test_tingkat_memakai_rentang():
    assert [p.tingkat(*x, 2) for x in [(2.1, 3), (1.2, 3), (0.9, 1.1), (0.2, 0.9)]] == [1, 2, 3, 4]


def test_pengaruh_dinormalisasi_per_tahun():
    k = {}
    for t, dasar in [(2021, 10), (2025, 1)]:
        for i in range(60):
            for jr, kali in [("SA", 3), ("SB", 1)]:
                w = f"W{t}{jr}{i}"
                k[w] = karya(w, jr, t, dasar * kali, [])
    h = {b[0]: b for b in p.hitung_pengaruh(k, J, {"min_artikel": 50, "bootstrap": 200, "batas_tinggi": 1.4})}
    assert h["SA"][2] == 1.5 and h["SB"][2] == 0.5
    assert (h["SA"][6], h["SB"][6]) == (1, 4)
    assert h["SA"][5] == 20.0 and h["SB"][5] == 0.0


def test_asal_sitasi_tanpa_jurnal_sendiri_dan_tanpa_dua_teratas():
    k = {}
    for i in range(60):
        k[f"T{i}"] = karya(f"T{i}", "ST", 2022, 7, [])
        k[f"U{i}"] = karya(f"U{i}", "SU", 2022, 2, [])
    # ST disitasi 3x oleh SA, 2x oleh SB, 1x oleh SC, 1x sendiri per artikel
    for s, n in [("SA", 3), ("SB", 2), ("SC", 1), ("ST", 1)]:
        for x in range(n):
            w = f"{s}{x}"
            k[w] = karya(w, s, 2026, 0, [], [f"T{i}" for i in range(60)])
    h = p.hitung_asal(k, J, {"min_artikel": 50, "bootstrap": 100, "batas_tinggi": 2})
    a = h["ST"]
    assert a["total"] == 360 and a["indeks"] == 360 and a["jumlah"] == 3
    assert a["atas"] == [["SA", 180], ["SB", 120], ["SC", 60]]
    assert h["SU"]["atas"] == []
    assert a["tanpa2"][0] == round(1 / 1.5, 2) and h["SU"]["tanpa2"][0] == round(2 / 1.5, 2)
