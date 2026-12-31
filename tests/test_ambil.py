import http.client
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import bangun_indeks as b  # noqa: E402


def test_unduhan_terputus_diulang(monkeypatch):
    kali = []

    class R(io.BytesIO):
        def read(self, *a):
            kali.append(1)
            if len(kali) < 3:
                raise http.client.IncompleteRead(b"x", 10)
            return b'{"ok": 1}'
    monkeypatch.setattr(b.urllib.request, "urlopen", lambda *a, **k: R())
    monkeypatch.setattr(b.time, "sleep", lambda d: None)
    assert b.ambil("works") == {"ok": 1} and len(kali) == 3
