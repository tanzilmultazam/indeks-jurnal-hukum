"""Uji kepekaan kelas Lex (artikel rumus, bagian 4.6). Perlu numpy dan pandas.

Jalankan dari akar repositori: python data/uji/uji_kepekaan.py
"""
import json

import numpy as np
import pandas as pd


def normal(a):
    d = a.copy()
    d["v"] = d.sitasi_bersih / d.groupby("tahun").sitasi_bersih.transform("mean")
    return d


def boot(a, B=10000, seed=1):
    rng, out = np.random.default_rng(seed), {}
    for j, v in normal(a).groupby("jurnal").v:
        v, n = v.to_numpy(), len(v)
        if n >= 20:
            out[j] = (n, v.mean(), np.concatenate([v[rng.integers(0, n, (500, n))].mean(1) for _ in range(B // 500)]))
    return out


def kelas(m, batas=2.0, tingkat=95):
    q = (100 - tingkat) / 2
    lo, hi = np.percentile(m, [q, 100 - q])
    return "A" if lo >= batas else "B" if lo > 1 else "D" if hi < 1 else "C"


def semua(o, minimum=50, **k):
    return pd.Series({j: kelas(m, **k) for j, (n, _, m) in o.items() if n >= minimum})


def beda(x, y):
    i = x.index.intersection(y.index)
    balik = (x[i].isin(["A", "B"]) & (y[i] == "D")) | ((x[i] == "D") & y[i].isin(["A", "B"]))
    return len(i), int((x[i] != y[i]).sum()), int(balik.sum())


def main():
    a = pd.read_csv("data/uji/artikel.csv.gz")
    o = boot(a)
    dasar, hitung = semua(o), lambda k: k.value_counts().to_dict()
    print("dasar", hitung(dasar))
    terbit = {b[0]: "ABCD"[b[6] - 1] for b in json.load(open("site/data/peringkat.json"))["pengaruh"]}
    print("beda dengan kelas terbit", beda(pd.Series(terbit), dasar))
    for b in (1000, 10000):
        print(b, "ulangan, benih lain", [beda(dasar, semua(boot(a, b, s)))[1] for s in (11, 12, 13)])
    for m in (20, 30, 50, 75, 100):
        print("minimum", m, hitung(semua(o, m)))
    for b in (1.5, 2, 2.5, 3):
        print("ambang atas", b, hitung(semua(o, batas=b)))
    for t in (90, 99):
        print("rentang", t, beda(dasar, semua(o, tingkat=t)))
    d = normal(a)
    varian = {"2023-2025": a[a.tahun >= 2023], "2021-2024": a[a.tahun <= 2024],
              "tanpa artikel teratas": a.drop(d.groupby("jurnal").v.idxmax())}
    for nama, x in varian.items():
        print(nama, beda(dasar, semua(boot(x, seed=3))))
    p = np.sort([min(1, 2 * (min((m <= 1).sum(), (m >= 1).sum()) + 1) / (len(m) + 1)) for n, _, m in o.values() if n >= 50])
    print("lolos BH 5%", np.nonzero(p <= .05 * np.arange(1, len(p) + 1) / len(p))[0].max() + 1, "dari", (dasar != "C").sum())
    besar = [g.to_numpy() for _, g in d.groupby("jurnal").v if len(g) >= 200]
    rng = np.random.default_rng(7)
    for m in (20, 30, 50, 75, 100):
        h = []
        for v in besar:
            for _ in range(100):
                s = v[rng.integers(0, len(v), m)]
                lo, hi = np.percentile(s[rng.integers(0, m, (500, m))].mean(1), [2.5, 97.5])
                h.append((lo <= v.mean() <= hi, lo <= 1 <= hi, lo > 1 >= v.mean(), hi < 1 <= v.mean()))
        print("cakupan", m, (np.mean(h, 0) * 100).round(1))


if __name__ == "__main__":
    main()
