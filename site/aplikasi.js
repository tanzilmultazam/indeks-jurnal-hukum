"use strict";
const REPO = "https://github.com/tanzilmultazam/indeks-jurnal-hukum";
const INDIKATOR = [
  ["doi", (EN ? "Registered DOI" : "DOI terdaftar"), (EN ? "Articles whose DOI is recorded in OpenAlex. DOIs shown on the journal site but not registered, for example with Crossref, are not counted." : "Artikel yang DOI-nya tercatat di OpenAlex. DOI yang tampil di situs jurnal tetapi belum terdaftar, misalnya di Crossref, tidak dihitung.")],
  ["abstrak", (EN ? "Abstract" : "Abstrak"), (EN ? "The abstract is available to OpenAlex." : "Abstrak tersedia bagi OpenAlex.")],
  ["referensi", (EN ? "Reference list" : "Daftar referensi"), (EN ? "References are linked to other works in OpenAlex." : "Referensi terhubung ke karya lain di OpenAlex.")],
  ["orcid", "ORCID", (EN ? "At least one author has an ORCID in their OpenAlex profile." : "Sedikitnya satu penulis memiliki ORCID pada profil OpenAlex-nya.")],
  ["afiliasi", (EN ? "Affiliation" : "Afiliasi"), (EN ? "At least one author institution is recognised." : "Sedikitnya satu lembaga penulis dikenali.")],
  ["lisensi", (EN ? "Licence" : "Lisensi"), (EN ? "The article's licence is recorded." : "Lisensi artikel tercatat.")]
];
const NAMA = "NusaLex";
const ALAMAT = "https://nusalex.apjhi.org/";
const PER = 25;
const isi = document.getElementById("isi");
// Navigasi halaman bernomor. Mengembalikan indeks awal; "ganti" dipanggil dengan nomor halaman baru.
function halaman(total, hal, ganti) {
  const el = document.getElementById("halaman"), akhir = Math.max(1, Math.ceil(total / PER));
  hal = Math.min(Math.max(1, hal), akhir);
  const awal = (hal - 1) * PER;
  const nomor = [...new Set([1, hal - 1, hal, hal + 1, akhir])].filter(n => n >= 1 && n <= akhir).sort((a, b) => a - b);
  let lalu = 0;
  const tombol = nomor.map(n => { const jeda = n - lalu > 1 ? "<span>…</span>" : ""; lalu = n; return `${jeda}<button type="button" data-hal="${n}" ${EN ? `aria-label="Page ${n}"` : `aria-label="Halaman ${n}"`}${n === hal ? ' aria-current="page"' : ""}>${n}</button>`; }).join("");
  el.innerHTML = total > PER ? `<p>${angka(awal + 1)}–${angka(Math.min(total, awal + PER))}${EN ? ` of ${angka(total)}</p><div>` : ` dari ${angka(total)}</p><div>`}
    <button type="button" data-hal="${hal - 1}"${hal === 1 ? " disabled" : ""}${EN ? `>Previous</button>` : `>Sebelumnya</button>`}${tombol}
    <button type="button" data-hal="${hal + 1}"${hal === akhir ? " disabled" : ""}${EN ? `>Next</button>` : `>Berikutnya</button>`}</div>` : "";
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
const angka = n => Number(n || 0).toLocaleString(LOKAL);
const web = u => /^https?:\/\//i.test(u || "") ? u : null;
const tgl = s => new Date(s + "T00:00:00Z").toLocaleDateString(LOKAL, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const lipat = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let data, peta, papan = null, afil = null;
const pilih = { penulis: "bagi", kel: "", q: { penulis: "" }, hal: { penulis: 1 } };
const LEX = { 1: "A", 2: "B", 3: "C", 4: "D" };
const lencana = t => `<span class="lex lex${LEX[t]}">Lex ${LEX[t]}</span>`;
const TINGKAT = {
  1: (EN ? ["Far above average", "At least twice the average, even at the lower end of its interval."] : ["Jauh di atas rata-rata", "Sedikitnya dua kali rata-rata, bahkan pada batas bawah rentangnya."]),
  2: (EN ? ["Above average", "Its whole interval is above the average."] : ["Di atas rata-rata", "Seluruh rentangnya di atas rata-rata."]),
  3: (EN ? ["Around average", "Its interval includes the average, so the difference is uncertain."] : ["Sekitar rata-rata", "Rentangnya mencakup rata-rata, jadi perbedaannya belum pasti."]),
  4: (EN ? ["Below average", "Its whole interval is below the average."] : ["Di bawah rata-rata", "Seluruh rentangnya di bawah rata-rata."])
};
const kali = x => x.toLocaleString(LOKAL, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kali2 = x => x.toLocaleString(LOKAL, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const saring = { q: "", status: "terindeks", lex: "", doaj: "", jenis: "", scopus: "", apjhi: "", sinta: "", volume: "", cabang: "", urut: "tinggi", hal: 1 };

const batang = j => j.meta
  ? `<span class="batang" role="img" ${EN ? `aria-label="Metadata completeness: ` : `aria-label="Kelengkapan metadata: `}${INDIKATOR.map(([k, n]) => `${n} ${j.meta[k]}%`).join(", ")}">${INDIKATOR.map(([k, n]) => `<i style="--p:${j.meta[k]}%" title="${n} ${j.meta[k]}%"></i>`).join("")}</span>`
  : `<span class="fakta">${EN ? `No data yet` : `Belum ada data`}</span>`;

// Scopus: Scopus Source List dan SCImago; keanggotaan: data APJHI (scripts/pasang_apjhi.py).
const PILIHAN_SCOPUS = [["", (EN ? "All" : "Semua")], ["ya", (EN ? "Indexed" : "Terindeks")], ["Q1", "Q1"], ["Q2", "Q2"], ["Q3", "Q3"], ["Q4", "Q4"], ["baru", (EN ? "No quartile yet" : "Belum berkuartil")], ["terima", (EN ? "Accepted, not yet live" : "Diterima, belum tayang")]];
const PILIHAN_SINTA = [["", (EN ? "All" : "Semua")], ...[1, 2, 3, 4, 5, 6].map(n => [`${n}`, `SINTA ${n}`]), ["lewat", (EN ? "Period has passed" : "Masanya sudah lewat")], ["tidak", (EN ? "Not recorded" : "Tidak tercatat")]];
// [peringkat, tahun akhir bila masa akreditasinya sudah lewat] (scripts/pasang_sinta.py)
const namaSinta = j => `SINTA ${j.akreditasi[0]}${j.akreditasi[1] ? `${EN ? `, to ${j.akreditasi[1]}` : `, s.d. ${j.akreditasi[1]}`}` : ""}`;
const PILIHAN_APJHI = [["", (EN ? "All" : "Semua")], ["ya", (EN ? "Member" : "Anggota")]];
const namaScopus = j => j.scopus[1] === "terima" ? (EN ? "Accepted by Scopus" : "Diterima Scopus") : `Scopus${j.scopus[1] === "baru" ? "" : ` ${j.scopus[1]}`}`;
const tanda = j => j.apjhi || j.scopus || j.akreditasi || j.doaj ? `<div class="cap">${j.apjhi ? `${EN ? `<span class="capApjhi">APJHI member</span>` : `<span class="capApjhi">Anggota APJHI</span>`}` : ""}${j.scopus ? `<span class="capScopus">${namaScopus(j)}</span>` : ""}${j.akreditasi ? `<span class="capSinta">${namaSinta(j)}</span>` : ""}${j.doaj ? `<span class="capDoaj">DOAJ</span>` : ""}</div>` : "";
// Volume terbit: dibaca pada tahun berjalan dan dua tahun sebelumnya, karena catatan tahun terakhir di OpenAlex sering belum lengkap.
const VOLUME = { kali: 2, tambah: 20, dasar: 5, ratus: 100 };
// Cabang hukum (scripts/pasang_cabang.py) dan nilai terhadap jurnal secabang: [cabang, nilai, bawah, atas].
const PILIHAN_CABANG = [["", (EN ? "All" : "Semua")], ["islam", (EN ? "Islamic law" : "Hukum Islam")], ["umum", (EN ? "Other than Islamic law" : "Selain hukum Islam")]];
const nilaiCabang = j => papan?.nilai_cabang?.[j.id];
const PILIHAN_VOLUME = [["", (EN ? "All" : "Semua")], ["lonjak", (EN ? "Surge" : "Melonjak")], ["ratus", `${EN ? `More than ${VOLUME.ratus} per year` : `Lebih dari ${VOLUME.ratus} per tahun`}`], ["dua", (EN ? "Surge and more than 100" : "Melonjak dan lebih dari 100")]];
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
const teksLonjak = ([t, n, biasa]) => `${EN ? `${angka(n)} articles in ${t}, previously about ${angka(biasa)} per year` : `${angka(n)} artikel pada ${t}, sebelumnya sekitar ${angka(biasa)} per tahun`}`;
function barisVolume(j) {
  const { lonjak, ratus } = volume(j), besar = a => a.reduce((x, y) => y[1] > x[1] ? y : x);
  if (lonjak.length) return `<div class="fakta volume">${EN ? `<b>Volume surge:</b>` : `<b>Volume melonjak:</b>`} ${teksLonjak(besar(lonjak))}</div>`;
  return saring.volume === "ratus" && ratus.length ? `<div class="fakta volume">${EN ? `${angka(besar(ratus)[1])} articles in ${besar(ratus)[0]}` : `${angka(besar(ratus)[1])} artikel pada ${besar(ratus)[0]}`}</div>` : "";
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

const kurang = j => j.terindeks && j.n < papan.pengaruh_cfg.min_artikel ? `${EN ? `${angka(j.n)} of ${papan.pengaruh_cfg.min_artikel} articles` : `${angka(j.n)} dari ${papan.pengaruh_cfg.min_artikel} artikel`}` : "";
// Blok kelas di awal baris, serupa dengan badge.
const blokBaris = j => {
  const b = papan?._nilai.get(j.id);
  return b ? `<div class="kiri"><div class="blokBaris lex${LEX[b[6]]}"><span class="sr">Lex </span><b>${LEX[b[6]]}</b><span>${kali(b[2])}×</span></div><span class="rentang" ${EN ? `title="95% interval"` : `title="Rentang 95%"`}>${kali(b[3])}–${kali(b[4])}</span></div>` : `<div class="kiri"><div class="blokBaris kosong">${EN ? `<span>Not scored</span>` : `<span>Belum dinilai</span>`}</div></div>`;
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
const NAMA_NEGARA = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames([EN ? "en" : "id"], { type: "region" }) : null;
const namaNegara = k => { try { return NAMA_NEGARA?.of(k) || k; } catch { return k; } };
function asalNegara(j) {
  const x = afil?.negara?.[j.id];
  if (!x || x[0] < MIN_AFIL || x[0] < BATAS_AFIL * x[2]) return "";
  const [n, luar, , daftar] = x, maks = daftar[0][1];
  const baris = daftar.map(([k, m]) => `<li><span>${esc(namaNegara(k))}</span><b>${persen(m, n)}</b><span class="rel"><i style="width:${Math.max(.5, 100 * m / maks)}%"></i></span><span class="fakta">${EN ? `${angka(m)} author${jamak(m)}</span></li>` : `${angka(m)} penulis</span></li>`}`);
  return `${EN ? `<h2>Author countries</h2>` : `<h2>Asal negara penulis</h2>`}
  <p class="redup">${luar ? `${EN ? `${persen(luar, n)} of its authors, or ${angka(luar)} of ${angka(n)}, are affiliated outside Indonesia.` : `${persen(luar, n)} penulisnya, atau ${angka(luar)} dari ${angka(n)}, berafiliasi di luar Indonesia.`}` : `${EN ? `All ${angka(n)} authors with a recorded country are affiliated in Indonesia.` : `Semua ${angka(n)} penulis yang negaranya tercatat berafiliasi di Indonesia.`}`}${EN ? ` Articles published in ${afil.jendela.join("–")}. <a href="#/metode/negara">How it is calculated</a>` : ` Artikel terbitan ${afil.jendela.join("–")}. <a href="#/metode/negara">Cara hitung</a>`}</p>
  <ul class="ukur">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${EN ? `${angka(baris.length - 6)} more countries` : `${angka(baris.length - 6)} negara lainnya`}</summary><ul class="ukur">${baris.slice(6).join("")}</ul></details>` : ""}`;
}
// Keberagaman penulis per edisi, tiga tahun terbit terakhir (scripts/edisi.py). Artikelnya diambil langsung dari OpenAlex saat edisi dibuka.
const ASEAN = new Set(["BN", "KH", "LA", "MY", "MM", "PH", "SG", "TH", "TL", "VN"]);
let dataEdisi = null;
const namaEdisi = ([v, n, t]) => `${[v && `Vol. ${esc(v)}`, n && `No. ${esc(n)}`].filter(Boolean).join(" ") || (EN ? "No issue number" : "Tanpa nomor edisi")} (${t})`;
// Empat angka pokok sebuah edisi atau totalnya, dalam satu baris.
function angkaEdisi([, , tercatat, internal, luar, , prov, neg]) {
  const a = (n, t) => `<span><b>${n}</b> ${t}</span>`;
  return `<span class="angkaEdisi">${internal < 0 || !tercatat ? "" : a(persen(internal, tercatat), "internal")}${a(angka(luar), (EN ? internal < 0 ? `institution${jamak(luar)}` : `outside institution${jamak(luar)}` : internal < 0 ? "lembaga" : "lembaga luar"))}${a(angka(prov.length), (EN ? `province${jamak(prov.length)}` : "provinsi"))}${a(angka(neg.length), (EN ? neg.length === 1 ? "country" : "countries" : "negara"))}</span>`;
}
// Alasan persentase penulis internal tidak tampil di kartu edisi; kosong bila tampil.
function tanpaInternal(j, [, , tercatat, internal]) {
  if (internal >= 0 && tercatat) return "";
  if (!tercatat) return EN ? "The share of internal authors is not shown because OpenAlex records no author affiliations for this journal." : "Persentase penulis internal tidak tampil karena afiliasi penulis jurnal ini tidak tercatat di OpenAlex.";
  if (["ptn", "pts", "negara"].includes(j.jenis)) return EN ? "The share of internal authors is not shown because the publishing institution has not been recognised in the authors' affiliations." : "Persentase penulis internal tidak tampil karena lembaga penerbitnya belum dikenali di afiliasi penulis.";
  return EN ? "The share of internal authors is not calculated because the publisher is not a university or state institution." : "Persentase penulis internal tidak dihitung karena penerbitnya bukan kampus atau lembaga negara.";
}
// Negara selain Indonesia di muka kartu edisi, dipisah menjadi Asia Tenggara dan kawasan lain.
function asalEdisi(neg) {
  if (!neg.length) return "";
  const asean = neg.filter(c => ASEAN.has(c)).length, jauh = neg.filter(c => c !== "ID" && !ASEAN.has(c)).length;
  return `<span class="asalEdisi">${asean || jauh ? (EN ? `Abroad: <b>${asean}</b> Southeast Asia, <b>${jauh}</b> other regions` : `Luar negeri: <b>${asean}</b> Asia Tenggara, <b>${jauh}</b> kawasan lain`) : EN ? "Indonesia only" : "Hanya dari Indonesia"}</span>`;
}
function rincianTotal([, , , , , beda, , neg]) {
  const asean = neg.filter(c => ASEAN.has(c)).length, jauh = neg.filter(c => c !== "ID" && !ASEAN.has(c)).length;
  const n = [asean && `${EN ? `${asean} other Southeast Asian ${asean === 1 ? "country" : "countries"}` : `${asean} negara Asia Tenggara lain`}`, jauh && `${EN ? `${jauh} ${jauh === 1 ? "country" : "countries"} in other regions` : `${jauh} negara kawasan lain`}`].filter(Boolean).join((EN ? " and " : " dan "));
  return [beda > 0 && `${EN ? `${angka(beda)} institution${jamak(beda)} from other provinces.` : `${angka(beda)} lembaga dari provinsi lain.`}`, n && `${EN ? `Besides Indonesia: ${n}.` : `Selain Indonesia: ${n}.`}`].filter(Boolean).join(" ");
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
      return `<details class="edisi" data-i="${i}"><summary><span class="judulEdisi"><b>${namaEdisi(b)}</b> <span class="fakta">${EN ? `${angka(b[3])} article${jamak(b[3])}, ${angka(b[4])} author${jamak(b[4])}` : `${angka(b[3])} artikel, ${angka(b[4])} penulis`}</span></span>
      ${angkaEdisi(b.slice(3))}${asalEdisi(neg)}</summary>
      <div class="isiEdisi">${beda < 0 ? "" : `<p class="fakta">${EN ? `<b>Institutions.</b> ${angka(beda)} from other provinces` : `<b>Lembaga.</b> ${angka(beda)} dari provinsi lain`}</p>`}${prov.length ? `<p class="fakta">${EN ? `<b>Provinces.</b>` : `<b>Provinsi.</b>`} ${prov.map(p => esc(provinsi(d.provinsi[p]))).sort().join(", ")}</p>` : ""}${neg.length ? `<p class="fakta">${EN ? `<b>Countries.</b>` : `<b>Negara.</b>`} ${neg.map(c => esc(namaNegara(c))).join(", ")}${asean ? `${EN ? ` (${angka(asean)} in Southeast Asia besides Indonesia)` : ` (${angka(asean)} di Asia Tenggara selain Indonesia)`}` : ""}</p>` : ""}
      ${EN ? `<ol class="daftar artikel"><li>Loading articles…</li></ol>` : `<ol class="daftar artikel"><li>Memuat artikel…</li></ol>`}</div></details>`;
    };
    // Keluarga warna menurut tahun, nadanya berganti tiap edisi. Dihitung dari edisi terlama agar warna tidak bergeser saat edisi baru masuk.
    const urut = {}, warna = [];
    for (let i = x.e.length - 1; i >= 0; i--) { const t = x.e[i][2]; urut[t] = (urut[t] ?? -1) + 1; warna[i] = `th${t % 3} nada${urut[t] % 3}`; }
    const baris = x.e.map((b, i) => `<li class="${warna[i]}">${daftar(b, i)}</li>`);
    el.innerHTML = `${EN ? `<h2>Issues from the last 3 years</h2>` : `<h2>Edisi 3 tahun terakhir</h2>`}
    <p class="redup">${EN ? `Author diversity in ${angka(x.e.length)} issue${jamak(x.e.length)}, ${rentang}.` : `Keberagaman penulis di ${angka(x.e.length)} edisi, ${rentang}.`}${x.p >= 0 ? `${EN ? ` The publisher is in ${esc(provinsi(d.provinsi[x.p]))}.` : ` Penerbitnya berada di ${esc(d.provinsi[x.p])}.`}` : ""}${EN ? ` Open a card to see its articles and where the authors come from. Card colours mark the publication year, and the shade alternates with each issue. <a href="#/metode/edisi">How it is calculated</a>` : ` Buka kartunya untuk melihat artikel dan asal penulisnya. Warna kartu menandai tahun terbit, dan nadanya berganti tiap edisi. <a href="#/metode/edisi">Cara hitung</a>`}</p>
    ${tanpaInternal(j, x.t) ? `<p class="fakta">${tanpaInternal(j, x.t)}</p>` : ""}
    <div class="totalEdisi"><p>${EN ? `<b>All of ${rentang}</b>` : `<b>Seluruh ${rentang}</b>`} <span class="fakta">${EN ? `${angka(x.t[0])} article${jamak(x.t[0])}, ${angka(x.t[1])} author${jamak(x.t[1])}` : `${angka(x.t[0])} artikel, ${angka(x.t[1])} penulis`}</span></p>${angkaEdisi(x.t)}${rincianTotal(x.t) ? `<p class="fakta">${rincianTotal(x.t)}</p>` : ""}</div>
    <ul class="daftarEdisi">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${EN ? `${angka(baris.length - 6)} earlier issue${jamak(baris.length - 6)}` : `${angka(baris.length - 6)} edisi sebelumnya`}</summary><ul class="daftarEdisi">${baris.slice(6).join("")}</ul></details>` : ""}
    <p class="fakta tahunLain">${EN ? `Articles from other years: ` : `Artikel dari tahun lain: `}<a href="https://openalex.org/works?filter=primary_location.source.id:${j.id}" rel="noopener"${EN ? `>view in OpenAlex</a>` : `>lihat di OpenAlex</a>`}</p>`;
    el.querySelectorAll("details.edisi").forEach(k => k.addEventListener("toggle", () => {
      if (!k.open || k.dataset.muat) return;
      k.dataset.muat = "1";
      const [v, n, t] = x.e[+k.dataset.i], isiEdisi = k.querySelector("ol");
      const saringan = [`primary_location.source.id:${j.id}`, `publication_year:${v || n ? `${t - 1}-${t + 1}` : t}`, `biblio.volume:${v || "null"}`, `biblio.issue:${n || "null"}`, "type:article|review", "is_retracted:false", "is_paratext:false"].join(",");
      ambilArtikel({ filter: saringan, sort: "publication_date:desc", per_page: 100 })
        .then(h => { isiEdisi.innerHTML = h.results.map(barisArtikel).join("") || (EN ? "<li>The articles were not found in OpenAlex.</li>" : "<li>Artikelnya tidak ditemukan di OpenAlex.</li>"); })
        .catch(e => { delete k.dataset.muat; isiEdisi.innerHTML = `<li>${galatArtikel(e)}${EN ? ` Close and reopen this issue to try again.` : ` Tutup lalu buka lagi edisi ini untuk mencoba ulang.`}</li>`; });
    }));
  }).catch(() => {
    dataEdisi = null;
    const el = document.getElementById("edisi");
    if (el) el.innerHTML = `${EN ? `<h2>Issues from the last 3 years</h2>` : `<h2>Edisi 3 tahun terakhir</h2>`}${EN ? `<p>Issue data could not be loaded. Check your connection, then reload the page.</p>` : `<p>Data edisi tidak dapat dimuat. Periksa koneksi, lalu muat ulang halaman.</p>`}`;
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
      return `<li><span>${k ? `<a href="#/penerbit/${k}">${esc(nama)}</a>` : esc(nama)}</span><b>${persen(m, n)}</b><span class="rel"><i style="width:${Math.max(.5, 100 * m / maks)}%"></i></span><span class="fakta">${EN ? `${angka(m)} author${jamak(m)}</span></li>` : `${angka(m)} penulis</span></li>`}`;
    });
    el.innerHTML = `${EN ? `<h2>Author affiliations</h2>` : `<h2>Afiliasi penulis</h2>`}
    <p class="redup">${EN ? `${angka(n)} authors from ${angka(jumlah)} institution${jamak(jumlah)}, articles published in ${d.jendela.join("–")}. <a href="#/metode/afiliasi">How it is calculated</a>` : `${angka(n)} penulis dari ${angka(jumlah)} lembaga, artikel terbitan ${d.jendela.join("–")}. <a href="#/metode/afiliasi">Cara hitung</a>`}</p>
    <ul class="ukur">${baris.slice(0, 6).join("")}</ul>${baris.length > 6 ? `<details class="legenda"><summary>${EN ? `${angka(baris.length - 6)} more institution${jamak(baris.length - 6)}` : `${angka(baris.length - 6)} lembaga berikutnya`}</summary><ul class="ukur">${baris.slice(6).join("")}</ul></details>` : ""}`;
  }).catch(() => { lembagaPenulis = null; });
}
const kolomAsal = j => {
  if (!papan?._nilai.has(j.id)) return `<div class="asal"></div>`;
  const a = asalSitasi(j);
  return `<div class="asal">${a ? `<span><b>${persen(a.dua, 1)}${EN ? `</b> from two journals</span>` : `</b> dari dua jurnal</span>`}<span><b>${persen(a.sama, 1)}${EN ? `</b> same publisher</span>` : `</b> penerbit sama</span>`}` : `<span>${EN ? `Under ${MIN_ASAL} citations` : `Belum ${MIN_ASAL} sitasi`}</span>`}</div>`;
};
// Di ponsel tidak ada kolom tengah: persentasenya hanya muncul bila menonjol atau sedang dipakai mengurutkan.
const asalPonsel = j => {
  const a = asalSitasi(j);
  if (!a) return "";
  const t = [(a.dua >= BATAS_DUA || saring.urut === "dua") && `${EN ? `${persen(a.dua, 1)} of citations from two journals` : `${persen(a.dua, 1)} sitasi dari dua jurnal`}`, (a.sama >= BATAS_SAMA || saring.urut === "sama") && `${EN ? `${persen(a.sama, 1)} of citations from the same publisher` : `${persen(a.sama, 1)} sitasi dari penerbit yang sama`}`].filter(Boolean);
  return t.map(x => `<div class="fakta asalPonsel">${x}</div>`).join("");
};

const tautPenerbit = j => j.pn || j.pl ? `<a class="halus" href="#/penerbit/${j.pn || j.pl}">${esc(data.penerbit[j.pn || j.pl])}</a>` : esc(lembaga(j.penerbit) || (EN ? "Publisher not recorded" : "Penerbit tidak tercatat"));
const barisJurnal = j => {
  const b = papan?._nilai.get(j.id), q = sendiriDari(j);
  return `<li>${blokBaris(j)}<div>
    <a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a>
    <div class="fakta">${tautPenerbit(j)}</div>
    <div class="fakta">${[`${EN ? `<b>${angka(j.n)}</b> article${jamak(j.n)}` : `<b>${angka(j.n)}</b> artikel`}`, `${EN ? `<b>${angka(sitasiBersih(j))}</b> citation${jamak(sitasiBersih(j))}` : `<b>${angka(sitasiBersih(j))}</b> sitasi`}`, b && `${EN ? `<b>${Math.round(b[5])}%</b> in the top 10%` : `<b>${Math.round(b[5])}%</b> di 10% teratas`}`, q !== null && `${EN ? `<b>${persen(q, 1)}</b> internal authors` : `<b>${persen(q, 1)}</b> penulis internal`}`].filter(Boolean).join(", ")}</div>
    ${!b && papan && kurang(j) ? `<div class="fakta">${EN ? `Only ${kurang(j)} needed for a score` : `Baru ${kurang(j)} untuk dinilai`}</div>` : ""}${asalPonsel(j)}${barisVolume(j)}${tanda(j)}
    ${j.terindeks ? "" : `<div class="fakta tanda">${j.kategori === "terkait" ? (EN ? "Law is not the main field" : "Hukum bukan bidang utama") : (EN ? "Does not yet meet the basic requirements" : "Belum memenuhi syarat dasar")}</div>`}
    </div>${kolomAsal(j)}<div class="sisi">${batang(j)}</div></li>`;
};
const judulKolom = () => papan?.asal ? `<div class="judulKolom">${EN ? `<span>Score</span><span>Journal</span><span><a href="#/metode/asal">Citation sources</a></span>` : `<span>Nilai</span><span>Jurnal</span><span><a href="#/metode/asal">Asal sitasi</a></span>`}<span>Metadata</span></div>` : "";
// Batang bertumpuk: susunan kelas Lex sekelompok jurnal. Huruf dan jumlahnya tertulis, jadi tidak hanya mengandalkan warna.
const susunanLex = (lex, belum, teks = true) => {
  const isi = [...lex.map((n, i) => [LEX[i + 1], n]), ["Belum", belum]].filter(([, n]) => n);
  return `<div class="susunan${teks ? "" : " tipis"}"${teks ? "" : ' aria-hidden="true"'}>${isi.map(([h, n]) => `<span class="lex${h}" style="flex-grow:${n}" title="${h === "Belum" ? (EN ? "Not scored" : "Belum dinilai") : `Lex ${h}`}: ${angka(n)}">${teks ? `<b>${h === "Belum" ? "?" : h}</b> ${angka(n)}` : ""}</span>`).join("")}</div>`;
};
const ubinPokok = daftar => `<dl class="pokok">${daftar.filter(Boolean).map(([x, t, k]) => `<div><dt>${t}</dt><dd><b>${x}</b><span class="fakta">${k}</span></dd></div>`).join("")}</dl>`;

function gambarDaftar() {
  const h = cocok();
  document.getElementById("ringkas").textContent = ringkasKelompok();
  document.getElementById("jumlah").textContent = `${EN ? `${angka(h.length)} journal${jamak(h.length)}` : `${angka(h.length)} jurnal`}`;
  document.getElementById("hapus").hidden = !(saring.q || saring.lex || saring.doaj || saring.jenis || saring.scopus || saring.apjhi || saring.sinta || saring.volume || saring.cabang || saring.status !== "terindeks");
  const awal = halaman(h.length, saring.hal, n => { saring.hal = n; gambarDaftar(); });
  document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(barisJurnal).join("") || `<li><p>${EN ? `No matching journals. Use fewer keywords or clear the filters.` : `Tidak ada jurnal yang cocok. Kurangi kata kunci atau hapus filter.`}</p></li>`;
  const luar = luarIndeks();
  if (luar.length && saring.hal === 1) {
    const el = document.getElementById("daftar"), isiLuar = `<li class="luarIndeks"><div><p>${EN ? `<b>Found, but not in the index:</b>` : `<b>Ditemukan, tetapi tidak terindeks:</b>`}</p>${luar.map(j => `<p><a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a><span class="fakta">${esc(alasanLuar(j))}</span></p>`).join("")}</div></li>`;
    if (h.length) el.insertAdjacentHTML("beforeend", isiLuar); else el.innerHTML = isiLuar;
  }
}

// Jurnal yang cocok dengan pencarian tetapi tidak terindeks, agar pencarinya tahu alasannya. Lebih dari lima berarti kata kuncinya terlalu umum.
function luarIndeks() {
  const q = lipat(saring.q).trim(), kata = q.split(/\s+/).filter(Boolean);
  if (q.length < 3 || saring.status !== "terindeks") return [];
  const x = data.jurnal.filter(j => !j.terindeks && kata.every(k => j._cari.includes(k)));
  return x.length > 5 ? [] : x;
}
// Singkatan dari huruf awal nama, misalnya IJLER.
const singkatan = n => { const x = n.split(/[:(]/)[0].split(/[^\p{L}]+/u).filter(k => k && !/^(of|and|the|for|on|in|dan|di|untuk)$/i.test(k)); return x.length > 2 ? x.map(k => k[0]).join("") : ""; };
const alasanLuar = j => j.kurasi && !j.terindeks && j.kategori === "terkait" ? catatan(j.kurasi.alasan)
  : j.kategori === "terkait" ? (EN ? `Law is not its main field: ${Math.round(j.porsi * 100)}% of its topics are on law` : `Hukum bukan bidang utamanya: porsi topik hukumnya ${Math.round(j.porsi * 100)}%`)
  : j.catatan.map(catatan).join("; ") || (EN ? "Does not yet meet the basic requirements" : "Belum memenuhi syarat dasar");

// Tab kelas Lex di atas daftar, dengan jumlah jurnal menurut pencarian dan filter yang aktif.
function gambarTab(calon) {
  const el = document.getElementById("tabLex");
  if (!el) return;
  const fokus = el.contains(document.activeElement);
  el.innerHTML = ["", "1", "2", "3", "4", "0"].map(v => {
    const n = calon.filter(j => UJI.lex(j, v)).length, kini = v === saring.lex;
    return `<button type="button" class="lex${LEX[v] || (v ? "Belum" : (EN ? "All" : "Semua"))}" data-lex="${v}" aria-pressed="${kini}"${n || kini ? "" : " disabled"}><b>${LEX[v] ? `Lex ${LEX[v]}` : v ? (EN ? "Not scored" : "Belum dinilai") : (EN ? "All" : "Semua")}</b> ${angka(n)}</button>`;
  }).join("");
  const hitung = v => calon.filter(j => UJI.lex(j, v)).length;
  document.getElementById("susunan").innerHTML = calon.length ? susunanLex(["1", "2", "3", "4"].map(hitung), hitung("0"), false) : "";
  if (fokus) el.querySelector("[aria-pressed=true]").focus({ preventScroll: true });
  const t = TINGKAT[saring.lex];
  document.getElementById("artiLex").innerHTML = t ? `<b>${t[0]}.</b> ${t[1]}`
    : saring.lex === "0" ? `${EN ? `<b>Not enough articles yet.</b> A journal is scored once it has ${papan.pengaruh_cfg.min_artikel} articles published in ${papan.jendela.join("–")} in OpenAlex. This is not a sign of low quality.` : `<b>Artikelnya belum cukup.</b> Jurnal dinilai setelah memiliki ${papan.pengaruh_cfg.min_artikel} artikel terbitan ${papan.jendela.join("–")} di OpenAlex. Ini bukan tanda mutu rendah.`}` : "";
}

// Ringkasan kelompok penerbit yang dipilih, dari seluruh jurnalnya yang sudah dinilai.
function ringkasKelompok() {
  const k = KELOMPOK[saring.jenis];
  if (!k) return "";
  const v = (papan?.pengaruh || []).filter(b => jenisDari(peta.get(b[0])) === saring.jenis), n = v.map(b => b[2]).sort((a, b) => a - b), t = n.length >> 1;
  return `${k[0]}: ${k[1]}.${n.length ? `${EN ? ` The median score is ${kali(n.length % 2 ? n[t] : (n[t - 1] + n[t]) / 2)}×, and ${angka(v.filter(b => b[6] < 3).length)} of ${angka(n.length)} scored journals are in Lex A or B.` : ` Nilai tengahnya ${kali(n.length % 2 ? n[t] : (n[t - 1] + n[t]) / 2)}×, dan ${angka(v.filter(b => b[6] < 3).length)} dari ${angka(n.length)} jurnal yang dinilai masuk Lex A atau B.`}` : ""}`;
}

// Alamat ikut berubah agar daftar satu jenis penerbit bisa dibagikan.
const alamatDaftar = () => history.replaceState(null, "", saring.jenis ? `#/jenis/${saring.jenis}` : "#/");

function halDaftar(jenis) {
  if (jenis && jenis !== saring.jenis) { saring.jenis = jenis; saring.hal = 1; }
  document.title = (EN ? "NusaLex: Index of Indonesian Law Journals" : "NusaLex: Indeks Jurnal Hukum Indonesia");
  const op = (v, t, k) => `<option value="${v}" data-t="${t}"${saring[k] === v ? " selected" : ""}>${t}</option>`;
  const n = data.jurnal.filter(j => j.terindeks).length;
  const lebar = matchMedia("(min-width:48rem)");
  isi.innerHTML = `${EN ? `<h1>${angka(n)} Indonesian law journals</h1>` : `<h1>${angka(n)} jurnal hukum Indonesia</h1>`}
  <p>${EN ? `Compare their citation impact and metadata completeness. A score of 2.0× means twice the average, without self-citations. It is not a measure of quality. <a href="#/metode/lex">Read how it is calculated</a>` : `Bandingkan pengaruh sitasi dan kelengkapan metadatanya. Nilai 2,0× berarti dua kali rata-rata, tanpa sitasi sendiri. Angka ini bukan ukuran mutu. <a href="#/metode/lex">Baca cara hitungnya</a>`}</p>
  ${afil?.provinsi ? `<p class="tautPeta"><a class="tombol" href="#/peta">${EN ? "View the map" : "Lihat peta sebaran"}</a></p>` : ""}
  <form class="alat" id="alat">
    <label class="cari">${EN ? `Search journals<input` : `Cari jurnal<input`} type="search" name="q" value="${esc(saring.q)}" ${EN ? `placeholder="Name, publisher, or ISSN"` : `placeholder="Nama, penerbit, atau ISSN"`} autocomplete="off"></label>
    ${EN ? `<label>Publisher type<` : `<label>Jenis penerbit<`}select name="jenis">${op("", (EN ? "All" : "Semua"), "jenis")}${Object.entries(KELOMPOK).map(([k, [t, , p]]) => op(k, p || t, "jenis")).join("")}</select></label>
    <label class="urutkan"${EN ? `>Sort by<` : `>Urutkan<`}select name="urut">${papan ? op("tinggi", (EN ? "Highest score" : "Nilai tertinggi"), "urut") + op("rendah", (EN ? "Lowest score" : "Nilai terendah"), "urut") + op("top", (EN ? "Share in the top 10%" : "Porsi di 10% teratas"), "urut") + (papan.asal ? op("dua", (EN ? "Share from two largest journals" : "Porsi dua jurnal terbesar"), "urut") + op("sama", (EN ? "Share from the same publisher" : "Porsi penerbit yang sama"), "urut") : "") : ""}${afil ? op("sendiri", (EN ? "Share of internal authors" : "Porsi penulis dari penerbit sendiri"), "urut") : ""}${op("nama", (EN ? "Name" : "Nama"), "urut")}${op("metadata", (EN ? "Most complete metadata" : "Metadata terlengkap"), "urut")}${op("artikel", (EN ? "Most articles" : "Artikel terbanyak"), "urut")}${op("sitasi", (EN ? "Most citations" : "Sitasi terbanyak"), "urut")}</select></label>
    <details class="filter" id="filter"${lebar.matches || saring.doaj || saring.scopus || saring.apjhi || saring.sinta || saring.volume || saring.cabang || saring.status !== "terindeks" ? " open" : ""}><summary>${EN ? `More filters` : `Filter lainnya`}</summary><div>
    <label>Status<select name="status">${op("terindeks", (EN ? "Indexed" : "Terindeks"), "status")}${op("tinjau", (EN ? "Needs review" : "Perlu ditinjau"), "status")}${op("semua", (EN ? "All" : "Semua"), "status")}</select></label>
    ${data.jurnal.some(j => j.cabang) ? `${EN ? `<label>Branch of law<` : `<label>Cabang<`}select name="cabang">${PILIHAN_CABANG.map(([v, t]) => op(v, t, "cabang")).join("")}</select></label>` : ""}
    <label>SINTA<select name="sinta">${PILIHAN_SINTA.map(([v, t]) => op(v, t, "sinta")).join("")}</select></label>
    <label>Scopus<select name="scopus">${PILIHAN_SCOPUS.map(([v, t]) => op(v, t, "scopus")).join("")}</select></label>
    <label>APJHI<select name="apjhi">${PILIHAN_APJHI.map(([v, t]) => op(v, t, "apjhi")).join("")}</select></label>
    <label>DOAJ<select name="doaj">${op("", (EN ? "All" : "Semua"), "doaj")}${op("ya", (EN ? "Listed" : "Terdaftar"), "doaj")}${op("tidak", (EN ? "Not listed" : "Tidak terdaftar"), "doaj")}</select></label>
    ${EN ? `<label>Publication volume<` : `<label>Volume terbit<`}select name="volume">${PILIHAN_VOLUME.map(([v, t]) => op(v, t, "volume")).join("")}</select></label></div></details>
  </form>
  <p class="fakta" id="ringkas"></p>
  <details class="legenda">${EN ? `<summary>How to read the list</summary>` : `<summary>Cara membaca daftar</summary>`}
  ${papan ? `${EN ? `<p><b>Class and score.</b> The coloured block on the left holds the Lex class and its score. The score compares citations per article with the average for law journals. A score of 2.0× means twice the average. The small figures below the block are the 95% interval. Only indexed journals with at least ${papan.pengaruh_cfg.min_artikel} articles are scored.</p>` : `<p><b>Kelas dan nilai.</b> Blok berwarna di kiri memuat kelas Lex dan nilainya. Nilai membandingkan sitasi per artikel dengan rata-rata jurnal hukum. Nilai 2,0× berarti dua kali rata-rata. Angka kecil di bawah blok adalah rentang 95%. Hanya jurnal terindeks dengan minimal ${papan.pengaruh_cfg.min_artikel} artikel yang dinilai.</p>`}
  ${EN ? `<p><b>In the top 10%.</b> The share of the journal's articles among the 10% most cited in their publication year.</p>` : `<p><b>Di 10% teratas.</b> Porsi artikel jurnal yang masuk 10% paling banyak disitasi pada tahun terbitnya.</p>`}` : ""}
  ${papan?.asal ? `${EN ? `<p><b>Citation sources.</b> The share of citations from the two largest citing journals, and from other journals of the same publisher. A high share is not evidence of misconduct, because it can have ordinary causes. On phones, the figures appear only when they stand out. <a href="#/metode/asal">Full explanation</a></p>` : `<p><b>Asal sitasi.</b> Porsi sitasi yang datang dari dua jurnal penyitasi terbesar, dan dari jurnal lain milik penerbit yang sama. Porsi yang tinggi bukan bukti pelanggaran, karena sebabnya bisa wajar. Di ponsel, angkanya hanya muncul bila menonjol. <a href="#/metode/asal">Penjelasan lengkap</a></p>`}` : ""}
  ${EN ? `<p><b>Six bars.</b> From the left: ${INDIKATOR.map(x => x[1]).join(", ")}. A full bar means every article has it.</p>` : `<p><b>Enam batang.</b> Dari kiri: ${INDIKATOR.map(x => x[1]).join(", ")}. Batang penuh berarti semua artikel memilikinya.</p>`}
  ${EN ? `<p>Article counts and metadata cover ${data.jendela.join("–")}. Citations cover all years, without self-citations.</p>` : `<p>Jumlah artikel dan metadata mencakup terbitan ${data.jendela.join("–")}. Sitasi mencakup semua tahun, tanpa sitasi sendiri.</p>`}
  ${afil ? `${EN ? `<p><b>Internal authors.</b> The share of authors affiliated with the journal's publishing institution. Only for journals of universities and state institutions. <a href="#/metode/sendiri">Full explanation</a></p>` : `<p><b>Penulis internal.</b> Porsi penulis yang afiliasinya sama dengan lembaga penerbit jurnal. Hanya untuk jurnal kampus dan lembaga negara. <a href="#/metode/sendiri">Penjelasan lengkap</a></p>`}` : ""}
  ${EN ? `<p><b>Volume surge.</b> Articles in a year reached at least ${VOLUME.kali} times the usual number and rose by at least ${VOLUME.tambah}, in ${tahunVolume()[0]}–${tahunVolume()[2]}. There can be ordinary causes. <a href="#/metode/volume">Full explanation</a></p>` : `<p><b>Volume melonjak.</b> Jumlah artikel setahun minimal ${VOLUME.kali} kali biasanya dan bertambah minimal ${VOLUME.tambah}, pada ${tahunVolume()[0]}–${tahunVolume()[2]}. Sebabnya bisa wajar. <a href="#/metode/volume">Penjelasan lengkap</a></p>`}
  ${EN ? `<p><b>SINTA.</b> Indonesia's national accreditation rank (1 is the highest), separate from the Lex class. "To 2025" means the accreditation period is recorded until 2025. A journal without this mark is not necessarily unaccredited. <a href="#/metode/sinta">Data source</a></p>` : `<p><b>SINTA.</b> Peringkat akreditasi nasional, terpisah dari kelas Lex. Keterangan "s.d. 2025" berarti masa akreditasinya tercatat sampai 2025. Jurnal tanpa tanda belum tentu tidak terakreditasi. <a href="#/metode/sinta">Sumber datanya</a></p>`}
  ${EN ? `<p><b>Scopus.</b> Matched by ISSN with the November 2026 Scopus list. Quartiles are SJR 2025. <a href="#/metode/scopus">Data source</a></p>` : `<p><b>Scopus.</b> Dicocokkan menurut ISSN dengan daftar Scopus November 2026. Kuartilnya SJR 2025. <a href="#/metode/scopus">Sumber datanya</a></p>`}
  ${EN ? `<p><b>APJHI member.</b> Journals recorded in the data of APJHI, the Association of Indonesian Law Journal Managers.</p>` : `<p><b>Anggota APJHI.</b> Jurnal yang tercatat di data APJHI.</p>`}</details>
  ${papan ? `<div id="susunan"></div><div class="tabLex" id="tabLex" role="group" ${EN ? `aria-label="Lex class"` : `aria-label="Kelas Lex"`}></div><p class="artiLex" id="artiLex" aria-live="polite"></p>` : ""}
  <div class="hitung awalDaftar" tabindex="-1"><p><span id="jumlah" aria-live="polite"></span> <button type="button" class="tautan" id="hapus" hidden${EN ? `>Clear filters<` : `>Hapus filter<`}/button></p><a class="tombol" href="data/jurnal.csv" download${EN ? `>Download CSV<` : `>Unduh CSV<`}/a></div>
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
const barisSkala = (nama, [x, lo, hi], kelas = "") => `<div class="barisSkala ${kelas}"><p><b>${nama}</b></p><p class="nilaiSkala"><b>${kali(x)}×</b> <span class="fakta">${EN ? `interval ${kali2(lo)}` : `rentang ${kali2(lo)}`}–${kali2(hi)}</span></p>
  <div class="relSkala" aria-hidden="true"><i style="left:${posisi(lo)}%;width:${Math.max(1, posisi(hi) - posisi(lo))}%"></i><u style="left:${posisi(x)}%"></u></div></div>`;
// Nilai jurnal di skala yang sama, terhadap semua jurnal hukum dan terhadap jurnal secabang.
function skalaNilai(j, b) {
  const c = nilaiCabang(j);
  return `<section class="skala">${EN ? `<h2>Citation impact</h2>` : `<h2>Pengaruh sitasi</h2>`}
  <p class="redup">${EN ? `Citations per article published in ${papan.jendela.join("–")} compared with the average, without self-citations. <a href="#/metode/lex">How it is calculated</a>` : `Sitasi per artikel terbitan ${papan.jendela.join("–")} dibanding rata-rata, tanpa sitasi sendiri. <a href="#/metode/lex">Cara hitung</a>`}</p>
  ${barisSkala((EN ? "Against all law journals" : "Dari semua jurnal hukum"), b.slice(2, 5), "utamaSkala")}${c ? barisSkala(`<a href="#/metode/cabang">${c[0] === "islam" ? (EN ? "Against Islamic law journals" : "Dari jurnal hukum Islam") : (EN ? "Against journals outside Islamic law" : "Di luar hukum Islam")}</a>`, c.slice(1)) : ""}
  <div class="tandaSkala" aria-hidden="true"><span style="left:${posisi(.5)}%">½×</span>${EN ? `<span style="left:50%">average</span>` : `<span style="left:50%">rata-rata</span>`}<span style="left:${posisi(2)}%">2×</span><span style="left:${posisi(4)}%">4×</span></div></section>`;
}
// Angka pokok di bawah kepala profil.
function angkaPokok(j, b) {
  const n = afil?.negara?.[j.id], cukup = n && n[0] >= MIN_AFIL && n[0] >= BATAS_AFIL * n[2], q = sendiriDari(j);
  return ubinPokok([
    [angka(j.n), (EN ? "Articles" : "Artikel"), data.jendela.join("–")],
    [angka(sitasiBersih(j)), (EN ? "Citations" : "Sitasi"), papan?._sitasi.has(j.id) ? `${EN ? `without ${angka(sitasiSendiri(j))} self-citation${jamak(sitasiSendiri(j))}` : `tanpa ${angka(sitasiSendiri(j))} sitasi sendiri`}` : (EN ? "all years" : "semua tahun")],
    b && [`${Math.round(b[5])}%`, (EN ? "In the top 10%" : "Di 10% teratas"), (EN ? "most cited articles" : "artikel paling banyak disitasi")],
    j.h === null || j.h === undefined ? null : [angka(j.h), (EN ? "h-index" : "Indeks h"), (EN ? "from OpenAlex" : "menurut OpenAlex")],
    q === null ? null : [persen(q, 1), (EN ? "Internal authors" : "Penulis internal"), `<a href="#/metode/sendiri">${EN ? `${angka(afil.jurnal[j.id][0])} of ${angka(afil.jurnal[j.id][1])} authors` : `${angka(afil.jurnal[j.id][0])} dari ${angka(afil.jurnal[j.id][1])} penulis`}</a>`],
    cukup ? [persen(n[1], n[0]), (EN ? "Foreign authors" : "Penulis luar negeri"), `<a href="#/metode/negara">${EN ? `${angka(n[1])} of ${angka(n[0])} authors` : `${angka(n[1])} dari ${angka(n[0])} penulis`}</a>`] : null
  ]);
}

function halJurnal(id) {
  const j = peta.get(id);
  if (!j) { document.title = `${EN ? "Journal not found" : "Jurnal tidak ditemukan"} | ${NAMA}`; isi.innerHTML = `${EN ? `<h1>Journal not found</h1><p>This journal is not in the current index. <a href="#/">Back to the list</a></p>` : `<h1>Jurnal tidak ditemukan</h1><p>Jurnal ini tidak ada dalam indeks saat ini. <a href="#/">Kembali ke daftar</a></p>`}`; return; }
  document.title = `${j.nama} | ${NAMA}`;
  const pg = papan?.pengaruh?.find(b => b[0] === id);
  const asal = papan?.asal?.[id];
  const maks = Math.max(1, ...j.tahunan.map(t => t[1]));
  const alasan = [...(j.kategori === "terkait" ? [(EN ? "Law is not the main field according to its article topics" : "Hukum bukan bidang utama menurut topik artikelnya")] : []), ...j.catatan];
  const koreksi = `${REPO}/issues/new?title=${encodeURIComponent(`${EN ? `Correction: ${j.nama}` : `Koreksi: ${j.nama}`}`)}&body=${encodeURIComponent(`${EN ? `OpenAlex ID: ${j.id}\n\nWhat needs correcting:\n\nEvidence (links):\n` : `ID OpenAlex: ${j.id}\n\nYang perlu dikoreksi:\n\nBukti (tautan):\n`}`)}`;
  const kelas = pg ? LEX[pg[6]] : "", baru = papan && kurang(j);
  const blok = pg
    ? `<a class="blokLex" href="#/metode/lex" ${EN ? `title="See how it is calculated"` : `title="Lihat cara hitung"`}><span class="hurufLex"><span>Lex</span> <b>${LEX[pg[6]]}</b></span><span class="artiBlok"><b>${kali(pg[2])}×</b> ${TINGKAT[pg[6]][0].toLowerCase()}</span></a>`
    : papan ? `<a class="blokLex kosong" href="#/metode/lex" ${EN ? `title="See the scoring requirements"` : `title="Lihat syarat penilaian"`}><span class="artiBlok">${EN ? `<b>Not scored</b> ${baru ? `only ${baru}` : "not indexed yet"}` : `<b>Belum dinilai</b> ${baru ? `baru ${baru}` : "belum terindeks"}`}</span></a>` : "";
  isi.innerHTML = `<p class="kembali"><a href="#/">${EN ? `Back to the journal list</a></p>
` : `Kembali ke daftar jurnal</a></p>
`}  <div class="profil warna${kelas || "Kosong"}"><div class="muka"><div class="isiMuka"><h1>${esc(j.nama)}</h1>
  <p>${tautPenerbit(j)}</p>${tanda(j)}</div>${blok}</div>
  ${alasan.length ? `<div class="catatan">${EN ? `<strong>Needs review</strong>` : `<strong>Perlu ditinjau</strong>`}<ul>${alasan.map(a => `<li>${esc(catatan(a))}</li>`).join("")}</ul></div>` : ""}
  ${j.terindeks ? angkaPokok(j, pg) : ""}
  ${pg ? skalaNilai(j, pg) : ""}
  <div class="dua"><section>${EN ? `<h2>Details</h2>` : `<h2>Identitas</h2>`}<dl class="isian">
    <dt>ISSN</dt><dd>${esc(j.issn.join(", ") || (EN ? "Not recorded" : "Tidak tercatat"))}</dd>
    ${EN ? `<dt>Website</dt>` : `<dt>Situs</dt>`}<dd>${web(j.situs) ? `<a href="${esc(j.situs)}" rel="noopener nofollow">${esc(j.situs.replace(/^https?:\/\//, "").replace(/\/$/, "")).replace(/\//g, "/<wbr>")}</a>` : (EN ? "Not recorded" : "Tidak tercatat")}${web(j.situs) && (j.situs_sumber || "openalex") === "openalex" ? `<br><span class="fakta">${EN ? `According to OpenAlex; it may have moved` : `Menurut OpenAlex, mungkin sudah pindah`}</span>` : ""}</dd>
    ${j.jenis === undefined ? "" : `${EN ? `<dt>Publisher type</dt>` : `<dt>Jenis penerbit</dt>`}<dd>${j.jenis ? `<a href="#/jenis/${j.jenis}">${KELOMPOK[j.jenis][0]}</a>` : KELOMPOK.belum[0]}</dd>`}
    ${provinsiDari(j) ? `<dt>${EN ? "Province" : "Provinsi"}</dt><dd><a href="#/peta/${kodeProvinsi(provinsiDari(j))}">${esc(provinsi(provinsiDari(j)))}</a></dd>` : ""}
    ${EN ? `<dt>Accreditation</dt>` : `<dt>Akreditasi</dt>`}<dd>${j.akreditasi ? `SINTA ${j.akreditasi[0]}${j.akreditasi[1] ? `${EN ? `, accreditation period recorded until ${j.akreditasi[1]}` : `, masa akreditasi tercatat sampai ${j.akreditasi[1]}`}` : ""}` : (EN ? "Not recorded in our data" : "Tidak tercatat di data kami")}<br><a href="https://sinta.kemdiktisaintek.go.id/journals${j.issn.length ? `?q=${esc(j.issn[0].replace("-", ""))}` : ""}" rel="noopener">${EN ? `Check on the SINTA website` : `Periksa di situs SINTA`}</a></dd>
    ${j.apjhi ? `${EN ? `<dt>Membership</dt><dd>APJHI member</dd>` : `<dt>Keanggotaan</dt><dd>Anggota APJHI</dd>`}` : ""}
    <dt>Scopus</dt><dd>${!j.scopus ? (EN ? "Not found" : "Tidak ditemukan") : j.scopus[1] === "terima" ? (EN ? "Accepted, being added" : "Diterima, sedang dalam proses masuk") : `<a href="https://www.scopus.com/sourceid/${esc(j.scopus[0])}" ${EN ? `rel="noopener">Indexed</a>` : `rel="noopener">Terindeks</a>`}, ${j.scopus[1] === "baru" ? (EN ? "no SJR quartile yet" : "belum berkuartil SJR") : `<a href="https://www.scimagojr.com/journalsearch.php?q=${esc(j.scopus[0])}&amp;tip=sid&amp;clean=0" rel="noopener">SJR ${j.scopus[1]}</a>`}`}<br><span class="fakta">${EN ? `According to the Scopus list, November 2026` : `Menurut daftar Scopus, November 2026`}</span></dd>
    <dt>DOAJ</dt><dd>${j.doaj ? (EN ? "Listed" : "Terdaftar") : (EN ? "Not listed" : "Tidak terdaftar")}</dd>
    ${EN ? `<dt>Publication fee</dt>` : `<dt>Biaya terbit</dt>`}<dd>${j.apc ? `${esc(j.apc[1])} ${angka(j.apc[0])}` : (EN ? "Not recorded" : "Tidak tercatat")}</dd>
    ${EN ? `<dt>Recorded works</dt>` : `<dt>Karya tercatat</dt>`}<dd>${angka(j.karya)} (${j.awal ?? "?"}–${j.terakhir ?? "?"})</dd>
    ${j.terindeks ? "" : `${EN ? `<dt>Citations</dt>` : `<dt>Sitasi</dt>`}<dd>${angka(j.sitasi)}</dd>`}
    ${EN ? `<dt>Share of law topics</dt>` : `<dt>Porsi topik hukum</dt>`}<dd>${Math.round(j.porsi * 100)}%</dd>
    ${j.kurasi ? `${EN ? `<dt>Curation</dt>` : `<dt>Kurasi</dt>`}<dd>${esc(catatan(j.kurasi.alasan))}${j.kurasi.tanggal ? ` (${tgl(j.kurasi.tanggal)})` : ""}</dd>` : ""}</dl>
    <p class="aksi">${j.terindeks ? `<button type="button" class="penuh" id="keBadge"${EN ? `>Get the badge<` : `>Ambil badge<`}/button>` : ""}<a class="tombol" href="https://openalex.org/${j.id}"${EN ? `>View in OpenAlex<` : `>Lihat di OpenAlex<`}/a><a class="tombol" href="${esc(koreksi)}"${EN ? `>Report wrong data<` : `>Laporkan data keliru<`}/a></p></section>
  <section>${EN ? `<h2>Metadata completeness</h2>` : `<h2>Kelengkapan metadata</h2>`}
    ${j.meta ? `<p class="redup">${EN ? `From ${angka(j.n)} article${jamak(j.n)}, ${data.jendela.join("–")}. <a href="#/metode/metadata">What each row means</a>` : `Dari ${angka(j.n)} artikel, ${data.jendela.join("–")}. <a href="#/metode/metadata">Arti tiap baris</a>`}</p><ul class="ukur lengkap">${INDIKATOR.map(([k, n]) => `<li class="${j.meta[k] >= 90 ? "baik" : j.meta[k] >= 50 ? "sedang" : "rendah"}"><span>${n}</span><b>${j.meta[k]}%</b><span class="rel"><i style="width:${j.meta[k]}%"></i></span></li>`).join("")}</ul>` : (EN ? "<p>No articles recorded in this period yet.</p>" : "<p>Belum ada artikel tercatat pada periode ini.</p>")}</section></div>
  <div id="edisi" data-id="${j.id}"></div>
  <div class="jajar"><section id="lembagaPenulis" data-id="${j.id}"></section>${asalNegara(j) ? `<section class="hijau">${asalNegara(j)}</section>` : ""}</div>
  <div class="jajar"><section>${EN ? `<h2>Works per year</h2>` : `<h2>Karya per tahun</h2>`}
  ${volume(j).lonjak.length ? `${EN ? `<p><b>Volume surge.</b> ` : `<p><b>Volume melonjak.</b> `}${volume(j).lonjak.map(teksLonjak).join("; ")}${EN ? `. This is a note on numbers, not a judgement. <a href="#/metode/volume">How it is determined</a>` : `. Ini catatan jumlah, bukan penilaian. <a href="#/metode/volume">Cara menentukannya</a>`}</p>` : ""}
  <ol class="tahun">${j.tahunan.map(([t, k]) => `<li class="${volume(j).lonjak.some(l => l[0] === t) ? "lonjak" : t < data.jendela[0] || t > data.jendela[1] ? "luarJendela" : ""}">${angka(k)}<i style="height:${Math.round(100 * k / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <p class="fakta ketTahun"><i></i>${data.jendela.join("–")}${EN ? `, the scored period` : `, periode yang dinilai`}${volume(j).lonjak.length ? ` <i class="lonjakKet">${EN ? `</i>volume surge` : `</i>volume melonjak`}` : ""}</p></section>
  ${asal && asal.atas.length ? `<section class="merahan">${EN ? `<h2>Citation sources</h2>` : `<h2>Asal sitasi</h2>`}
  <p class="redup">${EN ? `Citations to articles published in ${papan.jendela.join("–")}, without self-citations. ${persen(asal.indeks, asal.total)} of ${angka(asal.total)} citations come from ${angka(asal.jumlah)} journals in this index. The rest come from outside it.` : `Sitasi ke artikel terbitan ${papan.jendela.join("–")}, tanpa sitasi sendiri. ${persen(asal.indeks, asal.total)} dari ${angka(asal.total)} sitasi berasal dari ${angka(asal.jumlah)} jurnal di indeks ini. Sisanya dari luar indeks.`}</p>
  <ul class="ukur">${asal.atas.map(([s, n]) => `<li><span>${tautJurnal(s)}</span><b>${persen(n, asal.total)}</b><span class="rel"><i style="width:${100 * n / asal.atas[0][1]}%"></i></span>${EN ? `<span class="fakta">${angka(n)} citation${jamak(n)}</span>` : `<span class="fakta">${angka(n)} sitasi</span>`}</li>`).join("")}</ul>
  <dl class="isian uji">
    ${EN ? `<dt>Current score</dt>` : `<dt>Nilai sekarang</dt>`}<dd>${kali(pg[2])}× (Lex ${LEX[pg[6]]})</dd>
    ${EN ? `<dt>Without the two largest citing journals</dt>` : `<dt>Tanpa dua penyitasi terbesar</dt>`}<dd>${kali(asal.tanpa2[0])}×${pindah(asal.tanpa2, pg)}</dd>
    ${EN ? `<dt>Without the same publisher</dt>` : `<dt>Tanpa penerbit yang sama</dt>`}<dd>${asal.sama ? `${kali(asal.tanpaP[0])}×${pindah(asal.tanpaP, pg)}${EN ? `, after removing ${angka(asal.sama)} citation${jamak(asal.sama)}` : `, setelah ${angka(asal.sama)} sitasi dikeluarkan`}` : (EN ? "No citations from other journals of this publisher" : "Tidak ada sitasi dari jurnal lain milik penerbit ini")}</dd></dl>
  <p class="fakta">${EN ? `These tests do not change the Lex class. <a href="#/asal">Compare with other journals</a>` : `Uji ini tidak mengubah kelas Lex. <a href="#/asal">Bandingkan dengan jurnal lain</a>`}</p></section>` : ""}</div>
  ${j.terindeks ? `<section class="badge" id="badge">${EN ? `<h2>Badge for the journal website</h2>` : `<h2>Badge untuk situs jurnal</h2>`}
  <p>${EN ? `Paste this code into the journal website. The image updates automatically when the data change and always links to this page. Its text is in Indonesian.` : `Tempel kode ini di situs jurnal. Gambarnya diperbarui otomatis saat data berubah dan selalu tertaut ke halaman ini.`}</p>
  <fieldset>${EN ? `<legend>Choose a badge</legend>` : `<legend>Pilih badge</legend>`}${(pg ? [["", (EN ? "With Lex class" : "Dengan kelas Lex")], ["-terindeks", (EN ? "Indexed only" : "Terindeks saja")]] : [["-terindeks", (EN ? "Indexed" : "Terindeks")]]).map(([v, t], i) => `<label><input type="radio" name="jenisBadge" value="${v}"${i ? "" : " checked"}><img src="badge/${j.id}${v}.svg" width="260" height="80" ${EN ? `alt="Badge preview: ${t}"` : `alt="Contoh badge: ${t}"`}><span>${t}</span></label>`).join("")}</fieldset>
  <label>${EN ? `HTML code<textarea` : `Kode HTML<textarea`} id="kodeBadge" rows="4" readonly spellcheck="false"></textarea></label>
  <p class="aksi"><button type="button" ${EN ? `id="salinBadge">Copy code<` : `id="salinBadge">Salin kode<`}/button></p>
  <p class="fakta">${EN ? `In OJS, create a new block with the Custom Block Manager plugin, paste the code in HTML mode, then enable the block in the sidebar. The badge shows citation impact, not accreditation.` : `Di OJS, buat blok baru lewat plugin Custom Block Manager, tempel kode dalam mode HTML, lalu aktifkan bloknya di sidebar. Badge ini menunjukkan pengaruh sitasi, bukan akreditasi.`}</p></section>` : ""}
  ${adaEdisi(j) ? "" : `${EN ? `<h2>Articles</h2>` : `<h2>Artikel</h2>`}
  <form class="baris" id="cariArtikel"><label>${EN ? `Words in the title or abstract` : `Kata dalam judul atau abstrak`}<input type="search" name="q"></label>
  <label${EN ? `>Sort by<` : `>Urutkan<`}select name="s"><option value="publication_date:desc"${EN ? `>Newest<` : `>Terbaru<`}/option><option value="cited_by_count:desc"${EN ? `>Most citations<` : `>Sitasi terbanyak<`}/option></select></label><button${EN ? `>Search articles<` : `>Cari artikel<`}/button></form>
  <ol class="artikel" id="artikel" aria-live="polite"></ol>`}</div>`;
  if (j.terindeks) {
    const kode = document.getElementById("kodeBadge"), salin = document.getElementById("salinBadge");
    const tulis = () => {
      const v = document.querySelector("[name=jenisBadge]:checked").value;
      kode.value = `<a href="${ALAMAT}#/jurnal/${j.id}" target="_blank" rel="noopener"><img src="${ALAMAT}badge/${j.id}${v}.svg" width="260" height="80" ${EN ? `alt="This journal's profile on NusaLex, Index of Indonesian Law Journals"` : `alt="Profil jurnal ini di NusaLex, Indeks Jurnal Hukum Indonesia"`} style="max-width:100%;height:auto"></a>`;
      salin.textContent = (EN ? "Copy code" : "Salin kode");
    };
    document.querySelectorAll("[name=jenisBadge]").forEach(r => r.addEventListener("change", tulis));
    salin.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(kode.value); salin.textContent = (EN ? "Code copied" : "Kode tersalin"); }
      catch { kode.focus(); kode.select(); salin.textContent = (EN ? "Press and hold, then copy" : "Tekan lama lalu salin"); }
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
const galatArtikel = e => e.message === "429" ? (EN ? "The daily OpenAlex quota for your network has run out." : "Kuota harian OpenAlex untuk jaringan Anda sudah habis.") : (EN ? "Articles could not be loaded from OpenAlex." : "Artikel tidak dapat dimuat dari OpenAlex.");
function barisArtikel(w) {
  const t = web(w.doi) || web(w.primary_location?.landing_page_url) || w.id;
  const nm = (w.authorships || []).map(a => a.author.display_name);
  const b = w.biblio || {};
  return `<li><a class="nama" href="${esc(t)}" rel="noopener">${esc(w.display_name || (EN ? "Untitled" : "Tanpa judul"))}</a>
      <p class="fakta">${esc(nm.slice(0, 5).join(", ") + (nm.length > 5 ? (EN ? ", et al." : ", dkk.") : ""))}</p>
      <p class="fakta">${w.publication_year ?? ""}${b.volume ? `, vol. ${esc(b.volume)}` : ""}${b.issue ? ` no. ${esc(b.issue)}` : ""}${EN ? `, ${angka(w.cited_by_count)} citation${jamak(w.cited_by_count)}` : `, ${angka(w.cited_by_count)} sitasi`}</p></li>`;
}
async function artikel(id, q, urut) {
  const el = document.getElementById("artikel"), ini = ++urutan;
  el.innerHTML = (EN ? "<li>Loading articles…</li>" : "<li>Memuat artikel…</li>");
  try {
    const d = await ambilArtikel({ filter: `primary_location.source.id:${id}` + (q ? `,title_and_abstract.search:${q.replace(/[,|:!]/g, " ")}` : ""), sort: urut, per_page: 20 });
    if (ini !== urutan) return;
    el.innerHTML = d.results.map(w => {
      const t = web(w.doi) || web(w.primary_location?.landing_page_url) || w.id;
      const nm = (w.authorships || []).map(a => a.author.display_name);
      const b = w.biblio || {};
      return `<li><a class="nama" href="${esc(t)}" rel="noopener">${esc(w.display_name || (EN ? "Untitled" : "Tanpa judul"))}</a>
      <p class="fakta">${esc(nm.slice(0, 5).join(", ") + (nm.length > 5 ? (EN ? ", et al." : ", dkk.") : ""))}</p>
      <p class="fakta">${w.publication_year ?? ""}${b.volume ? `, vol. ${esc(b.volume)}` : ""}${b.issue ? ` no. ${esc(b.issue)}` : ""}${EN ? `, ${angka(w.cited_by_count)} citation${jamak(w.cited_by_count)}` : `, ${angka(w.cited_by_count)} sitasi`}</p></li>`;
    }).join("") + (d.meta.count > 20 ? `<li>${EN ? `20 of ${angka(d.meta.count)} articles. ` : `20 dari ${angka(d.meta.count)} artikel. `}<a href="https://openalex.org/works?filter=primary_location.source.id:${id}"${EN ? `>View all in OpenAlex<` : `>Lihat semua di OpenAlex<`}/a></li>` : "")
      || (EN ? "<li>No matching articles. Try other words.</li>" : "<li>Tidak ada artikel yang cocok. Coba kata lain.</li>");
  } catch (e) {
    if (ini !== urutan) return;
    el.innerHTML = `<li>${galatArtikel(e)} <a href="https://openalex.org/works?filter=primary_location.source.id:${id}"${EN ? `>Open the article list in OpenAlex<` : `>Buka daftar artikel di OpenAlex<`}/a></li>`;
  }
}

const pindah = (t, b) => t[3] !== b[6] ? ` <span class="tanda">${EN ? `(becomes Lex ${LEX[t[3]]})` : `(menjadi Lex ${LEX[t[3]]})`}</span>` : "";
// Pencarian di halaman penulis. Nomor urut tetap nomor aslinya, bukan nomor di antara hasil pencarian.
const kotakCari = (k, label, contoh) => `<label class="periode cariPapan">${label}<input type="search" id="cariPapan" value="${esc(pilih.q[k])}" placeholder="${contoh}" autocomplete="off"></label>`;
const pencocok = (k, teks) => {
  const kata = lipat(pilih.q[k]).split(/\s+/).filter(Boolean);
  return b => { const t = kata.length ? teks(b) : ""; return kata.every(x => t.includes(x)); };
};
const porsiDua = a => a.total ? a.atas.slice(0, 2).reduce((n, x) => n + x[1], 0) / a.total : 0;
const persen = (n, t) => { const x = t ? 100 * n / t : 0; return x > 0 && x < 1 ? "<1%" : `${Math.round(x)}%`; };
const tautJurnal = id => peta.has(id) ? `<a href="#/jurnal/${id}">${esc(peta.get(id).nama)}</a>` : (EN ? "Another journal" : "Jurnal lain");

// Kelompok penerbit jurnal atau afiliasi penulis. Diisi oleh scripts/jenis_penerbit.py.
const KELOMPOK = {
  ptn: (EN ? ["Public university", "state universities, including state Islamic institutions (UIN, IAIN) and government service academies"] : ["PTN", "perguruan tinggi negeri, termasuk UIN, IAIN, dan perguruan tinggi kedinasan"]),
  pts: (EN ? ["Private university", "private universities and colleges"] : ["PTS", "perguruan tinggi swasta"]),
  negara: (EN ? ["State institution", "ministries, agencies, and state bodies"] : ["Lembaga negara", "kementerian, badan, dan lembaga negara"]),
  nonpemerintah: (EN ? ["Non-governmental institution", "research institutes, associations, and foundations outside government", "Non-governmental"] : ["Lembaga nonpemerintah", "lembaga riset, asosiasi, dan yayasan di luar pemerintah", "Nonpemerintah"]),
  swasta: (EN ? ["Private publisher", "companies and commercial publishers"] : ["Penerbit swasta", "PT, CV, dan penerbit komersial"]),
  belum: (EN ? ["Unclassified", "the available data are not enough to determine the type", "Unclear"] : ["Belum dikelompokkan", "data yang tersedia belum cukup untuk menentukan jenisnya", "Belum jelas"])
};
const jenisDari = x => x?.jenis || "belum";

// Alasan identitas sebuah profil penulis perlu dicek; kosong bila tidak ada tanda.
const ragu = o => new Set(o.nama.toLowerCase().split(/\s+/)).size === 1 ? (EN ? "Single name; the profile may cover more than one person" : "Nama tunggal, profil bisa memuat lebih dari satu orang") : web(o.orcid) ? "" : (EN ? "No ORCID; identity uncertain" : "Tanpa ORCID, identitas belum pasti");

let rincianPenulis = null;

// Bidang tulisan (uji coba): dibaca dari judul karya oleh scripts/bidang_penulis.py, dimuat saat profil dibuka.
let bidangPenulis = null;
const BIDANG_EN = { "Pidana": "Criminal law", "Tata negara": "Constitutional law", "Administrasi & pemerintahan": "Administrative law & government", "Perdata & kontrak": "Civil law & contracts", "Bisnis, perusahaan & perbankan": "Business, companies & banking", "Kekayaan intelektual": "Intellectual property", "Siber & teknologi": "Cyber & technology", "Islam & ekonomi syariah": "Islamic law & sharia economy", "Keluarga & waris": "Family & inheritance", "Agraria & pertanahan": "Agrarian & land law", "Lingkungan & sumber daya alam": "Environment & natural resources", "Internasional & HAM": "International law & human rights", "Ketenagakerjaan": "Labour law", "Adat & masyarakat": "Customary law & society", "Kesehatan": "Health law", "Perlindungan konsumen": "Consumer protection", "Anak, perempuan & kelompok rentan": "Children, women & vulnerable groups", "Acara & peradilan": "Procedure & courts", "Pajak & keuangan negara": "Tax & public finance", "Teori, filsafat & metode": "Theory, philosophy & methods" };
function pasangBidang(id) {
  const nomor = urutan;
  bidangPenulis ??= fetch("data/bidang.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  bidangPenulis.then(d => {
    const el = document.getElementById("bidangTulisan"), x = d.penulis[id];
    if (nomor !== urutan || !el || !x) return;
    const [n, hukum, lain, atas, baru] = x, nama = i => esc(EN ? BIDANG_EN[d.bidang[i]] || d.bidang[i] : d.bidang[i]);
    el.innerHTML = `<h2>${EN ? "Fields of writing" : "Bidang tulisan"} <span class="labelUji">${EN ? "Trial" : "Uji coba"}</span></h2>
  <ul class="ukur">${atas.map(([i, p]) => `<li><span>${nama(i)}</span><b>${p}%</b><span class="rel"><i style="width:${p}%"></i></span></li>`).join("")}</ul>
  ${baru ? `<p class="fakta">${EN ? `Since ${d.sejak}` : `Sejak ${d.sejak}`}: ${baru[1].map(([i, p]) => `${nama(i)} ${p}%`).join(", ")} (${EN ? `${angka(baru[0])} works` : `${angka(baru[0])} karya`}).</p>` : ""}
  <p class="fakta">${EN ? `Read automatically from the titles of ${angka(n)} of ${angka(hukum)} law works, including those outside the indexed journals${lain ? `. Another ${angka(lain)} work${jamak(lain)} outside law not counted` : ""}. Accuracy has not been tested. This shows topics written about, not expertise.` : `Dibaca otomatis dari judul ${angka(n)} dari ${angka(hukum)} karya hukumnya, termasuk di luar jurnal terindeks${lain ? `. ${angka(lain)} karya lain di luar hukum tidak dihitung` : ""}. Ketepatannya belum diuji. Ini topik yang ditulis, bukan penilaian kepakaran.`} <a href="#/metode/bidang">${EN ? "How it is read" : "Cara membacanya"}</a></p>`;
    el.hidden = false;
  }).catch(() => { bidangPenulis = null; }); // bagian tambahan: profil tetap utuh tanpa data ini
}

// Di bawah peringkat 200 selisih nilainya terlalu tipis untuk nomor urut, jadi penulis ditampilkan per kelompok, menurut abjad.
const BATAS_KELOMPOK = [200, 500, 1000];
const kelompokUrut = (no, batas = BATAS_KELOMPOK) => batas.findIndex(b => no <= b); // 0: bernomor
const rentangUrut = (k, batas = BATAS_KELOMPOK) => `${angka(batas[k - 1] + 1)}–${angka(batas[k])}`;
// Nomor keseluruhan tiap penulis di satu daftar; nilai yang sama mendapat nomor yang sama.
function nomorUrut(daftar, kol) {
  let no = 0, lalu = null;
  return new Map(daftar.map((b, i) => { if (b[kol] !== lalu) { no = i + 1; lalu = b[kol]; } return [b[0], no]; }));
}
// Laman penulis di daftar per bidang dipecah menurut dua angka terakhir ID (scripts/peringkat_bidang.py).
const pecahanProfil = new Map();
const muatPecahan = id => {
  const k = id.slice(-2);
  if (!pecahanProfil.has(k)) pecahanProfil.set(k, fetch(`data/profil/${k}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { pecahanProfil.delete(k); throw e; }));
  return pecahanProfil.get(k);
};
function halPenulis(id) {
  const o = papan?.orang?.[id], nomor = urutan;
  const utama = !o && Object.keys(papan?.orang || {}).find(a => papan.orang[a].gabung?.includes(id));
  if (utama) { location.replace(`#/penulis/${utama}`); return; } // profil yang sudah digabung
  document.title = `${o ? o.nama : EN ? "Author" : "Penulis"} | ${NAMA}`;
  isi.innerHTML = `${tabPenulis("penulis")}${EN ? `<p>Loading profile…</p>` : `<p>Memuat profil…</p>`}`;
  const tanpaProfil = () => { isi.innerHTML = `${tabPenulis("penulis")}${EN ? `<h1>Author not on this list</h1><p>Profiles are available only for authors who appear in the ranking or in a list by field. <a href="#/penulis">See the author ranking</a></p>` : `<h1>Penulis tidak ada di daftar ini</h1><p>Profil hanya tersedia untuk penulis yang masuk peringkat atau daftar per bidang. <a href="#/penulis">Lihat peringkat penulis</a></p>`}`; };
  const gagal = () => { if (nomor === urutan) isi.innerHTML = `<h1>${esc(o?.nama || (EN ? "Author" : "Penulis"))}</h1><p>${EN ? `The profile could not be loaded. Check your connection, then reload the page.` : `Profil tidak dapat dimuat. Periksa koneksi, lalu muat ulang halaman.`}</p>`; };
  if (!o) {
    muatPecahan(id).catch(e => { if (e.message === "404") return {}; throw e; }).then(h => h[id] ? [h[id]] : muatArsip(id).then(y => [null, y])).then(([x, y]) => {
      if (nomor !== urutan) return;
      if (y) gambarPenulis(id, y.o, y.d, y);
      else if (x?.ke) location.replace(`#/penulis/${x.ke}`);
      else if (x) gambarPenulis(id, x.o, x.d);
      else tanpaProfil();
    }).catch(e => e.message === "404" ? nomor === urutan && tanpaProfil() : gagal());
    return;
  }
  rincianPenulis ??= fetch("data/penulis.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  rincianPenulis.then(semua => { if (nomor === urutan) gambarPenulis(id, o, semua[id]); })
    .catch(() => { rincianPenulis = null; gagal(); });
}
// Peringkat penulis ini di daftar per bidang.
function pasangPosisi(id) {
  const nomor = urutan;
  Promise.all([muatPecahan(id), muatBidang("isi")]).then(([h, d]) => {
    const el = document.getElementById("posisiBidang"), x = h[id]?.b;
    if (nomor !== urutan || !el || !x) return;
    document.getElementById("badgePenulis")?.insertAdjacentHTML("beforeend", x.map(([b, no]) => capPeringkat(`#/bidang/${d.bidang[b][0]}`, namaBidang(d.bidang[b][1]), urutTeks(no, BATAS_BIDANG))).join(""));
    el.innerHTML = `<h2>${EN ? "Rank by field" : "Peringkat di bidang"} ${LABEL_UJI}</h2><ul class="daftarBidang">${x.map(([b, no]) => {
      const [s, n] = d.bidang[b], g = kelompokUrut(no, BATAS_BIDANG);
      return `<li><a href="#/bidang/${s}">${namaBidang(n)}</a><span>${g ? `${EN ? "group" : "kelompok"} ${rentangUrut(g, BATAS_BIDANG)}` : `${EN ? "rank" : "peringkat"} ${angka(no)}`}</span></li>`;
    }).join("")}</ul>`;
    el.hidden = false;
  }).catch(() => {}); // bagian tambahan
}

// Badge di bawah nama penulis: semua daftar peringkat yang memuatnya. Yang di bidang dimuat menyusul oleh pasangPosisi.
const urutTeks = (no, batas) => { const g = kelompokUrut(no, batas); return g ? rentangUrut(g, batas) : `#${angka(no)}`; };
function daftarUmum(id) {
  const J = papan.jendela.join("–");
  return [["bagi", 2, EN ? `Shared citations ${J}` : `Sitasi berbagi ${J}`], ["baru", 2, EN ? `New authors since ${papan.jendela[0]}` : `Penulis baru sejak ${papan.jendela[0]}`], ["semua", 4, EN ? "Total citations, all years" : "Total sitasi, semua tahun"], ["jendela", 4, EN ? `Total citations ${J}` : `Total sitasi ${J}`]]
    .map(([k, kol, t]) => [k, t, nomorUrut(papan.penulis[k], kol).get(id)]).filter(x => x[2]);
}
const capPeringkat = (href, t, u, sifat = "") => `<a class="capPeringkat" href="${href}"${sifat}>${t} <b>${u}</b></a>`;
const badgePenulis = id => `<div class="cap capPenulis" id="badgePenulis" role="group" aria-label="${EN ? "Listed in these rankings" : "Tercatat di peringkat"}">${daftarUmum(id).map(([k, t, no]) => capPeringkat("#/penulis", t, urutTeks(no), ` data-ukuran="${k}"`)).join("")}</div>`;
document.addEventListener("click", e => { const a = e.target.closest?.("a[data-ukuran]"); if (a) { pilih.penulis = a.dataset.ukuran; pilih.hal.penulis = 1; pilih.q.penulis = ""; } });

// Profil penulis yang sudah keluar dari semua daftar (scripts/arsip_penulis.py).
let namaArsip = null;
const muatNamaArsip = () => namaArsip ??= fetch("data/arsip/nama.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : []).catch(() => { namaArsip = null; return []; });
const muatArsip = id => muatNamaArsip().then(x => x.some(b => b[0] === id) ? fetch(`data/arsip/${id.slice(-2)}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(h => h[id]) : null);
function catatanArsip({ p, jendela, keluar }) {
  const J = jendela.join("–"), nama = { bagi: EN ? `Shared citations ${J}` : `Sitasi berbagi ${J}`, baru: EN ? `New authors since ${jendela[0]}` : `Penulis baru sejak ${jendela[0]}`, semua: EN ? "Total citations, all years" : "Total sitasi, semua tahun", jendela: EN ? `Total citations ${J}` : `Total sitasi ${J}` };
  const baris = p.map(x => x.length === 2 ? `${nama[x[0]]}: ${urutTeks(x[1])}` : `${namaBidang(x[1])}: ${urutTeks(x[2], BATAS_BIDANG)}`);
  return `<div class="catatan"><strong>${EN ? "Archived profile" : "Profil arsip"}</strong><p>${EN ? `Not in any ranking since the update of ${tgl(keluar)}. The figures below are the last ones recorded and are no longer updated.` : `Tidak masuk peringkat mana pun sejak pembaruan ${tgl(keluar)}. Angka di bawah adalah catatan terakhir dan tidak diperbarui lagi.`}</p>${baris.length ? `<p class="fakta">${EN ? "Last recorded ranks" : "Peringkat terakhir"}: ${baris.join("; ")}</p>` : ""}</div>`;
}

function gambarPenulis(id, o, d, arsip = null) {
  document.title = `${o.nama} | ${NAMA}`;
  const P = arsip?.jendela || papan.jendela, J = P.join("–"), [n, nilai, lo, hi, top] = d.nilai, cukup = n >= papan.penulis_cfg.min_artikel;
  const [nk, total, sendiri, bersih] = d.semua;
  const t0 = d.tahun[0][0], t1 = d.tahun.at(-1)[0], per = new Map(d.tahun), maks = Math.max(...d.tahun.map(t => t[1]));
  const deret = Array.from({ length: Math.min(10, t1 - t0 + 1) }, (_, i) => t1 - Math.min(9, t1 - t0) + i);
  const koreksi = `${REPO}/issues/new?title=${encodeURIComponent(`${EN ? `Author correction: ${o.nama}` : `Koreksi penulis: ${o.nama}`}`)}&body=${encodeURIComponent(`${EN ? `OpenAlex ID: ${id}\n\nWhat needs correcting (for example articles by someone else, a duplicate profile, the affiliation, or a request not to be shown):\n\nEvidence (links):\n` : `ID OpenAlex: ${id}\n\nYang perlu dikoreksi (misalnya artikel milik orang lain, profil ganda, afiliasi, atau permintaan agar tidak ditampilkan):\n\nBukti (tautan):\n`}`)}`;
  const no = nomorUrut(papan.penulis.bagi, 2).get(id), klp = no ? kelompokUrut(no) : 0, urutan = no && (klp ? `${rentangUrut(klp)}` : angka(no));
  isi.innerHTML = `${tabPenulis("penulis")}<p class="kembali"><a href="#/penulis">${EN ? `Back to the author list` : `Kembali ke daftar penulis`}</a></p>
  <div class="profil warnaPenulis"><div class="muka"><div class="isiMuka"><h1>${esc(o.nama)}</h1>
  <p id="afiliasiPenulis">${esc(lembaga(o.afiliasi) || (EN ? "Affiliation not recorded" : "Afiliasi tidak tercatat"))}</p>
  ${web(o.orcid) ? `<div class="cap"><a class="capOrcid" href="${esc(o.orcid)}" rel="noopener">ORCID ${esc(o.orcid.replace(/^https?:\/\/orcid\.org\//, ""))}</a></div>` : ""}${arsip ? "" : badgePenulis(id)}</div>
  <a class="blokLex" href="#/metode/penulis" ${EN ? `title="See how it is calculated"` : `title="Lihat cara hitung"`}>${cukup ? `<span class="hurufLex angkaBesar"><b>${kali(nilai)}</b></span>${EN ? `<span class="artiBlok">shared citations<b>${urutan ? `${klp ? "group" : "rank"} ${urutan}` : arsip ? "archived" : `outside the top ${angka(papan.penulis.bagi.length)}`}</b></span>` : `<span class="artiBlok">sitasi berbagi<b>${urutan ? `${klp ? "kelompok" : "peringkat"} ${urutan}` : arsip ? "arsip" : `di luar ${angka(papan.penulis.bagi.length)} besar`}</b></span>`}` : `<span class="artiBlok">${EN ? `<b>Not scored</b> only ${angka(n)} of ${papan.penulis_cfg.min_artikel} articles` : `<b>Belum dinilai</b> baru ${angka(n)} dari ${papan.penulis_cfg.min_artikel} artikel`}</span>`}</a></div>
  ${arsip ? catatanArsip(arsip) : ""}
  ${ragu(o) ? `<div class="catatan">${EN ? `<strong>Identity needs checking</strong>` : `<strong>Identitas perlu dicek</strong>`}<p>${ragu(o)}${EN ? `. OpenAlex assigns articles to profiles automatically.` : `. OpenAlex menggabungkan artikel ke profil secara otomatis.`}</p></div>` : ""}
  ${ubinPokok([
    [angka(nk), (EN ? "Articles" : "Artikel"), t0 === t1 ? t0 : `${t0}–${t1}`],
    [angka(bersih), (EN ? "Citations" : "Sitasi"), `${EN ? `without ${angka(sendiri)} self-citation${jamak(sendiri)}` : `tanpa ${angka(sendiri)} sitasi sendiri`}${total ? ` (${persen(sendiri, total)})` : ""}`],
    [angka(o.h), (EN ? "h-index" : "Indeks h"), (EN ? "from articles in this index" : "dari artikel di indeks ini")],
    [`${angka(top)}%`, (EN ? "In the top 10%" : "Di 10% teratas"), `${EN ? `of ${J} articles` : `dari artikel ${J}`}`],
    [angka(d.pertama[0]), ...(EN ? ["First author", `articles, ${angka(d.pertama[1])} citation${jamak(d.pertama[1])}`] : ["Penulis pertama", `artikel, ${angka(d.pertama[1])} sitasi`])],
    [kali(d.rata_penulis), ...(EN ? ["Authors per article", `on average, ${angka(d.sendirian)} single-authored`] : ["Penulis per artikel", `rata-rata, ${angka(d.sendirian)} ditulis sendiri`])]])}
  <p class="fakta periodeNilai">${EN ? `In ${J}: ${angka(n)} article${jamak(n)} and ${angka(d.jendela[3])} citation${jamak(d.jendela[3])} without self-citations.${cukup ? ` Shared citation interval: ${kali(lo)}–${kali(hi)}.` : ""} <a href="#/metode/penulis">How it is calculated</a>` : `Pada ${J}: ${angka(n)} artikel dan ${angka(d.jendela[3])} sitasi tanpa sitasi sendiri.${cukup ? ` Rentang sitasi berbaginya ${kali(lo)}–${kali(hi)}.` : ""} <a href="#/metode/penulis">Cara hitung</a>`}</p>
  <p class="aksi"><a class="tombol" href="https://openalex.org/${id}" rel="noopener"${EN ? `>View in OpenAlex<` : `>Lihat di OpenAlex<`}/a><a class="tombol" href="${esc(koreksi)}"${EN ? `>Report wrong data<` : `>Laporkan data keliru<`}/a></p>
  ${o.gabung ? `<p class="fakta">${EN ? `Combines ${angka(o.gabung.length + 1)} OpenAlex profiles of the same person: ` : `Gabungan ${angka(o.gabung.length + 1)} profil OpenAlex milik orang yang sama: `}${[id, ...o.gabung].map(a => `<a href="https://openalex.org/${a}" rel="noopener">${a}</a>`).join(", ")}. <a href="#/metode/penulis">${EN ? "How it is calculated" : "Cara hitung"}</a></p>` : ""}
  <div class="jajar"><section>${EN ? `<h2>Articles per year</h2>` : `<h2>Artikel per tahun</h2>`}
  <ol class="tahun">${deret.map(t => `<li${t < P[0] || t > P[1] ? ' class="luarJendela"' : ""}>${angka(per.get(t) || 0)}<i style="height:${Math.round(100 * (per.get(t) || 0) / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <p class="fakta ketTahun"><i></i>${J}${EN ? `, the scored period` : `, periode yang dinilai`}</p></section>
  <section>${EN ? `<h2>Journals published in</h2>` : `<h2>Jurnal tempat menulis</h2>`}
  <ul class="ukur">${d.jurnal.map(([jr, k]) => `<li><span>${tautJurnal(jr)}</span><b>${angka(k)}</b><span class="rel"><i style="width:${100 * k / d.jurnal[0][1]}%"></i></span>${EN ? `<span class="fakta">article${jamak(k)}</span></li>` : `<span class="fakta">artikel</span></li>`}`).join("")}</ul></section></div>
  <section id="posisiBidang" hidden></section>
  <section id="bidangTulisan" hidden></section>
  ${EN ? `<h2>Most cited articles</h2>` : `<h2>Artikel paling banyak disitasi</h2>`}
  <ol class="papan karya">${d.karya.map(([w, judul, t, jr, c, np]) => `<li><div><a class="nama" href="https://openalex.org/${w}" rel="noopener">${esc(judul)}</a><div class="fakta">${tautJurnal(jr)}, ${t}, ${np > 1 ? `${EN ? `${angka(np)} authors` : `${angka(np)} penulis`}` : (EN ? "single author" : "penulis tunggal")}</div></div><span class="skor">${EN ? `<b>${angka(c)}</b> citation${jamak(c)}` : `<b>${angka(c)}</b> sitasi`}</span></li>`).join("")}</ol>
  <p class="fakta">${EN ? `Only articles in journals indexed here are counted. Books, court decisions, and articles in other journals are not included. These figures are not designed to assess individual performance.` : `Hanya artikel di jurnal yang terindeks di sini yang dihitung. Buku, putusan, dan artikel di jurnal lain tidak termasuk. Angka ini tidak dirancang untuk menilai kinerja perorangan.`}</p></div>`;
  if (o.afiliasi) tautkanLembaga(document.getElementById("afiliasiPenulis"), lembaga(o.afiliasi));
  pasangBidang(id);
  pasangPosisi(id);
}

// Empat cara melihat penulis, sebagai tab yang sama di tiap halamannya.
function tabPenulis(kini) {
  const nomor = urutan, isiTab = [["penulis", "#/penulis", EN ? "Ranking" : "Peringkat", () => papan?.penulis.bagi.length],
    ["bidang", "#/bidang", EN ? "Fields" : "Bidang", () => muatBidang("isi").then(d => d.bidang.length)],
    ["lembaga", "#/lembaga", EN ? "Institutions" : "Lembaga", () => muatDataLembaga().then(d => d.nama.size)],
    ...(afil?.negara ? [["negara", "#/peta/dunia", EN ? "Countries" : "Negara", () => new Set(data.jurnal.filter(j => j.terindeks && afil.negara[j.id]).flatMap(j => afil.negara[j.id][3].map(x => x[0])).filter(k => k !== "ID")).size]] : [])];
  isiTab.forEach(([k, , , hitung]) => Promise.resolve().then(hitung).then(n => {
    const el = nomor === urutan && document.querySelector(`.tabPenulis [data-tab="${k}"] span`);
    if (el && n) el.textContent = angka(n);
  }).catch(() => {})); // jumlahnya hanya pelengkap
  return `<nav class="tabPenulis" aria-label="${EN ? "Ways to view authors" : "Cara melihat penulis"}">${isiTab.map(([k, t, n]) => `<a href="${t}" data-tab="${k}"${k === kini ? ' aria-current="page"' : ""}><b>${n}</b> <span></span></a>`).join("")}</nav>`;
}
function halDaftarPenulis(kel = "") {
  if (!papan) { isi.innerHTML = `${EN ? `<h1>Ranking not available yet</h1><p>The calculation is not finished. <a href="#/">Back to the journal list</a></p>` : `<h1>Peringkat belum tersedia</h1><p>Perhitungannya belum selesai. <a href="#/">Kembali ke daftar jurnal</a></p>`}`; return; }
  const J = papan.jendela.join("–"), jenisSemua = JENIS_LEMBAGA(), milik = b => jenisDari(papan.orang[b[0]]), masuk = b => !kel || milik(b) === kel;
  const pasang = () => {
    if (pilih.kel !== kel) { pilih.kel = kel; pilih.hal.penulis = 1; }
    document.title = `${EN ? `Law authors${kel ? `: ${jenisSemua[kel][0]}` : ""} |` : `Penulis hukum${kel ? ` ${jenisSemua[kel][0]}` : ""} |`} ${NAMA}`;
  };
  pasang();
  const ukuranPenulis = [["bagi", EN ? "Shared citations" : "Sitasi berbagi", J], ["baru", EN ? "New authors" : "Penulis baru", `${EN ? "since" : "sejak"} ${papan.jendela[0]}`],
    ["semua", EN ? "Total citations" : "Total sitasi", EN ? "all years" : "semua tahun"], ["jendela", EN ? "Total citations" : "Total sitasi", J]];
  isi.innerHTML = `${tabPenulis("penulis")}<h1 id="judulPenulis">${EN ? "Law authors" : "Penulis hukum"}</h1>
  <p id="totalPenulis"></p>
  <div class="alat alatPenulis">${kotakCari("penulis", ...(EN ? ["Search authors", "Name or affiliation"] : ["Cari penulis", "Nama atau afiliasi"]))}<label class="periode">${EN ? "Affiliation type" : "Jenis afiliasi"}<select id="kelompok"></select></label>
  <div class="pilihUkuran" id="ukuranPenulis" role="group" aria-label="${EN ? "Order by" : "Urutkan menurut"}">${ukuranPenulis.map(([v, t, k]) => `<button type="button" data-ukuran="${v}"><b>${t}</b> <span>${k}</span></button>`).join("")}</div></div>
  <p class="ringkasUkuran"><span id="uraian"></span> ${EN ? "Not a measure of quality." : "Bukan ukuran mutu."}</p>
  <details class="caraBaca"><summary>${EN ? "How to read this list" : "Cara membaca daftar ini"}</summary><p id="rincian"></p><p id="ringkas"></p><p><a href="#/metode/penulis">${EN ? "Full calculation method" : "Cara hitung selengkapnya"}</a></p></details>
  <div id="papan" class="awalDaftar" tabindex="-1"></div>${NAV}<div id="luarPapan"></div>`;
  // Jumlah penulis yang tercatat, setara dengan jumlah jurnal di halaman depan.
  muatNamaPenulis().catch(() => []).then(lain => {
    const el = document.getElementById("judulPenulis"), n = new Set([...Object.keys(papan.orang), ...lain.map(b => b[0])]).size;
    if (el) el.textContent = EN ? `${angka(n)} law authors` : `${angka(n)} penulis hukum`;
  });
  muatDataLembaga().then(d => {
    const t = document.getElementById("totalPenulis");
    if (t && d.total) t.innerHTML = EN ? `with a profile, out of <b>${angka(d.total[1])}</b> authors in indexed journals (<b>${angka(d.total[0])}</b> in ${d.jendela.join("–")})` : `punya profil, dari <b>${angka(d.total[1])}</b> penulis di jurnal terindeks (<b>${angka(d.total[0])}</b> pada ${d.jendela.join("–")})`;
  }).catch(() => {});
  // Penulis yang cocok dengan pencarian dan punya profil, tetapi tidak ada di daftar yang sedang dibuka (kebanyakan dari daftar per bidang).
  const gambarLuar = () => {
    const nomor = urutan, wadah = document.getElementById("luarPapan"), q = pilih.q.penulis || "", kata = lipat(q).split(/\s+/).filter(Boolean);
    wadah.innerHTML = "";
    if (kata.join("").length < 3) return;
    Promise.all([muatNamaPenulis(), muatBidang("isi"), muatNamaArsip()]).then(([semua, d, arsip]) => {
      if (nomor !== urutan || q !== pilih.q.penulis) return;
      const ada = new Set(papan.penulis[pilih.penulis].map(b => b[0])), kenal = new Set(semua.map(b => b[0]));
      const lain = Object.entries(papan.orang).filter(([a]) => !kenal.has(a)).map(([a, o]) => [a, o.nama, o.afiliasi, o.jenis]);
      const x = [...semua, ...lain, ...arsip.map(([a, nama, af, jenis, t]) => [a, nama, af, jenis, null, null, undefined, t])].filter(b => !ada.has(b[0]) && (!kel || jenisDari({ jenis: b[3] }) === kel) && (t => kata.every(k => t.includes(k)))(lipat(`${b[1]} ${b[2] || ""} ${lembaga(b[2]) || ""}`)))
        .sort((a, b) => a[1].localeCompare(b[1], "id"));
      if (!x.length) return;
      const top = angka(papan.penulis[pilih.penulis].length), sisa = x.length - PER;
      const kosong = document.querySelector("#papan > p");
      if (kosong) kosong.textContent = EN ? `Not among the top ${top} authors.` : `Tidak ada di antara ${top} penulis teratas.`;
      wadah.innerHTML = `<h2>${EN ? `Outside this top ${top}` : `Di luar ${top} penulis ini`}</h2><p class="redup">${EN ? `${angka(x.length)} matching author${jamak(x.length)} with a profile, listed alphabetically.` : `${angka(x.length)} penulis cocok dan punya profil, disusun menurut abjad.`}</p>
  <ul class="luarPenerbit">${x.slice(0, PER).map(([a, nama, af, , n, nilai, b, no]) => {
        const bid = b === undefined ? null : d.bidang[b], g = bid && kelompokUrut(no, BATAS_BIDANG);
        return `<li><a class="nama" href="#/penulis/${a}">${esc(nama)}</a><span class="fakta">${esc(lembaga(af) || (EN ? "Affiliation not recorded" : "Afiliasi tidak tercatat"))}</span>${bid ? `<span class="fakta">${namaBidang(bid[1])}: ${g ? `${EN ? "group" : "kelompok"} ${rentangUrut(g, BATAS_BIDANG)}` : `${EN ? "rank" : "peringkat"} ${angka(no)}`}</span>` : b === undefined && no ? `<span class="fakta">${EN ? "Archived, not in any ranking since" : "Arsip, tidak masuk peringkat sejak"} ${tgl(no)}</span>` : daftarUmum(a).map(([, t, no]) => `<span class="fakta">${t}: ${urutTeks(no)}</span>`).join("")}</li>`;
      }).join("")}</ul>${sisa > 0 ? `<p class="fakta">${EN ? `${angka(sisa)} more. Add another word to narrow the search.` : `Masih ada ${angka(sisa)} lagi. Tambahkan kata untuk mempersempit pencarian.`}</p>` : ""}`;
    }).catch(() => {}); // bagian tambahan
  };
  const gambar = () => {
    gambarLuar();
    const el = document.getElementById("papan"), ukuran = pilih.penulis, seluruh = papan.penulis[ukuran];
    document.querySelectorAll("#ukuranPenulis button").forEach(b => b.setAttribute("aria-pressed", b.dataset.ukuran === ukuran));
    const min = papan.penulis_cfg.min_artikel, [uraian, rincian] = {
      bagi: EN ? [`Citations compared with the average for the publication year, then divided among the authors. Minimum ${min} articles.`, "A score of 10 equals ten single-authored articles with average citations. The smaller figures show the range of uncertainty."]
        : [`Sitasi dibanding rata-rata tahun terbitnya, lalu dibagi rata ke para penulis. Minimal ${min} artikel.`, "Nilai 10 setara dengan sepuluh artikel tunggal yang sitasinya rata-rata. Angka kecil di bawahnya adalah rentang ketidakpastian."],
      baru: EN ? [`Authors whose first article in an indexed journal appeared in ${papan.jendela[0]} or later, by shared citations.`, "Some may have been writing elsewhere for a long time."]
        : [`Penulis yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya, menurut sitasi berbagi.`, "Sebagian mungkin sudah lama menulis di tempat lain."]
    }[ukuran] || (EN ? ["Number of citations to their articles in indexed journals, without self-citations.", "This measure favours authors who have long been active, write a lot, or often write in large groups."]
      : ["Jumlah sitasi ke artikelnya di jurnal terindeks, tanpa sitasi sendiri.", "Ukuran ini menguntungkan penulis yang sudah lama aktif, banyak menulis, atau sering menulis beramai-ramai."]);
    document.getElementById("uraian").textContent = uraian;
    document.getElementById("rincian").textContent = rincian;
    const cocokCari = pencocok("penulis", b => { const o = papan.orang[b[0]]; return lipat(`${o.nama} ${o.afiliasi || ""} ${lembaga(o.afiliasi) || ""}`); });
    const ketemu = seluruh.filter(cocokCari), jumlah = {};
    ketemu.forEach(b => { const k = milik(b); jumlah[k] = (jumlah[k] || 0) + 1; });
    document.getElementById("kelompok").innerHTML = [["", [(EN ? "All" : "Semua")]], ...Object.entries(jenisSemua)].filter(([k]) => !k || jumlah[k] || k === kel)
      .map(([k, [t, , p]]) => `<option value="${k}"${k === kel ? " selected" : ""}>${p || t} (${angka(k ? jumlah[k] || 0 : ketemu.length)})</option>`).join("");
    document.getElementById("ringkas").textContent = `${jenisSemua[kel]?.[1] ? `${jenisSemua[kel][0]}: ${jenisSemua[kel][1]}. ` : ""}${EN ? `Groups follow the affiliation in the OpenAlex profile. The list holds the overall top ${angka(seluruh.length)} authors; others who have a profile can be found by searching their name. "No ORCID" or "Single name" means the identity is uncertain.` : `Kelompok mengikuti afiliasi di profil OpenAlex. Daftar ini memuat ${angka(seluruh.length)} penulis teratas; penulis lain yang punya profil bisa ditemukan lewat pencarian nama. Tanda "Tanpa ORCID" atau "Nama tunggal" berarti identitasnya belum pasti.`}`;
    const berbagi = ukuran === "bagi" || ukuran === "baru", kol = berbagi ? 2 : 4;
    const umum = nomorUrut(seluruh, kol), dalam = nomorUrut(seluruh.filter(masuk), kol), klp = b => kelompokUrut(umum.get(b[0]));
    const baris = seluruh.filter(b => masuk(b) && cocokCari(b)).map(b => [dalam.get(b[0]), b, klp(b)])
      .sort((x, y) => x[2] - y[2] || (x[2] ? papan.orang[x[1][0]].nama.localeCompare(papan.orang[y[1][0]].nama, "id") : 0));
    const awal = halaman(baris.length, pilih.hal.penulis, n => { pilih.hal.penulis = n; gambar(); });
    if (!baris.length) { el.innerHTML = `<p>${EN ? `No match among the top ${angka(seluruh.length)} authors. Try another name, or change the affiliation type and measure.` : `Tidak ada yang cocok di antara ${angka(seluruh.length)} penulis teratas. Coba nama lain, atau ubah jenis afiliasi dan ukurannya.`}</p>`; return; }
    const puncak = Math.max(...seluruh.map(b => b[kol]));
    const judulKelompok = k => `<li class="kelompokUrut"><h2>${EN ? `Ranks ${rentangUrut(k)}` : `Peringkat ${rentangUrut(k)}`}</h2><p>${EN ? "Listed alphabetically, because the differences in score are too small for exact ranks." : "Disusun menurut abjad, karena selisih nilainya terlalu tipis untuk nomor urut."}</p></li>`;
    el.innerHTML = `<ol class="papan berpita">${baris.slice(awal, awal + PER).map(([no, b, k], i, h) => {
      const id = b[0], o = papan.orang[id];
      return `${k && (!i || h[i - 1][2] !== k) ? judulKelompok(k) : ""}<li${k ? ' class="tanpaNo"' : ""}>${k ? "" : `<span class="no${no <= 3 ? " puncak" : ""}">${no}</span>`}<div><a class="nama" href="#/penulis/${id}">${esc(o.nama)}</a>
      <div class="fakta">${esc(lembaga(o.afiliasi) || (EN ? "Affiliation not recorded" : "Afiliasi tidak tercatat"))}</div>
      <span class="rel"><i style="width:${Math.max(.5, 100 * b[kol] / puncak)}%"></i></span>
      <div class="fakta">${berbagi ? `${EN ? `<b>${angka(b[1])}</b> articles, <b>${angka(b[5])}%</b> in the top 10%` : `<b>${angka(b[1])}</b> artikel, <b>${angka(b[5])}%</b> di 10% teratas`}` : `${EN ? `<b>${angka(b[1])}</b> articles, <b>${angka(b[2])}</b> citations (${b[2] ? Math.round(100 * b[3] / b[2]) : 0}% self)` : `<b>${angka(b[1])}</b> artikel, <b>${angka(b[2])}</b> sitasi (${b[2] ? Math.round(100 * b[3] / b[2]) : 0}% sendiri)`}`}</div>${ragu(o) ? `<div class="cap"><span class="capRagu" title="${ragu(o)}">${web(o.orcid) ? (EN ? "Single name" : "Nama tunggal") : (EN ? "No ORCID" : "Tanpa ORCID")}</span></div>` : ""}</div>
      <span class="skor">${berbagi ? `<b>${kali(b[2])}</b> ${kali(b[3])}–${kali(b[4])}` : `${EN ? `<b>${angka(b[4])}</b> citations` : `<b>${angka(b[4])}</b> sitasi`}`}</span></li>`;
    }).join("")}</ol>`;
  };
  document.getElementById("cariPapan").addEventListener("input", e => { pilih.q.penulis = e.target.value; pilih.hal.penulis = 1; gambar(); });
  document.getElementById("kelompok").addEventListener("change", e => {
    kel = e.target.value;
    history.replaceState(null, "", `#/penulis${kel ? `/${kel}` : ""}`); // tautan tetap bisa dibagikan
    pasang();
    gambar();
  });
  document.getElementById("ukuranPenulis").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { pilih.penulis = b.dataset.ukuran; pilih.hal.penulis = 1; gambar(); } });
  gambar();
}

// Lembaga penulis: scripts/lembaga_penulis.py. Jumlah seluruh penulisnya dari data itu; yang dirinci hanya penulis yang punya profil.
const negaraLembaga = k => k ? namaNegara(k) : "";
// Jenis lembaga; untuk lembaga luar negeri, nama negaranya.
const keteranganLembaga = x => jenisDari(x) === "luar" ? negaraLembaga(x.negara) || JENIS_LEMBAGA().luar[0] : JENIS_LEMBAGA()[jenisDari(x)]?.[0] || "";
let dataLembaga = null;
const muatDataLembaga = () => dataLembaga ??= fetch("data/lembaga.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => {
    const namaLama = new Map(Object.entries(LEMBAGA).map(([lama, kini]) => [kini, lama])); // nama di OpenAlex tetap bisa dicari
    const m = new Map(d.lembaga.map(([k, nama, jenis, kini, semua, artikel, negara]) => [nama, { k, nama, jenis, kini, semua, artikel, negara, orang: [], cari: lipat(`${nama} ${namaLama.get(nama) || ""} ${jenis === "luar" ? negaraLembaga(negara) : ""}`) }]));
    return { jendela: d.jendela, total: d.penulis, nama: m, kode: new Map([...m.values()].map(x => [x.k, x])) };
  }).catch(e => { dataLembaga = null; throw e; });
let orangLembaga = null;
const muatOrangLembaga = () => orangLembaga ??= Promise.all([muatDataLembaga(), muatNamaPenulis().catch(() => []), muatBidang("isi").catch(() => null)]).then(([d, lain, isiBidang]) => {
  const bagi = nomorUrut(papan.penulis.bagi, 2), bidang = new Map(lain.map(b => [b[0], [b[6], b[7]]])), sudah = new Set();
  const tambah = (id, nama, afiliasi) => {
    const x = d.nama.get(lembaga(afiliasi));
    if (!x || sudah.has(id)) return;
    sudah.add(id);
    x.orang.push({ id, nama, no: bagi.get(id) || 0, bidang: isiBidang && bidang.get(id) });
  };
  Object.entries(papan.orang).forEach(([id, o]) => tambah(id, o.nama, o.afiliasi));
  lain.forEach(b => tambah(b[0], b[1], b[2]));
  for (const x of d.nama.values()) x.seribu = x.orang.filter(o => o.no).length;
  return { ...d, isiBidang };
}).catch(e => { orangLembaga = null; throw e; });
const JENIS_LEMBAGA = () => ({ ...KELOMPOK, luar: [EN ? "Outside Indonesia" : "Luar negeri", "", EN ? "Outside Indonesia" : "Luar negeri"] });
const URUT_LEMBAGA = {
  kini: [EN ? "Most authors" : "Penulis terbanyak", (a, b) => b.kini - a.kini || b.semua - a.semua],
  profil: [EN ? "Most authors with a profile" : "Penulis berprofil terbanyak", (a, b) => b.orang.length - a.orang.length || b.kini - a.kini],
  seribu: [EN ? "Most in the top ranking" : "Terbanyak di peringkat teratas", (a, b) => b.seribu - a.seribu || b.orang.length - a.orang.length],
  artikel: [EN ? "Most articles" : "Artikel terbanyak", (a, b) => b.artikel - a.artikel],
  nama: [EN ? "Name" : "Nama", (a, b) => a.nama.localeCompare(b.nama, "id")]
};
const saringLembaga = { q: "", jenis: "", urut: "kini", hal: 1 };
function halDaftarLembaga() {
  const nomor = urutan, judul = EN ? "Authors by institution" : "Penulis per lembaga", f = saringLembaga;
  document.title = `${judul} | ${NAMA}`;
  isi.innerHTML = `${tabPenulis("lembaga")}<h1>${judul}</h1><p>${EN ? "Loading…" : "Memuat…"}</p>`;
  muatOrangLembaga().then(d => {
    if (nomor !== urutan) return;
    const J = d.jendela.join("–"), semua = [...d.nama.values()], jenisSemua = JENIS_LEMBAGA();
    isi.innerHTML = `${tabPenulis("lembaga")}<h1>${judul}</h1>
  <p>${EN ? `Universities and other institutions whose authors wrote in indexed law journals in ${J}. This is a count, not a measure of quality. <a href="#/metode/lembaga">How it is counted</a>` : `Universitas dan lembaga lain yang penulisnya menulis di jurnal hukum terindeks pada ${J}. Ini hitungan jumlah, bukan ukuran mutu. <a href="#/metode/lembaga">Cara menghitungnya</a>`}</p>
  <form class="alat" id="alatLembaga">
    <label class="cari">${EN ? "Search institutions" : "Cari lembaga"}<input type="search" name="q" value="${esc(f.q)}" placeholder="${EN ? "University or country" : "Nama universitas atau negara"}" autocomplete="off"></label>
    <label>${EN ? "Type" : "Jenis"}<select name="jenis"></select></label>
    <label class="urutkan">${EN ? "Sort by" : "Urutkan"}<select name="urut">${Object.entries(URUT_LEMBAGA).map(([k, [t]]) => `<option value="${k}"${f.urut === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  </form>
  <div class="hitung awalDaftar" tabindex="-1"><p id="jumlah" aria-live="polite"></p></div>
  <ul class="daftar penerbit daftarLembaga" id="daftar"></ul>${NAV}`;
    const form = document.getElementById("alatLembaga");
    const gambar = () => {
      const kata = lipat(f.q).split(/\s+/).filter(Boolean), ketemu = semua.filter(x => kata.every(k => x.cari.includes(k)));
      form.jenis.innerHTML = [["", [EN ? "All" : "Semua"]], ...Object.entries(jenisSemua)].filter(([k]) => !k || k === f.jenis || ketemu.some(x => jenisDari(x) === k)).map(([k, [t, , p]]) => `<option value="${k}"${f.jenis === k ? " selected" : ""}>${p || t} (${angka(ketemu.filter(x => !k || jenisDari(x) === k).length)})</option>`).join("");
      const h = ketemu.filter(x => !f.jenis || jenisDari(x) === f.jenis).sort(URUT_LEMBAGA[f.urut][1]);
      document.getElementById("jumlah").textContent = EN ? `${angka(h.length)} institution${jamak(h.length)}` : `${angka(h.length)} lembaga`;
      const awal = halaman(h.length, f.hal, n => { f.hal = n; gambar(); });
      document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(x => `<li><div class="blokBaris lembaga penulisLembaga"><b>${angka(x.kini)}</b><span>${EN ? `author${jamak(x.kini)}` : "penulis"}</span></div><div>
      <a class="nama" href="#/lembaga/${x.k}">${esc(x.nama)}</a>
      <div class="fakta">${[esc(keteranganLembaga(x)), EN ? `<b>${angka(x.artikel)}</b> article${jamak(x.artikel)}` : `<b>${angka(x.artikel)}</b> artikel`].filter(Boolean).join(", ")}</div>
      <div class="fakta">${EN ? `<b>${angka(x.orang.length)}</b> with a profile, <b>${angka(x.seribu)}</b> in the top ${angka(papan.penulis.bagi.length)}` : `<b>${angka(x.orang.length)}</b> punya profil, <b>${angka(x.seribu)}</b> di ${angka(papan.penulis.bagi.length)} teratas`}</div></div></li>`).join("") || `<li><p>${EN ? "No matching institutions. Change the keywords or the type." : "Tidak ada lembaga yang cocok. Ubah kata kunci atau jenisnya."}</p></li>`;
    };
    form.addEventListener("submit", e => { e.preventDefault(); document.activeElement.blur(); });
    form.addEventListener("input", e => { f[e.target.name] = e.target.value; f.hal = 1; gambar(); });
    gambar();
  }).catch(() => { if (nomor === urutan) isi.innerHTML = `${tabPenulis("lembaga")}<h1>${judul}</h1><p>${EN ? "This list could not be loaded." : "Daftar ini gagal dimuat."} <a href="#/penulis">${EN ? "Back to the author list" : "Kembali ke daftar penulis"}</a></p>`; });
}
function halLembaga(k) {
  const nomor = urutan;
  document.title = `${EN ? "Institution" : "Lembaga"} | ${NAMA}`;
  isi.innerHTML = `${tabPenulis("lembaga")}<p>${EN ? "Loading profile…" : "Memuat profil…"}</p>`;
  muatOrangLembaga().then(d => {
    if (nomor !== urutan) return;
    const x = d.kode.get(k);
    // Alamat lama yang memakai nama Inggris diarahkan ke nama Indonesianya.
    const lama = !x && Object.keys(LEMBAGA).find(n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === k), tuju = lama && d.nama.get(LEMBAGA[lama]);
    if (tuju) { location.replace(`#/lembaga/${tuju.k}`); return; }
    if (!x) { isi.innerHTML = `${tabPenulis("lembaga")}<h1>${EN ? "Institution not found" : "Lembaga tidak ditemukan"}</h1><p>${EN ? "It is not in the current data, or its name has changed." : "Lembaga ini tidak ada dalam data saat ini, atau namanya sudah berubah."} <a href="#/lembaga">${EN ? "See all institutions" : "Lihat semua lembaga"}</a></p>`; return; }
    document.title = `${x.nama} | ${NAMA}`;
    const J = d.jendela.join("–"), top = papan.penulis.bagi.length, pn = Object.entries(data.penerbit || {}).find(([, n]) => n === x.nama)?.[0];
    const jurnal = pn ? data.jurnal.filter(j => j.pn === pn).length : 0;
    const orang = [...x.orang].sort((a, b) => !a.no - !b.no || (a.no && b.no ? kelompokUrut(a.no) - kelompokUrut(b.no) || (kelompokUrut(a.no) ? 0 : a.no - b.no) : 0) || a.nama.localeCompare(b.nama, "id"));
    isi.innerHTML = `${tabPenulis("lembaga")}<p class="kembali"><a href="#/lembaga">${EN ? "Back to the institution list" : "Kembali ke daftar lembaga"}</a></p>
  <div class="profil warnaPenulis"><div class="muka"><div class="isiMuka"><h1>${esc(x.nama)}</h1><p>${esc(keteranganLembaga(x))}</p></div>
  <a class="blokLex" href="#/metode/lembaga"><span class="hurufLex angkaBesar"><b>${angka(x.kini)}</b></span><span class="artiBlok">${EN ? `law author${jamak(x.kini)}<b>${J}</b>` : `penulis hukum<b>${J}</b>`}</span></a></div>
  ${ubinPokok([
      [angka(x.semua), EN ? "Authors, all years" : "Penulis, semua tahun", EN ? "in indexed journals" : "di jurnal terindeks"],
      [angka(x.artikel), EN ? "Articles" : "Artikel", J],
      [angka(x.orang.length), EN ? "With a profile" : "Punya profil", EN ? "listed in a ranking" : "masuk salah satu peringkat"],
      [angka(x.seribu), EN ? `In the top ${angka(top)}` : `Di ${angka(top)} teratas`, EN ? "by shared citations" : "menurut sitasi berbagi"]])}
  ${jurnal ? `<p class="aksi"><a class="tombol" href="#/penerbit/${pn}">${EN ? `See its ${angka(jurnal)} law journal${jamak(jurnal)}` : `Lihat ${angka(jurnal)} jurnal hukumnya`}</a></p>` : ""}
  <h2>${EN ? "Authors with a profile" : "Penulis yang punya profil"}</h2>
  ${orang.length ? `<p class="redup">${EN ? "Ranked authors first, the rest alphabetically. Other authors of this institution are counted above but have no profile." : "Yang berperingkat lebih dulu, sisanya menurut abjad. Penulis lain dari lembaga ini dihitung di atas, tetapi tidak punya profil."}</p>
  <div class="alat alatPenulis"><label class="periode cariPapan">${EN ? "Search authors" : "Cari penulis"}<input type="search" id="cariOrang" placeholder="${EN ? "Name" : "Nama"}" autocomplete="off"></label></div>
  <ul class="luarPenerbit awalDaftar" id="orangLembaga" tabindex="-1"></ul>${NAV}` : `<p>${EN ? "None of its authors is listed in a ranking yet." : "Belum ada penulisnya yang masuk peringkat."}</p>`}</div>`;
    if (!orang.length) return;
    let hal = 1, q = "";
    const gambar = () => {
      const kata = lipat(q).split(/\s+/).filter(Boolean), h = orang.filter(o => kata.every(w => lipat(o.nama).includes(w)));
      const awal = halaman(h.length, hal, n => { hal = n; gambar(); });
      document.getElementById("orangLembaga").innerHTML = h.slice(awal, awal + PER).map(o => {
        const cap = [o.no && `${EN ? "Shared citations" : "Sitasi berbagi"} <b>${urutTeks(o.no)}</b>`, o.bidang && `${namaBidang(d.isiBidang.bidang[o.bidang[0]][1])} <b>${urutTeks(o.bidang[1], BATAS_BIDANG)}</b>`].filter(Boolean);
        const c = cap.length ? cap : daftarUmum(o.id).slice(0, 1).map(([, t, no]) => `${t} <b>${urutTeks(no)}</b>`);
        return `<li><a class="nama" href="#/penulis/${o.id}">${esc(o.nama)}</a><div class="cap">${c.map(t => `<span class="capPeringkat">${t}</span>`).join("")}</div></li>`;
      }).join("") || `<li><p>${EN ? "No matching authors." : "Tidak ada penulis yang cocok."}</p></li>`;
    };
    document.getElementById("cariOrang").addEventListener("input", e => { q = e.target.value; hal = 1; gambar(); });
    gambar();
  }).catch(() => { if (nomor === urutan) isi.innerHTML = `<h1>${EN ? "Institution" : "Lembaga"}</h1><p>${EN ? "The profile could not be loaded. Reload the page." : "Profil tidak dapat dimuat. Muat ulang halaman."}</p>`; });
}
// Afiliasi di profil penulis dan nama penerbit ditautkan ke halaman lembaganya bila ada.
function tautkanLembaga(el, nama) {
  muatDataLembaga().then(d => { const x = d.nama.get(nama); if (x && el?.isConnected) el.innerHTML = `<a href="#/lembaga/${x.k}">${esc(nama)}</a>`; }).catch(() => {});
}

// Penulis per bidang (uji coba): scripts/peringkat_bidang.py. Satu berkas kecil tiap bidang, dimuat saat dibuka.
const BATAS_BIDANG = [50, 200, 500], berkasBidang = new Map();
const muatBidang = k => {
  if (!berkasBidang.has(k)) berkasBidang.set(k, fetch(`data/bidang/${k}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { berkasBidang.delete(k); throw e; }));
  return berkasBidang.get(k);
};
let namaPenulis = null;
const muatNamaPenulis = () => namaPenulis ??= fetch("data/profil/nama.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { namaPenulis = null; throw e; });
const namaBidang = n => esc(EN ? BIDANG_EN[n] || n : n);
const LABEL_UJI = `<span class="labelUji">${EN ? "Trial" : "Uji coba"}</span>`;
function halBidang(k) {
  const nomor = urutan, judul = EN ? "Authors by field of law" : "Penulis per bidang hukum";
  document.title = `${judul} | ${NAMA}`;
  isi.innerHTML = `${tabPenulis("bidang")}<h1>${judul}</h1><p>${EN ? "Loading…" : "Memuat…"}</p>`;
  const gagal = () => { if (nomor === urutan) isi.innerHTML = `${tabPenulis("bidang")}<h1>${judul}</h1><p>${EN ? "This list is not available yet, or could not be loaded." : "Daftar ini belum tersedia, atau gagal dimuat."} <a href="#/penulis">${EN ? "Back to the author list" : "Kembali ke daftar penulis"}</a></p>`; };
  muatBidang("isi").then(d => {
    if (nomor !== urutan) return;
    const x = k && d.bidang.find(b => b[0] === k);
    if (!x) {
      isi.innerHTML = `${tabPenulis("bidang")}<h1>${judul} ${LABEL_UJI}</h1>
  <p>${EN ? `Up to ${d.maks} authors in each field, by articles published in ${d.jendela.join("–")}. Fields are read from titles, and their accuracy has not been tested.` : `Hingga ${d.maks} penulis di tiap bidang, dari artikel terbitan ${d.jendela.join("–")}. Bidang dibaca dari judul, dan ketepatannya belum diuji.`} <a href="#/metode/bidang">${EN ? "How it is calculated" : "Cara hitung"}</a></p>
  <ul class="daftarBidang">${d.bidang.map(([s, n, j]) => `<li><a href="#/bidang/${s}">${namaBidang(n)}</a><span>${angka(j)} ${EN ? `author${jamak(j)}` : "penulis"}</span></li>`).join("")}</ul>`;
      return;
    }
    return muatBidang(k).then(h => { if (nomor === urutan) gambarBidang(x, d, h); });
  }).catch(gagal);
}
function gambarBidang([k, nama, jumlah], d, h) {
  if (pilih.bidang !== k) { pilih.bidang = k; pilih.q.bidang = ""; pilih.hal.bidang = 1; }
  document.title = `${EN ? BIDANG_EN[nama] || nama : nama} | ${NAMA}`;
  isi.innerHTML = `${tabPenulis("bidang")}<p class="kembali"><a href="#/bidang">${EN ? "All fields" : "Semua bidang"}</a></p><h1>${namaBidang(nama)} ${LABEL_UJI}</h1>
  <p>${EN ? `${angka(jumlah)} author${jamak(jumlah)} who write consistently in this field: at least ${d.min_artikel} articles in ${d.jendela.join("–")}, making up at least ${d.min_porsi}% of their articles. Ordered by shared citations of their articles in this field. This is not a certificate of expertise.` : `${angka(jumlah)} penulis yang konsisten menulis di bidang ini: sedikitnya ${d.min_artikel} artikel pada ${d.jendela.join("–")}, dan sedikitnya ${d.min_porsi}% dari artikelnya. Diurutkan menurut sitasi berbagi artikelnya di bidang ini. Daftar ini bukan pengakuan kepakaran.`} <a href="#/metode/bidang">${EN ? "How it is calculated" : "Cara hitung"}</a></p>
  <div class="alat">${kotakCari("bidang", ...(EN ? ["Search authors", "Name or affiliation"] : ["Cari penulis", "Nama atau afiliasi"]))}</div>
  <div id="papan" class="awalDaftar" tabindex="-1"></div>${NAV}`;
  const no = nomorUrut(h, 5), puncak = Math.max(...h.map(b => b[5]), .1);
  const gambar = () => {
    const cocok = pencocok("bidang", b => lipat(`${b[1]} ${b[2] || ""} ${lembaga(b[2]) || ""}`)), klp = b => kelompokUrut(no.get(b[0]), BATAS_BIDANG);
    const baris = h.filter(cocok).map(b => [b, klp(b)]).sort((x, y) => x[1] - y[1] || (x[1] ? x[0][1].localeCompare(y[0][1], "id") : 0));
    const awal = halaman(baris.length, pilih.hal.bidang, n => { pilih.hal.bidang = n; gambar(); });
    document.getElementById("papan").innerHTML = baris.length ? `<ol class="papan berpita">${baris.slice(awal, awal + PER).map(([b, g], i, s) => {
      const [id, nm, af, orcid, n, v, lo, hi, porsi] = b, tanda = ragu({ nama: nm, orcid });
      return `${g && (!i || s[i - 1][1] !== g) ? `<li class="kelompokUrut"><h2>${EN ? "Ranks" : "Peringkat"} ${rentangUrut(g, BATAS_BIDANG)}</h2><p>${EN ? "Listed alphabetically, because the differences in score are too small for exact ranks." : "Disusun menurut abjad, karena selisih nilainya terlalu tipis untuk nomor urut."}</p></li>` : ""}<li${g ? ' class="tanpaNo"' : ""}>${g ? "" : `<span class="no${no.get(id) <= 3 ? " puncak" : ""}">${no.get(id)}</span>`}<div><a class="nama" href="#/penulis/${id}">${esc(nm)}</a>
      <div class="fakta">${esc(lembaga(af) || (EN ? "Affiliation not recorded" : "Afiliasi tidak tercatat"))}</div><span class="rel"><i style="width:${Math.max(.5, 100 * v / puncak)}%"></i></span>
      <div class="fakta">${EN ? `<b>${angka(n)}</b> articles in this field, <b>${porsi}%</b> of their articles` : `<b>${angka(n)}</b> artikel di bidang ini, <b>${porsi}%</b> dari artikelnya`}</div>${tanda ? `<div class="cap"><span class="capRagu" title="${tanda}">${web(orcid) ? (EN ? "Single name" : "Nama tunggal") : (EN ? "No ORCID" : "Tanpa ORCID")}</span></div>` : ""}</div>
      <span class="skor"><b>${kali(v)}</b> ${kali(lo)}–${kali(hi)}</span></li>`;
    }).join("")}</ol>` : `<p>${EN ? "No matching authors in this field." : "Tidak ada penulis yang cocok di bidang ini."}</p>`;
  };
  document.getElementById("cariPapan").addEventListener("input", e => { pilih.q.bidang = e.target.value; pilih.hal.bidang = 1; gambar(); });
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
  jurnal: [(EN ? "Most journals" : "Jurnal terbanyak"), (a, b) => b.jurnal.length - a.jurnal.length || b.sitasi - a.sitasi],
  nilai: [(EN ? "Highest combined score" : "Nilai gabungan tertinggi"), (a, b) => (b.nilai ?? -1) - (a.nilai ?? -1) || b.jurnal.length - a.jurnal.length],
  lex: [(EN ? "Most in Lex A and B" : "Lex A dan B terbanyak"), (a, b) => b.lex[0] + b.lex[1] - a.lex[0] - a.lex[1] || b.lex[0] - a.lex[0] || b.sitasi - a.sitasi],
  scopus: [(EN ? "Most Scopus journals" : "Jurnal Scopus terbanyak"), (a, b) => b.scopus - a.scopus || b.sitasi - a.sitasi],
  sitasi: [(EN ? "Most citations" : "Sitasi terbanyak"), (a, b) => b.sitasi - a.sitasi],
  nama: [(EN ? "Name" : "Nama"), (a, b) => a.nama.localeCompare(b.nama, "id")]
};
const saringPenerbit = { q: "", jenis: "", urut: "jurnal", hal: 1 };
const belumLex = x => x.jurnal.length - x.dinilai;

function halDaftarPenerbit() {
  document.title = `${EN ? `Law journal publishers |` : `Penerbit jurnal hukum |`} ${NAMA}`;
  const semua = [...semuaPenerbit().values()], f = saringPenerbit;
  isi.innerHTML = `${EN ? `<h1>${angka(semua.length)} law journal publishers</h1>` : `<h1>${angka(semua.length)} penerbit jurnal hukum</h1>`}
  <p>${EN ? `Each publisher with its law journals indexed in NusaLex. <a href="#/metode/penerbit">How journals are grouped by publisher</a>` : `Setiap penerbit beserta jurnal hukumnya yang terindeks di NusaLex. <a href="#/metode/penerbit">Cara jurnal disatukan per penerbit</a>`}</p>
  <form class="alat" id="alatPenerbit">
    <label class="cari">${EN ? `Search publishers<input` : `Cari penerbit<input`} type="search" name="q" value="${esc(f.q)}" ${EN ? `placeholder="University or institution name"` : `placeholder="Nama kampus atau lembaga"`} autocomplete="off"></label>
    ${EN ? `<label>Publisher type<` : `<label>Jenis penerbit<`}select name="jenis"></select></label>
    <label class="urutkan"${EN ? `>Sort by<` : `>Urutkan<`}select name="urut">${Object.entries(URUT_PENERBIT).map(([k, [t]]) => `<option value="${k}"${f.urut === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  </form>
  <div class="hitung awalDaftar" tabindex="-1"><p id="jumlah" aria-live="polite"></p><p class="fakta kunciLex"><span class="lexA">A</span> <span class="lexB">B</span> <span class="lexC">C</span> <span class="lexD">D${EN ? `</span> Lex class, <span class="lexBelum">?</span> not scored</p>` : `</span> kelas Lex, <span class="lexBelum">?</span> belum dinilai</p>`}</div>
  <ul class="daftar penerbit" id="daftar"></ul>${NAV}`;
  const form = document.getElementById("alatPenerbit");
  const gambar = () => {
    const kata = lipat(f.q).split(/\s+/).filter(Boolean), ketemu = semua.filter(x => kata.every(k => x.cari.includes(k)));
    form.jenis.innerHTML = [["", [(EN ? "All" : "Semua")]], ...Object.entries(KELOMPOK)].filter(([k]) => !k || k === f.jenis || ketemu.some(x => x.jenis === k)).map(([k, [t, , p]]) => `<option value="${k}"${f.jenis === k ? " selected" : ""}>${p || t} (${angka(ketemu.filter(x => !k || x.jenis === k).length)})</option>`).join("");
    const h = ketemu.filter(x => !f.jenis || x.jenis === f.jenis).sort(URUT_PENERBIT[f.urut][1]);
    document.getElementById("jumlah").textContent = `${EN ? `${angka(h.length)} publisher${jamak(h.length)}` : `${angka(h.length)} penerbit`}`;
    const awal = halaman(h.length, f.hal, n => { f.hal = n; gambar(); });
    document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(x => `<li><div class="blokBaris lembaga"><b>${angka(x.jurnal.length)}</b>${EN ? `<span>journal${jamak(x.jurnal.length)}</span></div><div>` : `<span>jurnal</span></div><div>`}
      <a class="nama" href="#/penerbit/${x.k}">${esc(x.nama)}</a>
      <div class="fakta">${[KELOMPOK[x.jenis][0], `${EN ? `<b>${angka(x.artikel)}</b> articles` : `<b>${angka(x.artikel)}</b> artikel`}`, `${EN ? `<b>${angka(x.sitasi)}</b> citations` : `<b>${angka(x.sitasi)}</b> sitasi`}`].join(", ")}</div>
      <div class="cap">${x.scopus ? `<span class="capScopus">${angka(x.scopus)} Scopus</span>` : ""}${x.doaj ? `<span class="capDoaj">${angka(x.doaj)} DOAJ</span>` : ""}</div></div>
      <div class="kananPenerbit">${susunanLex(x.lex, belumLex(x))}<span class="fakta">${x.nilai === null ? (EN ? "No scored journals yet" : "Belum ada jurnal yang dinilai") : `${EN ? `Combined score <b>` : `Nilai gabungan <b>`}${kali(x.nilai)}×</b>`}</span></div></li>`).join("") || `<li><p>${EN ? `No matching publishers. Change the keywords or the type.` : `Tidak ada penerbit yang cocok. Ubah kata kunci atau jenisnya.`}</p></li>`;
  };
  form.addEventListener("submit", e => { e.preventDefault(); document.activeElement.blur(); });
  form.addEventListener("input", e => { f[e.target.name] = e.target.value; f.hal = 1; gambar(); });
  gambar();
}

function halPenerbit(k) {
  const x = semuaPenerbit().get(k);
  if (!x) { document.title = `${EN ? "Publisher not found" : "Penerbit tidak ditemukan"} | ${NAMA}`; isi.innerHTML = `${EN ? `<h1>Publisher not found</h1><p>This publisher is not in the current index, or its name has changed. <a href="#/penerbit">See all publishers</a></p>` : `<h1>Penerbit tidak ditemukan</h1><p>Penerbit ini tidak ada dalam indeks saat ini, atau namanya sudah berubah. <a href="#/penerbit">Lihat semua penerbit</a></p>`}`; return; }
  document.title = `${x.nama} | ${NAMA}`;
  const nilai = j => papan?._nilai.get(j.id)?.[2] ?? -1;
  const nomorBagi = papan ? nomorUrut(papan.penulis.bagi, 2) : null;
  const penulis = papan ? papan.penulis.bagi.map(b => [nomorBagi.get(b[0]), b]).filter(([, b]) => { const a = lembaga(papan.orang[b[0]].afiliasi); return a && a === x.nama; }).slice(0, 10) : [];
  const luar = data.jurnal.filter(j => !j.terindeks && j.pl === k);
  const sinta = x.sinta.map((n, i) => n && `SINTA ${i + 1}: ${angka(n)}`).filter(Boolean).join(", "), tanpaSinta = x.jurnal.length - x.sinta.reduce((a, b) => a + b, 0);
  isi.innerHTML = `<p class="kembali"><a href="#/penerbit">${EN ? `Back to the publisher list` : `Kembali ke daftar penerbit`}</a></p>
  <div class="profil warnaPenerbit"><div class="muka"><div class="isiMuka"><h1>${esc(x.nama)}</h1>
  <p>${KELOMPOK[x.jenis][0]}</p></div>
  <div class="blokLex"><span class="hurufLex"><b>${angka(x.jurnal.length)}</b></span>${EN ? `<span class="artiBlok">indexed law journal${jamak(x.jurnal.length)}</span>` : `<span class="artiBlok">jurnal hukum terindeks</span>`}</div></div>
  ${ubinPokok([
    x.nilai === null ? null : [`${kali(x.nilai)}×`, (EN ? "Combined score" : "Nilai gabungan"), `<a href="#/metode/penerbit">${EN ? `from ${angka(x.dinilai)} scored journal${jamak(x.dinilai)}` : `dari ${angka(x.dinilai)} jurnal dinilai`}</a>`],
    [angka(x.artikel), (EN ? "Articles" : "Artikel"), data.jendela.join("–")],
    [angka(x.sitasi), (EN ? "Citations" : "Sitasi"), (EN ? "all years, without self-citations" : "semua tahun, tanpa sitasi sendiri")],
    [angka(x.scopus), ...(EN ? ["In Scopus", `journal${jamak(x.scopus)}`] : ["Di Scopus", "jurnal"])], [angka(x.doaj), ...(EN ? ["In DOAJ", `journal${jamak(x.doaj)}`] : ["Di DOAJ", "jurnal"])],
    x.afil === null ? null : [persen(x.afil, 1), (EN ? "Internal authors" : "Penulis internal"), `<a href="#/metode/sendiri"${EN ? `>from this institution<` : `>dari lembaga ini<`}/a>`]])}
  <p class="aksi" id="tautPenulisLembaga" hidden></p>
  ${x.jurnal.length < 2 ? "" : `<div class="jajar"><section>${EN ? `<h2>Lex classes</h2>` : `<h2>Kelas Lex</h2>`}${susunanLex(x.lex, belumLex(x))}<p class="fakta">${[...x.lex.map((n, i) => n && `${EN ? `${angka(n)} in Lex ${LEX[i + 1]}` : `${angka(n)} jurnal Lex ${LEX[i + 1]}`}`), belumLex(x) && `${EN ? `${angka(belumLex(x))} not scored` : `${angka(belumLex(x))} belum dinilai`}`].filter(Boolean).join(", ")}${EN ? `. Publishers themselves are not given a class.` : `. Penerbit sendiri tidak diberi kelas.`}</p></section>
  <section><h2>SINTA</h2><div class="susunan sinta">${[...x.sinta.map((n, i) => [`S${i + 1}`, n, i + 1]), [(EN ? "Not recorded" : "Tidak tercatat"), tanpaSinta, 0]].filter(y => y[1]).map(([t, n, i]) => `<span class="s${i}" style="flex-grow:${n}" title="${i ? `SINTA ${i}` : t}: ${angka(n)}"><b>${i ? t : "?"}</b> ${angka(n)}</span>`).join("")}</div><p class="fakta">${[sinta, tanpaSinta && `${EN ? `not recorded: ${angka(tanpaSinta)}` : `tidak tercatat: ${angka(tanpaSinta)}`}`].filter(Boolean).join(", ")}</p></section></div>`}
  ${EN ? `<h2>Journals</h2>` : `<h2>Jurnal</h2>`}
  ${judulKolom()}
  <ul class="daftar${papan?.asal ? " tiga" : ""}">${[...x.jurnal].sort((a, b) => nilai(b) - nilai(a) || b.n - a.n).map(barisJurnal).join("")}</ul>
  ${luar.length ? `${EN ? `<h2>Not in the index</h2><p class="redup">Other journals of this publisher in our data. They are not counted in the figures above.</p>` : `<h2>Tidak terindeks</h2><p class="redup">Jurnal lain dari penerbit ini di data kami. Tidak dihitung dalam angka di atas.</p>`}<ul class="luarPenerbit">${luar.map(j => `<li><a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a><span class="fakta">${esc(alasanLuar(j))}</span></li>`).join("")}</ul>` : ""}
  ${penulis.length ? `${EN ? `<h2>Authors in the top ${angka(papan.penulis.bagi.length)}</h2>` : `<h2>Penulis di ${angka(papan.penulis.bagi.length)} teratas</h2>`}
  <p class="redup">${EN ? `Authors whose recorded affiliation is this institution, according to the <a href="#/penulis">author ranking</a>. Their articles may appear in any indexed journal.` : `Penulis yang afiliasinya tercatat di lembaga ini, menurut <a href="#/penulis">peringkat penulis</a>. Artikelnya bisa terbit di jurnal mana pun yang terindeks.`}</p>
  <ul class="papan berpita">${penulis.map(([no, b]) => `<li><span class="no${kelompokUrut(no) ? " rentang" : ""}">${kelompokUrut(no) ? rentangUrut(kelompokUrut(no)) : no}</span><div><a class="nama" href="#/penulis/${b[0]}">${esc(papan.orang[b[0]].nama)}</a><span class="rel"><i style="width:${100 * b[2] / penulis[0][1][2]}%"></i></span></div><span class="skor"><b>${kali(b[2])}${EN ? `</b> shared citations</span>` : `</b> sitasi berbagi</span>`}</li>`).join("")}</ul>` : ""}</div>`;
  muatDataLembaga().then(d => {
    const y = d.nama.get(x.nama), el = document.getElementById("tautPenulisLembaga");
    if (y && el) { el.innerHTML = `<a class="tombol" href="#/lembaga/${y.k}">${EN ? `See its ${angka(y.kini)} law author${jamak(y.kini)}` : `Lihat ${angka(y.kini)} penulis hukumnya`}</a>`; el.hidden = false; }
  }).catch(() => {});
}

// Peta sebaran: provinsi penerbit tiap jurnal (scripts/hitung_afiliasi.py) di atas batas provinsi (scripts/susun_peta.py).
const UKURAN_PETA = {
  semua: [EN ? "All indexed journals" : "Semua jurnal terindeks", () => true, [1, 10, 25, 50, 100]],
  lex: [EN ? "Lex A and B" : "Lex A dan B", j => papan?._nilai.get(j.id)?.[6] < 3, [1, 3, 6, 11, 21]],
  sinta: [EN ? "SINTA 1 and 2" : "SINTA 1 dan 2", j => j.akreditasi?.[0] < 3, [1, 3, 6, 11, 21]],
  scopus: ["Scopus", j => UJI.scopus(j, "ya"), [1, 3, 6, 11, 21]]
};
// Angka provinsi kecil ditaruh di laut terdekat agar tidak menutupi bentuknya: [geser x, geser y].
const GESER = { "DKI Jakarta": [6, -18], "DI Yogyakarta": [0, 27], Banten: [-24, 4], Bali: [8, 22], "Kepulauan Bangka Belitung": [26, -14], "Kepulauan Riau": [16, -18], "Nusa Tenggara Barat": [0, 24], "Nusa Tenggara Timur": [0, 30], "Jawa Barat": [-4, 1], "Jawa Tengah": [0, -2], "Jawa Timur": [-6, 1], Gorontalo: [0, 15], "Sulawesi Utara": [4, -16], "Sulawesi Barat": [-18, 2], "Maluku Utara": [26, 0], Maluku: [0, 24], "Papua Barat Daya": [-4, 2], "Sulawesi Selatan": [-5, 4], "Sumatera Barat": [6, 2], Bengkulu: [-20, 10] };
let dataPeta = null;
const kodeProvinsi = p => p.toLowerCase().replace(/\s+/g, "-");
const provinsiDari = j => { const i = afil?.provinsi?.jurnal[j.id]; return i === undefined ? null : afil.provinsi.nama[i]; };
const saringPeta = { ukuran: "semua", buka: false };
const pilihanPeta = () => `<nav class="duaPeta" aria-label="${EN ? "Choose a map" : "Pilih peta"}"><a href="#/peta" aria-current="page">${EN ? "Journals in Indonesia" : "Jurnal di Indonesia"}</a>${afil?.negara ? `<a href="#/peta/dunia">${EN ? "Authors worldwide" : "Penulis di dunia"}</a>` : ""}</nav>`;
function halPeta(kode) {
  if (afil?.negara && /^(dunia|negara-[a-z]{2})$/.test(kode || "")) return halPetaDunia(kode);
  document.title = `${EN ? "Map of journals" : "Peta sebaran jurnal"} | ${NAMA}`;
  const gagal = `<h1>${EN ? "The map could not be loaded" : "Peta tidak dapat dimuat"}</h1><p>${EN ? "Check your connection, then reload the page." : "Periksa koneksi, lalu muat ulang halaman."}</p>`;
  if (!afil?.provinsi) { isi.innerHTML = gagal; return; }
  isi.innerHTML = `<p class="muat">${EN ? "Loading the map…" : "Memuat peta…"}</p>`;
  const nomor = urutan;
  dataPeta ??= fetch("data/peta.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  dataPeta.then(d => { if (nomor === urutan) gambarPeta(d.provinsi, kode); }, () => { dataPeta = null; if (nomor === urutan) isi.innerHTML = gagal; });
}
function gambarPeta(bentuk, kode) {
  const terindeks = data.jurnal.filter(j => j.terindeks), nama = Object.keys(bentuk), tanpa = terindeks.filter(j => !provinsiDari(j));
  const isiProvinsi = new Map(nama.map(p => [p, []]));
  terindeks.forEach(j => isiProvinsi.get(provinsiDari(j))?.push(j));
  const ada = nama.filter(p => isiProvinsi.get(p).length), kosong = nama.filter(p => !isiProvinsi.get(p).length);
  const JAWA = ["Banten", "DKI Jakarta", "Jawa Barat", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur"], diJawa = JAWA.reduce((n, p) => n + isiProvinsi.get(p).length, 0), total = terindeks.length - tanpa.length;
  let pilihan = nama.find(p => kodeProvinsi(p) === kode) || "";
  isi.innerHTML = `${pilihanPeta()}<h1>${EN ? "Where Indonesian law journals are published" : "Peta sebaran jurnal hukum Indonesia"}</h1>
  <p>${EN ? `${angka(ada.length)} of 38 provinces have an indexed law journal. ${persen(diJawa, total)} of the journals are published on Java.` : `${angka(ada.length)} dari 38 provinsi memiliki jurnal hukum terindeks. ${persen(diJawa, total)} jurnalnya terbit di Pulau Jawa.`} ${kosong.length ? (EN ? `None yet in ${kosong.map(provinsi).join(", ")}.` : `Belum ada di ${kosong.join(", ")}.`) : ""} <a href="#/metode/peta">${EN ? "How it is calculated" : "Cara hitung"}</a></p>
  <div class="tabPeta" role="group" aria-label="${EN ? "Journals shown" : "Jurnal yang ditampilkan"}">${Object.entries(UKURAN_PETA).map(([k, [t]]) => `<button type="button" data-ukuran="${k}">${t}</button>`).join("")}</div>
  <div class="peta"><svg viewBox="0 0 1112 426" role="group" aria-label="${EN ? "Map of Indonesia by province" : "Peta Indonesia per provinsi"}"><g id="wilayah"></g><g id="angkaPeta" aria-hidden="true"></g></svg><p class="kunciPeta fakta" id="kunciPeta"></p></div>
  <section id="rincianPeta" class="awalDaftar" tabindex="-1" aria-live="polite"></section>
  <h2>${EN ? "Journals by province" : "Jurnal per provinsi"}</h2><ul class="ukur daftarProvinsi" id="daftarProvinsi"></ul>
  ${tanpa.length ? `<p class="fakta">${EN ? `${angka(tanpa.length)} journal${jamak(tanpa.length)} not on the map because the publisher's province is not known: ` : `${angka(tanpa.length)} jurnal tidak ada di peta karena provinsi penerbitnya belum diketahui: `}${tanpa.map(j => tautJurnal(j.id)).join(", ")}.</p>` : ""}`;
  const rincian = () => {
    const el = document.getElementById("rincianPeta");
    if (!pilihan) { el.innerHTML = `<p class="redup">${EN ? "Choose a province on the map or in the list below to see its journals." : "Pilih provinsi di peta atau di daftar bawah untuk melihat jurnalnya."}</p>`; return; }
    const uji = UKURAN_PETA[saringPeta.ukuran], nilai = j => papan?._nilai.get(j.id)?.[2] ?? -1;
    const h = isiProvinsi.get(pilihan).filter(uji[1]).sort((a, b) => nilai(b) - nilai(a) || b.n - a.n), lex = [1, 2, 3, 4].map(t => h.filter(j => papan?._nilai.get(j.id)?.[6] === t).length);
    const penerbit = new Set(h.map(j => j.pn || j.penerbit)).size, batas = saringPeta.buka ? h.length : 10;
    el.innerHTML = `<div class="kepalaPeta"><h2>${esc(provinsi(pilihan))}</h2><a href="#/peta">${EN ? "Close" : "Tutup"}</a></div>
    <p class="fakta">${saringPeta.ukuran === "semua" ? "" : `${uji[0]}: `}${EN ? `<b>${angka(h.length)}</b> journal${jamak(h.length)} from <b>${angka(penerbit)}</b> publisher${jamak(penerbit)}` : `<b>${angka(h.length)}</b> jurnal dari <b>${angka(penerbit)}</b> penerbit`}</p>
    ${h.length ? `${susunanLex(lex, h.length - lex.reduce((a, b) => a + b, 0))}${judulKolom()}<ul class="daftar${papan?.asal ? " tiga" : ""}">${h.slice(0, batas).map(barisJurnal).join("")}</ul>${h.length > batas ? `<p class="aksi"><button type="button" id="semuaPeta">${EN ? `Show all ${angka(h.length)} journals` : `Tampilkan semua ${angka(h.length)} jurnal`}</button></p>` : ""}` : ""}`;
    document.getElementById("semuaPeta")?.addEventListener("click", () => { saringPeta.buka = true; rincian(); });
  };
  const gambar = () => {
    const [, uji, batas] = UKURAN_PETA[saringPeta.ukuran], jumlah = new Map(nama.map(p => [p, isiProvinsi.get(p).filter(uji).length]));
    const tingkat = n => batas.filter(b => n >= b).length, teks = p => EN ? `${provinsi(p)}: ${angka(jumlah.get(p))} journal${jamak(jumlah.get(p))}` : `${p}: ${angka(jumlah.get(p))} jurnal`;
    document.querySelectorAll("[data-ukuran]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ukuran === saringPeta.ukuran)));
    // Provinsi terpilih digambar terakhir agar garis tepinya tidak tertutup tetangganya.
    document.getElementById("wilayah").innerHTML = [...nama].sort((a, b) => (a === pilihan) - (b === pilihan)).map(p => `<a href="#/peta/${kodeProvinsi(p)}" aria-label="${esc(teks(p))}"${p === pilihan ? ' aria-current="true"' : ""}><path class="p${tingkat(jumlah.get(p))}" d="${bentuk[p].d}"><title>${esc(teks(p))}</title></path></a>`).join("");
    document.getElementById("angkaPeta").innerHTML = nama.filter(p => jumlah.get(p)).map(p => { const g = GESER[p], [x, y] = bentuk[p].p, laut = g && Math.hypot(...g) > 12; return `<text x="${(x + (g?.[0] || 0)).toFixed(1)}" y="${(y + (g?.[1] || 0) + 5).toFixed(1)}"${!laut && tingkat(jumlah.get(p)) > 2 ? ' class="terang"' : ""}>${angka(jumlah.get(p))}</text>`; }).join("");
    document.getElementById("kunciPeta").innerHTML = `${EN ? "Journals:" : "Jumlah jurnal:"} ${[0, ...batas].map((b, i) => `<span><i class="p${i}"></i>${!i ? 0 : i === batas.length ? `≥${b}` : batas[i] - 1 === b ? b : `${b}–${batas[i] - 1}`}</span>`).join(" ")}`;
    const urut = nama.filter(p => jumlah.get(p)).sort((a, b) => jumlah.get(b) - jumlah.get(a) || a.localeCompare(b, "id")), maks = jumlah.get(urut[0]), jml = [...jumlah.values()].reduce((a, b) => a + b, 0);
    document.getElementById("daftarProvinsi").innerHTML = urut.map(p => `<li><span><a href="#/peta/${kodeProvinsi(p)}">${esc(provinsi(p))}</a></span><b>${angka(jumlah.get(p))}</b><span class="rel"><i style="width:${100 * jumlah.get(p) / maks}%"></i></span><span class="fakta">${persen(jumlah.get(p), jml)}</span></li>`).join("");
    rincian();
  };
  document.querySelector(".tabPeta").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { saringPeta.ukuran = b.dataset.ukuran; saringPeta.buka = false; gambar(); } });
  // Berpindah provinsi cukup menggambar ulang, tanpa menggulung halaman ke atas.
  pilihProvinsi = k => {
    pilihan = nama.find(p => kodeProvinsi(p) === k) || ""; saringPeta.buka = false; gambar();
    keRincian(pilihan);
  };
  gambar();
}
let pilihProvinsi = null;

// Peta penulis: negara afiliasi penulis di semua jurnal terindeks (scripts/hitung_afiliasi.py), bentuk negara dari scripts/susun_peta_dunia.mjs.
const BATAS_DUNIA = [1, 5, 25, 100, 400], PASTI = 5;
const KAWASAN = EN ? { asia: "Asia", afrika: "Africa", eropa: "Europe", amerika: "Americas", oseania: "Oceania" } : { asia: "Asia", afrika: "Afrika", eropa: "Eropa", amerika: "Amerika", oseania: "Oseania" };
let dataDunia = null, pilihNegara = null;
function halPetaDunia(kode) {
  document.title = `${EN ? "Map of authors" : "Peta penulis"} | ${NAMA}`;
  isi.innerHTML = `<p class="muat">${EN ? "Loading the map…" : "Memuat peta…"}</p>`;
  const nomor = urutan;
  dataDunia ??= fetch("data/peta_dunia.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  dataDunia.then(d => { if (nomor === urutan) gambarDunia(d, kode); }, () => { dataDunia = null; if (nomor === urutan) isi.innerHTML = `<h1>${EN ? "The map could not be loaded" : "Peta tidak dapat dimuat"}</h1><p>${EN ? "Check your connection, then reload the page." : "Periksa koneksi, lalu muat ulang halaman."}</p>`; });
}
function gambarDunia(bentuk, kode) {
  const per = new Map(); // negara → [[jurnal, penulis], …]
  let tercatat = 0, luar = 0, semua = 0;
  for (const j of data.jurnal) {
    const x = j.terindeks && afil.negara[j.id];
    if (!x) continue;
    tercatat += x[0]; luar += x[1]; semua += x[2];
    for (const [k, n] of x[3]) per.has(k) ? per.get(k).push([j, n]) : per.set(k, [[j, n]]);
  }
  const jumlah = new Map([...per].map(([k, v]) => [k, v.reduce((a, [, n]) => a + n, 0)])), asing = [...jumlah.keys()].filter(k => k !== "ID").sort((a, b) => jumlah.get(b) - jumlah.get(a) || namaNegara(a).localeCompare(namaNegara(b)));
  const pasti = asing.filter(k => jumlah.get(k) >= PASTI), adaLuar = data.jurnal.filter(j => j.terindeks && afil.negara[j.id]?.[1]).length, J = afil.jendela.join("–");
  const teks = k => `${namaNegara(k)}: ${angka(jumlah.get(k) || 0)} ${EN ? `author${jamak(jumlah.get(k) || 0)}` : "penulis"}`, kelas = k => k === "ID" ? "pID" : `u${BATAS_DUNIA.filter(b => (jumlah.get(k) || 0) >= b).length}`, tautan = k => `#/peta/negara-${k.toLowerCase()}`;
  const persenLuar = kali(100 * luar / tercatat);
  const anggota = Object.values(bentuk.pbb).flat(), belum = anggota.filter(k => !jumlah.has(k));
  let pilihan = "", buka = false;
  const setel = k => { const n = (k || "").replace(/^negara-|^dunia$/, "").toUpperCase(); pilihan = jumlah.has(n) ? n : ""; buka = false; };
  setel(kode);
  isi.innerHTML = `${tabPenulis("negara")}<h1>${EN ? "Where the authors come from" : "Peta asal penulis"}</h1>
  <p>${EN ? `${angka(luar)} of ${angka(tercatat)} authors (${persenLuar}%) are affiliated outside Indonesia. They come from ${angka(asing.length)} countries, ${angka(pasti.length)} of them with at least ${PASTI} authors. ${angka(adaLuar)} journals have foreign authors. Authors are counted per article, for articles published in ${J}.` : `${angka(luar)} dari ${angka(tercatat)} penulis (${persenLuar}%) berafiliasi di luar Indonesia. Asalnya ${angka(asing.length)} negara, ${angka(pasti.length)} di antaranya dengan minimal ${PASTI} penulis. ${angka(adaLuar)} jurnal memiliki penulis luar negeri. Penulis dihitung per artikel, untuk terbitan ${J}.`} <a href="#/metode/negara">${EN ? "How it is calculated" : "Cara hitung"}</a></p>
  <div class="peta dunia"><svg viewBox="0 0 ${bentuk.ukuran.join(" ")}" role="group" aria-label="${EN ? "World map of authors by country" : "Peta dunia penulis per negara"}"><path class="u0" d="${bentuk.lain.join("")}"></path><g id="wilayah"></g></svg><p class="kunciPeta fakta">${EN ? "Authors:" : "Jumlah penulis:"} ${[0, ...BATAS_DUNIA].map((b, i) => `<span><i class="u${i}"></i>${!i ? 0 : i === BATAS_DUNIA.length ? `≥${angka(b)}` : `${b}–${BATAS_DUNIA[i] - 1}`}</span>`).join(" ")} <span><i class="pID"></i>Indonesia, ${angka(jumlah.get("ID"))}</span></p></div>
  <section id="rincianPeta" class="awalDaftar" tabindex="-1" aria-live="polite"></section>
  <h2>${EN ? "Countries with the most authors" : "Negara dengan penulis terbanyak"}</h2>
  <p class="redup">${EN ? "Besides Indonesia. Authors with affiliations in two countries are counted in both." : "Selain Indonesia. Penulis dengan afiliasi di dua negara dihitung di keduanya."}</p>
  <ul class="ukur daftarProvinsi daftarNegara">${asing.slice(0, 20).map(k => `<li><span><a href="${tautan(k)}">${esc(namaNegara(k))}</a></span><b>${angka(jumlah.get(k))}</b><span class="rel"><i style="width:${100 * jumlah.get(k) / jumlah.get(asing[0])}%"></i></span><span class="fakta">${EN ? `in ${angka(per.get(k).length)} journals` : `di ${angka(per.get(k).length)} jurnal`}</span></li>`).join("")}</ul>
  <details class="legenda"><summary>${EN ? `${angka(asing.length - 20)} more countries` : `${angka(asing.length - 20)} negara lainnya`}</summary>
  <p>${EN ? `Countries with fewer than ${PASTI} authors are uncertain, because OpenAlex sometimes confuses institutions with similar names.` : `Negara dengan kurang dari ${PASTI} penulis belum pasti, karena OpenAlex kadang tertukar antara lembaga yang namanya mirip.`}</p>
  <p class="negaraLain">${asing.slice(20).map(k => `<a href="${tautan(k)}">${esc(namaNegara(k))}</a> ${angka(jumlah.get(k))}`).join(", ")}</p></details>
  ${belum.length ? `<h2>${EN ? "Countries without authors yet" : "Negara yang belum ada penulisnya"}</h2>
  <p class="redup">${EN ? `${angka(belum.length)} of ${angka(anggota.length)} UN member states have no recorded author in ${J}. Authors whose country is not recorded may come from them.` : `${angka(belum.length)} dari ${angka(anggota.length)} negara anggota PBB belum tercatat pada ${J}. Penulis yang negaranya tidak tercatat bisa saja berasal dari sana.`}</p>
  <dl class="isian negaraKosong">${Object.entries(bentuk.pbb).map(([w, v]) => [w, v.filter(k => !jumlah.has(k)).map(namaNegara).sort((a, b) => a.localeCompare(b))]).filter(([, v]) => v.length).sort((a, b) => b[1].length - a[1].length).map(([w, v]) => `<dt>${KAWASAN[w]} (${angka(v.length)})</dt><dd>${v.map(esc).join(", ")}</dd>`).join("")}</dl>` : ""}
  <p class="fakta">${EN ? `The country comes from the author's affiliation, not nationality. It is recorded for ${persen(tercatat, semua)} of authors.` : `Negara diambil dari afiliasi penulis, bukan kewarganegaraannya, dan tercatat untuk ${persen(tercatat, semua)} penulis.`}</p>`;
  const gambar = () => {
    const isiNegara = k => { const b = bentuk.negara[k], c = kelas(k); return `${b.d ? `<path class="${c}" d="${b.d}"><title>${esc(teks(k))}</title></path>` : ""}${b.t ? `<circle class="${c}" cx="${b.t[0]}" cy="${b.t[1]}" r="4.5"><title>${esc(teks(k))}</title></circle>` : ""}`; };
    // Urutan gambar: negara berbentuk, negara kecil berupa titik, lalu yang sedang dipilih.
    const urut = Object.keys(bentuk.negara).filter(k => bentuk.negara[k].d || jumlah.has(k)).sort((a, b) => (a === pilihan) - (b === pilihan) || !!bentuk.negara[a].t - !!bentuk.negara[b].t);
    document.getElementById("wilayah").innerHTML = urut.map(k => jumlah.has(k) ? `<a href="${tautan(k)}" aria-label="${esc(teks(k))}"${k === pilihan ? ' aria-current="true"' : ""}>${isiNegara(k)}</a>` : isiNegara(k)).join("");
    const el = document.getElementById("rincianPeta");
    if (!pilihan) { el.innerHTML = `<p class="redup">${EN ? "Choose a country on the map or in the list below to see the journals its authors publish in." : "Pilih negara di peta atau di daftar bawah untuk melihat jurnal tempat penulisnya menulis."}</p>`; return; }
    const h = [...per.get(pilihan)].sort((a, b) => b[1] - a[1] || b[0].n - a[0].n), total = jumlah.get(pilihan), b = buka ? h.length : 10;
    el.innerHTML = `<div class="kepalaPeta"><h2>${esc(namaNegara(pilihan))}</h2><a href="#/peta/dunia">${EN ? "Close" : "Tutup"}</a></div>
    <p class="fakta"><b>${angka(total)}</b> ${EN ? `author${jamak(total)} in <b>${angka(h.length)}</b> journal${jamak(h.length)}` : `penulis di <b>${angka(h.length)}</b> jurnal`}${total < PASTI ? (EN ? ". The number is small, so check the affiliation in the article itself." : ". Jumlahnya kecil, jadi periksa afiliasinya di artikelnya.") : ""}</p>
    <ul class="ukur daftarProvinsi daftarNegara">${h.slice(0, b).map(([j, n]) => `<li><span>${tautJurnal(j.id)}</span><b>${angka(n)}</b><span class="rel"><i style="width:${100 * n / h[0][1]}%"></i></span><span class="fakta">${EN ? `${persen(n, afil.negara[j.id][0])} of its authors` : `${persen(n, afil.negara[j.id][0])} penulisnya`}</span></li>`).join("")}</ul>${h.length > b ? `<p class="aksi"><button type="button" id="semuaPeta">${EN ? `Show all ${angka(h.length)} journals` : `Tampilkan semua ${angka(h.length)} jurnal`}</button></p>` : ""}`;
    document.getElementById("semuaPeta")?.addEventListener("click", () => { buka = true; gambar(); });
  };
  pilihNegara = k => { setel(k); gambar(); keRincian(pilihan); };
  gambar();
}
// Setelah memilih di peta: fokus ke rinciannya, dan gulung hanya bila rinciannya belum terlihat.
function keRincian(ada) {
  const el = document.getElementById("rincianPeta"), atas = el.getBoundingClientRect().top;
  el.focus({ preventScroll: true });
  if (ada && (atas > innerHeight - 200 || atas < 0)) el.scrollIntoView();
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
function halMetode() {
  document.title = `${EN ? `Methods |` : `Metode |`} ${NAMA}`;
  const a = data.ambang, p = x => `${Math.round(x * 100)}%`;
  const kurasi = data.jurnal.filter(j => j.terindeks && j.kurasi?.keputusan === "inti").sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const keluar = data.jurnal.filter(j => j.kurasi?.keputusan === "terkait").sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const J = data.jendela.join("–");
  const bagian = [["masuk", "Cara jurnal masuk indeks"], ["periode", "Periode tiap angka"], ["metadata", "Kelengkapan metadata"], ...(papan ? [["lex", "Nilai dan kelas Lex"], ...(papan.nilai_cabang && a.cabang ? [["cabang", "Nilai sesama cabang hukum"]] : []), ["asal", "Asal sitasi"], ["penulis", "Peringkat penulis"], ["lembaga", "Penulis per lembaga"], ["bidang", "Bidang tulisan penulis"]] : []),
    ["sinta", "Peringkat SINTA"], ["scopus", "Scopus dan keanggotaan APJHI"], ["volume", "Volume terbit"], ...(afil ? [["sendiri", "Penulis dari penerbit sendiri"]] : []), ...(afil?.negara ? [...(afil.edisi ? [["edisi", "Keberagaman penulis per edisi"]] : []), ...(afil.lembaga ? [["afiliasi", "Afiliasi penulis"]] : []), ["negara", "Asal negara penulis"]] : []), ["penerbit", "Halaman penerbit"], ...(afil?.provinsi ? [["peta", "Peta sebaran"]] : []), ["kelompok", "Jenis penerbit"], ["batas", "Keterbatasan data"], ["badge", "Badge untuk situs jurnal"], ["koreksi", "Koreksi dan pembaruan"]].map(([k, t]) => [k, EN ? JUDUL_METODE_EN[k] : t]);
  const h2 = k => `<h2 id="metode-${k}">${bagian.find(b => b[0] === k)[1]}</h2>`;
  if (EN) { isi.innerHTML = metodeInggris(bagian, h2, kurasi, keluar); return; }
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
  ${keluar.length ? `<p>${angka(keluar.length)} jurnal dikeluarkan lewat kurasi manual, karena judul artikel terbarunya menunjukkan bahwa hukum bukan bidang utamanya: ${keluar.map(j => tautJurnal(j.id)).join(", ")}. Profilnya tetap bisa dicari.</p>` : ""}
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
  <li>Total sitasi juga tersedia, untuk semua tahun atau hanya terbitan ${papan.jendela.join("–")}. Ukuran itu tidak dibagi menurut tahun atau jumlah penulis, sehingga menguntungkan yang sudah lama aktif atau banyak menulis bersama.</li>
  <li>Daftarnya memuat ${angka(papan.penulis.bagi.length)} penulis teratas untuk tiap ukuran, dan ${angka(papan.penulis.baru.length)} untuk penulis baru. Memilih jenis afiliasi hanya menyaring daftar itu.</li>
  <li>Nomor urut hanya diberikan sampai peringkat ${BATAS_KELOMPOK[0]}. Di bawahnya penulis ditampilkan per kelompok (${rentangUrut(1)} dan ${rentangUrut(2)}) menurut abjad, karena selisih nilainya terlalu tipis dibanding rentangnya. Kelompok mengikuti peringkat keseluruhan, juga saat daftar disaring.</li>
  <li>Indeks h di profil dihitung dari artikel di jurnal terindeks saja, tanpa sitasi sendiri. Angkanya bisa lebih rendah daripada di Google Scholar atau Scopus.</li>
  <li>Profil tanpa ORCID atau bernama tunggal diberi tanda karena identitasnya belum pasti.</li>
  <li>Penulis baru adalah mereka yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya. Sebagian mungkin sudah lama menulis di tempat lain.</li>
  <li>Penulis tidak diberi kelas Lex. Jumlah artikel satu orang terlalu sedikit, dan identitas penulis di OpenAlex belum selalu tepat.</li>
  <li>Penulis yang keluar dari semua daftar tidak dihapus. Profilnya menjadi arsip: angkanya berhenti diperbarui, tidak ikut peringkat, dan diberi tanggal. Bila ia masuk lagi ke salah satu daftar, profil biasanya kembali. Penulis bisa meminta arsipnya dihapus lewat <a href="${REPO}/issues/new">halaman koreksi</a> dengan menyebut ID OpenAlex-nya.</li>
  <li>OpenAlex mengenali penulis secara otomatis. Dua orang bernama sama bisa tergabung, dan satu orang bisa terpecah menjadi beberapa profil.</li>
  <li>Profil yang terpecah digabungkan bila ORCID-nya sama. Penggabungan dibatalkan bila namanya tidak punya kata yang sama, atau bila kedua profil tampil bersama di satu artikel. Profil terpecah yang tanpa ORCID hanya digabungkan setelah diperiksa, misalnya atas laporan pemiliknya (<a href="${REPO}/blob/main/data/gabung_penulis.csv">daftar dan dasarnya</a>). Karya yang keliru ditempelkan ke seorang penulis dilepas dengan cara yang sama (<a href="${REPO}/blob/main/data/bukan_karya.csv">daftar</a>). <a href="${REPO}/blob/main/data/profil_ganda.csv">Daftar lengkapnya</a> terbuka.</li>
  <li>Peringkat ini tidak dirancang untuk menilai kinerja dosen, kenaikan jabatan, atau mutu artikel. Penulis dapat meminta koreksi dari halaman profilnya.</li></ul>
  <p>Rancangan ini merujuk pada <a href="https://doi.org/10.48550/arXiv.1501.04431">Waltman dan van Eck (2015)</a> tentang pembagian sitasi ke para penulis, <a href="https://doi.org/10.1371/journal.pbio.3000384">Ioannidis dkk. (2019)</a> tentang sitasi sendiri dan ukuran berdampingan, serta <a href="https://doi.org/10.1038/520429a">Manifesto Leiden (2015)</a> tentang batas pemakaian metrik.</p>` : ""}
  ${h2("lembaga")}
  <ul><li>Lembaga seorang penulis adalah afiliasi yang paling sering tercatat di artikelnya di jurnal terindeks, sama dengan yang tampil di profilnya. Penulis yang pernah pindah dihitung di satu lembaga saja.</li>
  <li>Angka utamanya adalah penulis yang menerbitkan sedikitnya satu artikel pada ${papan.jendela.join("–")}, termasuk mahasiswa dan penulis yang hanya menulis sekali. Ini bukan jumlah dosen hukum di lembaga itu.</li>
  <li>Yang dihitung adalah profil penulis di OpenAlex. Satu orang yang terpecah menjadi beberapa profil bisa terhitung lebih dari sekali, sedangkan penulis tanpa afiliasi tercatat tidak terhitung.</li>
  <li>Sekolah menengah yang keliru dicocokkan OpenAlex ke perguruan tinggi dilepas dari lembaga itu, dan lembaga berbeda yang namanya sama dipisahkan. <a href="${REPO}/blob/main/data/lepas_afiliasi.csv">Daftar aturannya</a> terbuka.</li>
  <li>Artikel dihitung satu kali untuk tiap lembaga yang penulisnya ikut menulis, sehingga jumlah semua lembaga melebihi jumlah artikel.</li>
  <li>Yang dimuat hanya lembaga dengan minimal lima penulis, atau yang punya penulis berprofil. Urutannya menunjukkan jumlah, bukan mutu, dan lembaga tidak diberi kelas.</li></ul>
  ${h2("bidang")}
  <p>Bagian ini masih uji coba. Ketepatannya sedang disiapkan untuk diperiksa dosen hukum pada 200 judul acak, dan hasilnya bisa mengubah isinya.</p>
  <ul><li>Bidang dibaca dari kata kunci di judul, dalam bahasa Indonesia dan Inggris, untuk 20 bidang hukum. Topik OpenAlex tidak dipakai karena sebagian besar karya hukum Indonesia masuk ke beberapa topik yang terlalu umum.</li>
  <li>Yang dihitung adalah artikel penulis di semua jurnal dan semua tahun, bila terbit di jurnal terindeks atau bertopik hukum di OpenAlex. Judul yang sama dihitung sekali.</li>
  <li>Judul yang menyentuh beberapa bidang dibagi rata. Judul yang tidak memuat kata kunci tidak dihitung, dan jumlahnya disebutkan di profil.</li>
  <li>Profil hanya menampilkan tiga bidang terbesar, bila sedikitnya lima judul terbaca.</li>
  <li>Ini menunjukkan topik yang ditulis, bukan kepakaran, pendidikan, atau mata kuliah yang diampu. Menulis di banyak bidang itu lazim dan bukan pelanggaran.</li>
  <li>Bila OpenAlex menggabungkan dua orang dalam satu profil, bidangnya ikut tercampur. Penulis dapat melaporkannya lewat tombol Laporkan data keliru.</li></ul>
  <h3>Daftar penulis per bidang</h3>
  <ul><li>Daftar ini hanya memuat penulis dengan sedikitnya 3 artikel di bidang itu pada periode penilaian, yang mencakup sedikitnya 25% artikelnya di jurnal terindeks. Syarat itu membedakan penulis yang konsisten di satu bidang dari yang banyak menulis di mana-mana.</li>
  <li>Urutannya memakai sitasi berbagi, dengan aturan yang sama seperti peringkat penulis, tetapi hanya dari artikel di bidang itu. Artikel yang menyentuh dua bidang menyumbang separuh ke masing-masing.</li>
  <li>Tiap bidang memuat paling banyak 500 penulis. Bidang yang kecil berisi lebih sedikit, karena syaratnya tidak dilonggarkan.</li>
  <li>Nomor urut hanya diberikan sampai 50. Di bawahnya penulis ditampilkan per kelompok menurut abjad.</li></ul>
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
  <li>OpenAlex kadang salah mengenali kampus yang namanya mirip, sehingga negara yang hanya muncul satu atau dua kali sebaiknya diperiksa di artikelnya.</li>
  <li><a href="#/peta/dunia">Peta penulis</a> menjumlahkan semua jurnal terindeks, tanpa batas minimal per jurnal. Negara dengan kurang dari ${PASTI} penulis dianggap belum pasti. Bentuk dan batas negara di peta hanya untuk ilustrasi.</li></ul>` : ""}
  ${h2("penerbit")}
  <ul><li>Jurnal disatukan bila nama penerbitnya sama, atau situsnya berada di domain kampus atau pemerintah yang sama. Nama lama, percetakan kampus, dan unit di bawahnya ikut ke lembaga induknya.</li>
  <li>Nilai gabungan adalah rata-rata nilai jurnalnya yang sudah dinilai, dibobot jumlah artikel. Penerbit tidak diberi kelas Lex.</li>
  <li>Hanya jurnal terindeks di sini yang dihitung. Penerbit bisa saja punya jurnal hukum lain yang belum masuk.</li></ul>
  ${afil?.provinsi ? `${h2("peta")}
  <ul><li>Jurnal ditempatkan di provinsi penerbitnya, bukan provinsi asal penulis atau isi artikelnya.</li>
  <li>Provinsi kampus diambil dari lokasi lembaga di OpenAlex. Bila kosong, dari alamat di situs jurnal, Garuda, atau nama lembaganya. Lembaga negara tingkat pusat dianggap berada di DKI Jakarta kecuali alamatnya tercatat lain.</li>
  <li>Kampus dengan banyak lokasi hanya dicatat di satu provinsi.</li>
  <li>Jumlah jurnal yang banyak lebih mencerminkan banyaknya perguruan tinggi di provinsi itu, bukan mutunya.</li>
  <li>Batas provinsi di peta disederhanakan dan hanya untuk ilustrasi, bukan rujukan batas wilayah resmi.</li></ul>` : ""}
  ${h2("kelompok")}
  <ul>${Object.values(KELOMPOK).map(([t, d]) => `<li>${t}: ${d}.</li>`).join("")}
  <li>OpenAlex tidak menyediakan pengelompokan ini. Indeks menentukannya dari nama penerbit, lalu dari domain situs (.go.id, .ac.id, .or.id, .co.id), dengan koreksi manual.</li>
  <li>Nilai dan kelas Lex tidak berubah. Tiap kelompok hanya menyaring peringkat yang sama, sehingga angka antarkelompok tetap dapat dibandingkan.</li>
  <li>Status hukum lembaga nonpemerintah dan penerbit swasta tidak diperiksa ke akta atau data perusahaan.</li>
  <li>Penulis dikelompokkan menurut afiliasi yang tercatat di profil OpenAlex, yang bisa tertinggal bila penulis pindah lembaga. Penulis dari lembaga luar negeri masuk kelompok "Luar negeri".</li></ul>
  ${h2("batas")}
  <ul><li>Jurnal yang belum masuk OpenAlex tidak muncul di sini. Jurnal yang negaranya keliru di OpenAlex bisa terlewat bila tidak terakreditasi SINTA dan namanya tidak memuat kata "hukum".</li>
  <li>Metadata yang kosong dapat berarti jurnal belum mengirimkannya ke Crossref, atau OpenAlex belum memprosesnya.</li>
  <li>Alamat situs jurnal memakai koreksi manual bila ada, lalu DOAJ bila terdaftar di sana. Bila tidak, dari tautan artikel terbarunya, lalu dari OpenAlex yang kadang masih memuat alamat lama.</li>
  <li>Nama jurnal diambil dari OpenAlex. Nama yang terpotong di sana dilengkapi manual.</li>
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
  ["indonesia-geodata", "https://github.com/stoikal/indonesia-geodata", "Bentuk 38 provinsi pada peta sebaran, disederhanakan. Berlisensi MIT."],
  ["Natural Earth", "https://www.naturalearthdata.com", "Bentuk negara pada peta penulis, lewat paket world-atlas. Domain publik."],
  ["Situs jurnal", "", "Nama penerbit dan alamat terbaru, dari halaman jurnal masing-masing."]
];
function halTentang() {
  document.title = `${EN ? `About |` : `Tentang |`} ${NAMA}`;
  if (EN) { isi.innerHTML = tentangInggris(); return; }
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
  const petaKini = h.match(/^#\/peta(?:\/([\w-]+))?$/);
  // Berpindah wilayah di peta yang sama cukup menggambar ulang.
  if (petaKini && awal !== true && document.getElementById("rincianPeta")) {
    const dunia = /^(dunia|negara-[a-z]{2})$/.test(petaKini[1] || ""), kini = !!document.querySelector(".peta.dunia");
    if (dunia === kini) { (dunia ? pilihNegara : pilihProvinsi)(petaKini[1]); return; }
  }
  urutan++;
  const bagian = petaKini ? (/^(dunia$|negara-)/.test(petaKini[1] || "") ? "penulis" : "peta") : /^#\/(penulis|bidang|lembaga)/.test(h) ? "penulis" : /^#\/penerbit/.test(h) ? "penerbit" : /^#\/metode/.test(h) ? "metode" : h === "#/tentang" ? "tentang" : "jurnal";
  document.querySelectorAll("[data-nav]").forEach(a => a.dataset.nav === bagian ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const [, hal, isiHal] = h.match(/^#\/(\w+)(?:\/([\w-]+))?$/) || [], jenis = new RegExp(`^(${JENIS}${hal === "penulis" ? "|luar" : ""})$`).test(isiHal) ? isiHal : "";
  if (hal === "jurnal" && /^S\d+$/.test(isiHal)) halJurnal(isiHal);
  else if (hal === "penulis" && /^A\d+$/.test(isiHal)) halPenulis(isiHal);
  else if (hal === "penulis") halDaftarPenulis(jenis);
  else if (hal === "bidang") halBidang(isiHal);
  else if (hal === "lembaga") isiHal ? halLembaga(isiHal) : halDaftarLembaga();
  else if (hal === "penerbit") isiHal ? halPenerbit(isiHal) : halDaftarPenerbit();
  else if (hal === "peta") halPeta(isiHal);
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
  document.getElementById("navPeta").hidden = !afil?.provinsi;
  d.jurnal.forEach(j => { j._cari = lipat([j.nama, singkatan(j.nama), j.penerbit, lembaga(j.penerbit), d.penerbit?.[j.pn], ...j.issn].join(" ")); });
  peta = new Map(d.jurnal.map(j => [j.id, j]));
  document.getElementById("tanggal").textContent = `${EN ? `Updated ${tgl(d.diperbarui)}.` : `Diperbarui ${tgl(d.diperbarui)}.`}`;
  addEventListener("hashchange", rute);
  rute(true);
}).catch(() => { isi.innerHTML = (EN ? "<h1>The data could not be loaded</h1><p>Check your connection, then reload the page.</p>" : "<h1>Data tidak dapat dimuat</h1><p>Periksa koneksi, lalu muat ulang halaman.</p>"); });
