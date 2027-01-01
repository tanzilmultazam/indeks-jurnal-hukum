"use strict";
const REPO = "https://github.com/tanzilmultazam/indeks-jurnal-hukum";
const INDIKATOR = [
  ["doi", "DOI", "Artikel memiliki DOI."],
  ["abstrak", "Abstrak", "Abstrak tersedia bagi OpenAlex."],
  ["referensi", "Daftar referensi", "Referensi terhubung ke karya lain di OpenAlex."],
  ["orcid", "ORCID", "Sedikitnya satu penulis memiliki ORCID pada profil OpenAlex-nya."],
  ["afiliasi", "Afiliasi", "Sedikitnya satu lembaga penulis dikenali."],
  ["lisensi", "Lisensi", "Lisensi artikel tercatat."]
];
const NAMA = "NusaLex";
const ALAMAT = "https://tanzilmultazam.github.io/indeks-jurnal-hukum/";
const PER = 25;
const isi = document.getElementById("isi");
// Navigasi halaman bernomor. Mengembalikan indeks awal; "ganti" dipanggil dengan nomor halaman baru.
function halaman(total, hal, ganti) {
  const el = document.getElementById("halaman"), akhir = Math.max(1, Math.ceil(total / PER));
  hal = Math.min(Math.max(1, hal), akhir);
  const awal = (hal - 1) * PER;
  const nomor = [...new Set([1, hal - 1, hal, hal + 1, akhir])].filter(n => n >= 1 && n <= akhir).sort((a, b) => a - b);
  let lalu = 0;
  const tombol = nomor.map(n => { const jeda = n - lalu > 1 ? "<span>…</span>" : ""; lalu = n; return `${jeda}<button type="button" data-hal="${n}" aria-label="Halaman ${n}"${n === hal ? ' aria-current="page"' : ""}>${n}</button>`; }).join("");
  el.innerHTML = total > PER ? `<p>${angka(awal + 1)}–${angka(Math.min(total, awal + PER))} dari ${angka(total)}</p><div>
    <button type="button" data-hal="${hal - 1}"${hal === 1 ? " disabled" : ""}>Sebelumnya</button>${tombol}
    <button type="button" data-hal="${hal + 1}"${hal === akhir ? " disabled" : ""}>Berikutnya</button></div>` : "";
  el.onclick = e => {
    const b = e.target.closest("button[data-hal]");
    if (!b || b.disabled) return;
    ganti(+b.dataset.hal);
    const d = document.querySelector(".awalDaftar");
    d.scrollIntoView(); d.focus({ preventScroll: true });
  };
  return awal;
}
const NAV = '<nav class="halaman" id="halaman" aria-label="Halaman"></nav>';
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const angka = n => Number(n || 0).toLocaleString("id-ID");
const web = u => /^https?:\/\//i.test(u || "") ? u : null;
const tgl = s => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const lipat = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let data, peta, papan = null, afil = null;
const pilih = { penulis: "bagi", kel: "", q: { penulis: "" }, hal: { penulis: 1 } };
const LEX = { 1: "A", 2: "B", 3: "C", 4: "D" };
const lencana = t => `<span class="lex lex${LEX[t]}">Lex ${LEX[t]}</span>`;
const TINGKAT = {
  1: ["Jauh di atas rata-rata", "Sedikitnya dua kali rata-rata, bahkan pada batas bawah rentangnya."],
  2: ["Di atas rata-rata", "Seluruh rentangnya di atas rata-rata."],
  3: ["Sekitar rata-rata", "Rentangnya mencakup rata-rata, jadi perbedaannya belum pasti."],
  4: ["Di bawah rata-rata", "Seluruh rentangnya di bawah rata-rata."]
};
const kali = x => x.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kali2 = x => x.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const saring = { q: "", status: "terindeks", lex: "", doaj: "", jenis: "", scopus: "", apjhi: "", sinta: "", volume: "", cabang: "", urut: "tinggi", hal: 1 };

const batang = j => j.meta
  ? `<span class="batang" role="img" aria-label="Kelengkapan metadata: ${INDIKATOR.map(([k, n]) => `${n} ${j.meta[k]}%`).join(", ")}">${INDIKATOR.map(([k, n]) => `<i style="--p:${j.meta[k]}%" title="${n} ${j.meta[k]}%"></i>`).join("")}</span>`
  : `<span class="fakta">Belum ada data</span>`;

// Scopus: Scopus Source List dan SCImago; keanggotaan: data APJHI (scripts/pasang_apjhi.py).
const PILIHAN_SCOPUS = [["", "Semua"], ["ya", "Terindeks"], ["Q1", "Q1"], ["Q2", "Q2"], ["Q3", "Q3"], ["Q4", "Q4"], ["baru", "Belum berkuartil"], ["terima", "Diterima, belum tayang"]];
const PILIHAN_SINTA = [["", "Semua"], ...[1, 2, 3, 4, 5, 6].map(n => [`${n}`, `SINTA ${n}`]), ["lewat", "Masanya sudah lewat"], ["tidak", "Tidak tercatat"]];
// [peringkat, tahun akhir bila masa akreditasinya sudah lewat] (scripts/pasang_sinta.py)
const namaSinta = j => `SINTA ${j.akreditasi[0]}${j.akreditasi[1] ? `, s.d. ${j.akreditasi[1]}` : ""}`;
const PILIHAN_APJHI = [["", "Semua"], ["ya", "Anggota"]];
const namaScopus = j => j.scopus[1] === "terima" ? "Diterima Scopus" : `Scopus${j.scopus[1] === "baru" ? "" : ` ${j.scopus[1]}`}`;
const tanda = j => j.apjhi || j.scopus || j.akreditasi || j.doaj ? `<div class="cap">${j.apjhi ? `<span class="capApjhi">Anggota APJHI</span>` : ""}${j.scopus ? `<span class="capScopus">${namaScopus(j)}</span>` : ""}${j.akreditasi ? `<span class="capSinta">${namaSinta(j)}</span>` : ""}${j.doaj ? `<span class="capDoaj">DOAJ</span>` : ""}</div>` : "";
// Volume terbit: dibaca pada tahun berjalan dan dua tahun sebelumnya, karena catatan tahun terakhir di OpenAlex sering belum lengkap.
const VOLUME = { kali: 2, tambah: 20, dasar: 5, ratus: 100 };
// Cabang hukum (scripts/pasang_cabang.py) dan nilai terhadap jurnal secabang: [cabang, nilai, bawah, atas].
const CABANG = { islam: "hukum Islam", umum: "hukum selain hukum Islam" };
const PILIHAN_CABANG = [["", "Semua"], ["islam", "Hukum Islam"], ["umum", "Selain hukum Islam"]];
const nilaiCabang = j => papan?.nilai_cabang?.[j.id];
const PILIHAN_VOLUME = [["", "Semua"], ["lonjak", "Melonjak"], ["ratus", `Lebih dari ${VOLUME.ratus} per tahun`], ["dua", "Melonjak dan lebih dari 100"]];
const tahunVolume = () => { const t = +data.diperbarui.slice(0, 4); return [t - 2, t - 1, t]; };
function hitungVolume(j) {
  const y = new Map(j.tahunan.map(t => [t[0], t[1]])), lonjak = [], ratus = [];
  for (const t of tahunVolume()) {
    const n = y.get(t) || 0, lalu = [1, 2, 3].map(k => y.get(t - k) || 0).sort((a, b) => a - b), biasa = lalu[1];
    if (n > VOLUME.ratus) ratus.push([t, n]);
    // Tiga tahun pembanding harus terisi, agar jurnal baru atau yang datanya bolong tidak ikut ditandai.
    if (lalu[0] >= VOLUME.dasar && n >= VOLUME.kali * biasa && n - biasa >= VOLUME.tambah) lonjak.push([t, n, biasa]);
  }
  return { lonjak, ratus };
}
const volume = j => j._volume ??= hitungVolume(j);
const teksLonjak = ([t, n, biasa]) => `${angka(n)} artikel pada ${t}, sebelumnya sekitar ${angka(biasa)} per tahun`;
function barisVolume(j) {
  const { lonjak, ratus } = volume(j), besar = a => a.reduce((x, y) => y[1] > x[1] ? y : x);
  if (lonjak.length) return `<div class="fakta volume"><b>Volume melonjak:</b> ${teksLonjak(besar(lonjak))}</div>`;
  return saring.volume === "ratus" && ratus.length ? `<div class="fakta volume">${angka(besar(ratus)[1])} artikel pada ${besar(ratus)[0]}</div>` : "";
}
const sitasiSendiri = j => papan._sendiri.get(j.id);
const sitasiBersih = j => papan?._sitasi.get(j.id) ?? j.sitasi; // tanpa sitasi sendiri bila sudah dihitung
const UJI = {
  scopus: (j, v) => !v || (v === "ya" ? !!j.scopus && j.scopus[1] !== "terima" : j.scopus?.[1] === v),
  cabang: (j, v) => !v || j.cabang === v,
  apjhi: (j, v) => !v || !!j.apjhi,
  sinta: (j, v) => !v || (v === "tidak" ? !j.akreditasi : v === "lewat" ? !!j.akreditasi?.[1] : j.akreditasi?.[0] === +v),
  volume: (j, v) => !v || ((v === "ratus" || volume(j).lonjak.length > 0) && (v === "lonjak" || volume(j).ratus.length > 0)),
  status: (j, v) => v === "semua" || (v === "terindeks") === j.terindeks,
  lex: (j, v) => !v || !papan || (papan._nilai.get(j.id)?.[6] ?? 0) === +v,
  doaj: (j, v) => !v || (v === "ya") === j.doaj,
  jenis: (j, v) => !v || jenisDari(j) === v
};

// Angka di tiap pilihan: jumlah jurnal bila pilihan itu dipakai bersama pencarian dan filter lain yang aktif.
function hitungPilihan(calon) {
  gambarTab(calon.filter(j => Object.keys(UJI).every(x => x === "lex" || UJI[x](j, saring[x]))));
  for (const k of Object.keys(UJI)) {
    const el = document.querySelector(`#alat select[name=${k}]`);
    if (!el) continue;
    const h = calon.filter(j => Object.keys(UJI).every(x => x === k || UJI[x](j, saring[x])));
    for (const o of el.options) o.textContent = `${o.dataset.t} (${angka(h.filter(j => UJI[k](j, o.value)).length)})`;
  }
}

function cocok() {
  const kata = lipat(saring.q).split(/\s+/).filter(Boolean);
  const calon = data.jurnal.filter(j => kata.every(k => j._cari.includes(k)));
  const hasil = calon.filter(j => Object.keys(UJI).every(k => UJI[k](j, saring[k])));
  hitungPilihan(calon);
  const rata = j => j.meta ? INDIKATOR.reduce((a, [k]) => a + j.meta[k], 0) : -1;
  const nilai = j => papan ? papan._nilai.get(j.id) : undefined;
  if (papan && ["tinggi", "rendah", "top"].includes(saring.urut)) {
    const kol = saring.urut === "top" ? 5 : 2, arah = saring.urut === "rendah" ? 1 : -1;
    // Jurnal tanpa nilai selalu di akhir; di antara mereka, yang paling dekat ke syarat lebih dulu.
    return hasil.sort((a, b) => { const x = nilai(a), y = nilai(b); return !x || !y ? !x - !y || b.n - a.n : arah * (x[kol] - y[kol]) || y[2] - x[2]; });
  }
  if (papan?.asal && ["dua", "sama"].includes(saring.urut)) {
    const x = j => asalSitasi(j)?.[saring.urut] ?? -1; // yang belum cukup sitasinya di akhir
    return hasil.sort((a, b) => x(b) - x(a) || sitasiBersih(b) - sitasiBersih(a));
  }
  if (saring.urut === "sendiri") {
    const x = j => sendiriDari(j) ?? -1;
    return hasil.sort((a, b) => x(b) - x(a) || b.n - a.n);
  }
  const urut = { sitasi: (a, b) => sitasiBersih(b) - sitasiBersih(a), nama: (a, b) => a.nama.localeCompare(b.nama, "id"), artikel: (a, b) => b.n - a.n, metadata: (a, b) => rata(b) - rata(a) }[saring.urut];
  return urut ? hasil.sort(urut) : hasil;
}

const kurang = j => j.terindeks && j.n < papan.pengaruh_cfg.min_artikel ? `${angka(j.n)} dari ${papan.pengaruh_cfg.min_artikel} artikel` : "";
// Blok kelas di awal baris, serupa dengan badge.
const blokBaris = j => {
  const b = papan?._nilai.get(j.id);
  return b ? `<div class="kiri"><div class="blokBaris lex${LEX[b[6]]}"><span class="sr">Lex </span><b>${LEX[b[6]]}</b><span>${kali(b[2])}×</span></div><span class="rentang" title="Rentang 95%">${kali(b[3])}–${kali(b[4])}</span></div>` : `<div class="kiri"><div class="blokBaris kosong"><span>Belum dinilai</span></div></div>`;
};

