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
const PER = 50;
const isi = document.getElementById("isi");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const angka = n => Number(n || 0).toLocaleString("id-ID");
const web = u => /^https?:\/\//i.test(u || "") ? u : null;
const tgl = s => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const lipat = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let data, peta, papan = null;
const pilih = { periode: "semua", tampil: PER };
const saring = { q: "", status: "terindeks", sinta: "", doaj: "", urut: "nama", tampil: PER };

const batang = j => j.meta
  ? `<span class="batang" role="img" aria-label="Kelengkapan metadata: ${INDIKATOR.map(([k, n]) => `${n} ${j.meta[k]}%`).join(", ")}">${INDIKATOR.map(([k, n]) => `<i style="--p:${j.meta[k]}%" title="${n} ${j.meta[k]}%"></i>`).join("")}</span>`
  : `<span class="fakta">Belum ada data</span>`;

function cocok() {
  const kata = lipat(saring.q).split(/\s+/).filter(Boolean);
  const hasil = data.jurnal.filter(j =>
    (saring.status === "semua" || (saring.status === "terindeks" ? j.terindeks : !j.terindeks)) &&
    (!saring.sinta || (saring.sinta === "0" ? !j.sinta : j.sinta === +saring.sinta)) &&
    (!saring.doaj || (saring.doaj === "ya") === j.doaj) &&
    kata.every(k => j._cari.includes(k)));
  const rata = j => j.meta ? INDIKATOR.reduce((a, [k]) => a + j.meta[k], 0) : -1;
  const urut = { sitasi: (a, b) => b.sitasi - a.sitasi, artikel: (a, b) => b.n - a.n, sinta: (a, b) => (a.sinta || 9) - (b.sinta || 9), metadata: (a, b) => rata(b) - rata(a) }[saring.urut];
  return urut ? hasil.sort(urut) : hasil;
}

function gambarDaftar() {
  const h = cocok();
  document.getElementById("jumlah").textContent = `${angka(h.length)} jurnal`;
  document.getElementById("daftar").innerHTML = h.slice(0, saring.tampil).map(j => `<li><div>
    <a class="nama" href="#/jurnal/${j.id}">${esc(j.nama)}</a>
    <div class="fakta">${esc(j.penerbit || "Penerbit tidak tercatat")}</div>
    <div class="fakta">${[j.sinta && `<b>SINTA ${j.sinta}</b>`, j.doaj && "<b>DOAJ</b>", `${angka(j.n)} artikel`, `${angka(j.sitasi)} sitasi`].filter(Boolean).join(", ")}</div>
    ${j.terindeks ? "" : `<div class="fakta tanda">${j.kategori === "terkait" ? "Hukum bukan bidang utama" : "Belum memenuhi syarat dasar"}</div>`}
    </div>${batang(j)}</li>`).join("") || `<li><p>Tidak ada jurnal yang cocok. Kurangi kata kunci atau ubah status menjadi Semua.</p></li>`;
  const lagi = document.getElementById("lagi");
  lagi.hidden = h.length <= saring.tampil;
}

