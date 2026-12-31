import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import lacak_situs as l  # noqa: E402


@pytest.mark.parametrize("url,hasil", [
    ("https://a.ac.id/index.php/jh/article/download/1/2", "https://a.ac.id/index.php/jh"),
    ("https://a.ac.id/ojs/index.php/jh/article/view/1", "https://a.ac.id/ojs/index.php/jh"),
    ("https://jh.a.ac.id/index.php/article/view/1", "https://jh.a.ac.id/index.php"),
    ("https://a.ac.id/jh/article/view/1", "https://a.ac.id/jh"),
    ("https://jh.id/article/view/1", "https://jh.id"),
    ("https://doi.org/10.1/x", None),
    ("https://zenodo.org/index.php/x/article/view/1", None),
    ("https://a.ac.id/file.pdf", None),
    (None, None),
])
def test_akar(url, hasil):
    assert l.akar(url) == hasil


def test_sepakati_memerlukan_mayoritas():
    baru = [f"https://b.id/index.php/j/article/view/{i}" for i in range(4)]
    lama = ["http://a.id/index.php/j/article/view/9"]
    assert l.sepakati(baru + lama + [None]) == ("https://b.id/index.php/j", 4, 5)
    assert l.sepakati(baru[:2]) is None
    assert l.sepakati(baru + lama * 4) is None


def test_putuskan():
    s = {"https://b.id/j": True, "http://a.id/j": None, "https://c.id/j": None, "https://m.id/j": False, "http://h.id/j": True}
    c = s.get
    assert l.putuskan("https://a.id/j", "http://www.a.id/j/index", c) == "sama dengan OpenAlex"
    assert l.putuskan("https://b.id/j", "http://a.id/j", c) == "terbuka"
    assert l.putuskan("https://m.id/j", "http://a.id/j", c) is None
    assert l.putuskan("https://c.id/j", "http://a.id/j", c) == "tidak dapat diperiksa"
    assert l.putuskan("https://c.id/j", "http://h.id/j", c) is None
