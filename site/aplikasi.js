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
let data, peta, papan = null;
const pilih = { scopus: "", apjhi: "", penulis: "bagi", jurnal: "pengaruh", asal: "pengaruh", urutNilai: "tinggi", lex: 1, kel: { penulis: "", jurnal: "" }, q: { penulis: "", jurnal: "", asal: "" }, hal: { penulis: 1, jurnal: 1, asal: 1 } };
const LEX = { 1: "A", 2: "B", 3: "C", 4: "D" };
const lencana = t => `<span class="lex lex${LEX[t]}">Lex ${LEX[t]}</span>`;
const TINGKAT = {
  1: ["Jauh di atas rata-rata", "Sedikitnya dua kali rata-rata, bahkan pada batas bawah rentangnya."],
  2: ["Di atas rata-rata", "Seluruh rentangnya di atas rata-rata."],
  3: ["Sekitar rata-rata", "Rentangnya mencakup rata-rata, jadi perbedaannya belum pasti."],
  4: ["Di bawah rata-rata", "Seluruh rentangnya di bawah rata-rata."]
};
const kali = x => x.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const saring = { q: "", status: "terindeks", lex: "", doaj: "", jenis: "", scopus: "", apjhi: "", urut: "nama", hal: 1 };

const batang = j => j.meta
  ? `<span class="batang" role="img" aria-label="Kelengkapan metadata: ${INDIKATOR.map(([k, n]) => `${n} ${j.meta[k]}%`).join(", ")}">${INDIKATOR.map(([k, n]) => `<i style="--p:${j.meta[k]}%" title="${n} ${j.meta[k]}%"></i>`).join("")}</span>`
  : `<span class="fakta">Belum ada data</span>`;

// Scopus dan keanggotaan berasal dari data APJHI (scripts/pasang_apjhi.py), jadi hanya mencakup jurnal anggota.
const PILIHAN_SCOPUS = [["", "Semua"], ["ya", "Scopus"], ["Q1", "Q1"], ["Q2", "Q2"], ["Q3", "Q3"], ["Q4", "Q4"], ["baru", "Belum berkuartil"]];
const PILIHAN_APJHI = [["", "Semua"], ["ya", "Anggota"]];
const namaScopus = j => `Scopus${j.scopus[1] === "baru" ? "" : ` ${j.scopus[1]}`}`;
const tanda = j => j.apjhi || j.scopus ? `<div class="cap">${j.apjhi ? `<span class="capApjhi">Anggota APJHI</span>` : ""}${j.scopus ? `<span class="capScopus">${namaScopus(j)}</span>` : ""}</div>` : "";
const UJI = {
  scopus: (j, v) => !v || (v === "ya" ? !!j.scopus : j.scopus?.[1] === v),
  apjhi: (j, v) => !v || !!j.apjhi,
  status: (j, v) => v === "semua" || (v === "terindeks") === j.terindeks,
  lex: (j, v) => !v || !papan || (papan._nilai.get(j.id)?.[6] ?? 0) === +v,
  doaj: (j, v) => !v || (v === "ya") === j.doaj,
  jenis: (j, v) => !v || jenisDari(j) === v
};

// Angka di tiap pilihan: jumlah jurnal bila pilihan itu dipakai bersama pencarian dan filter lain yang aktif.
function hitungPilihan(calon) {
  for (const k of Object.keys(UJI)) {
    const el = document.querySelector(`#alat select[name=${k}]`);
    if (!el) continue;
    const h = calon.filter(j => Object.keys(UJI).every(x => x === k || UJI[x](j, saring[x])));
    for (const o of el.options) o.textContent = `${o.dataset.t} (${angka(h.filter(j => UJI[k](j, o.value)).length)})`;
    if (k === "lex") document.querySelectorAll("#pita button").forEach(b => {
      const n = h.filter(j => UJI.lex(j, b.dataset.lex)).length;
      b.style.setProperty("--n", n);
      b.querySelector("span").firstChild.data = angka(n);
    });
  }
}

function cocok() {
  const kata = lipat(saring.q).split(/\s+/).filter(Boolean);
  const calon = data.jurnal.filter(j => kata.every(k => j._cari.includes(k)));
  const hasil = calon.filter(j => Object.keys(UJI).every(k => UJI[k](j, saring[k])));
  hitungPilihan(calon);
  const rata = j => j.meta ? INDIKATOR.reduce((a, [k]) => a + j.meta[k], 0) : -1;
  const nilai = j => papan ? papan._nilai.get(j.id) : undefined;
  if (saring.urut === "tinggi" || saring.urut === "rendah") {
    const arah = saring.urut === "tinggi" ? -1 : 1; // jurnal tanpa nilai selalu di akhir
    return hasil.sort((a, b) => { const x = nilai(a), y = nilai(b); return !x || !y ? !x - !y : arah * (x[2] - y[2]); });
  }
  const urut = { sitasi: (a, b) => b.sitasi - a.sitasi, artikel: (a, b) => b.n - a.n, metadata: (a, b) => rata(b) - rata(a) }[saring.urut];
  return urut ? hasil.sort(urut) : hasil;
}

const kurang = j => j.terindeks && j.n < papan.pengaruh_cfg.min_artikel ? `${angka(j.n)} dari ${papan.pengaruh_cfg.min_artikel} artikel` : "";
const nilaiBaris = id => {
  if (!papan) return "";
  const b = papan._nilai.get(id);
  return b ? `<span class="nilai">${lencana(b[6])} <b>${kali(b[2])}×</b></span>` : `<span class="fakta">Belum dinilai${kurang(peta.get(id)) ? `<br>${kurang(peta.get(id))}` : ""}</span>`;
};

