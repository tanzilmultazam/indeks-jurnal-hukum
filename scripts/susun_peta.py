"""Mengubah batas provinsi (GeoJSON) menjadi jalur SVG ringkas di site/data/peta.json. Cukup dijalankan sekali, atau saat provinsi berubah.

Pemakaian: python3 scripts/susun_peta.py indonesiaMedium.json
Sumber: paket npm indonesia-geodata 0.1.3 (MIT), https://github.com/stoikal/indonesia-geodata
"""
import json
import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parents[1]
NAMA = {"Yogyakarta": "DI Yogyakarta", "Jakarta Raya": "DKI Jakarta"}
BARAT, UTARA, SKALA = 94.8, 6.3, 24  # derajat ke satuan SVG; dekat khatulistiwa, jadi tidak perlu proyeksi khusus


def titik(p):
    return round((p[0] - BARAT) * SKALA, 1), round((UTARA - p[1]) * SKALA, 1)


def luas(r):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) / 2


def pusat(r):
    """Titik tengah poligon, untuk tempat angka."""
    s = luas(r) or 1e-9
    k = [(a[0] * b[1] - b[0] * a[1], a, b) for a, b in zip(r, r[1:] + r[:1])]
    return [round(sum(c * (a[i] + b[i]) for c, a, b in k) / (6 * s), 1) for i in (0, 1)]


def jalur(r):
    d, x, y = f"M{r[0][0]:g} {r[0][1]:g}l", *r[0]
    for a, b in r[1:]:
        d += f"{round(a - x, 1):g} {round(b - y, 1):g} "
        x, y = a, b
    return d.strip() + "z"


def susun(geo):
    hasil = {}
    for f in geo["features"]:
        g, semua = f["geometry"], []
        for poligon in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
            for cincin in poligon:
                r = []
                for p in map(titik, cincin):
                    if not r or p != r[-1]:
                        r.append(p)
                if len(r) > 1 and r[0] == r[-1]:
                    r.pop()
                if len(r) > 2:
                    semua.append(r)
        nama = NAMA.get(f["properties"]["name"], f["properties"]["name"])
        hasil[nama] = {"d": "".join(map(jalur, semua)), "p": pusat(max(semua, key=lambda r: abs(luas(r))))}
    return dict(sorted(hasil.items()))


if __name__ == "__main__":
    h = susun(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
    (AKAR / "site/data/peta.json").write_text(json.dumps({"provinsi": h}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(h), "provinsi")