function halDaftar() {
  document.title = data.ambang.nama;
  const op = (v, t, k) => `<option value="${v}"${saring[k] === v ? " selected" : ""}>${t}</option>`;
  const n = data.jurnal.filter(j => j.terindeks).length;
  isi.innerHTML = `<h1>${angka(n)} jurnal hukum Indonesia, dan seberapa lengkap metadatanya</h1>
  <p>Cari jurnal, periksa status SINTA dan DOAJ, lalu lihat bagian metadata yang masih kosong. Angka artikel dan metadata mencakup terbitan ${data.jendela.join("–")}.</p>
  <form class="alat" id="alat">
    <label class="cari">Nama jurnal, penerbit, atau ISSN<input type="search" name="q" value="${esc(saring.q)}" autocomplete="off"></label>
    <label>Status<select name="status">${op("terindeks", "Terindeks", "status")}${op("tinjau", "Perlu ditinjau", "status")}${op("semua", "Semua", "status")}</select></label>
    <label>SINTA<select name="sinta">${op("", "Semua", "sinta")}${[1, 2, 3, 4, 5, 6].map(x => op(String(x), `SINTA ${x}`, "sinta")).join("")}${op("0", "Tidak tercatat", "sinta")}</select></label>
    <label>DOAJ<select name="doaj">${op("", "Semua", "doaj")}${op("ya", "Terdaftar", "doaj")}${op("tidak", "Tidak terdaftar", "doaj")}</select></label>
    <label>Urutkan<select name="urut">${op("nama", "Nama", "urut")}${op("metadata", "Metadata terlengkap", "urut")}${op("sinta", "Peringkat SINTA", "urut")}${op("artikel", "Artikel terbanyak", "urut")}${op("sitasi", "Sitasi terbanyak", "urut")}</select></label>
  </form>
  <p class="legenda">Enam batang di tiap baris, dari kiri: ${INDIKATOR.map(x => x[1]).join(", ")}. Batang penuh berarti semua artikel memilikinya.</p>
  <div class="hitung"><p id="jumlah" aria-live="polite"></p><p><a href="data/jurnal.csv" download>Unduh CSV</a></p></div>
  <ul class="daftar" id="daftar"></ul>
  <button class="lagi" id="lagi" type="button">Tampilkan ${PER} lagi</button>`;
  const f = document.getElementById("alat");
  f.addEventListener("submit", e => e.preventDefault());
  f.addEventListener("input", e => { saring[e.target.name] = e.target.value; saring.tampil = PER; gambarDaftar(); });
  document.getElementById("lagi").addEventListener("click", () => { saring.tampil += PER; gambarDaftar(); });
  gambarDaftar();
}