// Asal sitasi, terbitan pada jendela penilaian. Di bawah 100 sitasi, beberapa sitasi saja sudah mengubah persentasenya.
const MIN_ASAL = 100, BATAS_DUA = .2, BATAS_SAMA = .1;
const asalSitasi = j => {
  const a = papan?.asal?.[j.id];
  return a && a.total >= MIN_ASAL ? { dua: porsiDua(a), sama: a.sama / a.total } : null;
};
// Penulis dari lembaga penerbitnya sendiri (scripts/hitung_afiliasi.py): [sendiri, afiliasi tercatat, semua penulis].
const MIN_AFIL = 30, BATAS_AFIL = .5;
const porsiSendiri = a => a && a[1] >= MIN_AFIL && a[1] >= BATAS_AFIL * a[2] ? a[0] / a[1] : null;
const sendiriDari = j => porsiSendiri(afil?.jurnal[j.id]);
// Asal negara penulis: [negara tercatat, tanpa afiliasi Indonesia, semua penulis, [[kode, jumlah], …]].
const NAMA_NEGARA = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["id"], { type: "region" }) : null;
const namaNegara = k => { try { return NAMA_NEGARA?.of(k) || k; } catch { return k; } };
function asalNegara(j) {
  const x = afil?.negara?.[j.id];
  if (!x || x[0] < MIN_AFIL || x[0] < BATAS_AFIL * x[2]) return "";
  const [n, luar, , daftar] = x, maks = daftar[0][1];
  const baris = daftar.map(([k, m]) => `<li><span>${esc(namaNegara(k))}</span><b>${persen(m, n)}</b><span class="rel"><i style="width:${Math.max(.5, 100 * m / maks)}%"></i></span><span class="fakta">${angka(m)} penulis</span></li>`);
  return `<h2>Asal negara penulis</h2>
  <p class="redup">${luar ? `${persen(luar, n)} penulisnya, atau ${angka(luar)} dari ${angka(n)}, berafiliasi di luar Indonesia.` : `Semua ${angka(n)} penulis yang negaranya tercatat berafiliasi di Indonesia.`} Artikel terbitan ${afil.jendela.join("–")}. <a href="#/metode/negara">Cara hitung</a></p>
  <ul class="ukur">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${angka(baris.length - 6)} negara lainnya</summary><ul class="ukur">${baris.slice(6).join("")}</ul></details>` : ""}`;
}
// Keberagaman penulis per edisi, tiga tahun terbit terakhir (scripts/edisi.py). Artikelnya diambil langsung dari OpenAlex saat edisi dibuka.
const ASEAN = new Set(["BN", "KH", "LA", "MY", "MM", "PH", "SG", "TH", "TL", "VN"]);
let dataEdisi = null;
const namaEdisi = ([v, n, t]) => `${[v && `Vol. ${esc(v)}`, n && `No. ${esc(n)}`].filter(Boolean).join(" ") || "Tanpa nomor edisi"} (${t})`;
// Empat angka pokok sebuah edisi atau totalnya, dalam satu baris.
function angkaEdisi([, , tercatat, internal, luar, , prov, neg]) {
  const a = (n, t) => `<span><b>${n}</b> ${t}</span>`;
  return `<span class="angkaEdisi">${internal < 0 || !tercatat ? "" : a(persen(internal, tercatat), "internal")}${a(angka(luar), internal < 0 ? "lembaga" : "lembaga luar")}${a(angka(prov.length), "provinsi")}${a(angka(neg.length), "negara")}</span>`;
}
function rincianTotal([, , , , , beda, , neg]) {
  const asean = neg.filter(c => ASEAN.has(c)).length, jauh = neg.filter(c => c !== "ID" && !ASEAN.has(c)).length;
  const n = [asean && `${asean} negara Asia Tenggara lain`, jauh && `${jauh} negara kawasan lain`].filter(Boolean).join(" dan ");
  return [beda > 0 && `${angka(beda)} lembaga dari provinsi lain.`, n && `Selain Indonesia: ${n}.`].filter(Boolean).join(" ");
}
// Jurnal terindeks menampilkan artikelnya per edisi; daftar artikel biasa hanya untuk jurnal yang belum terindeks.
const adaEdisi = j => j.terindeks && !!afil?.edisi;
function muatEdisi(j) {
  if (!adaEdisi(j)) return;
  dataEdisi ??= fetch("data/edisi.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  dataEdisi.then(d => {
    const el = document.getElementById("edisi"), x = d.jurnal[j.id];
    if (!el || el.dataset.id !== j.id || !x?.e.length) return;
    const tahun = x.e.map(b => b[2]), t1 = Math.max(...tahun), t0 = Math.max(t1 - 2, Math.min(...tahun)), rentang = t0 === t1 ? t1 : `${t0}–${t1}`;
    // Kartu ringkas: angka pokok di muka, rincian asal dan artikelnya saat dibuka.
    const daftar = (b, i) => {
      const [, , , , , , , , beda, prov, neg] = b, asean = neg.filter(c => ASEAN.has(c)).length;
      return `<details class="edisi" data-i="${i}"><summary><span class="judulEdisi"><b>${namaEdisi(b)}</b> <span class="fakta">${angka(b[3])} artikel, ${angka(b[4])} penulis</span></span>
      ${angkaEdisi(b.slice(3))}</summary>
      <div class="isiEdisi">${beda < 0 ? "" : `<p class="fakta"><b>Lembaga.</b> ${angka(beda)} dari provinsi lain</p>`}${prov.length ? `<p class="fakta"><b>Provinsi.</b> ${prov.map(p => esc(d.provinsi[p])).sort().join(", ")}</p>` : ""}${neg.length ? `<p class="fakta"><b>Negara.</b> ${neg.map(c => esc(namaNegara(c))).join(", ")}${asean ? ` (${angka(asean)} di Asia Tenggara selain Indonesia)` : ""}</p>` : ""}
      <ol class="daftar artikel"><li>Memuat artikel…</li></ol></div></details>`;
    };
    // Keluarga warna menurut tahun, nadanya berganti tiap edisi. Dihitung dari edisi terlama agar warna tidak bergeser saat edisi baru masuk.
    const urut = {}, warna = [];
    for (let i = x.e.length - 1; i >= 0; i--) { const t = x.e[i][2]; urut[t] = (urut[t] ?? -1) + 1; warna[i] = `th${t % 3} nada${urut[t] % 3}`; }
    const baris = x.e.map((b, i) => `<li class="${warna[i]}">${daftar(b, i)}</li>`);
    el.innerHTML = `<h2>Edisi 3 tahun terakhir</h2>
    <p class="redup">Keberagaman penulis di ${angka(x.e.length)} edisi, ${rentang}.${x.p >= 0 ? ` Penerbitnya berada di ${esc(d.provinsi[x.p])}.` : ""} Buka kartunya untuk melihat artikel dan asal penulisnya. Warna kartu menandai tahun terbit, dan nadanya berganti tiap edisi. <a href="#/metode/edisi">Cara hitung</a></p>
    <div class="totalEdisi"><p><b>Seluruh ${rentang}</b> <span class="fakta">${angka(x.t[0])} artikel, ${angka(x.t[1])} penulis</span></p>${angkaEdisi(x.t)}${rincianTotal(x.t) ? `<p class="fakta">${rincianTotal(x.t)}</p>` : ""}</div>
    <ul class="daftarEdisi">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${angka(baris.length - 6)} edisi sebelumnya</summary><ul class="daftarEdisi">${baris.slice(6).join("")}</ul></details>` : ""}
    <p class="fakta tahunLain">Artikel dari tahun lain: <a href="https://openalex.org/works?filter=primary_location.source.id:${j.id}" rel="noopener">lihat di OpenAlex</a></p>`;
    el.querySelectorAll("details.edisi").forEach(k => k.addEventListener("toggle", () => {
      if (!k.open || k.dataset.muat) return;
      k.dataset.muat = "1";
      const [v, n, t] = x.e[+k.dataset.i], isiEdisi = k.querySelector("ol");
      const saringan = [`primary_location.source.id:${j.id}`, `publication_year:${v || n ? `${t - 1}-${t + 1}` : t}`, `biblio.volume:${v || "null"}`, `biblio.issue:${n || "null"}`, "type:article|review", "is_retracted:false", "is_paratext:false"].join(",");
      ambilArtikel({ filter: saringan, sort: "publication_date:desc", per_page: 100 })
        .then(h => { isiEdisi.innerHTML = h.results.map(barisArtikel).join("") || "<li>Artikelnya tidak ditemukan di OpenAlex.</li>"; })
        .catch(e => { delete k.dataset.muat; isiEdisi.innerHTML = `<li>${galatArtikel(e)} Tutup lalu buka lagi edisi ini untuk mencoba ulang.</li>`; });
    }));
  }).catch(() => {
    dataEdisi = null;
    const el = document.getElementById("edisi");
    if (el) el.innerHTML = `<h2>Edisi 3 tahun terakhir</h2><p>Data edisi tidak dapat dimuat. Periksa koneksi, lalu muat ulang halaman.</p>`;
  });
}

