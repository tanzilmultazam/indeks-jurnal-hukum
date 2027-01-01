import shutil
import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AKAR / "scripts"))
from pindah_alamat import baca, ganti  # noqa: E402


def test_pindah_alamat(tmp_path):
    for d in ("site", "scripts"):
        shutil.copytree(AKAR / d, tmp_path / d, ignore=shutil.ignore_patterns("data", "badge", "__pycache__"))
    lama = baca((AKAR / "site/aplikasi.js").read_text(encoding="utf-8"), "ALAMAT")
    assert "site/index.html" in ganti(tmp_path, "https://contoh.org/nusalex", "https://github.com/a/b/")
    js = (tmp_path / "site/aplikasi.js").read_text(encoding="utf-8")
    assert baca(js, "ALAMAT") == "https://contoh.org/nusalex/" and baca(js, "REPO") == "https://github.com/a/b"
    assert lama not in js and lama not in (tmp_path / "site/index.html").read_text(encoding="utf-8")
    assert "mtanzilmultazam" in js  # situs pribadi pembuat tidak ikut diganti
    assert ganti(tmp_path, lama) and baca((tmp_path / "site/aplikasi.js").read_text(encoding="utf-8"), "ALAMAT") == lama
