import collections
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import bangun_peringkat as p  # noqa: E402

J = [2021, 2025]


def karya(i, jurnal, tahun, sitasi, penulis, rujukan=()):
    return {"id": i, "jurnal": jurnal, "tahun": tahun, "sitasi": sitasi,
            "penulis": {a: (a, None, None) for a in penulis}, "rujukan": set(rujukan),
            "judul": f"Judul {i}", "n_penulis": len(penulis), "pertama": penulis[0] if penulis else None}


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


def test_sitasi_dari_penulis_mana_pun_di_artikel_itu_dianggap_sendiri(monkeypatch):
    def w(i, a, r):
        return {"id": f"https://openalex.org/{i}", "referenced_works": [f"https://openalex.org/{x}" for x in r],
                "authorships": [{"author": {"id": f"https://openalex.org/{x}"}} for x in a]}
    data = [w("W2", ["A1"], ["W1"]), w("W50", ["A2", "A9"], ["W1", "W2"]), w("W51", ["A7"], ["W1", "W2"]), w("W51", ["A7"], ["W1"])]
    monkeypatch.setattr(p, "semua_karya", lambda *a: iter(data))
    s = p.sendiri_karya(["W1", "W2"], KORPUS)
    assert s["W1"] == 2                      # W2 (A1) dan W50 (A2, rekan penulis W1)
    assert s["W2"] == 0                      # A2 bukan penulis W2


def test_peringkat_penulis_tidak_melewatkan_kandidat():
    atas = {"A": 100, "B": 90, "C": 80, "D": 5}
    sendiri = collections.Counter({"A": 95, "B": 50})
    diminta = []

    def f(ids):
        diminta.extend(ids)
        return {a: atas[a] - sendiri[a] for a in ids}
    assert p.peringkat_penulis(atas, f, n=2, langkah=1) == ["C", "B"]
    assert "D" not in diminta


def test_nilai_dibagi_tahun_dan_jumlah_penulis():
    rata = {2022: 4, 2024: 2}
    assert p.nilai_bagi(karya("W", "S", 2022, 8, ["A"]), 8, rata) == 2
    assert p.nilai_bagi(karya("W", "S", 2024, 8, ["A", "B"]), 8, rata) == 2
    assert p.nilai_bagi(karya("W", "S", 2030, 8, ["A"]), 8, rata) == 0


def test_indeks_h():
    assert p.indeks_h([10, 5, 3, 1]) == 3 and p.indeks_h([]) == 0 and p.indeks_h([0, 0]) == 0


def test_daftar_penulis():
    k = {}
    for x in range(6):
        k[f"P{x}"] = karya(f"P{x}", "S1", 2022, 6, ["SOLO"])
        k[f"Q{x}"] = karya(f"Q{x}", "S1", 2022, 6, ["BERTIGA", "R1", "R2"])
        k[f"Z{x}"] = karya(f"Z{x}", "S1", 2022, 0, ["NOL"])
    k["L"] = karya("L", "S1", 2010, 3, ["SOLO"])
    k["K"] = karya("K", "S2", 2023, 500, ["SATU"])
    daftar, orang, rinci, _ = p.peringkat_semua_penulis(k, J, {"min_artikel": 5, "bootstrap": 100}, lambda ids: {"P0": 6})
    nilai = {b[0]: b for b in daftar["bagi"]}
    assert "SATU" not in nilai                                  # belum 5 artikel
    assert daftar["semua"][0][0] == "SATU"                      # tetap ada di total sitasi
    assert nilai["SOLO"][1:3] == [6, 7.5]                       # (36 - 6) / rata-rata 4
    assert nilai["BERTIGA"][2] == 3.0                           # 36 / 4 / 3 penulis
    assert nilai["SOLO"][3] <= 7.5 <= nilai["SOLO"][4]
    baru = {b[0] for b in daftar["baru"]}
    assert "BERTIGA" in baru and "SOLO" not in baru             # SOLO sudah menulis sejak 2010
    assert orang["SOLO"]["h"] == 5 and orang["SOLO"]["awal"] == 2010
    assert rinci["SOLO"]["semua"] == [7, 39, 6, 33] and rinci["SOLO"]["sendirian"] == 7
    assert rinci["R1"]["pertama"] == [0, 0]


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