// Lembaga asal penulis, berkas tersendiri yang baru dimuat saat sebuah profil jurnal dibuka.
let lembagaPenulis = null;
function muatLembaga(j) {
  if (!afil?.lembaga) return;
  lembagaPenulis ??= fetch("data/afiliasi_penulis.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  lembagaPenulis.then(d => {
    const el = document.getElementById("lembagaPenulis"), x = d.jurnal[j.id];
    if (!el || el.dataset.id !== j.id || !x || x[0] < MIN_AFIL || x[0] < BATAS_AFIL * x[1] || !x[3].length) return;
    const [n, , jumlah, daftar] = x, maks = daftar[0][1], kode = new Map(Object.entries(data.penerbit).map(([k, nama]) => [nama, k]));
    const baris = daftar.map(([i, m]) => {
      const nama = lembaga(d.nama[i]), k = kode.get(nama);
      return `<li><span>${k ? `<a href="#/penerbit/${k}">${esc(nama)}</a>` : esc(nama)}</span><b>${persen(m, n)}</b><span class="rel"><i style="width:${Math.max(.5, 100 * m / maks)}%"></i></span><span class="fakta">${angka(m)} penulis</span></li>`;
    });
    el.innerHTML = `<h2>Afiliasi penulis</h2>
    <p class="redup">${angka(n)} penulis dari ${angka(jumlah)} lembaga, artikel terbitan ${d.jendela.join("–")}. <a href="#/metode/afiliasi">Cara hitung</a></p>
    <ul class="ukur">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${angka(baris.length - 6)} lembaga berikutnya</summary><ul class="ukur">${baris.slice(6).join("")}</ul></details>` : ""}`;
  }).catch(() => { lembagaPenulis = null; });
}
const kolomAsal = j => {
  if (!papan?._nilai.has(j.id)) return `<div class="asal"></div>`;
  const a = asalSitasi(j);
  return `<div class="asal">${a ? `<span><b>${persen(a.dua, 1)}</b> dari dua jurnal</span><span><b>${persen(a.sama, 1)}</b> penerbit sama</span>` : `<span>Belum ${MIN_ASAL} sitasi</span>`}</div>`;
};
// Di ponsel tidak ada kolom tengah: persentasenya hanya muncul bila menonjol atau sedang dipakai mengurutkan.
const asalPonsel = j => {
  const a = asalSitasi(j);
  if (!a) return "";
  const t = [(a.dua >= BATAS_DUA || saring.urut === "dua") && `${persen(a.dua, 1)} sitasi dari dua jurnal`, (a.sama >= BATAS_SAMA || saring.urut === "sama") && `${persen(a.sama, 1)} sitasi dari penerbit yang sama`].filter(Boolean);
  return t.map(x => `<div class="fakta asalPonsel">${x}</div>`).join("");
};

const tautPenerbit = j => j.pn ? `<a class="halus" href="#/penerbit/${j.pn}">${esc(data.penerbit[j.pn])}</a>` : esc(lembaga(j.penerbit) || "Penerbit tidak tercatat");
const barisJurnal = j => {
  const b = papan?._nilai.get(j.id), q = sendiriDari(j);
  return `<li>${blokBaris(j)}<div>
    <a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a>
    <div class="fakta">${tautPenerbit(j)}</div>
    <div class="fakta">${[`<b>${angka(j.n)}</b> artikel`, `<b>${angka(sitasiBersih(j))}</b> sitasi`, b && `<b>${Math.round(b[5])}%</b> di 10% teratas`, q !== null && `<b>${persen(q, 1)}</b> penulis internal`].filter(Boolean).join(", ")}</div>
    ${!b && papan && kurang(j) ? `<div class="fakta">Baru ${kurang(j)} untuk dinilai</div>` : ""}${asalPonsel(j)}${barisVolume(j)}${tanda(j)}
    ${j.terindeks ? "" : `<div class="fakta tanda">${j.kategori === "terkait" ? "Hukum bukan bidang utama" : "Belum memenuhi syarat dasar"}</div>`}
    </div>${kolomAsal(j)}<div class="sisi">${batang(j)}</div></li>`;
};
const judulKolom = () => papan?.asal ? `<div class="judulKolom"><span>Nilai</span><span>Jurnal</span><span><a href="#/metode/asal">Asal sitasi</a></span><span>Metadata</span></div>` : "";
// Batang bertumpuk: susunan kelas Lex sekelompok jurnal. Huruf dan jumlahnya tertulis, jadi tidak hanya mengandalkan warna.
const susunanLex = (lex, belum, teks = true) => {
  const isi = [...lex.map((n, i) => [LEX[i + 1], n]), ["Belum", belum]].filter(([, n]) => n);
  return `<div class="susunan${teks ? "" : " tipis"}"${teks ? "" : ' aria-hidden="true"'}>${isi.map(([h, n]) => `<span class="lex${h}" style="flex-grow:${n}" title="${h === "Belum" ? "Belum dinilai" : `Lex ${h}`}: ${angka(n)}">${teks ? `<b>${h === "Belum" ? "?" : h}</b> ${angka(n)}` : ""}</span>`).join("")}</div>`;
};
const ubinPokok = daftar => `<dl class="pokok">${daftar.filter(Boolean).map(([x, t, k]) => `<div><dt>${t}</dt><dd><b>${x}</b><span class="fakta">${k}</span></dd></div>`).join("")}</dl>`;

function gambarDaftar() {
  const h = cocok();
  document.getElementById("ringkas").textContent = ringkasKelompok();
  document.getElementById("jumlah").textContent = `${angka(h.length)} jurnal`;
  document.getElementById("hapus").hidden = !(saring.q || saring.lex || saring.doaj || saring.jenis || saring.scopus || saring.apjhi || saring.sinta || saring.volume || saring.cabang || saring.status !== "terindeks");
  const awal = halaman(h.length, saring.hal, n => { saring.hal = n; gambarDaftar(); });
  document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(barisJurnal).join("") || `<li><p>Tidak ada jurnal yang cocok. Kurangi kata kunci atau hapus filter.</p></li>`;
}

// Tab kelas Lex di atas daftar, dengan jumlah jurnal menurut pencarian dan filter yang aktif.
function gambarTab(calon) {
  const el = document.getElementById("tabLex");
  if (!el) return;
  const fokus = el.contains(document.activeElement);
  el.innerHTML = ["", "1", "2", "3", "4", "0"].map(v => {
    const n = calon.filter(j => UJI.lex(j, v)).length, kini = v === saring.lex;
    return `<button type="button" class="lex${LEX[v] || (v ? "Belum" : "Semua")}" data-lex="${v}" aria-pressed="${kini}"${n || kini ? "" : " disabled"}><b>${LEX[v] ? `Lex ${LEX[v]}` : v ? "Belum dinilai" : "Semua"}</b> ${angka(n)}</button>`;
  }).join("");
  const hitung = v => calon.filter(j => UJI.lex(j, v)).length;
  document.getElementById("susunan").innerHTML = calon.length ? susunanLex(["1", "2", "3", "4"].map(hitung), hitung("0"), false) : "";
  if (fokus) el.querySelector("[aria-pressed=true]").focus({ preventScroll: true });
  const t = TINGKAT[saring.lex];
  document.getElementById("artiLex").innerHTML = t ? `<b>${t[0]}.</b> ${t[1]}`
    : saring.lex === "0" ? `<b>Artikelnya belum cukup.</b> Jurnal dinilai setelah memiliki ${papan.pengaruh_cfg.min_artikel} artikel terbitan ${papan.jendela.join("–")} di OpenAlex. Ini bukan tanda mutu rendah.` : "";
}

// Ringkasan kelompok penerbit yang dipilih, dari seluruh jurnalnya yang sudah dinilai.
function ringkasKelompok() {
  const k = KELOMPOK[saring.jenis];
  if (!k) return "";
  const v = (papan?.pengaruh || []).filter(b => jenisDari(peta.get(b[0])) === saring.jenis), n = v.map(b => b[2]).sort((a, b) => a - b), t = n.length >> 1;
  return `${k[0]}: ${k[1]}.${n.length ? ` Nilai tengahnya ${kali(n.length % 2 ? n[t] : (n[t - 1] + n[t]) / 2)}×, dan ${angka(v.filter(b => b[6] < 3).length)} dari ${angka(n.length)} jurnal yang dinilai masuk Lex A atau B.` : ""}`;
}

// Alamat ikut berubah agar daftar satu jenis penerbit bisa dibagikan.
const alamatDaftar = () => history.replaceState(null, "", saring.jenis ? `#/jenis/${saring.jenis}` : "#/");

function halDaftar(jenis) {
  if (jenis && jenis !== saring.jenis) { saring.jenis = jenis; saring.hal = 1; }
  document.title = "NusaLex: Indeks Jurnal Hukum Indonesia";
  const op = (v, t, k) => `<option value="${v}" data-t="${t}"${saring[k] === v ? " selected" : ""}>${t}</option>`;
  const n = data.jurnal.filter(j => j.terindeks).length;
  const lebar = matchMedia("(min-width:48rem)");
  isi.innerHTML = `<h1>${angka(n)} jurnal hukum Indonesia</h1>
  <p>Bandingkan pengaruh sitasi dan kelengkapan metadatanya. Nilai 2,0× berarti dua kali rata-rata, tanpa sitasi sendiri. Angka ini bukan ukuran mutu. <a href="#/metode/lex">Baca cara hitungnya</a></p>
  <form class="alat" id="alat">
    <label class="cari">Cari jurnal<input type="search" name="q" value="${esc(saring.q)}" placeholder="Nama, penerbit, atau ISSN" autocomplete="off"></label>
    <label>Jenis penerbit<select name="jenis">${op("", "Semua", "jenis")}${Object.entries(KELOMPOK).map(([k, [t, , p]]) => op(k, p || t, "jenis")).join("")}</select></label>
    <label class="urutkan">Urutkan<select name="urut">${papan ? op("tinggi", "Nilai tertinggi", "urut") + op("rendah", "Nilai terendah", "urut") + op("top", "Porsi di 10% teratas", "urut") + (papan.asal ? op("dua", "Porsi dua jurnal terbesar", "urut") + op("sama", "Porsi penerbit yang sama", "urut") : "") : ""}${afil ? op("sendiri", "Porsi penulis dari penerbit sendiri", "urut") : ""}${op("nama", "Nama", "urut")}${op("metadata", "Metadata terlengkap", "urut")}${op("artikel", "Artikel terbanyak", "urut")}${op("sitasi", "Sitasi terbanyak", "urut")}</select></label>
    <details class="filter" id="filter"${lebar.matches || saring.doaj || saring.scopus || saring.apjhi || saring.sinta || saring.volume || saring.cabang || saring.status !== "terindeks" ? " open" : ""}><summary>Filter lainnya</summary><div>
    <label>Status<select name="status">${op("terindeks", "Terindeks", "status")}${op("tinjau", "Perlu ditinjau", "status")}${op("semua", "Semua", "status")}</select></label>
    ${data.jurnal.some(j => j.cabang) ? `<label>Cabang<select name="cabang">${PILIHAN_CABANG.map(([v, t]) => op(v, t, "cabang")).join("")}</select></label>` : ""}
    <label>SINTA<select name="sinta">${PILIHAN_SINTA.map(([v, t]) => op(v, t, "sinta")).join("")}</select></label>
    <label>Scopus<select name="scopus">${PILIHAN_SCOPUS.map(([v, t]) => op(v, t, "scopus")).join("")}</select></label>
    <label>APJHI<select name="apjhi">${PILIHAN_APJHI.map(([v, t]) => op(v, t, "apjhi")).join("")}</select></label>
    <label>DOAJ<select name="doaj">${op("", "Semua", "doaj")}${op("ya", "Terdaftar", "doaj")}${op("tidak", "Tidak terdaftar", "doaj")}</select></label>
    <label>Volume terbit<select name="volume">${PILIHAN_VOLUME.map(([v, t]) => op(v, t, "volume")).join("")}</select></label></div></details>
  </form>
  <p class="fakta" id="ringkas"></p>
  <details class="legenda"><summary>Cara membaca daftar</summary>
  ${papan ? `<p><b>Kelas dan nilai.</b> Blok berwarna di kiri memuat kelas Lex dan nilainya. Nilai membandingkan sitasi per artikel dengan rata-rata jurnal hukum. Nilai 2,0× berarti dua kali rata-rata. Angka kecil di bawah blok adalah rentang 95%. Hanya jurnal terindeks dengan minimal ${papan.pengaruh_cfg.min_artikel} artikel yang dinilai.</p>
  <p><b>Di 10% teratas.</b> Porsi artikel jurnal yang masuk 10% paling banyak disitasi pada tahun terbitnya.</p>` : ""}
  ${papan?.asal ? `<p><b>Asal sitasi.</b> Porsi sitasi yang datang dari dua jurnal penyitasi terbesar, dan dari jurnal lain milik penerbit yang sama. Porsi yang tinggi bukan bukti pelanggaran, karena sebabnya bisa wajar. Di ponsel, angkanya hanya muncul bila menonjol. <a href="#/metode/asal">Penjelasan lengkap</a></p>` : ""}
  <p><b>Enam batang.</b> Dari kiri: ${INDIKATOR.map(x => x[1]).join(", ")}. Batang penuh berarti semua artikel memilikinya.</p>
  <p>Jumlah artikel dan metadata mencakup terbitan ${data.jendela.join("–")}. Sitasi mencakup semua tahun, tanpa sitasi sendiri.</p>
  ${afil ? `<p><b>Penulis internal.</b> Porsi penulis yang afiliasinya sama dengan lembaga penerbit jurnal. Hanya untuk jurnal kampus dan lembaga negara. <a href="#/metode/sendiri">Penjelasan lengkap</a></p>` : ""}
  <p><b>Volume melonjak.</b> Jumlah artikel setahun minimal ${VOLUME.kali} kali biasanya dan bertambah minimal ${VOLUME.tambah}, pada ${tahunVolume()[0]}–${tahunVolume()[2]}. Sebabnya bisa wajar. <a href="#/metode/volume">Penjelasan lengkap</a></p>
  <p><b>SINTA.</b> Peringkat akreditasi nasional, terpisah dari kelas Lex. Keterangan "s.d. 2025" berarti masa akreditasinya tercatat sampai 2025. Jurnal tanpa tanda belum tentu tidak terakreditasi. <a href="#/metode/sinta">Sumber datanya</a></p>
  <p><b>Scopus.</b> Dicocokkan menurut ISSN dengan daftar Scopus November 2026. Kuartilnya SJR 2025. <a href="#/metode/scopus">Sumber datanya</a></p>
  <p><b>Anggota APJHI.</b> Jurnal yang tercatat di data APJHI.</p></details>
  ${papan ? `<div id="susunan"></div><div class="tabLex" id="tabLex" role="group" aria-label="Kelas Lex"></div><p class="artiLex" id="artiLex" aria-live="polite"></p>` : ""}
  <div class="hitung awalDaftar" tabindex="-1"><p><span id="jumlah" aria-live="polite"></span> <button type="button" class="tautan" id="hapus" hidden>Hapus filter</button></p><a class="tombol" href="data/jurnal.csv" download>Unduh CSV</a></div>
  ${judulKolom()}
  <ul class="daftar${papan?.asal ? " tiga" : ""}" id="daftar"></ul>${NAV}`;
  lebar.onchange = e => { const d = document.getElementById("filter"); if (d) d.open = e.matches; };
  const f = document.getElementById("alat");
  f.addEventListener("submit", e => { e.preventDefault(); document.activeElement.blur(); });
  document.getElementById("hapus").addEventListener("click", () => { Object.assign(saring, { q: "", status: "terindeks", lex: "", doaj: "", jenis: "", scopus: "", apjhi: "", sinta: "", volume: "", cabang: "", hal: 1 }); alamatDaftar(); halDaftar(); });
  document.getElementById("tabLex")?.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    saring.lex = b.dataset.lex;
    saring.hal = 1;
    gambarDaftar();
  });
  f.addEventListener("input", e => {
    const k = e.target.name;
    // Mulai mencari: buka semua kelas agar hasilnya tidak tersembunyi di tab lain.
    if (k === "q" && !saring.q.trim() && e.target.value.trim()) saring.lex = "";
    saring[k] = e.target.value;
    saring.hal = 1;
    if (k === "jenis") alamatDaftar();
    gambarDaftar();
  });
  gambarDaftar();
}

// Posisi pada skala 1/8 sampai 8 kali rata-rata (logaritmik): rata-rata tepat di tengah.
const posisi = x => 100 * Math.min(1, Math.max(0, (Math.log2(Math.max(x, .01)) + 3) / 6));
const barisSkala = (nama, [x, lo, hi], kelas = "") => `<div class="barisSkala ${kelas}"><p><b>${nama}</b></p><p class="nilaiSkala"><b>${kali(x)}×</b> <span class="fakta">rentang ${kali2(lo)}–${kali2(hi)}</span></p>
  <div class="relSkala" aria-hidden="true"><i style="left:${posisi(lo)}%;width:${Math.max(1, posisi(hi) - posisi(lo))}%"></i><u style="left:${posisi(x)}%"></u></div></div>`;
// Nilai jurnal di skala yang sama, terhadap semua jurnal hukum dan terhadap jurnal secabang.
function skalaNilai(j, b) {
  const c = nilaiCabang(j);
  return `<section class="skala"><h2>Pengaruh sitasi</h2>
  <p class="redup">Sitasi per artikel terbitan ${papan.jendela.join("–")} dibanding rata-rata, tanpa sitasi sendiri. <a href="#/metode/lex">Cara hitung</a></p>
  ${barisSkala("Dari semua jurnal hukum", b.slice(2, 5), "utamaSkala")}${c ? barisSkala(`<a href="#/metode/cabang">${c[0] === "islam" ? "Dari jurnal hukum Islam" : "Di luar hukum Islam"}</a>`, c.slice(1)) : ""}
  <div class="tandaSkala" aria-hidden="true"><span style="left:${posisi(.5)}%">½×</span><span style="left:50%">rata-rata</span><span style="left:${posisi(2)}%">2×</span><span style="left:${posisi(4)}%">4×</span></div></section>`;
}
// Angka pokok di bawah kepala profil.
function angkaPokok(j, b) {
  const n = afil?.negara?.[j.id], cukup = n && n[0] >= MIN_AFIL && n[0] >= BATAS_AFIL * n[2], q = sendiriDari(j);
  return ubinPokok([
    [angka(j.n), "Artikel", data.jendela.join("–")],
    [angka(sitasiBersih(j)), "Sitasi", papan?._sitasi.has(j.id) ? `tanpa ${angka(sitasiSendiri(j))} sitasi sendiri` : "semua tahun"],
    b && [`${Math.round(b[5])}%`, "Di 10% teratas", "artikel paling banyak disitasi"],
    j.h === null || j.h === undefined ? null : [angka(j.h), "Indeks h", "menurut OpenAlex"],
    q === null ? null : [persen(q, 1), "Penulis internal", `<a href="#/metode/sendiri">${angka(afil.jurnal[j.id][0])} dari ${angka(afil.jurnal[j.id][1])} penulis</a>`],
    cukup ? [persen(n[1], n[0]), "Penulis luar negeri", `<a href="#/metode/negara">${angka(n[1])} dari ${angka(n[0])} penulis</a>`] : null
  ]);
}

