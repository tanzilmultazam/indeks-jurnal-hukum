#!/usr/bin/env python3
"""Menyimpan profil penulis yang keluar dari semua daftar, agar tautannya tidak mati.

Dijalankan sesudah daftar disusun ulang dan sebelum disimpan ke Git: daftar lama dibaca dari commit terakhir (HEAD),
daftar baru dari folder kerja. Tidak memakai kuota OpenAlex.
- Keluar dari semua daftar: profil terakhirnya masuk site/data/arsip/<dua angka terakhir ID>.json.
- Masuk lagi ke salah satu daftar: arsipnya dihapus, karena profil biasanya sudah ada lagi.
- Tercantum di data/hapus_penulis.csv (permintaan penulis): arsipnya dihapus dan tidak dibuat lagi.
"""
import collections
import csv
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bangun_indeks import AKAR  # noqa: E402
from jenis_penerbit import baca_asing, baca_koreksi, jenis_afiliasi  # noqa: E402

DATA = "site/data"
UKURAN = {"bagi": 2, "baru": 2, "semua": 4, "jendela": 4}  # kolom nilai tiap daftar umum


def dari_git(nama):
    h = subprocess.run(["git", "show", f"HEAD:{DATA}/{nama}"], cwd=AKAR, capture_output=True)
    return json.loads(h.stdout) if h.returncode == 0 else None


def dari_folder(nama):
    p = AKAR / DATA / nama
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def nomor(daftar, kol):
    """Nomor urut; nilai yang sama mendapat nomor yang sama (sama dengan nomorUrut di situs)."""
    no, lalu, hasil = 0, None, {}
    for i, b in enumerate(daftar, 1):
        if b[kol] != lalu:
            no, lalu = i, b[kol]
        hasil[b[0]] = no
    return hasil


def profil(baca):
    """{ID: {"o", "d", "p", "jendela"}} semua penulis yang punya profil, dan ID yang sudah digabung ke profil lain."""
    papan, rinci, isi = baca("peringkat.json"), baca("penulis.json") or {}, baca("bidang/isi.json")
    if not papan:
        return {}, set()
    posisi, hasil = collections.defaultdict(list), {}
    for k, kol in UKURAN.items():
        for a, no in nomor(papan["penulis"].get(k, []), kol).items():
            posisi[a].append([k, no])
    gabung = {x for o in papan["orang"].values() for x in o.get("gabung", [])}
    for a, o in papan["orang"].items():
        if a in rinci:
            hasil[a] = {"o": o, "d": rinci[a], "p": posisi[a], "jendela": papan["jendela"]}
    for n in range(100) if isi else []:
        for a, x in (baca(f"profil/{n:02d}.json") or {}).items():
            if "ke" in x:
                gabung.add(a)
                continue
            h = hasil.setdefault(a, {"o": x["o"], "d": x["d"], "p": [], "jendela": isi["jendela"]})
            h["p"] = h["p"] + [[*isi["bidang"][b][:2], no] for b, no in x["b"]]
    return hasil, gabung


def susun(lama, baru, gabung, arsip, hapus, tanggal):
    """Arsip yang baru: arsip lama ditambah yang keluar, dikurangi yang kembali, digabung, atau minta dihapus."""
    hasil = {a: x for a, x in arsip.items() if a not in baru and a not in gabung and a not in hapus}
    for a, x in lama.items():
        if a not in baru and a not in gabung and a not in hapus:
            hasil[a] = {**x, "keluar": tanggal}
    return hasil


def main():
    lama, _ = profil(dari_git)
    baru, gabung = profil(dari_folder)
    if len(baru) < 0.5 * len(lama):
        raise RuntimeError(f"Profil baru hanya {len(baru)} dari {len(lama)}; kemungkinan data rusak, arsip tidak diubah.")
    folder = AKAR / DATA / "arsip"
    folder.mkdir(exist_ok=True)
    arsip = {a: x for p in folder.glob("[0-9][0-9].json") for a, x in json.loads(p.read_text(encoding="utf-8")).items()}
    with (AKAR / "data/hapus_penulis.csv").open(encoding="utf-8", newline="") as f:
        hapus = {b["openalex_id"].strip().rsplit("/", 1)[-1] for b in csv.DictReader(f)}
    hari = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=7)).date().isoformat()  # tanggal WIB
    hasil = susun(lama, baru, gabung, arsip, hapus, hari)
    koreksi = baca_koreksi(AKAR / "data/jenis_penerbit.csv")
    pecah = collections.defaultdict(dict)
    for a in sorted(hasil):
        pecah[a[-2:]][a] = hasil[a]

    def tulis(nama, isi):
        (folder / f"{nama}.json").write_text(json.dumps(isi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    for n in range(100):
        k = f"{n:02d}"
        if k in pecah:
            tulis(k, pecah[k])
        else:
            (folder / f"{k}.json").unlink(missing_ok=True)
    asing = baca_asing()
    tulis("nama", [[a, x["o"]["nama"], x["o"].get("afiliasi"), jenis_afiliasi(x["o"].get("afiliasi"), koreksi, asing), x["keluar"]]
                   for a, x in sorted(hasil.items())])
    print(f"::notice::Arsip penulis: {len(hasil)} profil, {len(hasil.keys() - arsip.keys())} baru, {len(arsip.keys() - hasil.keys())} kembali atau dihapus")


if __name__ == "__main__":
    main()
