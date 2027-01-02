import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from jenis_penerbit import AKAR, baca_koreksi, dari_domain, dari_nama, tentukan  # noqa: E402


@pytest.mark.parametrize("nama,jenis", [
    ("Diponegoro University", "ptn"), ("University of Indonesia", "ptn"), ("State Islamic University Ar-Raniry", "ptn"),
    ("Institut Agama Islam Negeri Langsa", "ptn"), ("Universitas Pembangunan Nasional Veteran Jakarta", "ptn"),
    ("Airlangga University Press", "ptn"), ("Sunan Kalijaga Islamic University", "ptn"),
    ("Islamic University of Indonesia", "pts"), ("Islamic University of Riau", "pts"), ("Atma Jaya Catholic University of Indonesia", "pts"),
    ("Muhammadiyah University of Mataram", "pts"), ("Universitas Indonesia Timur", "pts"), ("University of Surabaya", "pts"),
    ("Institut Agama Islam Nahdlatul Ulama Tuban", "pts"), ("Lembaga Publikasi (LPIP) Universitas Muhammadiyah Purwokerto", "pts"),
    ("Komisi Yudisial", "negara"), ("Badan Pembinaan Hukum Nasional", "negara"),
    ("Yayasan Merassa Indonesia Publikasi", "nonpemerintah"), ("Mahesa Research Institute", "nonpemerintah"),
    ("PT. Sinergi Legal Publisher", "swasta"), ("Goodwood Publishing", "swasta"), ("Rayyan Jurnal", ""), (None, ""),
])
def test_dari_nama(nama, jenis):
    assert tentukan(nama) == jenis


@pytest.mark.parametrize("url,jenis", [
    ("https://jurnal.dpr.go.id/x", "negara"), ("https://jurnal.fh.unpad.ac.id/", "ptn"), ("https://ejournal.iainmadura.ac.id/", "ptn"),
    ("https://ejournal.iainutuban.ac.id/", "pts"), ("https://jurnal.stainwsamawa.ac.id/", "pts"), ("https://journal.appihi.or.id/", "nonpemerintah"),
    ("https://jurnal.x.co.id/", "swasta"), ("https://contoh.com/", ""), (None, ""),
])
def test_dari_domain(url, jenis):
    assert dari_domain(url) == jenis


def test_koreksi_menang_dan_boleh_kosong():
    k = {"S1": "negara", "Kampus Asing University": ""}
    assert tentukan("Universitas Contoh", None, k, "S1") == "negara"
    assert tentukan("Kampus Asing University", None, k, "S2") == ""


def test_berkas_koreksi_sah(tmp_path):
    assert baca_koreksi(AKAR / "data/jenis_penerbit.csv")
    b = tmp_path / "x.csv"
    b.write_text("kunci,jenis,alasan\nS1,kampus,x\n")
    with pytest.raises(ValueError):
        baca_koreksi(b)


def test_kampus_negeri_bernama_inggris_dan_kedinasan():
    for n in ("Bandung Institute of Technology", "IPB University", "Indonesia Open University", "Indonesia University of Education",
              "Universitas Trunodjoyo Madura", "Institut Teknologi Sepuluh Nopember", "Politeknik Keuangan Negara STAN", "Universitas Islam Internasional Indonesia",
              "Institut Seni Indonesia Denpasar", "Politeknik Pelayaran Surabaya", "Jakarta State Polytechnic"):
        assert dari_nama(n) == "ptn", n
    for n in ("North Sumatra Islamic University", "Universitas Islam Indonesia", "STKIP PGRI Trenggalek", "Perbanas Institute"):
        assert dari_nama(n) == "pts", n
    assert dari_nama("National Research and Innovation Agency") == "negara"


def test_afiliasi_luar_negeri_terpisah():
    from jenis_penerbit import jenis_afiliasi
    asing = {"Gümüşhane University", "Universiti Teknologi MARA"}
    assert [jenis_afiliasi(n, {}, asing) for n in ("Gümüşhane University", "Airlangga University", None)] == ["luar", "ptn", ""]