function halJurnal(id) {
  const j = peta.get(id);
  if (!j) { isi.innerHTML = `<h1>Jurnal tidak ditemukan</h1><p>Jurnal ini tidak ada dalam indeks saat ini. <a href="#/">Kembali ke daftar</a></p>`; return; }
  document.title = `${j.nama} | ${NAMA}`;
  const pg = papan?.pengaruh?.find(b => b[0] === id);
  const asal = papan?.asal?.[id];
  const maks = Math.max(1, ...j.tahunan.map(t => t[1]));
  const alasan = [...(j.kategori === "terkait" ? ["Hukum bukan bidang utama menurut topik artikelnya"] : []), ...j.catatan];
  const koreksi = `${REPO}/issues/new?title=${encodeURIComponent(`Koreksi: ${j.nama}`)}&body=${encodeURIComponent(`ID OpenAlex: ${j.id}\n\nYang perlu dikoreksi:\n\nBukti (tautan):\n`)}`;
  const kelas = pg ? LEX[pg[6]] : "", baru = papan && kurang(j);
  const blok = pg
    ? `<a class="blokLex" href="#/metode/lex" title="Lihat cara hitung"><span class="hurufLex"><span>Lex</span> <b>${LEX[pg[6]]}</b></span><span class="artiBlok"><b>${kali(pg[2])}×</b> ${TINGKAT[pg[6]][0].toLowerCase()}</span></a>`
    : papan ? `<a class="blokLex kosong" href="#/metode/lex" title="Lihat syarat penilaian"><span class="artiBlok"><b>Belum dinilai</b> ${baru ? `baru ${baru}` : "belum terindeks"}</span></a>` : "";
  isi.innerHTML = `<p class="kembali"><a href="#/">Kembali ke daftar jurnal</a></p>
  <div class="profil warna${kelas || "Kosong"}"><div class="muka"><div class="isiMuka"><h1>${esc(j.nama)}</h1>
  <p>${tautPenerbit(j)}</p>${tanda(j)}</div>${blok}</div>
  ${alasan.length ? `<div class="catatan"><strong>Perlu ditinjau</strong><ul>${alasan.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  ${j.terindeks ? angkaPokok(j, pg) : ""}
  ${pg ? skalaNilai(j, pg) : ""}
  <div class="dua"><section><h2>Identitas</h2><dl class="isian">
    <dt>ISSN</dt><dd>${esc(j.issn.join(", ") || "Tidak tercatat")}</dd>
    <dt>Situs</dt><dd>${web(j.situs) ? `<a href="${esc(j.situs)}" rel="noopener nofollow">${esc(j.situs.replace(/^https?:\/\//, "").replace(/\/$/, "")).replace(/\//g, "/<wbr>")}</a>` : "Tidak tercatat"}${web(j.situs) && (j.situs_sumber || "openalex") === "openalex" ? `<br><span class="fakta">Menurut OpenAlex, mungkin sudah pindah</span>` : ""}</dd>
    ${j.jenis === undefined ? "" : `<dt>Jenis penerbit</dt><dd>${j.jenis ? `<a href="#/jenis/${j.jenis}">${KELOMPOK[j.jenis][0]}</a>` : KELOMPOK.belum[0]}</dd>`}
    <dt>Akreditasi</dt><dd>${j.akreditasi ? `SINTA ${j.akreditasi[0]}${j.akreditasi[1] ? `, masa akreditasi tercatat sampai ${j.akreditasi[1]}` : ""}` : "Tidak tercatat di data kami"}<br><a href="https://sinta.kemdiktisaintek.go.id/journals${j.issn.length ? `?q=${esc(j.issn[0].replace("-", ""))}` : ""}" rel="noopener">Periksa di situs SINTA</a></dd>
    ${j.apjhi ? `<dt>Keanggotaan</dt><dd>Anggota APJHI</dd>` : ""}
    <dt>Scopus</dt><dd>${!j.scopus ? "Tidak ditemukan" : j.scopus[1] === "terima" ? "Diterima, sedang dalam proses masuk" : `<a href="https://www.scopus.com/sourceid/${esc(j.scopus[0])}" rel="noopener">Terindeks</a>, ${j.scopus[1] === "baru" ? "belum berkuartil SJR" : `<a href="https://www.scimagojr.com/journalsearch.php?q=${esc(j.scopus[0])}&amp;tip=sid&amp;clean=0" rel="noopener">SJR ${j.scopus[1]}</a>`}`}<br><span class="fakta">Menurut daftar Scopus, November 2026</span></dd>
    <dt>DOAJ</dt><dd>${j.doaj ? "Terdaftar" : "Tidak terdaftar"}</dd>
    <dt>Biaya terbit</dt><dd>${j.apc ? `${esc(j.apc[1])} ${angka(j.apc[0])}` : "Tidak tercatat"}</dd>
    <dt>Karya tercatat</dt><dd>${angka(j.karya)} (${j.awal ?? "?"}–${j.terakhir ?? "?"})</dd>
    ${j.terindeks ? "" : `<dt>Sitasi</dt><dd>${angka(j.sitasi)}</dd>`}
    <dt>Porsi topik hukum</dt><dd>${Math.round(j.porsi * 100)}%</dd>
    ${j.kurasi ? `<dt>Kurasi</dt><dd>${esc(j.kurasi.alasan)}${j.kurasi.tanggal ? ` (${tgl(j.kurasi.tanggal)})` : ""}</dd>` : ""}</dl>
    <p class="aksi">${j.terindeks ? `<button type="button" class="penuh" id="keBadge">Ambil badge</button>` : ""}<a class="tombol" href="https://openalex.org/${j.id}">Lihat di OpenAlex</a><a class="tombol" href="${esc(koreksi)}">Laporkan data keliru</a></p></section>
  <section><h2>Kelengkapan metadata</h2>
    ${j.meta ? `<p class="redup">Dari ${angka(j.n)} artikel, ${data.jendela.join("–")}. <a href="#/metode/metadata">Arti tiap baris</a></p><ul class="ukur lengkap">${INDIKATOR.map(([k, n]) => `<li class="${j.meta[k] >= 90 ? "baik" : j.meta[k] >= 50 ? "sedang" : "rendah"}"><span>${n}</span><b>${j.meta[k]}%</b><span class="rel"><i style="width:${j.meta[k]}%"></i></span></li>`).join("")}</ul>` : "<p>Belum ada artikel tercatat pada periode ini.</p>"}</section></div>
  <div id="edisi" data-id="${j.id}"></div>
  <div class="jajar"><section id="lembagaPenulis" data-id="${j.id}"></section>${asalNegara(j) ? `<section class="hijau">${asalNegara(j)}</section>` : ""}</div>
  <div class="jajar"><section><h2>Karya per tahun</h2>
  ${volume(j).lonjak.length ? `<p><b>Volume melonjak.</b> ${volume(j).lonjak.map(teksLonjak).join("; ")}. Ini catatan jumlah, bukan penilaian. <a href="#/metode/volume">Cara menentukannya</a></p>` : ""}
  <ol class="tahun">${j.tahunan.map(([t, k]) => `<li class="${volume(j).lonjak.some(l => l[0] === t) ? "lonjak" : t < data.jendela[0] || t > data.jendela[1] ? "luarJendela" : ""}">${angka(k)}<i style="height:${Math.round(100 * k / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <p class="fakta ketTahun"><i></i>${data.jendela.join("–")}, periode yang dinilai${volume(j).lonjak.length ? ` <i class="lonjakKet"></i>volume melonjak` : ""}</p></section>
  ${asal && asal.atas.length ? `<section class="merahan"><h2>Asal sitasi</h2>
  <p class="redup">Sitasi ke artikel terbitan ${papan.jendela.join("–")}, tanpa sitasi sendiri. ${persen(asal.indeks, asal.total)} dari ${angka(asal.total)} sitasi berasal dari ${angka(asal.jumlah)} jurnal di indeks ini. Sisanya dari luar indeks.</p>
  <ul class="ukur">${asal.atas.map(([s, n]) => `<li><span>${tautJurnal(s)}</span><b>${persen(n, asal.total)}</b><span class="rel"><i style="width:${100 * n / asal.atas[0][1]}%"></i></span><span class="fakta">${angka(n)} sitasi</span></li>`).join("")}</ul>
  <dl class="isian uji">
    <dt>Nilai sekarang</dt><dd>${kali(pg[2])}× (Lex ${LEX[pg[6]]})</dd>
    <dt>Tanpa dua penyitasi terbesar</dt><dd>${kali(asal.tanpa2[0])}×${pindah(asal.tanpa2, pg)}</dd>
    <dt>Tanpa penerbit yang sama</dt><dd>${asal.sama ? `${kali(asal.tanpaP[0])}×${pindah(asal.tanpaP, pg)}, setelah ${angka(asal.sama)} sitasi dikeluarkan` : "Tidak ada sitasi dari jurnal lain milik penerbit ini"}</dd></dl>
  <p class="fakta">Uji ini tidak mengubah kelas Lex. <a href="#/asal">Bandingkan dengan jurnal lain</a></p></section>` : ""}</div>
  ${j.terindeks ? `<section class="badge" id="badge"><h2>Badge untuk situs jurnal</h2>
  <p>Tempel kode ini di situs jurnal. Gambarnya diperbarui otomatis saat data berubah dan selalu tertaut ke halaman ini.</p>
  <fieldset><legend>Pilih badge</legend>${(pg ? [["", "Dengan kelas Lex"], ["-terindeks", "Terindeks saja"]] : [["-terindeks", "Terindeks"]]).map(([v, t], i) => `<label><input type="radio" name="jenisBadge" value="${v}"${i ? "" : " checked"}><img src="badge/${j.id}${v}.svg" width="260" height="80" alt="Contoh badge: ${t}"><span>${t}</span></label>`).join("")}</fieldset>
  <label>Kode HTML<textarea id="kodeBadge" rows="4" readonly spellcheck="false"></textarea></label>
  <p class="aksi"><button type="button" id="salinBadge">Salin kode</button></p>
  <p class="fakta">Di OJS, buat blok baru lewat plugin Custom Block Manager, tempel kode dalam mode HTML, lalu aktifkan bloknya di sidebar. Badge ini menunjukkan pengaruh sitasi, bukan akreditasi.</p></section>` : ""}
  ${adaEdisi(j) ? "" : `<h2>Artikel</h2>
  <form class="baris" id="cariArtikel"><label>Kata dalam judul atau abstrak<input type="search" name="q"></label>
  <label>Urutkan<select name="s"><option value="publication_date:desc">Terbaru</option><option value="cited_by_count:desc">Sitasi terbanyak</option></select></label><button>Cari artikel</button></form>
  <ol class="artikel" id="artikel" aria-live="polite"></ol>`}</div>`;
  if (j.terindeks) {
    const kode = document.getElementById("kodeBadge"), salin = document.getElementById("salinBadge");
    const tulis = () => {
      const v = document.querySelector("[name=jenisBadge]:checked").value;
      kode.value = `<a href="${ALAMAT}#/jurnal/${j.id}" target="_blank" rel="noopener"><img src="${ALAMAT}badge/${j.id}${v}.svg" width="260" height="80" alt="Profil jurnal ini di NusaLex, Indeks Jurnal Hukum Indonesia" style="max-width:100%;height:auto"></a>`;
      salin.textContent = "Salin kode";
    };
    document.querySelectorAll("[name=jenisBadge]").forEach(r => r.addEventListener("change", tulis));
    salin.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(kode.value); salin.textContent = "Kode tersalin"; }
      catch { kode.focus(); kode.select(); salin.textContent = "Tekan lama lalu salin"; }
    });
    document.getElementById("keBadge").addEventListener("click", () => document.getElementById("badge").scrollIntoView());
    tulis();
  }
  const f = document.getElementById("cariArtikel");
  if (f) {
    const jalan = () => artikel(j.id, f.q.value.trim(), f.s.value);
    f.addEventListener("submit", e => { e.preventDefault(); jalan(); });
    f.s.addEventListener("change", jalan);
    jalan();
  }
  muatLembaga(j);
  muatEdisi(j);
}