def test_asal_sitasi_tanpa_penerbit_yang_sama():
    k = {}
    for i in range(60):
        k[f"T{i}"] = karya(f"T{i}", "ST", 2022, 3, [])
        k[f"U{i}"] = karya(f"U{i}", "SU", 2022, 2, [])
    for s, n in [("SA", 2), ("SB", 1)]:
        for x in range(n):
            k[f"{s}{x}"] = karya(f"{s}{x}", s, 2026, 0, [], [f"T{i}" for i in range(60)])
    cfg = {"min_artikel": 50, "bootstrap": 100, "batas_tinggi": 2}
    h = p.hitung_asal(k, J, cfg, {"ST": 1, "SA": 1, "SB": 2, "SU": 3})
    assert h["ST"]["sama"] == 120 and h["SU"]["sama"] == 0
    assert h["ST"]["tanpaP"][0] == round(1 / 1.5, 2)
    assert p.hitung_asal(k, J, cfg)["ST"]["sama"] == 0          # tanpa data penerbit tidak ada yang dikurangi


def test_profil_ganda_menurut_orcid():
    def w(i, **orang):
        return {"id": i, "penulis": {a: (n, o, "Kampus") for a, (n, o) in orang.items()}, "pertama": next(iter(orang)), "n_penulis": len(orang)}
    k = {x["id"]: x for x in (
        w("W1", A1=("Mochammad Tanzil Contoh", "o1")), w("W2", A1=("Mochammad Tanzil Contoh", "o1")),
        w("W3", A2=("Muhammad Tanzil Contoh", "o1"), B1=("Budi Satu", "o2")),
        w("W4", B1=("Budi Satu", "o2"), B2=("Siti Lain", "o2")),                 # tampil bersama
        w("W5", C1=("Rina Dewi", "o3")), w("W6", C2=("Agus Salim", "o3")),       # nama berbeda
        w("W7", D1=("Tanpa Orcid", None)), w("W8", D2=("Tanpa Orcid", None)))}
    gabung, kasus = p.cari_profil_ganda(k)
    assert gabung == {"A2": "A1"}
    assert sorted(x[7].split(":")[-1].strip() for x in kasus) == ["digabung", "nama berbeda", "tampil bersama di satu artikel"]
    p.gabungkan_profil(k, gabung)
    assert set(k["W3"]["penulis"]) == {"A1", "B1"} and k["W3"]["pertama"] == "A1" and k["W3"]["n_penulis"] == 2
    assert k["W3"]["penulis"]["A1"][0] == "Mochammad Tanzil Contoh"


def test_sitasi_dari_profil_ganda_dianggap_sendiri(monkeypatch):
    k = {"W1": {"penulis": {"A1": ("X", "o1", None)}}}
    sitir = [{"id": "W9", "authorships": [{"author": {"id": f"https://openalex.org/{a}", "orcid": o}}],
              "referenced_works": ["https://openalex.org/W1"]} for a, o in (("A2", None), ("A3", "o1"), ("A4", None))]
    for i, s in enumerate(sitir):
        s["id"] += str(i)
    monkeypatch.setattr(p, "semua_karya", lambda *a: sitir)
    assert p.sendiri_karya({"W1"}, k, {"A2": "A1"}, {"o1": "A1"})["W1"] == 2


def test_nama_umum_saja_tidak_cukup():
    assert p.nama_cocok("Mochammad Tanzil Contoh", "M. Tanzil C.")
    assert not p.nama_cocok("Muhammad Rizki", "Muhammad Fajar")
    assert p.nama_cocok("Siti Dewi", "Dewi Siti")


def test_gabung_manual():
    k = {i: {"penulis": {a: ("X", None, None)}, "pertama": a} for i, a in (("W1", "A1"), ("W2", "A2"), ("W3", "A3"), ("W4", "A9"))}
    gabung, kasus = {"A3": "A2"}, []
    p.tambah_gabung_manual(k, gabung, kasus, [{"profil_lain": "A2", "profil_utama": "A1", "nama": "X"}, {"profil_lain": "A7", "profil_utama": "A1", "nama": "X"}, {"profil_lain": "A9", "profil_utama": "A8", "nama": "X"}])
    assert gabung == {"A3": "A1", "A2": "A1", "A7": "A1"} and len(kasus) == 2


def test_bukan_karya_dilepas():
    k = {"W1": {"penulis": {"A1": ("X", None, None), "A2": ("Y", None, None)}, "pertama": "A1", "n_penulis": 2}}
    p.lepas_bukan_karya(k, {("A1", "W1"), ("A2", "W9")})
    assert set(k["W1"]["penulis"]) == {"A2"} and k["W1"]["pertama"] is None and k["W1"]["n_penulis"] == 2
    assert ("A5108735072", "W3121454228") in p.muat_bukan_karya()
