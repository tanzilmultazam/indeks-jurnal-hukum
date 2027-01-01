import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AKAR / "scripts"))
from bangun_peringkat import hitung_cabang, hitung_pengaruh  # noqa: E402
from pasang_cabang import baca_koreksi, bernama_islam, tentukan  # noqa: E402

CFG = {"porsi": 0.3, "porsi_bernama": 0.1}


def j(nama, porsi):
    return {"id": "S1", "nama": nama, "porsi_islam": porsi}


def test_nama_lembaga_bukan_bidang():
    assert not bernama_islam("Yurispruden Jurnal Fakultas Hukum Universitas Islam Malang")
    assert bernama_islam("JURIS (Jurnal Ilmiah Syariah)") and bernama_islam("Asy-Syari'ah")


def test_cabang_dari_isi_dan_nama():
    assert tentukan(j("Jurnal Ilmiah Syariah", 0.15), CFG, {}) == "islam"
    assert tentukan(j("Jurnal Hukum", 0.15), CFG, {}) == "umum"
    assert tentukan(j("Jurnal Hukum", 0.5), CFG, {}) == "islam"
    assert tentukan(j("Jurnal Hukum", 0.0), CFG, {"S1": "islam"}) == "islam"
    assert set(baca_koreksi(AKAR / "data/cabang.csv").values()) <= {"islam", "umum"}


def test_nilai_cabang_memakai_rata_rata_cabangnya():
    k = {f"{s}{i}": {"jurnal": s, "tahun": 2024, "sitasi": n, "rujukan": set()} for s, n in (("A", 8), ("B", 4), ("C", 2)) for i in range(50)}
    cfg = {"min_artikel": 50, "bootstrap": 50, "batas_tinggi": 2}
    h = hitung_cabang(k, [2021, 2025], cfg, {"A": "islam", "B": "islam", "C": "umum"})
    assert h["A"][:2] == ["islam", 1.33] and h["B"][1] == 0.67 and h["C"][1] == 1.0
    assert {b[0]: b[2] for b in hitung_pengaruh(k, [2021, 2025], cfg)}["A"] == 1.71