let urutan = 0;
async function ambilArtikel(param) {
  const r = await fetch(`https://api.openalex.org/works?${new URLSearchParams({ ...param, select: "id,doi,display_name,publication_year,authorships,cited_by_count,biblio,primary_location" })}`);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
const galatArtikel = e => e.message === "429" ? "Kuota harian OpenAlex untuk jaringan Anda sudah habis." : "Artikel tidak dapat dimuat dari OpenAlex.";
function barisArtikel(w) {
  const t = web(w.doi) || web(w.primary_location?.landing_page_url) || w.id;
  const nm = (w.authorships || []).map(a => a.author.display_name);
  const b = w.biblio || {};
  return `<li><a class="nama" href="${esc(t)}" rel="noopener">${esc(w.display_name || "Tanpa judul")}</a>
      <p class="fakta">${esc(nm.slice(0, 5).join(", ") + (nm.length > 5 ? ", dkk." : ""))}</p>
      <p class="fakta">${w.publication_year ?? ""}${b.volume ? `, vol. ${esc(b.volume)}` : ""}${b.issue ? ` no. ${esc(b.issue)}` : ""}, ${angka(w.cited_by_count)} sitasi</p></li>`;
}
async function artikel(id, q, urut) {
  const el = document.getElementById("artikel"), ini = ++urutan;
  el.innerHTML = "<li>Memuat artikel…</li>";
  try {
    const d = await ambilArtikel({ filter: `primary_location.source.id:${id}` + (q ? `,title_and_abstract.search:${q.replace(/[,|:!]/g, " ")}` : ""), sort: urut, per_page: 20 });
    if (ini !== urutan) return;
    el.innerHTML = d.results.map(w => {
      const t = web(w.doi) || web(w.primary_location?.landing_page_url) || w.id;
      const nm = (w.authorships || []).map(a => a.author.display_name);
      const b = w.biblio || {};
      return `<li><a class="nama" href="${esc(t)}" rel="noopener">${esc(w.display_name || "Tanpa judul")}</a>
      <p class="fakta">${esc(nm.slice(0, 5).join(", ") + (nm.length > 5 ? ", dkk." : ""))}</p>
      <p class="fakta">${w.publication_year ?? ""}${b.volume ? `, vol. ${esc(b.volume)}` : ""}${b.issue ? ` no. ${esc(b.issue)}` : ""}, ${angka(w.cited_by_count)} sitasi</p></li>`;
    }).join("") + (d.meta.count > 20 ? `<li>20 dari ${angka(d.meta.count)} artikel. <a href="https://openalex.org/works?filter=primary_location.source.id:${id}">Lihat semua di OpenAlex</a></li>` : "")
      || "<li>Tidak ada artikel yang cocok. Coba kata lain.</li>";
  } catch (e) {
    if (ini !== urutan) return;
    el.innerHTML = `<li>${galatArtikel(e)} <a href="https://openalex.org/works?filter=primary_location.source.id:${id}">Buka daftar artikel di OpenAlex</a></li>`;
  }
}

const pindah = (t, b) => t[3] !== b[6] ? ` <span class="tanda">(menjadi Lex ${LEX[t[3]]})</span>` : "";
// Pencarian di halaman penulis. Nomor urut tetap nomor aslinya, bukan nomor di antara hasil pencarian.
const kotakCari = (k, label, contoh) => `<label class="periode cariPapan">${label}<input type="search" id="cariPapan" value="${esc(pilih.q[k])}" placeholder="${contoh}" autocomplete="off"></label>`;
const pencocok = (k, teks) => {
  const kata = lipat(pilih.q[k]).split(/\s+/).filter(Boolean);
  return b => { const t = kata.length ? teks(b) : ""; return kata.every(x => t.includes(x)); };
};
const porsiDua = a => a.total ? a.atas.slice(0, 2).reduce((n, x) => n + x[1], 0) / a.total : 0;
const persen = (n, t) => { const x = t ? 100 * n / t : 0; return x > 0 && x < 1 ? "<1%" : `${Math.round(x)}%`; };
const tautJurnal = id => peta.has(id) ? `<a href="#/jurnal/${id}">${esc(peta.get(id).nama)}</a>` : "Jurnal lain";

// Kelompok penerbit jurnal atau afiliasi penulis. Diisi oleh scripts/jenis_penerbit.py.
const KELOMPOK = {
  ptn: ["PTN", "perguruan tinggi negeri, termasuk UIN, IAIN, dan perguruan tinggi kedinasan"],
  pts: ["PTS", "perguruan tinggi swasta"],
  negara: ["Lembaga negara", "kementerian, badan, dan lembaga negara"],
  nonpemerintah: ["Lembaga nonpemerintah", "lembaga riset, asosiasi, dan yayasan di luar pemerintah", "Nonpemerintah"],
  swasta: ["Penerbit swasta", "PT, CV, dan penerbit komersial"],
  belum: ["Belum dikelompokkan", "data yang tersedia belum cukup untuk menentukan jenisnya", "Belum jelas"]
};
const jenisDari = x => x?.jenis || "belum";

// Alasan identitas sebuah profil penulis perlu dicek; kosong bila tidak ada tanda.
const ragu = o => new Set(o.nama.toLowerCase().split(/\s+/)).size === 1 ? "Nama tunggal, profil bisa memuat lebih dari satu orang" : web(o.orcid) ? "" : "Tanpa ORCID, identitas belum pasti";

let rincianPenulis = null;
function halPenulis(id) {
  const o = papan?.orang?.[id];
  if (!o) { isi.innerHTML = `<h1>Penulis tidak ada di daftar ini</h1><p>Profil hanya tersedia untuk penulis yang masuk salah satu peringkat. <a href="#/penulis">Lihat peringkat penulis</a></p>`; return; }
  document.title = `${o.nama} | ${NAMA}`;
  isi.innerHTML = `<p>Memuat profil…</p>`;
  const nomor = urutan;
  rincianPenulis ??= fetch("data/penulis.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  rincianPenulis.then(semua => { if (nomor === urutan) gambarPenulis(id, o, semua[id]); })
    .catch(() => { rincianPenulis = null; if (nomor === urutan) isi.innerHTML = `<h1>${esc(o.nama)}</h1><p>Profil tidak dapat dimuat. Periksa koneksi, lalu muat ulang halaman.</p>`; });
}

function gambarPenulis(id, o, d) {
  const J = papan.jendela.join("–"), [n, nilai, lo, hi, top] = d.nilai, cukup = n >= papan.penulis_cfg.min_artikel;
  const [nk, total, sendiri, bersih] = d.semua;
  const t0 = d.tahun[0][0], t1 = d.tahun.at(-1)[0], per = new Map(d.tahun), maks = Math.max(...d.tahun.map(t => t[1]));
  const deret = Array.from({ length: Math.min(10, t1 - t0 + 1) }, (_, i) => t1 - Math.min(9, t1 - t0) + i);
  const koreksi = `${REPO}/issues/new?title=${encodeURIComponent(`Koreksi penulis: ${o.nama}`)}&body=${encodeURIComponent(`ID OpenAlex: ${id}\n\nYang perlu dikoreksi (misalnya artikel milik orang lain, profil ganda, afiliasi, atau permintaan agar tidak ditampilkan):\n\nBukti (tautan):\n`)}`;
  const urutan = papan.penulis.bagi.findIndex(b => b[0] === id) + 1;
  isi.innerHTML = `<p class="kembali"><a href="#/penulis">Kembali ke daftar penulis</a></p>
  <div class="profil warnaPenulis"><div class="muka"><div class="isiMuka"><h1>${esc(o.nama)}</h1>
  <p>${esc(lembaga(o.afiliasi) || "Afiliasi tidak tercatat")}</p>
  ${web(o.orcid) ? `<div class="cap"><a class="capOrcid" href="${esc(o.orcid)}" rel="noopener">ORCID ${esc(o.orcid.replace(/^https?:\/\/orcid\.org\//, ""))}</a></div>` : ""}</div>
  <a class="blokLex" href="#/metode/penulis" title="Lihat cara hitung">${cukup ? `<span class="hurufLex angkaBesar"><b>${kali(nilai)}</b></span><span class="artiBlok">sitasi berbagi${urutan ? `<b>peringkat ${urutan}</b>` : ""}</span>` : `<span class="artiBlok"><b>Belum dinilai</b> baru ${angka(n)} dari ${papan.penulis_cfg.min_artikel} artikel</span>`}</a></div>
  ${ragu(o) ? `<div class="catatan"><strong>Identitas perlu dicek</strong><p>${ragu(o)}. OpenAlex menggabungkan artikel ke profil secara otomatis.</p></div>` : ""}
  ${ubinPokok([
    [angka(nk), "Artikel", t0 === t1 ? t0 : `${t0}–${t1}`],
    [angka(bersih), "Sitasi", `tanpa ${angka(sendiri)} sitasi sendiri${total ? ` (${persen(sendiri, total)})` : ""}`],
    [angka(o.h), "Indeks h", "dari artikel di indeks ini"],
    [`${angka(top)}%`, "Di 10% teratas", `dari artikel ${J}`],
    [angka(d.pertama[0]), "Penulis pertama", `artikel, ${angka(d.pertama[1])} sitasi`],
    [kali(d.rata_penulis), "Penulis per artikel", `rata-rata, ${angka(d.sendirian)} ditulis sendiri`]])}
  <p class="fakta periodeNilai">Pada ${J}: ${angka(n)} artikel dan ${angka(d.jendela[3])} sitasi tanpa sitasi sendiri.${cukup ? ` Rentang sitasi berbaginya ${kali(lo)}–${kali(hi)}.` : ""} <a href="#/metode/penulis">Cara hitung</a></p>
  <p class="aksi"><a class="tombol" href="https://openalex.org/${id}" rel="noopener">Lihat di OpenAlex</a><a class="tombol" href="${esc(koreksi)}">Laporkan data keliru</a></p>
  <div class="jajar"><section><h2>Artikel per tahun</h2>
  <ol class="tahun">${deret.map(t => `<li${t < papan.jendela[0] || t > papan.jendela[1] ? ' class="luarJendela"' : ""}>${angka(per.get(t) || 0)}<i style="height:${Math.round(100 * (per.get(t) || 0) / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <p class="fakta ketTahun"><i></i>${J}, periode yang dinilai</p></section>
  <section><h2>Jurnal tempat menulis</h2>
  <ul class="ukur">${d.jurnal.map(([jr, k]) => `<li><span>${tautJurnal(jr)}</span><b>${angka(k)}</b><span class="rel"><i style="width:${100 * k / d.jurnal[0][1]}%"></i></span><span class="fakta">artikel</span></li>`).join("")}</ul></section></div>
  <h2>Artikel paling banyak disitasi</h2>
  <ol class="papan karya">${d.karya.map(([w, judul, t, jr, c, np]) => `<li><div><a class="nama" href="https://openalex.org/${w}" rel="noopener">${esc(judul)}</a><div class="fakta">${tautJurnal(jr)}, ${t}, ${np > 1 ? `${angka(np)} penulis` : "penulis tunggal"}</div></div><span class="skor"><b>${angka(c)}</b> sitasi</span></li>`).join("")}</ol>
  <p class="fakta">Hanya artikel di jurnal yang terindeks di sini yang dihitung. Buku, putusan, dan artikel di jurnal lain tidak termasuk. Angka ini tidak dirancang untuk menilai kinerja perorangan.</p></div>`;
}

function halDaftarPenulis(kel = "") {
  if (!papan) { isi.innerHTML = `<h1>Peringkat belum tersedia</h1><p>Perhitungannya belum selesai. <a href="#/">Kembali ke daftar jurnal</a></p>`; return; }
  const J = papan.jendela.join("–"), milik = b => jenisDari(papan.orang[b[0]]), masuk = b => !kel || milik(b) === kel;
  const pasang = () => {
    if (pilih.kel !== kel) { pilih.kel = kel; pilih.hal.penulis = 1; }
    document.title = `Penulis hukum${kel ? ` ${KELOMPOK[kel][0]}` : ""} | ${NAMA}`;
  };
  pasang();
  isi.innerHTML = `<h1>Pengaruh penulis hukum, tanpa sitasi sendiri</h1>
  <p><span id="uraian"></span> Angka ini bukan ukuran mutu. <a href="#/metode/penulis">Baca cara hitungnya</a></p>
  <div class="alat alatPenulis">${kotakCari("penulis", "Cari penulis", "Nama atau afiliasi")}<label class="periode">Jenis afiliasi<select id="kelompok"></select></label><label class="periode">Ukuran<select id="periode">${[["bagi", `Sitasi berbagi, ${J}`], ["baru", `Penulis baru sejak ${papan.jendela[0]}`], ["semua", "Total sitasi, semua tahun"], ["jendela", `Total sitasi, terbitan ${J}`]].map(([v, t]) => `<option value="${v}"${pilih.penulis === v ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>
  <p class="fakta" id="ringkas"></p>
  <div id="papan" class="awalDaftar" tabindex="-1"></div>${NAV}`;
  const gambar = () => {
    const el = document.getElementById("papan"), ukuran = pilih.penulis, seluruh = papan.penulis[ukuran];
    document.getElementById("uraian").textContent = {
      bagi: `Sitasi tiap artikel dibandingkan dengan rata-rata tahun terbitnya, lalu dibagi rata ke para penulisnya. Nilai 10 setara dengan sepuluh artikel tunggal yang sitasinya rata-rata. Minimal ${papan.penulis_cfg.min_artikel} artikel.`,
      baru: `Ukuran yang sama, khusus penulis yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya. Sebagian mungkin sudah lama menulis di tempat lain.`
    }[ukuran] || "Jumlah sitasi ke artikelnya di jurnal terindeks. Ukuran ini menguntungkan penulis yang sudah lama aktif, banyak menulis, atau sering menulis beramai-ramai.";
    const cocokCari = pencocok("penulis", b => { const o = papan.orang[b[0]]; return lipat(`${o.nama} ${o.afiliasi || ""} ${lembaga(o.afiliasi) || ""}`); });
    const ketemu = seluruh.filter(cocokCari), jumlah = {};
    ketemu.forEach(b => { const k = milik(b); jumlah[k] = (jumlah[k] || 0) + 1; });
    document.getElementById("kelompok").innerHTML = [["", ["Semua"]], ...Object.entries(KELOMPOK)].filter(([k]) => !k || jumlah[k] || k === kel)
      .map(([k, [t, , p]]) => `<option value="${k}"${k === kel ? " selected" : ""}>${p || t} (${angka(k ? jumlah[k] || 0 : ketemu.length)})</option>`).join("");
    document.getElementById("ringkas").textContent = `${kel ? `${KELOMPOK[kel][0]}: ${KELOMPOK[kel][1]}. ` : ""}Kelompok mengikuti afiliasi di profil OpenAlex. Yang tampil hanya mereka yang masuk ${angka(seluruh.length)} penulis teratas secara keseluruhan. Tanda "Tanpa ORCID" atau "Nama tunggal" berarti identitasnya belum pasti.`;
    const berbagi = ukuran === "bagi" || ukuran === "baru", kol = berbagi ? 2 : 4;
    let no = 0, lalu = null;
    const baris = seluruh.filter(masuk).map((b, i) => { if (b[kol] !== lalu) { no = i + 1; lalu = b[kol]; } return [no, b]; }).filter(([, b]) => cocokCari(b));
    const awal = halaman(baris.length, pilih.hal.penulis, n => { pilih.hal.penulis = n; gambar(); });
    if (!baris.length) { el.innerHTML = `<p>Tidak ada yang cocok di antara ${angka(seluruh.length)} penulis teratas. Coba nama lain, atau ubah jenis afiliasi dan ukurannya.</p>`; return; }
    const puncak = Math.max(...seluruh.map(b => b[kol]));
    el.innerHTML = `<ol class="papan berpita">${baris.slice(awal, awal + PER).map(([no, b]) => {
      const id = b[0], o = papan.orang[id];
      return `<li><span class="no${no <= 3 ? " puncak" : ""}">${no}</span><div><a class="nama" href="#/penulis/${id}">${esc(o.nama)}</a>
      <div class="fakta">${esc(lembaga(o.afiliasi) || "Afiliasi tidak tercatat")}</div>
      <span class="rel"><i style="width:${Math.max(.5, 100 * b[kol] / puncak)}%"></i></span>
      <div class="fakta">${berbagi ? `<b>${angka(b[1])}</b> artikel, <b>${angka(b[5])}%</b> di 10% teratas` : `<b>${angka(b[1])}</b> artikel, <b>${angka(b[2])}</b> sitasi (${b[2] ? Math.round(100 * b[3] / b[2]) : 0}% sendiri)`}</div>${ragu(o) ? `<div class="cap"><span class="capRagu" title="${ragu(o)}">${web(o.orcid) ? "Nama tunggal" : "Tanpa ORCID"}</span></div>` : ""}</div>
      <span class="skor">${berbagi ? `<b>${kali(b[2])}</b> ${kali(b[3])}–${kali(b[4])}` : `<b>${angka(b[4])}</b> sitasi`}</span></li>`;
    }).join("")}</ol>`;
  };
  document.getElementById("cariPapan").addEventListener("input", e => { pilih.q.penulis = e.target.value; pilih.hal.penulis = 1; gambar(); });
  document.getElementById("kelompok").addEventListener("change", e => {
    kel = e.target.value;
    history.replaceState(null, "", `#/penulis${kel ? `/${kel}` : ""}`); // tautan tetap bisa dibagikan
    pasang();
    gambar();
  });
  document.getElementById("periode").addEventListener("change", e => { pilih.penulis = e.target.value; pilih.hal.penulis = 1; gambar(); });
  gambar();
}

// Ringkasan tiap penerbit, dihitung sekali dari jurnal terindeksnya.
let daftarPenerbit = null;
function semuaPenerbit() {
  if (daftarPenerbit) return daftarPenerbit;
  const m = new Map(Object.entries(data.penerbit || {}).map(([k, nama]) => [k, { k, nama, jurnal: [] }]));
  data.jurnal.forEach(j => m.get(j.pn)?.jurnal.push(j));
  for (const x of m.values()) {
    const v = x.jurnal.map(j => papan?._nilai.get(j.id)).filter(Boolean), n = v.reduce((a, b) => a + b[1], 0);
    x.dinilai = v.length;
    x.lex = [1, 2, 3, 4].map(t => v.filter(b => b[6] === t).length);
    x.nilai = n ? v.reduce((a, b) => a + b[1] * b[2], 0) / n : null;
    x.artikel = x.jurnal.reduce((a, j) => a + j.n, 0);
    x.sitasi = x.jurnal.reduce((a, j) => a + sitasiBersih(j), 0);
    x.scopus = x.jurnal.filter(j => UJI.scopus(j, "ya")).length;
    x.doaj = x.jurnal.filter(j => j.doaj).length;
    x.sinta = [1, 2, 3, 4, 5, 6].map(t => x.jurnal.filter(j => j.akreditasi?.[0] === t).length);
    const jenis = {}; x.jurnal.forEach(j => { jenis[jenisDari(j)] = (jenis[jenisDari(j)] || 0) + 1; });
    x.jenis = Object.entries(jenis).sort((a, b) => (a[0] === "belum") - (b[0] === "belum") || b[1] - a[1])[0]?.[0] || "belum";
    x.afil = porsiSendiri(x.jurnal.reduce((a, j) => (afil?.jurnal[j.id] || [0, 0, 0]).map((y, i) => y + a[i]), [0, 0, 0]));
    x.cari = lipat(`${x.nama} ${x.jurnal.map(j => j.penerbit).join(" ")}`);
  }
  return daftarPenerbit = m;
}
const URUT_PENERBIT = {
  jurnal: ["Jurnal terbanyak", (a, b) => b.jurnal.length - a.jurnal.length || b.sitasi - a.sitasi],
  nilai: ["Nilai gabungan tertinggi", (a, b) => (b.nilai ?? -1) - (a.nilai ?? -1) || b.jurnal.length - a.jurnal.length],
  lex: ["Lex A dan B terbanyak", (a, b) => b.lex[0] + b.lex[1] - a.lex[0] - a.lex[1] || b.lex[0] - a.lex[0] || b.sitasi - a.sitasi],
  scopus: ["Jurnal Scopus terbanyak", (a, b) => b.scopus - a.scopus || b.sitasi - a.sitasi],
  sitasi: ["Sitasi terbanyak", (a, b) => b.sitasi - a.sitasi],
  nama: ["Nama", (a, b) => a.nama.localeCompare(b.nama, "id")]
};
const saringPenerbit = { q: "", jenis: "", urut: "jurnal", hal: 1 };
const belumLex = x => x.jurnal.length - x.dinilai;

function halDaftarPenerbit() {
  document.title = `Penerbit jurnal hukum | ${NAMA}`;
  const semua = [...semuaPenerbit().values()], f = saringPenerbit;
  isi.innerHTML = `<h1>${angka(semua.length)} penerbit jurnal hukum</h1>
  <p>Setiap penerbit beserta jurnal hukumnya yang terindeks di NusaLex. <a href="#/metode/penerbit">Cara jurnal disatukan per penerbit</a></p>
  <form class="alat" id="alatPenerbit">
    <label class="cari">Cari penerbit<input type="search" name="q" value="${esc(f.q)}" placeholder="Nama kampus atau lembaga" autocomplete="off"></label>
    <label>Jenis penerbit<select name="jenis"></select></label>
    <label class="urutkan">Urutkan<select name="urut">${Object.entries(URUT_PENERBIT).map(([k, [t]]) => `<option value="${k}"${f.urut === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  </form>
  <div class="hitung awalDaftar" tabindex="-1"><p id="jumlah" aria-live="polite"></p><p class="fakta kunciLex"><span class="lexA">A</span> <span class="lexB">B</span> <span class="lexC">C</span> <span class="lexD">D</span> kelas Lex, <span class="lexBelum">?</span> belum dinilai</p></div>
  <ul class="daftar penerbit" id="daftar"></ul>${NAV}`;
  const form = document.getElementById("alatPenerbit");
  const gambar = () => {
    const kata = lipat(f.q).split(/\s+/).filter(Boolean), ketemu = semua.filter(x => kata.every(k => x.cari.includes(k)));
    form.jenis.innerHTML = [["", ["Semua"]], ...Object.entries(KELOMPOK)].map(([k, [t, , p]]) => `<option value="${k}"${f.jenis === k ? " selected" : ""}>${p || t} (${angka(ketemu.filter(x => !k || x.jenis === k).length)})</option>`).join("");
    const h = ketemu.filter(x => !f.jenis || x.jenis === f.jenis).sort(URUT_PENERBIT[f.urut][1]);
    document.getElementById("jumlah").textContent = `${angka(h.length)} penerbit`;
    const awal = halaman(h.length, f.hal, n => { f.hal = n; gambar(); });
    document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(x => `<li><div class="blokBaris lembaga"><b>${angka(x.jurnal.length)}</b><span>jurnal</span></div><div>
      <a class="nama" href="#/penerbit/${x.k}">${esc(x.nama)}</a>
      <div class="fakta">${[KELOMPOK[x.jenis][0], `<b>${angka(x.artikel)}</b> artikel`, `<b>${angka(x.sitasi)}</b> sitasi`].join(", ")}</div>
      <div class="cap">${x.scopus ? `<span class="capScopus">${angka(x.scopus)} Scopus</span>` : ""}${x.doaj ? `<span class="capDoaj">${angka(x.doaj)} DOAJ</span>` : ""}</div></div>
      <div class="kananPenerbit">${susunanLex(x.lex, belumLex(x))}<span class="fakta">${x.nilai === null ? "Belum ada jurnal yang dinilai" : `Nilai gabungan <b>${kali(x.nilai)}×</b>`}</span></div></li>`).join("") || `<li><p>Tidak ada penerbit yang cocok. Ubah kata kunci atau jenisnya.</p></li>`;
  };
  form.addEventListener("submit", e => { e.preventDefault(); document.activeElement.blur(); });
  form.addEventListener("input", e => { f[e.target.name] = e.target.value; f.hal = 1; gambar(); });
  gambar();
}

function halPenerbit(k) {
  const x = semuaPenerbit().get(k);
  if (!x) { isi.innerHTML = `<h1>Penerbit tidak ditemukan</h1><p>Penerbit ini tidak ada dalam indeks saat ini, atau namanya sudah berubah. <a href="#/penerbit">Lihat semua penerbit</a></p>`; return; }
  document.title = `${x.nama} | ${NAMA}`;
  const nilai = j => papan?._nilai.get(j.id)?.[2] ?? -1;
  const penulis = papan ? papan.penulis.bagi.map((b, i) => [i + 1, b]).filter(([, b]) => { const a = lembaga(papan.orang[b[0]].afiliasi); return a && a === x.nama; }).slice(0, 10) : [];
  const sinta = x.sinta.map((n, i) => n && `SINTA ${i + 1}: ${angka(n)}`).filter(Boolean).join(", "), tanpaSinta = x.jurnal.length - x.sinta.reduce((a, b) => a + b, 0);
  isi.innerHTML = `<p class="kembali"><a href="#/penerbit">Kembali ke daftar penerbit</a></p>
  <div class="profil warnaPenerbit"><div class="muka"><div class="isiMuka"><h1>${esc(x.nama)}</h1>
  <p>${KELOMPOK[x.jenis][0]}</p></div>
  <div class="blokLex"><span class="hurufLex"><b>${angka(x.jurnal.length)}</b></span><span class="artiBlok">jurnal hukum terindeks</span></div></div>
  ${ubinPokok([
    x.nilai === null ? null : [`${kali(x.nilai)}×`, "Nilai gabungan", `<a href="#/metode/penerbit">dari ${angka(x.dinilai)} jurnal dinilai</a>`],
    [angka(x.artikel), "Artikel", data.jendela.join("–")],
    [angka(x.sitasi), "Sitasi", "semua tahun, tanpa sitasi sendiri"],
    [angka(x.scopus), "Di Scopus", "jurnal"], [angka(x.doaj), "Di DOAJ", "jurnal"],
    x.afil === null ? null : [persen(x.afil, 1), "Penulis internal", `<a href="#/metode/sendiri">dari lembaga ini</a>`]])}
  ${x.jurnal.length < 2 ? "" : `<div class="jajar"><section><h2>Kelas Lex</h2>${susunanLex(x.lex, belumLex(x))}<p class="fakta">${[...x.lex.map((n, i) => n && `${angka(n)} jurnal Lex ${LEX[i + 1]}`), belumLex(x) && `${angka(belumLex(x))} belum dinilai`].filter(Boolean).join(", ")}. Penerbit sendiri tidak diberi kelas.</p></section>
  <section><h2>SINTA</h2><div class="susunan sinta">${[...x.sinta.map((n, i) => [`S${i + 1}`, n, i + 1]), ["Tidak tercatat", tanpaSinta, 0]].filter(y => y[1]).map(([t, n, i]) => `<span class="s${i}" style="flex-grow:${n}" title="${i ? `SINTA ${i}` : t}: ${angka(n)}"><b>${i ? t : "?"}</b> ${angka(n)}</span>`).join("")}</div><p class="fakta">${[sinta, tanpaSinta && `tidak tercatat: ${angka(tanpaSinta)}`].filter(Boolean).join(", ")}</p></section></div>`}
  <h2>Jurnal</h2>
  ${judulKolom()}
  <ul class="daftar${papan?.asal ? " tiga" : ""}">${[...x.jurnal].sort((a, b) => nilai(b) - nilai(a) || b.n - a.n).map(barisJurnal).join("")}</ul>
  ${penulis.length ? `<h2>Penulis di 200 teratas</h2>
  <p class="redup">Penulis yang afiliasinya tercatat di lembaga ini, menurut <a href="#/penulis">peringkat penulis</a>. Artikelnya bisa terbit di jurnal mana pun yang terindeks.</p>
  <ul class="papan berpita">${penulis.map(([no, b]) => `<li><span class="no">${no}</span><div><a class="nama" href="#/penulis/${b[0]}">${esc(papan.orang[b[0]].nama)}</a><span class="rel"><i style="width:${100 * b[2] / penulis[0][1][2]}%"></i></span></div><span class="skor"><b>${kali(b[2])}</b> sitasi berbagi</span></li>`).join("")}</ul>` : ""}</div>`;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
function halMetode() {
  document.title = `Metode | ${NAMA}`;
  const a = data.ambang, p = x => `${Math.round(x * 100)}%`;
  const kurasi = data.jurnal.filter(j => j.terindeks && j.kurasi?.keputusan === "inti").sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const J = data.jendela.join("–");
  const bagian = [["masuk", "Cara jurnal masuk indeks"], ["periode", "Periode tiap angka"], ["metadata", "Kelengkapan metadata"], ...(papan ? [["lex", "Nilai dan kelas Lex"], ...(papan.nilai_cabang && a.cabang ? [["cabang", "Nilai sesama cabang hukum"]] : []), ["asal", "Asal sitasi"], ["penulis", "Peringkat penulis"]] : []),
    ["sinta", "Peringkat SINTA"], ["scopus", "Scopus dan keanggotaan APJHI"], ["volume", "Volume terbit"], ...(afil ? [["sendiri", "Penulis dari penerbit sendiri"]] : []), ...(afil?.negara ? [...(afil.edisi ? [["edisi", "Keberagaman penulis per edisi"]] : []), ...(afil.lembaga ? [["afiliasi", "Afiliasi penulis"]] : []), ["negara", "Asal negara penulis"]] : []), ["penerbit", "Halaman penerbit"], ["kelompok", "Jenis penerbit"], ["batas", "Keterbatasan data"], ["badge", "Badge untuk situs jurnal"], ["koreksi", "Koreksi dan pembaruan"]];
  const h2 = k => `<h2 id="metode-${k}">${bagian.find(b => b[0] === k)[1]}</h2>`;
  isi.innerHTML = `<h1>Metode</h1>
  <p>NusaLex mengukur pengaruh sitasi dan kelengkapan metadata jurnal hukum Indonesia dari data terbuka OpenAlex. Hasilnya bukan akreditasi dan bukan penilaian mutu.</p>
  <nav class="daftarIsi" aria-label="Isi halaman"><ul>${bagian.map(([k, t]) => `<li><a href="#/metode/${k}">${t}</a></li>`).join("")}</ul></nav>
  ${h2("masuk")}
  <p>Setiap bulan, indeks memeriksa ${angka(data.jumlah_kandidat)} jurnal Indonesia di OpenAlex yang memuat topik hukum dan memiliki sedikitnya ${a.min_karya} karya. Jurnal yang negaranya keliru atau kosong di OpenAlex ikut diperiksa bila terakreditasi SINTA atau namanya memuat kata "hukum", kecuali yang tercatat di Malaysia, Brunei, atau Singapura.</p>
  <h3>Apakah ini jurnal hukum?</h3>
  <p>OpenAlex memberi topik pada setiap artikel. Porsi topik hukum dihitung dari 25 topik terbanyak pada jurnal itu. Yang dihitung sebagai hukum adalah semua topik di bidang Law, ditambah ${Object.keys(a.topik_hukum_tambahan).length} topik yang ditaruh OpenAlex di bidang lain: perbandingan hukum tata negara, hukum internasional dan HAM, serta hukum ketenagakerjaan internasional.</p>
  <ul><li>Jurnal hukum: porsi hukum minimal ${p(a.porsi_inti)}, atau ${p(a.porsi_inti_dengan_nama)} bila namanya menyebut hukum atau istilahnya, seperti law, syariah, konstitusi, dan kenotariatan.</li>
  <li>Hukum bukan bidang utama: porsi minimal ${p(a.porsi_terkait)}, atau ${p(a.porsi_terkait_dengan_nama)} bila namanya menyebut hukum atau istilahnya. Jurnal ini masuk daftar Perlu ditinjau.</li>
  <li>Prosiding tidak dimasukkan.</li></ul>
  <p>OpenAlex menempatkan sebagian hukum Islam di luar bidang hukum. Karena itu, topik perkawinan, muamalah, dan studi Islam ikut dihitung bila nama jurnal jelas menyebut hukum Islam.</p>
  ${kurasi.length ? `<p>${angka(kurasi.length)} jurnal dimasukkan lewat kurasi manual meskipun porsi topik hukumnya di bawah ambang: ${kurasi.map(j => tautJurnal(j.id)).join(", ")}. Alasannya tercantum di profil masing-masing.</p>` : ""}
  <h3>Syarat dasar</h3>
  <ul><li>Memiliki ISSN yang tercatat.</li><li>Ada karya tercatat pada tahun ini atau tahun lalu.${a.bulan_tenggang ? ` Pada Januari sampai ${BULAN[a.bulan_tenggang - 1]}, karya dari dua tahun lalu masih diterima, karena OpenAlex sering terlambat mencatat terbitan baru.` : ""}</li>
  <li>Sedikitnya ${a.min_artikel_jendela} artikel pada ${data.jendela.join("–")}.</li><li>Tidak ditandai OpenAlex sebagai dugaan jurnal bajakan.</li></ul>
  <h3>Yang tidak dinilai</h3>
  <p>Indeks ini tidak memeriksa mutu telaah sejawat, etika penerbitan, atau kelayakan dewan editor. Tidak ada skor gabungan mutu.</p>
  ${h2("periode")}
  <p>Tidak semua angka memakai rentang tahun yang sama:</p>
  <dl class="isian">
    <dt>${J}</dt><dd>Nilai dan kelas Lex, nilai sesama cabang, porsi di 10% teratas, asal sitasi, kelengkapan metadata, penulis internal, afiliasi dan negara penulis, serta sitasi berbagi. Ini lima tahun penuh terakhir saat data dihitung, dan bergeser setahun pada pembaruan Januari.</dd>
    ${afil?.edisi ? `<dt>Tiga tahun per jurnal</dt><dd>Edisi di profil jurnal, dihitung mundur dari tahun terbit terakhir jurnal itu, termasuk tahun berjalan.</dd>` : ""}
    <dt>${tahunVolume()[0]}–${tahunVolume()[2]}</dt><dd>Tanda volume melonjak dan lebih dari ${VOLUME.ratus} per tahun.</dd>
    <dt>Semua tahun</dt><dd>Jumlah sitasi, karya tercatat, dan indeks h.</dd>
    <dt>Tanggal tertentu</dt><dd>SINTA, Scopus, dan keanggotaan APJHI, sesuai keterangan di bagiannya.</dd></dl>
  ${h2("metadata")}
  <p>Enam batang di daftar menunjukkan berapa persen artikel terbitan ${J} yang metadatanya tercatat di OpenAlex:</p>
  <ul>${INDIKATOR.map(([, n, d]) => `<li>${n}: ${d.charAt(0).toLowerCase()}${d.slice(1)}</li>`).join("")}</ul>
  <p>Kelengkapan metadata tidak memengaruhi nilai atau kelas Lex.</p>
  ${papan ? `${h2("lex")}
  <p>Ukuran utama jurnal adalah sitasi per artikel. Sitasi dari jurnal yang sama tidak dihitung.</p>
  <ul><li>Yang dihitung adalah artikel terbitan ${papan.jendela.join("–")}, dengan semua sitasi yang diterimanya sampai tanggal pembaruan data.</li>
  <li>Sitasi tiap artikel dibagi rata-rata sitasi artikel di seluruh jurnal terindeks yang terbit pada tahun yang sama. Nilai jurnal adalah rata-rata dari hasil itu.</li>
  <li>Porsi artikel yang masuk 10% tersitasi teratas ditampilkan agar satu artikel populer tidak menyesatkan pembaca.</li>
  <li>Rentang 95% dihitung dengan mengambil ulang sampel artikel ${angka(papan.pengaruh_cfg.bootstrap)} kali (bootstrap).</li>
  <li>Jurnal dibagi ke dalam empat kelas menurut rentang itu, bukan menurut nomor urut:
    <ul class="kelas">${[1, 2, 3, 4].map(t => `<li>${lencana(t)} ${TINGKAT[t][0]}. ${TINGKAT[t][1]}</li>`).join("")}</ul></li>
  <li>Kelas Lex adalah istilah indeks ini untuk pengaruh sitasi. Kelas ini bukan akreditasi pemerintah dan tidak setara dengan peringkat SINTA atau kuartil Scopus.</li>
  <li>Jurnal dalam kelas yang sama sebaiknya tidak dianggap berbeda hanya karena selisih angka yang kecil.</li>
  <li>Kelas ditentukan dari angka sebelum dibulatkan. Karena itu rentang yang tampil sebagai 1,0 atau 2,0 bisa sedikit di atas atau di bawah batas kelasnya.</li>
  <li>Jurnal dengan kurang dari ${papan.pengaruh_cfg.min_artikel} artikel pada ${papan.jendela.join("–")} masuk "Belum dinilai". Itu bukan tanda mutu rendah.</li>
  <li>Jumlah sitasi di daftar jurnal mencakup semua tahun terbit, tanpa sitasi sendiri. Angka itu tidak dipakai untuk menentukan kelas.</li>
  <li>Indeks h di profil jurnal diambil langsung dari OpenAlex, sehingga sitasi sendiri masih terhitung di dalamnya.</li>
  <li>Penulis yang menyitasi karyanya sendiri di jurnal lain tetap dihitung untuk jurnal. Sitasi seperti itu hanya dikeluarkan dari peringkat penulis.</li>
  <li>Kebiasaan menyitasi berbeda antarcabang hukum. ${papan.cabang ? `Artikel terbitan ${papan.jendela.join("–")} di jurnal hukum Islam rata-rata disitasi ${kali(papan.cabang[0])} kali, sedangkan di jurnal hukum lain ${kali(papan.cabang[1])} kali. ` : ""}Kelas Lex tidak mengoreksi perbedaan ini, sehingga cabang yang lebih banyak disitasi cenderung lebih tinggi.${papan.nilai_cabang && a.cabang ? ` Pembandingnya tersedia di <a href="#/metode/cabang">nilai sesama cabang</a>.` : ""}</li>
  <li>Sitasi dalam putusan, peraturan, buku, dan artikel tanpa daftar referensi di OpenAlex tidak terlihat.</li></ul>
  <p>Rancangan ini merujuk pada <a href="https://arxiv.org/abs/2502.18427">Thelwall dan Jiang (2025)</a> tentang kelayakan OpenAlex untuk analisis sitasi, serta <a href="https://econpapers.repec.org/paper/ucaucaiel/12.htm">Eisenberg dan Wells (2014)</a> tentang pengelompokan jurnal hukum.</p>
  ${papan.nilai_cabang && a.cabang ? `${h2("cabang")}
  <p>Profil jurnal juga memuat nilai yang hanya dibandingkan dengan jurnal secabang: hukum Islam, atau hukum selain hukum Islam.</p>
  <ul><li>Rumusnya sama dengan nilai utama. Yang berbeda hanya pembandingnya, yaitu rata-rata sitasi artikel di cabang yang sama.</li>
  <li>Nilai ini keterangan tambahan. Kelas Lex, badge, dan urutan daftar tetap memakai nilai terhadap semua jurnal hukum.</li>
  <li>Cabang ditentukan dari porsi artikel terbitan ${J} yang topik utamanya studi Islam di OpenAlex. Jurnal masuk hukum Islam bila porsinya minimal ${p(a.cabang.porsi)}, atau ${p(a.cabang.porsi_bernama)} bila namanya menyebut Islam atau syariah.</li>
  <li>${angka(data.jurnal.filter(j => j.cabang === "islam").length)} jurnal terindeks masuk hukum Islam dan ${angka(data.jurnal.filter(j => j.cabang === "umum").length)} lainnya. Sebagian kecil ditetapkan manual karena OpenAlex membaca artikel hukum pidana Islam sebagai hukum pidana umum.</li>
  <li>Kelas Lex tidak dikoreksi menurut cabang karena batas cabangnya tidak tegas, dan sitasi dari bidang lain juga bentuk pengaruh.</li></ul>` : ""}
  ${papan.asal ? `${h2("asal")}
  <p><a href="#/asal">Lihat jurnal menurut porsi dua penyitasi terbesarnya</a></p>
  <p>Porsi yang tinggi bukan bukti pelanggaran. Sebabnya bisa wajar, misalnya bidang yang sempit, penerbit yang sama, atau edisi khusus.</p>
  <ul><li>Porsi ini tidak mengubah nilai atau kelas Lex.</li>
  <li>Dua angka ditampilkan: porsi sitasi dari dua jurnal penyitasi terbesar, dan porsi dari jurnal lain milik penerbit yang sama. Satu jurnal bisa termasuk keduanya, jadi angkanya jangan dijumlahkan.</li>
  <li>Di ponsel, angkanya hanya muncul di daftar bila mencapai ${p(BATAS_DUA)} dari dua jurnal atau ${p(BATAS_SAMA)} dari penerbit yang sama. Di profil jurnal, lima penyitasi terbesarnya selalu ditampilkan.</li>
  <li>Porsi dihitung terhadap seluruh sitasi jurnal di OpenAlex, tanpa sitasi sendiri. Di daftar, porsi hanya ditampilkan bila sitasinya minimal ${MIN_ASAL}.</li>
  <li>Hanya penyitasi yang ada di indeks ini yang dapat disebut namanya, yaitu sekitar ${persen(Object.values(papan.asal).reduce((n, a) => n + a.indeks, 0), Object.values(papan.asal).reduce((n, a) => n + a.total, 0))} dari seluruh sitasi. Konsentrasi dari jurnal di luar indeks tidak terlihat.</li>
  <li>Profil jurnal juga memuat dua uji: nilai tanpa dua penyitasi terbesar, dan nilai tanpa penerbit yang sama. Pada tiap uji, sitasi itu dikeluarkan dari semua jurnal, lalu rata-rata pembandingnya dihitung ulang. Karena itu nilai sebuah jurnal bisa sedikit naik.</li>
  <li>Tanpa penerbit yang sama, ${angka(papan.pengaruh.filter(b => papan.asal[b[0]]?.tanpaP[3] !== b[6]).length)} dari ${angka(papan.pengaruh.length)} jurnal berpindah kelas. Kelas utama tidak memakai uji ini, karena penerbit dengan banyak jurnal hukum lebih mudah terkena daripada yang hanya punya satu.</li>
  <li>Penerbit yang sama ditentukan dengan aturan yang sama seperti di <a href="#/metode/penerbit">halaman penerbit</a>, sehingga bisa keliru bila datanya salah.</li></ul>` : ""}
  ${h2("penulis")}
  <ul>
  <li>Hanya artikel di jurnal terindeks yang dihitung.</li>
  <li>Sitasi berbagi: sitasi tiap artikel tanpa sitasi sendiri, dibagi rata-rata sitasi artikel hukum yang terbit pada tahun yang sama, lalu dibagi jumlah penulisnya. Nilai penulis adalah jumlah dari semua artikelnya pada ${papan.jendela.join("–")}, minimal ${papan.penulis_cfg?.min_artikel ?? 5} artikel.</li>
  <li>Sitasi dianggap sitasi sendiri bila karya yang menyitasi ditulis oleh siapa pun dari penulis artikel itu, termasuk rekan penulisnya.</li>
  <li>Sitasi sendiri hanya diperiksa untuk artikel para penulis yang bersaing di daftar teratas. Karena itu rata-rata pembandingnya, dan porsi artikel di 10% teratas pada daftar penulis, masih memuat sitasi sendiri.</li>
  <li>Rentang 95% menunjukkan seberapa bergantung nilai itu pada segelintir artikel. Rentang yang lebar berarti nilainya mudah berubah.</li>
  <li>Total sitasi tersedia sebagai pilihan kedua. Ukuran itu tidak dibagi menurut tahun atau jumlah penulis, sehingga menguntungkan yang sudah lama aktif atau banyak menulis bersama.</li>
  <li>Daftarnya memuat ${angka(papan.penulis.bagi.length)} penulis teratas untuk tiap ukuran, dan ${angka(papan.penulis.baru.length)} untuk penulis baru. Memilih jenis afiliasi hanya menyaring daftar itu.</li>
  <li>Indeks h di profil dihitung dari artikel di jurnal terindeks saja, tanpa sitasi sendiri. Angkanya bisa lebih rendah daripada di Google Scholar atau Scopus.</li>
  <li>Profil tanpa ORCID atau bernama tunggal diberi tanda karena identitasnya belum pasti.</li>
  <li>Penulis baru adalah mereka yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya. Sebagian mungkin sudah lama menulis di tempat lain.</li>
  <li>Penulis tidak diberi kelas Lex. Jumlah artikel satu orang terlalu sedikit, dan identitas penulis di OpenAlex belum selalu tepat.</li>
  <li>OpenAlex mengenali penulis secara otomatis. Dua orang bernama sama bisa tergabung, dan satu orang bisa terpecah menjadi beberapa profil.</li>
  <li>Peringkat ini tidak dirancang untuk menilai kinerja dosen, kenaikan jabatan, atau mutu artikel. Penulis dapat meminta koreksi dari halaman profilnya.</li></ul>
  <p>Rancangan ini merujuk pada <a href="https://doi.org/10.48550/arXiv.1501.04431">Waltman dan van Eck (2015)</a> tentang pembagian sitasi ke para penulis, <a href="https://doi.org/10.1371/journal.pbio.3000384">Ioannidis dkk. (2019)</a> tentang sitasi sendiri dan ukuran berdampingan, serta <a href="https://doi.org/10.1038/520429a">Manifesto Leiden (2015)</a> tentang batas pemakaian metrik.</p>` : ""}
  ${h2("sinta")}
  <p>SINTA adalah akreditasi jurnal nasional dari pemerintah. Peringkatnya ditampilkan sebagai keterangan dan tidak memengaruhi nilai atau kelas Lex.</p>
  <ul><li>Sumber utamanya daftar SINTA di <a href="https://openalex.org/source-lists/sinta-s1">OpenAlex</a>${data.versi_sinta ? `, edisi ${tgl(data.versi_sinta)}` : ""}. Daftar itu hanya memuat jurnal yang masa akreditasinya mencakup tahun edisinya.</li>
  <li>Jurnal terindeks yang kosong di daftar itu diperiksa di situs SINTA pada 1 Januari 2027 dengan mencocokkan ISSN. Bila peringkatnya masih tampil di sana tetapi masanya sudah lewat, tahun akhirnya dicantumkan, misalnya "SINTA 1, s.d. 2025".</li>
  <li>Masa yang sudah lewat tidak selalu berarti peringkatnya dicabut. Jurnal bisa sedang menunggu hasil akreditasi ulang.</li>
  <li>"Tidak tercatat" berarti kami tidak menemukan peringkatnya, bukan berarti jurnal itu tidak terakreditasi. ISSN yang berbeda di OpenAlex dan SINTA bisa menjadi sebabnya.</li>
  <li>Untuk keperluan resmi, periksa <a href="https://sinta.kemdiktisaintek.go.id/journals">situs SINTA</a>.</li></ul>
  ${h2("scopus")}
  <ul><li>Status Scopus dicocokkan menurut ISSN dengan Scopus Source List edisi November 2026. Jurnal yang baru diterima dan belum tayang diberi tanda "Diterima Scopus".</li>
  <li>Kuartil adalah kuartil terbaik SJR 2025 dari SCImago. Jurnal yang baru masuk Scopus belum memilikinya.</li>
  <li>Jurnal yang ISSN-nya berbeda di OpenAlex dan Scopus bisa terlewat.</li>
  <li>Data ini diperbarui manual saat daftar Scopus yang baru tersedia, bukan tiap bulan.</li>
  <li>Tanda anggota berarti jurnal tercatat di data APJHI per Desember 2026, bukan keterangan masa berlaku keanggotaannya.</li>
  <li>Scopus dan keanggotaan APJHI tidak dipakai dalam perhitungan nilai atau kelas Lex.${kurasi.length ? ` Status Scopus menjadi alasan kurasi bagi ${angka(kurasi.filter(j => j.scopus).length)} dari ${angka(kurasi.length)} jurnal yang disebut di bagian pertama.` : ""}</li></ul>
  ${h2("volume")}
  <p>Jumlah karya per tahun diperiksa untuk ${tahunVolume()[0]}–${tahunVolume()[2]}. Tahun terakhir bisa belum lengkap di OpenAlex, jadi dua tahun sebelumnya ikut dilihat.</p>
  <ul><li>Volume melonjak: jumlahnya minimal ${VOLUME.kali} kali nilai tengah tiga tahun sebelumnya dan bertambah minimal ${VOLUME.tambah} karya.</li>
  <li>Jurnal hanya diuji bila tiap tahun pembandingnya memuat minimal ${VOLUME.dasar} karya. Jurnal yang langsung terbit banyak sejak awal karena itu tidak ditandai melonjak.</li>
  <li>Lebih dari ${VOLUME.ratus} per tahun: melewati ${VOLUME.ratus} karya sedikitnya pada satu dari tiga tahun itu.</li>
  <li>Keduanya bukan bukti pelanggaran dan tidak mengubah nilai atau kelas Lex. Sebabnya bisa wajar, misalnya frekuensi terbit bertambah, atau hanya karena tahun-tahun sebelumnya belum tercatat lengkap di OpenAlex.</li>
  <li>OpenAlex bisa mencatat satu artikel lebih dari sekali atau ikut menghitung karya selain artikel, sehingga angkanya bisa berbeda dari situs jurnal.</li></ul>
  ${afil ? `${h2("sendiri")}
  <p>Porsi penulis yang afiliasinya sama dengan lembaga penerbit jurnal, untuk artikel terbitan ${afil.jendela.join("–")}.</p>
  <ul><li>Penulis dihitung per artikel. Orang yang menulis tiga artikel dihitung tiga kali.</li>
  <li>Pembaginya hanya penulis yang afiliasinya tercatat di OpenAlex. Porsi ditampilkan bila jumlahnya minimal ${MIN_AFIL} dan mencakup sedikitnya ${p(BATAS_AFIL)} dari semua penulis jurnal itu.</li>
  <li>Hanya jurnal PTN, PTS, dan lembaga negara yang dihitung. Asosiasi, yayasan, dan perusahaan penerbit umumnya bukan tempat penulis berafiliasi.</li>
  <li>Penulis dari fakultas mana pun di kampus penerbit dihitung sebagai penulis dari penerbit sendiri. Mahasiswa dan dosen tidak dibedakan.</li>
  <li>Porsi yang tinggi bukan bukti pelanggaran dan tidak mengubah nilai atau kelas Lex. Angka ini menunjukkan seberapa terbuka jurnal bagi penulis dari luar.</li>
  <li>Lembaga dikenali otomatis dari nama dan domainnya. Kampus yang berganti nama atau afiliasi yang keliru di OpenAlex bisa membuat angkanya meleset.</li></ul>` : ""}
  ${afil?.edisi ? `${h2("edisi")}
  <p>Profil jurnal mengelompokkan artikel menurut volume dan nomor, untuk tiga tahun terakhir saat jurnal itu terbit. Jurnal yang terakhir terbit pada 2025, misalnya, menampilkan edisi 2023–2025. Tiap edisi memuat:</p>
  <ul><li>Penulis internal: persentase penulis yang berafiliasi di lembaga penerbit, dari penulis yang afiliasinya tercatat. Kosong untuk asosiasi, yayasan, dan penerbit swasta.</li>
  <li>Lembaga luar penerbit: jumlah lembaga berbeda di luar penerbit, bukan jumlah penulis. Lembaga luar negeri ikut dihitung.</li>
  <li>Dari provinsi lain: lembaga di Indonesia yang provinsinya berbeda dari penerbit. Provinsi diambil dari lokasi lembaga di OpenAlex, dengan koreksi untuk Banten dan provinsi pemekaran. Untuk asosiasi, yayasan, dan penerbit swasta, provinsinya diambil dari alamat di situs jurnal atau di Garuda. Lembaga negara tingkat pusat dianggap berada di DKI Jakarta kecuali alamatnya tercatat lain.</li>
  <li>Provinsi: jumlah provinsi asal penulis, termasuk provinsi penerbit.</li>
  <li>Negara: jumlah negara asal penulis, termasuk Indonesia. Negara lain dipisah menjadi Asia Tenggara dan kawasan lain.</li>
  <li>Lembaga yang tidak dikenali OpenAlex tidak ikut dihitung, sehingga angkanya bisa lebih rendah dari kenyataan. Kampus dengan banyak lokasi hanya dicatat di satu provinsi.</li>
  <li>Edisi mengikuti volume dan nomor yang tercatat di OpenAlex, umumnya dari metadata yang dikirim jurnal ke Crossref. Artikel tanpa keduanya masuk "Tanpa nomor edisi".</li>
  <li>Tidak ada batas minimal penulis per edisi. Pada edisi yang kecil, satu atau dua penulis sudah banyak mengubah persentasenya.</li>
  <li>Angka ini membantu melihat keberagaman penulis, tetapi bukan penilaian akreditasi dan tidak mengubah kelas Lex.</li></ul>` : ""}
  ${afil?.lembaga ? `${h2("afiliasi")}
  <ul><li>Profil jurnal menampilkan paling banyak 20 lembaga asal penulis yang terbanyak, untuk artikel terbitan ${afil.jendela.join("–")}.</li>
  <li>Penulis dihitung per artikel. Pembaginya hanya penulis yang lembaganya dikenali OpenAlex. Penulis dengan dua afiliasi dihitung di keduanya.</li>
  <li>Ditampilkan bila minimal ${MIN_AFIL} penulis lembaganya dikenali dan mencakup sedikitnya ${p(BATAS_AFIL)} dari semua penulis jurnal itu.</li>
  <li>Angka untuk kampus penerbit bisa sedikit berbeda dari porsi penulis internal, karena yang terakhir juga mencocokkan teks afiliasi dan nama lama kampus.</li>
  <li>Kampus yang berganti nama bisa muncul sebagai dua lembaga.</li></ul>` : ""}
  ${afil?.negara ? `${h2("negara")}
  <ul><li>Negara diambil dari afiliasi penulis di OpenAlex, bukan dari kewarganegaraannya. Dosen Indonesia yang berafiliasi di kampus Malaysia dihitung sebagai Malaysia.</li>
  <li>Penulis dihitung per artikel, untuk artikel terbitan ${afil.jendela.join("–")}. Penulis dengan afiliasi di dua negara dihitung di keduanya, sehingga jumlah persentasenya bisa melebihi 100%.</li>
  <li>Penulis luar negeri adalah yang tidak punya satu pun afiliasi di Indonesia.</li>
  <li>Ditampilkan bila negara minimal ${MIN_AFIL} penulis tercatat dan mencakup sedikitnya ${p(BATAS_AFIL)} dari semua penulis jurnal itu.</li>
  <li>OpenAlex kadang salah mengenali kampus yang namanya mirip, sehingga negara yang hanya muncul satu atau dua kali sebaiknya diperiksa di artikelnya.</li></ul>` : ""}
  ${h2("penerbit")}
  <ul><li>Jurnal disatukan bila nama penerbitnya sama, atau situsnya berada di domain kampus atau pemerintah yang sama. Nama lama, percetakan kampus, dan unit di bawahnya ikut ke lembaga induknya.</li>
  <li>Nilai gabungan adalah rata-rata nilai jurnalnya yang sudah dinilai, dibobot jumlah artikel. Penerbit tidak diberi kelas Lex.</li>
  <li>Hanya jurnal terindeks di sini yang dihitung. Penerbit bisa saja punya jurnal hukum lain yang belum masuk.</li></ul>
  ${h2("kelompok")}
  <ul>${Object.values(KELOMPOK).map(([t, d]) => `<li>${t}: ${d}.</li>`).join("")}
  <li>OpenAlex tidak menyediakan pengelompokan ini. Indeks menentukannya dari nama penerbit, lalu dari domain situs (.go.id, .ac.id, .or.id, .co.id), dengan koreksi manual.</li>
  <li>Nilai dan kelas Lex tidak berubah. Tiap kelompok hanya menyaring peringkat yang sama, sehingga angka antarkelompok tetap dapat dibandingkan.</li>
  <li>Status hukum lembaga nonpemerintah dan penerbit swasta tidak diperiksa ke akta atau data perusahaan.</li>
  <li>Penulis dikelompokkan menurut afiliasi yang tercatat di profil OpenAlex, yang bisa tertinggal bila penulis pindah lembaga.</li></ul>
  ${h2("batas")}
  <ul><li>Jurnal yang belum masuk OpenAlex tidak muncul di sini. Jurnal yang negaranya keliru di OpenAlex bisa terlewat bila tidak terakreditasi SINTA dan namanya tidak memuat kata "hukum".</li>
  <li>Metadata yang kosong dapat berarti jurnal belum mengirimkannya ke Crossref, atau OpenAlex belum memprosesnya.</li>
  <li>Alamat situs jurnal memakai koreksi manual bila ada, lalu DOAJ bila terdaftar di sana. Bila tidak, dari tautan artikel terbarunya, lalu dari OpenAlex yang kadang masih memuat alamat lama.</li>
  <li>Nama penerbit diambil dari OpenAlex. Bila kosong atau jelas keliru, nama diambil dari keterangan di situs jurnal, lalu dari Crossref.</li>
  <li>Jumlah sitasi mengikuti cakupan OpenAlex dan berbeda dari Scopus atau Google Scholar.</li></ul>
  ${h2("badge")}
  <p>Setiap jurnal terindeks dapat memasang badge dari halaman profilnya. Ada dua pilihan: dengan kelas Lex, atau hanya tanda terindeks. Badge mengikuti data terbaru, sehingga kelas yang tampil dapat naik atau turun. Badge tidak boleh dipakai sebagai bukti akreditasi.</p>
  ${h2("koreksi")}
  <p>Data diperbarui otomatis tanggal 3 setiap bulan. Pembaruan terakhir ${tgl(data.diperbarui)}. Kelas jurnal dan urutan penulis dapat berubah pada setiap pembaruan.</p>
  <p>Keputusan otomatis dapat diubah lewat kurasi manual yang mencantumkan alasan. <a href="${REPO}/issues/new">Ajukan koreksi</a> atau <a href="${REPO}">lihat kode dan catatan kurasinya</a>.</p>`;
}

// Sumber data, dipakai untuk apa. Lisensi hanya disebut bila dinyatakan penyedianya.
const SUMBER = [
  ["OpenAlex", "https://openalex.org", "Daftar jurnal, artikel, penulis, sitasi, topik, metadata, dan sebagian besar peringkat SINTA. Berlisensi CC0."],
  ["SINTA", "https://sinta.kemdiktisaintek.go.id/journals", "Peringkat dan tahun akreditasi jurnal yang tidak ada di daftar OpenAlex, diperiksa 1 Januari 2027."],
  ["DOAJ", "https://doaj.org", "Alamat situs jurnal yang terdaftar di sana, dan nama penerbit yang tidak ada di sumber lain. Metadata jurnalnya berlisensi CC BY-SA 4.0."],
  ["APJHI", "https://www.apjhi.org/", "Daftar jurnal anggota per Desember 2026."],
  ["Scopus", "https://www.scopus.com/sources", "Status jurnal di Scopus Source List edisi November 2026. Scopus adalah milik Elsevier B.V."],
  ["SCImago", "https://www.scimagojr.com", "Kuartil SJR 2025."],
  ["Crossref", "https://www.crossref.org", "Nama penerbit yang kosong di OpenAlex."],
  ["Garuda", "https://garuda.kemdiktisaintek.go.id", "Alamat sebagian penerbit nonkampus, untuk menentukan provinsinya."],
  ["Situs jurnal", "", "Nama penerbit dan alamat terbaru, dari halaman jurnal masing-masing."]
];
function halTentang() {
  document.title = `Tentang | ${NAMA}`;
  isi.innerHTML = `<h1>Tentang NusaLex</h1>
  <p>NusaLex adalah indeks jurnal hukum Indonesia. Isinya pengaruh sitasi, kelengkapan metadata, dan peringkat penulis, yang dihitung dari data terbuka.</p>
  <h2>Pembuat</h2>
  <p><b><a href="https://tanzilmultazam.github.io/mtanzilmultazam/" rel="noopener">Mochammad Tanzil Multazam</a></b><br>Universitas Muhammadiyah Sidoarjo<br><a href="https://orcid.org/0000-0002-6373-1199" rel="noopener">ORCID 0000-0002-6373-1199</a></p>
  <p>NusaLex dibuat untuk <a href="https://www.apjhi.org/" rel="noopener">Asosiasi Pengelola Jurnal Hukum Indonesia (APJHI)</a>.</p>
  <h2>Hak cipta</h2>
  <p>© 2026 Mochammad Tanzil Multazam. Hak cipta ini mencakup rancangan, kode program, dan teks situs NusaLex.</p>
  <p>Data dari pihak lain tetap mengikuti ketentuan sumbernya. Logo dan nama APJHI adalah milik APJHI. Badge jurnal boleh dipasang di situs jurnal yang bersangkutan.</p>
  <h2>Sumber data</h2>
  <dl class="isian sumber">${SUMBER.map(([n, u, t]) => `<dt>${u ? `<a href="${u}" rel="noopener">${n}</a>` : n}</dt><dd>${t}</dd>`).join("")}</dl>
  <p>Cara data ini diolah dijelaskan di halaman <a href="#/metode">Metode</a>. Data OpenAlex diperbarui tiap bulan, terakhir ${tgl(data.diperbarui)}.</p>
  <h2>Koreksi</h2>
  <p>Menemukan data yang keliru? <a href="${REPO}/issues/new" rel="noopener">Ajukan koreksi</a> dengan menyertakan tautan buktinya.</p>`;
}

const JENIS = "ptn|pts|negara|nonpemerintah|swasta|belum";
// Alamat lama (sebelum daftar dan peringkat jurnal digabung) tetap berfungsi.
const alamatBaru = h => {
  const m = h.match(new RegExp(`^#/peringkat/(jurnal|penulis|asal)(?:/(${JENIS}))?$`));
  if (!m) return h;
  return m[1] === "asal" ? "#/asal" : m[1] === "penulis" ? `#/penulis${m[2] ? `/${m[2]}` : ""}` : m[2] ? `#/jenis/${m[2]}` : "#/";
};

function rute(awal) {
  let h = alamatBaru(location.hash);
  if (h === "#/asal") { h = "#/"; Object.assign(saring, { urut: "dua", lex: "", hal: 1 }); } // dulu halaman tersendiri
  if (h !== location.hash) history.replaceState(null, "", h);
  urutan++;
  const bagian = /^#\/penulis/.test(h) ? "penulis" : /^#\/penerbit/.test(h) ? "penerbit" : /^#\/metode/.test(h) ? "metode" : h === "#/tentang" ? "tentang" : "jurnal";
  document.querySelectorAll("[data-nav]").forEach(a => a.dataset.nav === bagian ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const [, hal, isiHal] = h.match(/^#\/(\w+)(?:\/([\w-]+))?$/) || [], jenis = new RegExp(`^(${JENIS})$`).test(isiHal) ? isiHal : "";
  if (hal === "jurnal" && /^S\d+$/.test(isiHal)) halJurnal(isiHal);
  else if (hal === "penulis" && /^A\d+$/.test(isiHal)) halPenulis(isiHal);
  else if (hal === "penulis") halDaftarPenulis(jenis);
  else if (hal === "penerbit") isiHal ? halPenerbit(isiHal) : halDaftarPenerbit();
  else if (hal === "metode") halMetode();
  else if (hal === "tentang") halTentang();
  else halDaftar(hal === "jenis" ? jenis : "");
  if (awal !== true) { scrollTo(0, 0); isi.focus({ preventScroll: true }); }
  if (hal === "metode" && isiHal) document.getElementById(`metode-${isiHal}`)?.scrollIntoView();
}

Promise.all([
  fetch("data/jurnal.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
  fetch("data/peringkat.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/afiliasi.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null)
]).then(([d, p, f]) => {
  afil = f;
  data = d; papan = p && p.pengaruh ? p : null;
  if (papan) {
    papan._nilai = new Map(papan.pengaruh.map(b => [b[0], b]));
    papan._sitasi = new Map(papan.jurnal.semua.map(b => [b[0], b[4]]));
    papan._sendiri = new Map(papan.jurnal.semua.map(b => [b[0], b[3]]));
  }
  document.getElementById("navPenulis").hidden = !papan;
  d.jurnal.forEach(j => { j._cari = lipat([j.nama, j.penerbit, lembaga(j.penerbit), d.penerbit?.[j.pn], ...j.issn].join(" ")); });
  peta = new Map(d.jurnal.map(j => [j.id, j]));
  document.getElementById("tanggal").textContent = `Diperbarui ${tgl(d.diperbarui)}.`;
  addEventListener("hashchange", rute);
  rute(true);
}).catch(() => { isi.innerHTML = "<h1>Data tidak dapat dimuat</h1><p>Periksa koneksi, lalu muat ulang halaman.</p>"; });
