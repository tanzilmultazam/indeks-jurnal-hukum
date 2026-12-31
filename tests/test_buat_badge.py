import sys
import xml.dom.minidom as x
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import buat_badge as b  # noqa: E402


def test_semua_badge_adalah_svg_sah_dan_menyebut_kelas():
    for t, h in {1: "A", 2: "B", 3: "C", 4: "D"}.items():
        s = b.badge_kelas(t, [2021, 2025])
        x.parseString(s)
        assert f"Lex {h}, pengaruh sitasi 2021–2025" in s
    for s in (b.badge_terindeks("2026-12-31"), b.badge_luar()):
        x.parseString(s)
        assert "Lex A" not in s
    assert "Data Des 2026" in b.badge_terindeks("2026-12-31")