function gambarDaftar() {
  const h = cocok();
  document.querySelectorAll("#pita button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lex === saring.lex)));
  document.getElementById("jumlah").textContent = `${angka(h.length)} jurnal`;
  document.getElementById("hapus").hidden = !(saring.q || saring.lex || saring.doaj || saring.jenis || saring.scopus || saring.apjhi || saring.status !== "terindeks");
  const awal = halaman(h.length, saring.hal, n => { saring.hal = n; gambarDaftar(); });
  document.getElementById("daftar").innerHTML = h.slice(awal, awal + PER).map(j => `<li><div>
    <a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a>
    <div class="fakta">${esc(lembaga(j.penerbit) || "Penerbit tidak tercatat")}</div>
    <div class="fakta">${[j.doaj && "<b>DOAJ</b>", `${angka(j.n)} artikel`, `${angka(j.sitasi)} sitasi`].filter(Boolean).join(", ")}</div>${tanda(j)}
    ${j.terindeks ? "" : `<div class="fakta tanda">${j.kategori === "terkait" ? "Hukum bukan bidang utama" : "Belum memenuhi syarat dasar"}</div>`}
    </div><div class="sisi">${nilaiBaris(j.id)}${batang(j)}</div></li>`).join("") || `<li><p>Tidak ada jurnal yang cocok. Kurangi kata kunci atau hapus filter.</p></li>`;
}

// Sebaran kelas Lex; setiap ruas adalah tombol yang menyaring daftar di bawahnya.
function pitaLex() {
  const n = [1, 2, 3, 4].map(t => papan.pengaruh.filter(b => b[6] === t).length);
  return `<div class="pita" id="pita" role="group" aria-label="Saring menurut kelas pengaruh sitasi">${n.map((x, i) => `<button type="button" class="lex${LEX[i + 1]}" data-lex="${i + 1}" style="--n:${x}" aria-pressed="false"><b>Lex ${LEX[i + 1]}</b><span>${angka(x)}<span class="jurnalKata"> jurnal</span></span></button>`).join("")}</div>`;
}

function halDaftar() {
  document.title = "NusaLex: Indeks Jurnal Hukum Indonesia";
  const op = (v, t, k) => `<option value="${v}" data-t="${t}"${saring[k] === v ? " selected" : ""}>${t}</option>`;
  const n = data.jurnal.filter(j => j.terindeks).length;
  const lebar = matchMedia("(min-width:48rem)");
  isi.innerHTML = `<h1>${angka(n)} jurnal hukum Indonesia, dan seberapa lengkap metadatanya</h1>
  <p>Cari jurnal, lihat pengaruh sitasinya, dan periksa metadata yang masih kosong.</p>
  <form class="alat" id="alat">
    <label class="cari">Cari jurnal<input type="search" name="q" value="${esc(saring.q)}" placeholder="Nama, penerbit, atau ISSN" autocomplete="off"></label>
    <label>Jenis penerbit<select name="jenis">${op("", "Semua", "jenis")}${Object.entries(KELOMPOK).map(([k, [t, , p]]) => op(k, p || t, "jenis")).join("")}</select></label>
    <label class="urutkan">Urutkan<select name="urut">${op("nama", "Nama", "urut")}${papan ? op("tinggi", "Nilai tertinggi", "urut") + op("rendah", "Nilai terendah", "urut") : ""}${op("metadata", "Metadata terlengkap", "urut")}${op("artikel", "Artikel terbanyak", "urut")}${op("sitasi", "Sitasi terbanyak", "urut")}</select></label>
    <details class="filter" id="filter"${lebar.matches || saring.doaj || saring.scopus || saring.apjhi || saring.status !== "terindeks" ? " open" : ""}><summary>Filter lainnya</summary><div>
    <label>Status<select name="status">${op("terindeks", "Terindeks", "status")}${op("tinjau", "Perlu ditinjau", "status")}${op("semua", "Semua", "status")}</select></label>
    ${papan ? `<label>Kelas<select name="lex">${op("", "Semua", "lex")}${[1, 2, 3, 4].map(x => op(String(x), `Lex ${LEX[x]}`, "lex")).join("")}${op("0", "Belum dinilai", "lex")}</select></label>` : ""}
    <label>Scopus<select name="scopus">${PILIHAN_SCOPUS.map(([v, t]) => op(v, t, "scopus")).join("")}</select></label>
    <label>APJHI<select name="apjhi">${PILIHAN_APJHI.map(([v, t]) => op(v, t, "apjhi")).join("")}</select></label>
    <label>DOAJ<select name="doaj">${op("", "Semua", "doaj")}${op("ya", "Terdaftar", "doaj")}${op("tidak", "Tidak terdaftar", "doaj")}</select></label></div></details>
  </form>
  ${papan ? pitaLex() : ""}
  <details class="legenda"><summary>Cara membaca daftar</summary>
  ${papan ? `<p><b>Kelas dan nilai.</b> Nilai membandingkan sitasi per artikel dengan rata-rata jurnal hukum. Nilai 2,0× berarti dua kali rata-rata. Hanya jurnal terindeks dengan minimal ${papan.pengaruh_cfg.min_artikel} artikel yang dinilai.</p>` : ""}
  <p><b>Enam batang.</b> Dari kiri: ${INDIKATOR.map(x => x[1]).join(", ")}. Batang penuh berarti semua artikel memilikinya.</p>
  <p>Jumlah artikel dan metadata mencakup terbitan ${data.jendela.join("–")}. Sitasi mencakup semua tahun.</p>
  <p><b>Scopus dan Anggota APJHI.</b> Data dari APJHI, hanya untuk jurnal anggotanya. Jurnal tanpa tanda Scopus belum tentu tidak terindeks Scopus.</p></details>
  <div class="hitung awalDaftar" tabindex="-1"><p><span id="jumlah" aria-live="polite"></span> <button type="button" class="tautan" id="hapus" hidden>Hapus filter</button></p><a class="tombol" href="data/jurnal.csv" download>Unduh CSV</a></div>
  <ul class="daftar" id="daftar"></ul>${NAV}`;
  lebar.onchange = e => { const d = document.getElementById("filter"); if (d) d.open = e.matches; };
  const f = document.getElementById("alat");
  f.addEventListener("submit", e => { e.preventDefault(); document.activeElement.blur(); });
  document.getElementById("hapus").addEventListener("click", () => { Object.assign(saring, { q: "", status: "terindeks", lex: "", doaj: "", jenis: "", scopus: "", apjhi: "", hal: 1 }); halDaftar(); });
  document.getElementById("pita")?.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    saring.lex = f.elements.lex.value = saring.lex === b.dataset.lex ? "" : b.dataset.lex; // ketuk lagi untuk melepas
    saring.hal = 1;
    gambarDaftar();
  });
  f.addEventListener("input", e => { saring[e.target.name] = e.target.value; saring.hal = 1; gambarDaftar(); });
  gambarDaftar();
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
  const blok = pg
    ? `<a class="blokLex lex${LEX[pg[6]]}" href="#/metode" title="Lihat cara hitung"><span class="kecil">Lex</span><b>${LEX[pg[6]]}</b><span class="kecil">${kali(pg[2])}×</span></a>`
    : papan ? `<a class="blokLex kosong" href="#/metode" title="Lihat syarat penilaian"><span class="kecil">Belum dinilai</span></a>` : "";
  isi.innerHTML = `<p class="kembali"><a href="#/">Kembali ke daftar jurnal</a></p><div class="kepala"><div><h1>${esc(j.nama)}</h1>
  <p class="redup">${esc(lembaga(j.penerbit) || "Penerbit tidak tercatat")}</p>${tanda(j)}</div>${blok}</div>
  ${alasan.length ? `<div class="catatan"><strong>Perlu ditinjau</strong><ul>${alasan.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  ${j.kurasi ? `<p>Ditetapkan lewat kurasi: ${esc(j.kurasi.alasan)}${j.kurasi.tanggal ? ` (${esc(j.kurasi.tanggal)})` : ""}</p>` : ""}
  <div class="dua"><section><h2>Identitas</h2><dl class="isian">
    <dt>ISSN</dt><dd>${esc(j.issn.join(", ") || "Tidak tercatat")}</dd>
    <dt>Situs</dt><dd>${web(j.situs) ? `<a href="${esc(j.situs)}" rel="noopener nofollow">${esc(j.situs.replace(/^https?:\/\//, "").replace(/\/$/, "")).replace(/\//g, "/<wbr>")}</a>` : "Tidak tercatat"}${web(j.situs) && (j.situs_sumber || "openalex") === "openalex" ? `<br><span class="fakta">Menurut OpenAlex, mungkin sudah pindah</span>` : ""}</dd>
    ${j.jenis === undefined ? "" : `<dt>Jenis penerbit</dt><dd>${j.jenis ? `<a href="#/peringkat/jurnal/${j.jenis}">${KELOMPOK[j.jenis][0]}</a>` : KELOMPOK.belum[0]}</dd>`}
    <dt>Akreditasi</dt><dd><a href="https://sinta.kemdiktisaintek.go.id/journals" rel="noopener">Periksa di situs SINTA</a></dd>
    ${j.apjhi ? `<dt>Keanggotaan</dt><dd>Anggota APJHI</dd>` : ""}
    ${j.scopus ? `<dt>Scopus</dt><dd><a href="https://www.scopus.com/sourceid/${esc(j.scopus[0])}" rel="noopener">Terindeks</a>, ${j.scopus[1] === "baru" ? "belum berkuartil SJR" : `<a href="https://www.scimagojr.com/journalsearch.php?q=${esc(j.scopus[0])}&amp;tip=sid&amp;clean=0" rel="noopener">SJR ${j.scopus[1]}</a>`}<br><span class="fakta">Menurut data APJHI, Desember 2026</span></dd>` : ""}
    <dt>DOAJ</dt><dd>${j.doaj ? "Terdaftar" : "Tidak terdaftar"}</dd>
    <dt>Biaya terbit</dt><dd>${j.apc ? `${esc(j.apc[1])} ${angka(j.apc[0])}` : "Tidak tercatat"}</dd>
    <dt>Karya tercatat</dt><dd>${angka(j.karya)} (${j.awal ?? "?"}–${j.terakhir ?? "?"})</dd>
    <dt>Sitasi</dt><dd>${angka(j.sitasi)}</dd>
    <dt>Pengaruh sitasi</dt><dd>${pg ? `${kali(pg[2])}× (rentang ${kali(pg[3])}–${kali(pg[4])}), ${TINGKAT[pg[6]][0].toLowerCase()}` : `Belum dinilai${papan && kurang(j) ? `, baru ${kurang(j)} pada ${papan.jendela.join("–")}` : ""}`}. <a href="#/metode">Cara hitung</a></dd>
    <dt>Indeks h</dt><dd>${j.h ?? "Tidak tercatat"}</dd>
    <dt>Porsi topik hukum</dt><dd>${Math.round(j.porsi * 100)}%</dd></dl>
    <p class="aksi">${j.terindeks ? `<button type="button" class="penuh" id="keBadge">Ambil badge</button>` : ""}<a class="tombol" href="https://openalex.org/${j.id}">Lihat di OpenAlex</a><a class="tombol" href="${esc(koreksi)}">Laporkan data keliru</a></p></section>
  <section><h2>Kelengkapan metadata</h2>
    ${j.meta ? `<p class="redup">${angka(j.n)} artikel, ${data.jendela.join("–")}</p><ul class="ukur">${INDIKATOR.map(([k, n, d]) => `<li><span>${n}</span><b>${j.meta[k]}%</b><span class="rel"><i style="width:${j.meta[k]}%"></i></span><span class="fakta">${d}</span></li>`).join("")}</ul>` : "<p>Belum ada artikel tercatat pada periode ini.</p>"}</section></div>
  <h2>Karya per tahun</h2>
  <ol class="tahun">${j.tahunan.map(([t, k]) => `<li>${angka(k)}<i style="height:${Math.round(100 * k / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  ${asal && asal.atas.length ? `<h2>Jurnal yang paling banyak menyitasi</h2>
  <p class="redup">Sitasi ke artikel terbitan ${papan.jendela.join("–")}, tanpa sitasi sendiri. ${persen(asal.indeks, asal.total)} dari ${angka(asal.total)} sitasi berasal dari ${angka(asal.jumlah)} jurnal di indeks ini. Sisanya dari luar indeks.</p>
  <ul class="papan tanpa">${asal.atas.map(([s, n]) => `<li><div>${tautJurnal(s)}</div><span class="skor"><b>${angka(n)}</b> ${persen(n, asal.total)}</span></li>`).join("")}</ul>` : ""}
  ${j.terindeks ? `<section class="badge" id="badge"><h2>Badge untuk situs jurnal</h2>
  <p>Tempel kode ini di situs jurnal. Gambarnya diperbarui otomatis saat data berubah dan selalu tertaut ke halaman ini.</p>
  <fieldset><legend>Pilih badge</legend>${(pg ? [["", "Dengan kelas Lex"], ["-terindeks", "Terindeks saja"]] : [["-terindeks", "Terindeks"]]).map(([v, t], i) => `<label><input type="radio" name="jenisBadge" value="${v}"${i ? "" : " checked"}><img src="badge/${j.id}${v}.svg" width="260" height="80" alt="Contoh badge: ${t}"><span>${t}</span></label>`).join("")}</fieldset>
  <label>Kode HTML<textarea id="kodeBadge" rows="4" readonly spellcheck="false"></textarea></label>
  <p class="aksi"><button type="button" id="salinBadge">Salin kode</button></p>
  <p class="fakta">Di OJS, buat blok baru lewat plugin Custom Block Manager, tempel kode dalam mode HTML, lalu aktifkan bloknya di sidebar. Badge ini menunjukkan pengaruh sitasi, bukan akreditasi.</p></section>` : ""}
  <h2>Artikel</h2>
  <form class="baris" id="cariArtikel"><label>Kata dalam judul atau abstrak<input type="search" name="q"></label>
  <label>Urutkan<select name="s"><option value="publication_date:desc">Terbaru</option><option value="cited_by_count:desc">Sitasi terbanyak</option></select></label><button>Cari artikel</button></form>
  <ol class="artikel" id="artikel" aria-live="polite"></ol>`;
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
  const jalan = () => artikel(j.id, f.q.value.trim(), f.s.value);
  f.addEventListener("submit", e => { e.preventDefault(); jalan(); });
  f.s.addEventListener("change", jalan);
  jalan();
}

let urutan = 0;
async function artikel(id, q, urut) {
  const el = document.getElementById("artikel"), ini = ++urutan;
  el.innerHTML = "<li>Memuat artikel…</li>";
  const p = new URLSearchParams({
    filter: `primary_location.source.id:${id}` + (q ? `,title_and_abstract.search:${q.replace(/[,|:!]/g, " ")}` : ""),
    sort: urut, per_page: 20, select: "id,doi,display_name,publication_year,authorships,cited_by_count,biblio,primary_location"
  });
  try {
    const r = await fetch(`https://api.openalex.org/works?${p}`);
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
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
    el.innerHTML = `<li>${e.message === "429" ? "Kuota harian OpenAlex untuk jaringan Anda sudah habis." : "Artikel tidak dapat dimuat dari OpenAlex."} <a href="https://openalex.org/works?filter=primary_location.source.id:${id}">Buka daftar artikel di OpenAlex</a></li>`;
  }
}

const tab = kini => `<nav class="tab" aria-label="Jenis peringkat">${[["jurnal", "Jurnal"], ["penulis", "Penulis"], ["asal", "Asal sitasi"]].map(([k, t]) => `<a href="#/peringkat/${k}"${k === kini ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
const pindah = (t, b) => t[3] !== b[6] ? ` <span class="tanda">(menjadi Lex ${LEX[t[3]]})</span>` : "";
// Pencarian di halaman peringkat. Nomor urut tetap nomor aslinya, bukan nomor di antara hasil pencarian.
const kotakCari = (k, label, contoh) => `<label class="periode cariPapan">${label}<input type="search" id="cariPapan" value="${esc(pilih.q[k])}" placeholder="${contoh}" autocomplete="off"></label>`;
const pencocok = (k, teks) => {
  const kata = lipat(pilih.q[k]).split(/\s+/).filter(Boolean);
  return b => { const t = kata.length ? teks(b) : ""; return kata.every(x => t.includes(x)); };
};
const porsiDua = a => a.total ? a.atas.slice(0, 2).reduce((n, x) => n + x[1], 0) / a.total : 0;
const persen = (n, t) => { const x = t ? 100 * n / t : 0; return x > 0 && x < 1 ? "<1%" : `${Math.round(x)}%`; };
const tautJurnal = id => peta.has(id) ? `<a href="#/jurnal/${id}">${esc(peta.get(id).nama)}</a>` : "Jurnal lain";

function halAsal() {
  if (!papan || !papan.asal) return halPeringkat("jurnal");
  document.title = `Asal sitasi | ${NAMA}`;
  const seluruh = papan.pengaruh.filter(b => peta.has(b[0]) && papan.asal[b[0]]);
  const op = (v, t) => `<option value="${v}"${pilih.asal === v ? " selected" : ""}>${t}</option>`;
  isi.innerHTML = `<h1>Dari jurnal mana sitasi berasal</h1>${tab("asal")}
  <p>Halaman ini menunjukkan berapa bagian sitasi sebuah jurnal yang datang dari dua jurnal penyitasi terbesarnya, dan nilai pengaruhnya bila sitasi itu dikeluarkan. Sitasi dari jurnal lain milik penerbit yang sama juga diperiksa. Terbitan ${papan.jendela.join("–")}, tanpa sitasi sendiri.</p>
  <p>Porsi yang tinggi bukan bukti pelanggaran. Sebabnya bisa wajar, misalnya bidang yang sempit, penerbit yang sama, atau edisi khusus. <a href="#/metode">Baca cara hitungnya</a></p>
  ${kotakCari("asal", "Cari jurnal", "Nama, penerbit, atau ISSN")}
  <label class="periode">Urutkan<select id="urutAsal">${op("pengaruh", "Pengaruh sitasi")}${op("porsi", "Porsi dua penyitasi terbesar (min. 100 sitasi)")}${op("sama", "Porsi penerbit yang sama (min. 100 sitasi)")}${op("nama", "Nama")}</select></label>
  <ul class="papan tanpa awalDaftar" id="papan" tabindex="-1"></ul>${NAV}`;
  const gambar = () => {
    const A = papan.asal, h = seluruh.filter(b => !["porsi", "sama"].includes(pilih.asal) || A[b[0]].total >= 100);
    const porsiSama = a => a.total ? a.sama / a.total : 0;
    if (pilih.asal === "porsi") h.sort((a, b) => porsiDua(A[b[0]]) - porsiDua(A[a[0]]));
    else if (pilih.asal === "sama") h.sort((a, b) => porsiSama(A[b[0]]) - porsiSama(A[a[0]]));
    else if (pilih.asal === "nama") h.sort((a, b) => peta.get(a[0]).nama.localeCompare(peta.get(b[0]).nama, "id"));
    else h.sort((a, b) => b[2] - a[2]);
    const hasil = h.filter(pencocok("asal", b => peta.get(b[0])._cari));
    const awal = halaman(hasil.length, pilih.hal.asal, n => { pilih.hal.asal = n; gambar(); });
    document.getElementById("papan").innerHTML = !hasil.length ? `<li>${KOSONG}</li>` : hasil.slice(awal, awal + PER).map(b => {
      const a = A[b[0]], t2 = a.tanpa2;
      return `<li><div><a class="nama" href="#/jurnal/${b[0]}">${esc(peta.get(b[0]).nama)}</a>
      ${a.atas.slice(0, 2).map(([s, n]) => `<div class="fakta">${tautJurnal(s)}, ${angka(n)} sitasi</div>`).join("") || `<div class="fakta">Belum ada penyitasi dari jurnal terindeks</div>`}
      <div class="fakta">${angka(a.total)} sitasi, pengaruh ${kali(b[2])}× (Lex ${LEX[b[6]]})</div>
      <div class="fakta">Tanpa dua jurnal itu ${kali(t2[0])}×${pindah(t2, b)}</div>
      ${a.sama ? `<div class="fakta">Tanpa ${angka(a.sama)} sitasi dari penerbit yang sama ${kali(a.tanpaP[0])}×${pindah(a.tanpaP, b)}</div>` : ""}</div>
      <span class="skor">${pilih.asal === "sama" ? `<b>${persen(a.sama, a.total)}</b> penerbit sama` : `<b>${persen(porsiDua(a), 1)}</b> dari dua jurnal`}</span></li>`;
    }).join("");
  };
  document.getElementById("cariPapan").addEventListener("input", e => { pilih.q.asal = e.target.value; pilih.hal.asal = 1; gambar(); });
  document.getElementById("urutAsal").addEventListener("change", e => { pilih.asal = e.target.value; pilih.hal.asal = 1; gambar(); });
  gambar();
}

// Kelompok penerbit jurnal atau afiliasi penulis. Diisi oleh scripts/jenis_penerbit.py.
const KELOMPOK = {
  ptn: ["PTN", "perguruan tinggi negeri, termasuk UIN, IAIN, dan perguruan tinggi kedinasan"],
  pts: ["PTS", "perguruan tinggi swasta"],
  negara: ["Lembaga negara", "kementerian, badan, dan lembaga negara"],
  nonpemerintah: ["Lembaga nonpemerintah", "lembaga riset, asosiasi, dan yayasan di luar pemerintah", "Nonpemerintah"],
  swasta: ["Penerbit swasta", "PT, CV, dan penerbit komersial"],
  belum: ["Belum dikelompokkan", "data yang tersedia belum cukup untuk menentukan jenisnya", "Belum jelas"]
};
const KOSONG = "<p>Tidak ada jurnal yang cocok. Kurangi kata kunci, atau longgarkan filternya.</p>";
const jenisDari = x => x?.jenis || "belum";

// Alasan identitas sebuah profil penulis perlu dicek; kosong bila tidak ada tanda.
const ragu = o => new Set(o.nama.toLowerCase().split(/\s+/)).size === 1 ? "Nama tunggal, profil bisa memuat lebih dari satu orang" : web(o.orcid) ? "" : "Tanpa ORCID, identitas belum pasti";

let rincianPenulis = null;
function halPenulis(id) {
  const o = papan?.orang?.[id];
  if (!o) { isi.innerHTML = `<h1>Penulis tidak ada di daftar ini</h1><p>Profil hanya tersedia untuk penulis yang masuk salah satu peringkat. <a href="#/peringkat/penulis">Lihat peringkat penulis</a></p>`; return; }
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
  isi.innerHTML = `<p class="kembali"><a href="#/peringkat/penulis">Kembali ke peringkat penulis</a></p><h1>${esc(o.nama)}</h1>
  <p class="redup">${esc(lembaga(o.afiliasi) || "Afiliasi tidak tercatat")}</p>
  ${ragu(o) ? `<div class="catatan"><strong>Identitas perlu dicek</strong><p>${ragu(o)}. OpenAlex menggabungkan artikel ke profil secara otomatis.</p></div>` : ""}
  <div class="dua"><section><h2>Pengaruh, ${J}</h2><dl class="isian">
    <dt>Sitasi berbagi</dt><dd>${cukup ? `<b>${kali(nilai)}</b> (rentang ${kali(lo)}–${kali(hi)}). <a href="#/metode">Cara hitung</a>` : `Belum dinilai, baru ${angka(n)} dari ${papan.penulis_cfg.min_artikel} artikel`}</dd>
    <dt>Artikel</dt><dd>${angka(n)}</dd>
    <dt>Masuk 10% teratas</dt><dd>${angka(top)}% artikelnya</dd>
    <dt>Sitasi</dt><dd>${angka(d.jendela[3])}, tanpa sitasi sendiri</dd></dl></section>
  <section><h2>Seluruh tahun</h2><dl class="isian">
    <dt>Artikel</dt><dd>${angka(nk)} (${t0 === t1 ? t0 : `${t0}–${t1}`})</dd>
    <dt>Sitasi</dt><dd>${angka(bersih)}, tanpa ${angka(sendiri)} sitasi sendiri${total ? ` (${persen(sendiri, total)})` : ""}</dd>
    <dt>Indeks h</dt><dd>${angka(o.h)}, dari artikel di indeks ini</dd>
    <dt>Penulis pertama</dt><dd>${angka(d.pertama[0])} artikel, ${angka(d.pertama[1])} sitasi</dd>
    <dt>Penulis tunggal</dt><dd>${angka(d.sendirian)} artikel</dd>
    <dt>Penulis per artikel</dt><dd>Rata-rata ${kali(d.rata_penulis)}</dd>
    <dt>ORCID</dt><dd>${web(o.orcid) ? `<a href="${esc(o.orcid)}" rel="noopener">${esc(o.orcid.replace(/^https?:\/\/orcid\.org\//, ""))}</a>` : "Tidak tercatat"}</dd></dl></section></div>
  <p class="aksi"><a class="tombol" href="https://openalex.org/${id}" rel="noopener">Lihat di OpenAlex</a><a class="tombol" href="${esc(koreksi)}">Laporkan data keliru</a></p>
  <h2>Artikel per tahun</h2>
  <ol class="tahun">${deret.map(t => `<li>${angka(per.get(t) || 0)}<i style="height:${Math.round(100 * (per.get(t) || 0) / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <h2>Artikel paling banyak disitasi</h2>
  <ol class="artikel">${d.karya.map(([w, judul, t, jr, c, np]) => `<li><a href="https://openalex.org/${w}" rel="noopener">${esc(judul)}</a><p class="fakta">${tautJurnal(jr)}, ${t}. ${angka(c)} sitasi, ${np > 1 ? `${angka(np)} penulis` : "penulis tunggal"}</p></li>`).join("")}</ol>
  <h2>Jurnal tempat menulis</h2>
  <ul class="papan tanpa">${d.jurnal.map(([jr, k]) => `<li><div>${tautJurnal(jr)}</div><span class="skor"><b>${angka(k)}</b> artikel</span></li>`).join("")}</ul>
  <p class="fakta">Hanya artikel di jurnal yang terindeks di sini yang dihitung. Buku, putusan, dan artikel di jurnal lain tidak termasuk. Angka ini tidak dirancang untuk menilai kinerja perorangan.</p>`;
}

function halPeringkat(jenis, kel = "") {
  if (!papan) { isi.innerHTML = `<h1>Peringkat belum tersedia</h1><p>Perhitungannya belum selesai. <a href="#/">Kembali ke daftar jurnal</a></p>`; return; }
  const penulis = jenis === "penulis", J = papan.jendela.join("–");
  const milik = id => jenisDari(penulis ? papan.orang[id] : peta.get(id)), masuk = b => !kel || milik(b[0]) === kel;
  const pasang = () => {
    if (pilih.kel[jenis] !== kel) { pilih.kel[jenis] = kel; pilih.hal[jenis] = 1; }
    document.title = `Peringkat ${jenis}${kel ? ` ${KELOMPOK[kel][0]}` : ""} | ${NAMA}`;
  };
  pasang();
  isi.innerHTML = `<h1>${penulis ? "Pengaruh penulis hukum, tanpa sitasi sendiri" : "Pengaruh sitasi jurnal hukum, tanpa sitasi sendiri"}</h1>
  ${tab(jenis)}
  <p><span id="uraian"></span> Angka ini bukan ukuran mutu. <a href="#/metode">Baca cara hitungnya</a></p>
  ${kotakCari(jenis, penulis ? "Cari penulis" : "Cari jurnal", penulis ? "Nama atau afiliasi" : "Nama, penerbit, atau ISSN")}
  <div class="pilihan"><label class="periode">${penulis ? "Jenis afiliasi" : "Jenis penerbit"}<select id="kelompok"></select></label>${penulis ? "" : `<label class="periode">Scopus<select id="fScopus"></select></label><label class="periode">APJHI<select id="fApjhi"></select></label>`}<label class="periode">Ukuran<select id="periode">${[...(penulis ? [["bagi", `Sitasi berbagi, ${J}`], ["baru", `Penulis baru sejak ${papan.jendela[0]}`]] : [["pengaruh", `Sitasi per artikel, ${J}`]]), ["semua", "Total sitasi, semua tahun"], ["jendela", `Total sitasi, terbitan ${J}`]].map(([v, t]) => `<option value="${v}"${pilih[jenis] === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  ${penulis ? "" : `<label class="periode" id="wadahUrut">Urutkan<select id="urutNilai">${[["tinggi", "Nilai tertinggi"], ["rendah", "Nilai terendah"], ["top", "Porsi artikel di 10% teratas"], ["artikel", "Jumlah artikel"], ["nama", "Nama"]].map(([v, t]) => `<option value="${v}"${pilih.urutNilai === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>`}</div>
  <p class="fakta" id="ringkas"></p>
  <div class="tabLex" id="tabLex" role="group" aria-label="Kelas Lex" hidden></div>
  <div id="papan" class="awalDaftar" tabindex="-1"></div>${NAV}`;
  const ringkas = (ukuran, h) => {
    if (penulis) return `${kel ? `${KELOMPOK[kel][0]}: ${KELOMPOK[kel][1]}. ` : ""}Kelompok mengikuti afiliasi di profil OpenAlex. Yang tampil hanya mereka yang masuk ${angka(papan.penulis[ukuran].length)} penulis teratas secara keseluruhan.`;
    if (!kel) return "";
    const arti = `${KELOMPOK[kel][0]}: ${KELOMPOK[kel][1]}.`;
    if (ukuran !== "pengaruh" || !h.length) return arti;
    const v = h.map(b => b[2]).sort((a, b) => a - b), t = v.length >> 1;
    return `${arti} Nilai tengahnya ${kali(v.length % 2 ? v[t] : (v[t - 1] + v[t]) / 2)}×, dan ${angka(h.filter(b => b[6] < 3).length)} dari ${angka(h.length)} jurnal yang dinilai masuk Lex A atau B.`;
  };
  const gambar = () => {
    const el = document.getElementById("papan"), ukuran = pilih[jenis];
    const ganti = n => { pilih.hal[jenis] = n; gambar(); };
    if (!penulis) document.getElementById("wadahUrut").hidden = ukuran !== "pengaruh";
    document.getElementById("uraian").textContent = penulis ? ({
        bagi: `Sitasi tiap artikel dibandingkan dengan rata-rata tahun terbitnya, lalu dibagi rata ke para penulisnya. Nilai 10 setara dengan sepuluh artikel tunggal yang sitasinya rata-rata. Minimal ${papan.penulis_cfg.min_artikel} artikel.`,
        baru: `Ukuran yang sama, khusus penulis yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya. Sebagian mungkin sudah lama menulis di tempat lain.`
      }[ukuran] || "Jumlah sitasi ke artikelnya di jurnal terindeks. Ukuran ini menguntungkan penulis yang sudah lama aktif, banyak menulis, atau sering menulis beramai-ramai.")
      : ukuran === "pengaruh" ? `Tiap artikel dibandingkan dengan rata-rata artikel hukum yang terbit pada tahun yang sama. Nilai 2,0× berarti dua kali rata-rata. Yang dinilai hanya jurnal dengan minimal ${papan.pengaruh_cfg.min_artikel} artikel.`
      : "Jumlah seluruh sitasi ke artikel jurnal. Ukuran ini menguntungkan jurnal yang terbit banyak dan sudah lama.";
    // Jurnal terindeks yang belum dinilai ikut ditampilkan dengan kelas 0 dan tanpa nilai.
    const belum = ukuran === "pengaruh" ? data.jurnal.filter(j => j.terindeks && !papan._nilai.has(j.id)).map(j => [j.id, j.n, null, null, null, null, 0]) : [];
    const seluruh = (ukuran === "pengaruh" ? papan.pengaruh : papan[jenis][ukuran]).filter(b => penulis || peta.has(b[0])).concat(belum)
      .filter(b => { const j = peta.get(b[0]); return penulis || (UJI.scopus(j, pilih.scopus) && UJI.apjhi(j, pilih.apjhi)); });
    const cocokCari = pencocok(jenis, b => { if (!penulis) return peta.get(b[0])._cari; const o = papan.orang[b[0]]; return lipat(`${o.nama} ${o.afiliasi || ""} ${lembaga(o.afiliasi) || ""}`); });
    const ketemu = seluruh.filter(cocokCari), jumlah = {};
    ketemu.forEach(b => { const k = milik(b[0]); jumlah[k] = (jumlah[k] || 0) + 1; });
    if (!penulis) {
      // Angka tiap pilihan: jumlah jurnal bila pilihan itu dipakai bersama pencarian dan filter lain.
      const dasar = (ukuran === "pengaruh" ? papan.pengaruh : papan[jenis][ukuran]).filter(b => peta.has(b[0])).concat(belum).filter(b => masuk(b) && cocokCari(b)).map(b => peta.get(b[0]));
      [["fScopus", PILIHAN_SCOPUS, "scopus", "apjhi"], ["fApjhi", PILIHAN_APJHI, "apjhi", "scopus"]].forEach(([el, daftar, k, lain]) => {
        const h = dasar.filter(j => UJI[lain](j, pilih[lain]));
        document.getElementById(el).innerHTML = daftar.map(([v, t]) => `<option value="${v}"${v === pilih[k] ? " selected" : ""}>${t} (${angka(h.filter(j => UJI[k](j, v)).length)})</option>`).join("");
      });
    }
    document.getElementById("kelompok").innerHTML = [["", ["Semua"]], ...Object.entries(KELOMPOK)].filter(([k]) => !k || jumlah[k] || k === kel)
      .map(([k, [t, , p]]) => `<option value="${k}"${k === kel ? " selected" : ""}>${p || t} (${angka(k ? jumlah[k] || 0 : ketemu.length)})</option>`).join("");
    document.getElementById("ringkas").textContent = ringkas(ukuran, seluruh.filter(b => masuk(b) && (ukuran !== "pengaruh" || b[6])));
    const tabLex = document.getElementById("tabLex");
    tabLex.hidden = ukuran !== "pengaruh";
    if (ukuran === "pengaruh") {
      const sekelompok = ketemu.filter(masuk), isiLex = t => t === "semua" ? sekelompok : sekelompok.filter(b => b[6] === t);
      // Kelas yang dipilih bisa kosong di kelompok ini: tampilkan kelas berisi yang teratas, tanpa mengubah pilihan.
      const kini = isiLex(pilih.lex).length ? pilih.lex : [1, 2, 3, 4, 0].find(t => isiLex(t).length) ?? "semua";
      tabLex.innerHTML = [1, 2, 3, 4, 0, "semua"].map(t => { const n = isiLex(t).length;
        return `<button type="button" class="lex${LEX[t] || (t === 0 ? "Belum" : "Semua")}" data-lex="${t}" aria-pressed="${t === kini}"${n ? "" : " disabled"}><b>${LEX[t] ? `Lex ${LEX[t]}` : t === 0 ? "Belum dinilai" : "Semua"}</b> ${angka(n)}</button>`; }).join("");
      const semua = [...isiLex(kini)];
      const cara = { tinggi: (a, b) => b[2] - a[2], rendah: (a, b) => a[2] - b[2], top: (a, b) => b[5] - a[5], artikel: (a, b) => b[1] - a[1],
        nama: (a, b) => peta.get(a[0]).nama.localeCompare(peta.get(b[0]).nama, "id") }[pilih.urutNilai];
      // Yang belum dinilai selalu di akhir; di antara mereka, yang paling dekat ke syarat lebih dulu.
      semua.sort((a, b) => ["tinggi", "rendah", "top"].includes(pilih.urutNilai) && !(a[6] && b[6]) ? !a[6] - !b[6] || b[1] - a[1] : cara(a, b));
      if (!semua.length) { halaman(0, 1, ganti); el.innerHTML = KOSONG; return; }
      const awal = halaman(semua.length, pilih.hal.jurnal, ganti), tampil = semua.slice(awal, awal + PER);
      const baris = ([id, n, skor, lo, hi, top, t]) => { const jr = peta.get(id); return `<li><div><a class="nama" href="#/jurnal/${id}">${esc(jr.nama)}</a>
        <div class="fakta">${esc(lembaga(jr.penerbit) || "Penerbit tidak tercatat")}</div>
        <div class="fakta">${t ? `${angka(n)} artikel, ${Math.round(top)}% masuk 10% tersitasi teratas` : `${angka(jr.sitasi)} sitasi`}</div>${kini === "semua" && t ? `<div class="fakta">${lencana(t)} ${TINGKAT[t][0].toLowerCase()}</div>` : ""}${tanda(jr)}</div>
        ${t ? `<span class="skor"><b>${kali(skor)}×</b> ${kali(lo)}–${kali(hi)}</span>` : `<span class="skor"><b>${angka(n)}</b> dari ${angka(papan.pengaruh_cfg.min_artikel)} artikel</span>`}</li>`; };
      el.innerHTML = `${TINGKAT[kini] ? `<p class="artiLex"><b>${TINGKAT[kini][0]}.</b> ${TINGKAT[kini][1]}</p>` : kini === 0 ? `<p class="artiLex"><b>Artikelnya belum cukup.</b> Jurnal dinilai setelah memiliki ${papan.pengaruh_cfg.min_artikel} artikel terbitan ${J} di OpenAlex. Ini bukan tanda mutu rendah.</p>` : ""}<ul class="papan tanpa">${tampil.map(baris).join("")}</ul>`;
      return;
    }
    const semua = seluruh.filter(masuk);
    let no = 0, lalu = null;
    const berbagi = penulis && (ukuran === "bagi" || ukuran === "baru"), kol = berbagi ? 2 : 4;
    const baris = semua.map((b, i) => { if (b[kol] !== lalu) { no = i + 1; lalu = b[kol]; } return [no, b]; }).filter(([, b]) => cocokCari(b));
    const awal = halaman(baris.length, pilih.hal[jenis], ganti);
    if (!baris.length) { el.innerHTML = penulis ? `<p>Tidak ada yang cocok di antara ${angka(seluruh.length)} penulis teratas. Coba nama lain, atau ubah jenis afiliasi dan ukurannya.</p>` : KOSONG; return; }
    el.innerHTML = `<ol class="papan">${baris.slice(awal, awal + PER).map(([no, b]) => {
      const id = b[0], o = penulis ? papan.orang[id] : null, jr = penulis ? null : peta.get(id);
      const rincian = berbagi ? `${angka(b[1])} artikel, ${angka(b[5])}% masuk 10% tersitasi teratas` : `${angka(b[1])} artikel, ${angka(b[2])} sitasi (${b[2] ? Math.round(100 * b[3] / b[2]) : 0}% sendiri)`;
      return `<li><span class="no">${no}</span><div><a class="nama" href="#/${penulis ? "penulis" : "jurnal"}/${id}">${esc(penulis ? o.nama : jr.nama)}</a>
      <div class="fakta">${esc(penulis ? lembaga(o.afiliasi) || "Afiliasi tidak tercatat" : lembaga(jr.penerbit) || "Penerbit tidak tercatat")}</div>
      <div class="fakta">${rincian}</div>${penulis ? "" : tanda(jr)}${penulis && ragu(o) ? `<div class="fakta tanda">${ragu(o)}</div>` : ""}</div>
      <span class="skor">${berbagi ? `<b>${kali(b[2])}</b> ${kali(b[3])}–${kali(b[4])}` : `<b>${angka(b[4])}</b> sitasi`}</span></li>`;
    }).join("")}</ol>`;
  };
  document.getElementById("cariPapan").addEventListener("input", e => {
    const ada = pilih.q[jenis].trim(), kini = e.target.value.trim();
    // Mulai mencari: buka semua kelas agar hasilnya tidak tersembunyi di tab lain. Selesai: kembali ke kelas semula.
    if (!penulis && !ada && kini) { pilih.lexSemula = pilih.lex; pilih.lex = "semua"; }
    if (!penulis && ada && !kini && pilih.lexSemula !== undefined) pilih.lex = pilih.lexSemula;
    pilih.q[jenis] = e.target.value;
    pilih.hal[jenis] = 1;
    gambar();
  });
  document.getElementById("tabLex").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    pilih.lex = b.dataset.lex === "semua" ? "semua" : +b.dataset.lex;
    pilih.hal.jurnal = 1;
    gambar();
    document.querySelector(`#tabLex [data-lex="${pilih.lex}"]`).focus({ preventScroll: true }); // tab digambar ulang
  });
  if (!penulis) [["fScopus", "scopus"], ["fApjhi", "apjhi"]].forEach(([el, k]) => document.getElementById(el).addEventListener("change", e => {
    pilih[k] = e.target.value;
    pilih.hal[jenis] = 1;
    gambar();
  }));
  document.getElementById("kelompok").addEventListener("change", e => {
    kel = e.target.value;
    history.replaceState(null, "", `#/peringkat/${jenis}${kel ? `/${kel}` : ""}`); // tautan tetap bisa dibagikan
    pasang();
    gambar();
  });
  document.getElementById("periode").addEventListener("change", e => { pilih[jenis] = e.target.value; pilih.hal[jenis] = 1; gambar(); });
  document.getElementById("urutNilai")?.addEventListener("change", e => { pilih.urutNilai = e.target.value; pilih.hal.jurnal = 1; gambar(); });
  gambar();
}

function halMetode() {
  document.title = `Metode | ${NAMA}`;
  const a = data.ambang, p = x => `${Math.round(x * 100)}%`;
  isi.innerHTML = `<h1>Cara jurnal masuk indeks</h1>
  <p>Setiap bulan, indeks memeriksa ${angka(data.jumlah_kandidat)} jurnal Indonesia di OpenAlex yang memuat topik hukum dan memiliki sedikitnya ${a.min_karya} karya.</p>
  <h2>Apakah ini jurnal hukum?</h2>
  <p>OpenAlex memberi topik pada setiap artikel. Porsi topik hukum dihitung dari 25 topik terbanyak pada jurnal itu.</p>
  <ul><li>Jurnal hukum: porsi hukum minimal ${p(a.porsi_inti)}, atau ${p(a.porsi_inti_dengan_nama)} bila namanya menyebut hukum.</li>
  <li>Hukum bukan bidang utama: porsi minimal ${p(a.porsi_terkait)}, atau ${p(a.porsi_terkait_dengan_nama)} bila namanya menyebut hukum. Jurnal ini masuk daftar Perlu ditinjau.</li>
  <li>Prosiding tidak dimasukkan.</li></ul>
  <p>OpenAlex menempatkan sebagian hukum Islam di luar bidang hukum. Karena itu, topik perkawinan, muamalah, dan studi Islam ikut dihitung bila nama jurnal jelas menyebut hukum Islam.</p>
  <h2>Syarat dasar</h2>
  <ul><li>Memiliki ISSN yang tercatat.</li><li>Ada karya tercatat pada tahun ini atau tahun lalu.</li>
  <li>Sedikitnya ${a.min_artikel_jendela} artikel pada ${data.jendela.join("–")}.</li><li>Tidak ditandai OpenAlex sebagai dugaan jurnal bajakan.</li></ul>
  <h2>Yang tidak dinilai</h2>
  <p>Indeks ini tidak memeriksa mutu telaah sejawat, etika penerbitan, atau kelayakan dewan editor. Tidak ada skor gabungan mutu.</p>
  ${papan ? `<h2>Peringkat sitasi</h2>
  <p>Ukuran utama jurnal adalah sitasi per artikel. Sitasi dari jurnal yang sama tidak dihitung.</p>
  <ul><li>Sitasi tiap artikel dibagi rata-rata sitasi artikel di seluruh jurnal terindeks yang terbit pada tahun yang sama. Nilai jurnal adalah rata-rata dari hasil itu.</li>
  <li>Porsi artikel yang masuk 10% tersitasi teratas ditampilkan agar satu artikel populer tidak menyesatkan pembaca.</li>
  <li>Rentang 95% dihitung dengan mengambil ulang sampel artikel ${angka(papan.pengaruh_cfg.bootstrap)} kali (bootstrap).</li>
  <li>Jurnal dibagi ke dalam empat kelas menurut rentang itu, bukan menurut nomor urut:
    <ul class="kelas">${[1, 2, 3, 4].map(t => `<li>${lencana(t)} ${TINGKAT[t][0]}. ${TINGKAT[t][1]}</li>`).join("")}</ul></li>
  <li>Kelas Lex adalah istilah indeks ini untuk pengaruh sitasi. Kelas ini bukan akreditasi pemerintah dan tidak setara dengan peringkat SINTA atau kuartil Scopus.</li>
  <li>Jurnal dalam kelas yang sama sebaiknya tidak dianggap berbeda hanya karena selisih angka yang kecil.</li>
  <li>Jurnal dengan kurang dari ${papan.pengaruh_cfg.min_artikel} artikel pada ${papan.jendela.join("–")} tidak dinilai.</li>
  <li>Kebiasaan menyitasi berbeda antarcabang hukum. Perbedaan itu belum dikoreksi, sehingga cabang yang lebih banyak menyitasi cenderung lebih tinggi.</li>
  <li>Sitasi dalam putusan, peraturan, buku, dan artikel tanpa daftar referensi di OpenAlex tidak terlihat.</li></ul>
  <p>Rancangan ini merujuk pada <a href="https://arxiv.org/abs/2502.18427">Thelwall dan Jiang (2025)</a> tentang kelayakan OpenAlex untuk analisis sitasi, serta <a href="https://econpapers.repec.org/paper/ucaucaiel/12.htm">Eisenberg dan Wells (2014)</a> tentang pengelompokan jurnal hukum.</p>
  <h3>Jenis penerbit</h3>
  <ul>${Object.values(KELOMPOK).map(([t, d]) => `<li>${t}: ${d}.</li>`).join("")}
  <li>OpenAlex tidak menyediakan pengelompokan ini. Indeks menentukannya dari nama penerbit, lalu dari domain situs (.go.id, .ac.id, .or.id, .co.id), dengan koreksi manual.</li>
  <li>Nilai dan kelas Lex tidak berubah. Tiap kelompok hanya menyaring peringkat yang sama, sehingga angka antarkelompok tetap dapat dibandingkan.</li>
  <li>Status hukum lembaga nonpemerintah dan penerbit swasta tidak diperiksa ke akta atau data perusahaan.</li>
  <li>Penulis dikelompokkan menurut afiliasi yang tercatat di profil OpenAlex, yang bisa tertinggal bila penulis pindah lembaga.</li></ul>
  ${papan.asal ? `<h3>Asal sitasi</h3>
  <ul><li>Bagian ini terpisah dan tidak mengubah peringkat utama.</li>
  <li>Porsi dihitung terhadap seluruh sitasi jurnal di OpenAlex, tanpa sitasi sendiri.</li>
  <li>Hanya penyitasi yang ada di indeks ini yang dapat disebut namanya, yaitu sekitar ${persen(Object.values(papan.asal).reduce((n, a) => n + a.indeks, 0), Object.values(papan.asal).reduce((n, a) => n + a.total, 0))} dari seluruh sitasi. Konsentrasi dari jurnal di luar indeks tidak terlihat.</li>
  <li>Untuk nilai “tanpa keduanya”, dua penyitasi terbesar setiap jurnal dikeluarkan, lalu rata-ratanya dihitung ulang. Karena itu nilainya dapat sedikit naik.</li>
  <li>Uji penerbit yang sama memakai cara serupa: sitasi dari jurnal lain milik penerbit itu dikeluarkan. Penerbit dikenali dari nama atau domain situsnya. Uji ini tidak mengubah kelas Lex, karena penerbit dengan banyak jurnal hukum lebih mudah terkena daripada yang hanya punya satu.</li></ul>` : ""}
  <h3>Peringkat penulis</h3>
  <ul>
  <li>Hanya artikel di jurnal terindeks yang dihitung.</li>
  <li>Sitasi berbagi: sitasi tiap artikel dibagi rata-rata sitasi artikel hukum yang terbit pada tahun yang sama, lalu dibagi jumlah penulisnya. Nilai penulis adalah jumlah dari semua artikelnya pada ${papan.jendela.join("–")}, minimal ${papan.penulis_cfg?.min_artikel ?? 5} artikel.</li>
  <li>Sitasi dianggap sitasi sendiri bila karya yang menyitasi ditulis oleh siapa pun dari penulis artikel itu, termasuk rekan penulisnya.</li>
  <li>Rentang 95% menunjukkan seberapa bergantung nilai itu pada segelintir artikel. Rentang yang lebar berarti nilainya mudah berubah.</li>
  <li>Penulis baru adalah mereka yang artikel pertamanya di jurnal terindeks terbit pada ${papan.jendela[0]} atau sesudahnya. Sebagian mungkin sudah lama menulis di tempat lain.</li>
  <li>Penulis tidak diberi kelas Lex. Jumlah artikel satu orang terlalu sedikit, dan identitas penulis di OpenAlex belum selalu tepat.</li>
  <li>OpenAlex mengenali penulis secara otomatis. Dua orang bernama sama bisa tergabung, dan satu orang bisa terpecah menjadi beberapa profil.</li>
  <li>Peringkat ini tidak dirancang untuk menilai kinerja dosen, kenaikan jabatan, atau mutu artikel. Penulis dapat meminta koreksi dari halaman profilnya.</li></ul>
  <p>Rancangan ini merujuk pada <a href="https://doi.org/10.48550/arXiv.1501.04431">Waltman dan van Eck (2015)</a> tentang pembagian sitasi ke para penulis, <a href="https://doi.org/10.1371/journal.pbio.3000384">Ioannidis dkk. (2019)</a> tentang sitasi sendiri dan ukuran berdampingan, serta <a href="https://doi.org/10.1038/520429a">Manifesto Leiden (2015)</a> tentang batas pemakaian metrik.</p>` : ""}
  <h2>Keterbatasan data</h2>
  <ul><li>Jurnal yang belum masuk OpenAlex, atau tidak tercatat berasal dari Indonesia, tidak muncul di sini.</li>
  <li>Metadata yang kosong dapat berarti jurnal belum mengirimkannya ke Crossref, atau OpenAlex belum memprosesnya.</li>
  <li>Alamat situs jurnal diambil dari DOAJ bila terdaftar di sana. Bila tidak, dari tautan artikel terbarunya, lalu dari OpenAlex yang kadang masih memuat alamat lama.</li>
  <li>Nama penerbit diambil dari OpenAlex. Bila kosong atau jelas keliru, nama diambil dari keterangan di situs jurnal, lalu dari Crossref.</li>
  <li>Tanda Anggota APJHI dan status Scopus berasal dari data APJHI per Desember 2026 dan hanya mencakup jurnal anggota. Kuartil adalah kuartil SJR yang tercatat di data itu. Jurnal lain bisa saja terindeks Scopus. Keduanya tidak memengaruhi nilai atau kelas Lex.</li>
  <li>Status akreditasi nasional tidak ditampilkan. Untuk keperluan resmi, periksa <a href="https://sinta.kemdiktisaintek.go.id/journals">situs SINTA</a>.</li>
  <li>Jumlah sitasi mengikuti cakupan OpenAlex dan berbeda dari Scopus atau Google Scholar.</li></ul>
  <h2>Badge untuk situs jurnal</h2>
  <p>Setiap jurnal terindeks dapat memasang badge dari halaman profilnya. Ada dua pilihan: dengan kelas Lex, atau hanya tanda terindeks. Badge mengikuti data terbaru, sehingga kelas yang tampil dapat naik atau turun. Badge tidak boleh dipakai sebagai bukti akreditasi.</p>
  <h2>Koreksi</h2>
  <p>Keputusan otomatis dapat diubah lewat kurasi manual yang mencantumkan alasan. <a href="${REPO}/issues/new">Ajukan koreksi</a> atau <a href="${REPO}">lihat kode dan catatan kurasinya</a>.</p>`;
}

function rute(awal) {
  const m = location.hash.match(/^#\/jurnal\/(S\d+)$/);
  urutan++;
  const bagian = /^#\/(peringkat|penulis)/.test(location.hash) ? "peringkat" : location.hash === "#/metode" ? "metode" : "jurnal";
  document.querySelectorAll("[data-nav]").forEach(a => a.dataset.nav === bagian ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const pr = location.hash.match(/^#\/peringkat\/(penulis|jurnal|asal)(?:\/(ptn|pts|negara|nonpemerintah|swasta|belum))?$/);
  const pn = location.hash.match(/^#\/penulis\/(A\d+)$/);
  if (m) halJurnal(m[1]); else if (pn) halPenulis(pn[1]); else if (pr) pr[1] === "asal" ? halAsal() : halPeringkat(pr[1], pr[2]); else if (location.hash === "#/metode") halMetode(); else halDaftar();
  if (awal !== true) { scrollTo(0, 0); isi.focus({ preventScroll: true }); }
}

Promise.all([
  fetch("data/jurnal.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
  fetch("data/peringkat.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null)
]).then(([d, p]) => {
  data = d; papan = p && p.pengaruh ? p : null;
  if (papan) papan._nilai = new Map(papan.pengaruh.map(b => [b[0], b]));
  document.getElementById("navPeringkat").hidden = !papan;
  d.jurnal.forEach(j => { j._cari = lipat([j.nama, j.penerbit, lembaga(j.penerbit), ...j.issn].join(" ")); });
  peta = new Map(d.jurnal.map(j => [j.id, j]));
  document.getElementById("tanggal").textContent = `Diperbarui ${tgl(d.diperbarui)}.`;
  addEventListener("hashchange", rute);
  rute(true);
}).catch(() => { isi.innerHTML = "<h1>Data tidak dapat dimuat</h1><p>Periksa koneksi, lalu muat ulang halaman.</p>"; });