function halJurnal(id) {
  const j = peta.get(id);
  if (!j) { isi.innerHTML = `<h1>Jurnal tidak ditemukan</h1><p>Jurnal ini tidak ada dalam indeks saat ini. <a href="#/">Kembali ke daftar</a></p>`; return; }
  document.title = `${j.nama} | ${data.ambang.nama}`;
  const maks = Math.max(1, ...j.tahunan.map(t => t[1]));
  const alasan = [...(j.kategori === "terkait" ? ["Hukum bukan bidang utama menurut topik artikelnya"] : []), ...j.catatan];
  const koreksi = `${REPO}/issues/new?title=${encodeURIComponent(`Koreksi: ${j.nama}`)}&body=${encodeURIComponent(`ID OpenAlex: ${j.id}\n\nYang perlu dikoreksi:\n\nBukti (tautan):\n`)}`;
  isi.innerHTML = `<h1>${esc(j.nama)}</h1>
  <p class="redup">${esc(j.penerbit || "Penerbit tidak tercatat")}</p>
  ${alasan.length ? `<div class="catatan"><strong>Perlu ditinjau</strong><ul>${alasan.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  ${j.kurasi ? `<p>Ditetapkan lewat kurasi: ${esc(j.kurasi.alasan)}${j.kurasi.tanggal ? ` (${esc(j.kurasi.tanggal)})` : ""}</p>` : ""}
  <div class="dua"><section><h2>Identitas</h2><dl class="isian">
    <dt>ISSN</dt><dd>${esc(j.issn.join(", ") || "Tidak tercatat")}</dd>
    <dt>Situs</dt><dd>${web(j.situs) ? `<a href="${esc(j.situs)}" rel="noopener nofollow">${esc(j.situs.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>` : "Tidak tercatat"}</dd>
    <dt>SINTA</dt><dd>${j.sinta ? `Peringkat ${j.sinta}` : `Tidak tercatat di OpenAlex, <a href="https://sinta.kemdiktisaintek.go.id/journals">periksa di SINTA</a>`}</dd>
    <dt>DOAJ</dt><dd>${j.doaj ? "Terdaftar" : "Tidak terdaftar"}</dd>
    <dt>Biaya terbit</dt><dd>${j.apc ? `${esc(j.apc[1])} ${angka(j.apc[0])}` : "Tidak tercatat"}</dd>
    <dt>Karya tercatat</dt><dd>${angka(j.karya)} (${j.awal ?? "?"}–${j.terakhir ?? "?"})</dd>
    <dt>Sitasi</dt><dd>${angka(j.sitasi)}</dd>
    <dt>Indeks h</dt><dd>${j.h ?? "Tidak tercatat"}</dd>
    <dt>Porsi topik hukum</dt><dd>${Math.round(j.porsi * 100)}%</dd></dl>
    <p><a href="https://openalex.org/${j.id}">Lihat di OpenAlex</a><br><a href="${esc(koreksi)}">Laporkan data yang keliru</a></p></section>
  <section><h2>Kelengkapan metadata</h2>
    ${j.meta ? `<p class="redup">${angka(j.n)} artikel, ${data.jendela.join("–")}</p><ul class="ukur">${INDIKATOR.map(([k, n, d]) => `<li><span>${n}</span><b>${j.meta[k]}%</b><span class="rel"><i style="width:${j.meta[k]}%"></i></span><span class="fakta">${d}</span></li>`).join("")}</ul>` : "<p>Belum ada artikel tercatat pada periode ini.</p>"}</section></div>
  <h2>Karya per tahun</h2>
  <ol class="tahun">${j.tahunan.map(([t, k]) => `<li>${angka(k)}<i style="height:${Math.round(100 * k / maks)}px"></i><span>${t}</span></li>`).join("")}</ol>
  <h2>Artikel</h2>
  <form class="baris" id="cariArtikel"><label>Kata dalam judul atau abstrak<input type="search" name="q"></label>
  <label>Urutkan<select name="s"><option value="publication_date:desc">Terbaru</option><option value="cited_by_count:desc">Sitasi terbanyak</option></select></label><button>Cari artikel</button></form>
  <ol class="artikel" id="artikel" aria-live="polite"></ol>`;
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

function halPeringkat(jenis) {
  if (!papan) { isi.innerHTML = `<h1>Peringkat belum tersedia</h1><p>Perhitungannya belum selesai. <a href="#/">Kembali ke daftar jurnal</a></p>`; return; }
  const penulis = jenis === "penulis", J = papan.jendela.join("–");
  document.title = `Peringkat ${jenis} | ${data.ambang.nama}`;
  pilih.tampil = PER;
  isi.innerHTML = `<h1>${penulis ? "Penulis" : "Jurnal"} paling banyak disitasi, tanpa sitasi sendiri</h1>
  <nav class="tab" aria-label="Jenis peringkat"><a href="#/peringkat/penulis"${penulis ? ' aria-current="page"' : ""}>Penulis</a><a href="#/peringkat/jurnal"${penulis ? "" : ' aria-current="page"'}>Jurnal</a></nav>
  <p>${penulis ? "Sitasi ke artikel penulis di jurnal terindeks, dikurangi sitasi dari karya yang juga ia tulis." : "Sitasi ke artikel jurnal, dikurangi sitasi dari artikel di jurnal yang sama."} Angka ini bukan ukuran mutu. <a href="#/metode">Baca cara hitungnya</a></p>
  <label class="periode">Artikel yang dihitung<select id="periode"><option value="semua">Semua tahun terbit</option><option value="jendela"${pilih.periode === "jendela" ? " selected" : ""}>Terbit ${J}</option></select></label>
  <ol class="papan" id="papan"></ol>
  <button class="lagi" id="lagi" type="button">Tampilkan ${PER} lagi</button>`;
  const gambar = () => {
    const semua = papan[jenis][pilih.periode].filter(b => penulis || peta.has(b[0]));
    let no = 0, lalu = null;
    const baris = semua.map((b, i) => { if (b[4] !== lalu) { no = i + 1; lalu = b[4]; } return [no, b]; });
    document.getElementById("papan").innerHTML = baris.slice(0, pilih.tampil).map(([no, [id, n, total, sendiri, bersih]]) => {
      const o = penulis ? papan.orang[id] : null, jr = penulis ? null : peta.get(id);
      const nama = penulis ? `<a class="nama" href="https://openalex.org/${id}" rel="noopener">${esc(o.nama)}</a>` : `<a class="nama" href="#/jurnal/${id}">${esc(jr.nama)}</a>`;
      const orcid = penulis && web(o.orcid) ? `, <a href="${esc(o.orcid)}" rel="noopener">ORCID</a>` : "";
      return `<li><span class="no">${no}</span><div>${nama}
      <div class="fakta">${esc(penulis ? o.afiliasi || "Afiliasi tidak tercatat" : jr.penerbit || "Penerbit tidak tercatat")}${orcid}</div>
      <div class="fakta">${angka(n)} artikel, ${angka(total)} sitasi total, ${total ? Math.round(100 * sendiri / total) : 0}% sitasi sendiri</div>${penulis && new Set(o.nama.toLowerCase().split(/\s+/)).size === 1 ? `<div class="fakta tanda">Nama tunggal, profil bisa memuat lebih dari satu orang</div>` : ""}</div>
      <span class="skor"><b>${angka(bersih)}</b> sitasi</span></li>`;
    }).join("");
    document.getElementById("lagi").hidden = semua.length <= pilih.tampil;
  };
  document.getElementById("periode").addEventListener("change", e => { pilih.periode = e.target.value; pilih.tampil = PER; gambar(); });
  document.getElementById("lagi").addEventListener("click", () => { pilih.tampil += PER; gambar(); });
  gambar();
}

function halMetode() {
  document.title = `Metode | ${data.ambang.nama}`;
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
  <p>Indeks ini tidak memeriksa mutu telaah sejawat, etika penerbitan, atau kelayakan dewan editor. Tidak ada skor gabungan.</p>
  ${papan ? `<h2>Peringkat sitasi</h2>
  <ul><li>Jurnal: sitasi dari artikel di jurnal yang sama tidak dihitung.</li>
  <li>Penulis: hanya artikel di jurnal terindeks yang dihitung. Sitasi dari karya apa pun yang juga ditulis penulis itu dikurangkan. Sitasi dari rekan penulisnya tetap dihitung.</li>
  <li>Semua penulis sebuah artikel mendapat jumlah sitasi yang sama, tanpa memandang urutan nama.</li>
  <li>OpenAlex mengenali penulis secara otomatis. Dua orang bernama sama bisa tergabung, dan satu orang bisa terpecah menjadi beberapa profil.</li>
  <li>Jurnal dan penulis yang lebih lama aktif cenderung lebih tinggi. Pilih terbitan ${papan.jendela.join("–")} untuk perbandingan yang lebih setara.</li>
  <li>Peringkat ini tidak dirancang untuk menilai kinerja dosen, kenaikan jabatan, atau mutu artikel.</li></ul>` : ""}
  <h2>Keterbatasan data</h2>
  <ul><li>Jurnal yang belum masuk OpenAlex, atau tidak tercatat berasal dari Indonesia, tidak muncul di sini.</li>
  <li>Metadata yang kosong dapat berarti jurnal belum mengirimkannya ke Crossref, atau OpenAlex belum memprosesnya.</li>
  <li>Data SINTA adalah salinan OpenAlex${data.versi_sinta ? ` edisi ${tgl(data.versi_sinta)}` : ""}. Jurnal yang di sini tertulis “Tidak tercatat” bisa saja terakreditasi, misalnya karena ISSN-nya tidak cocok atau masa akreditasinya sedang diperbarui. Untuk keperluan resmi, periksa <a href="https://sinta.kemdiktisaintek.go.id/journals">situs SINTA</a>.</li>
  <li>Jumlah sitasi mengikuti cakupan OpenAlex dan berbeda dari Scopus atau Google Scholar.</li></ul>
  <h2>Koreksi</h2>
  <p>Keputusan otomatis dapat diubah lewat kurasi manual yang mencantumkan alasan. <a href="${REPO}/issues/new">Ajukan koreksi</a> atau <a href="${REPO}">lihat kode dan catatan kurasinya</a>.</p>`;
}

function rute(awal) {
  const m = location.hash.match(/^#\/jurnal\/(S\d+)$/);
  urutan++;
  const pr = location.hash.match(/^#\/peringkat\/(penulis|jurnal)$/);
  if (m) halJurnal(m[1]); else if (pr) halPeringkat(pr[1]); else if (location.hash === "#/metode") halMetode(); else halDaftar();
  if (awal !== true) { scrollTo(0, 0); isi.focus({ preventScroll: true }); }
}

Promise.all([
  fetch("data/jurnal.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
  fetch("data/peringkat.json").then(r => r.ok ? r.json() : null).catch(() => null)
]).then(([d, p]) => {
  data = d; papan = p;
  document.getElementById("navPeringkat").hidden = !p;
  d.jurnal.forEach(j => { j._cari = lipat([j.nama, j.penerbit, ...j.issn].join(" ")); });
  peta = new Map(d.jurnal.map(j => [j.id, j]));
  document.getElementById("tanggal").textContent = `Diperbarui ${tgl(d.diperbarui)}.`;
  addEventListener("hashchange", rute);
  rute(true);
}).catch(() => { isi.innerHTML = "<h1>Data tidak dapat dimuat</h1><p>Periksa koneksi, lalu muat ulang halaman.</p>"; });
