"use strict";
// Versi bahasa Inggris. Teks pendek ada di aplikasi.js, berdampingan dengan bahasa Indonesianya (EN ? "..." : "...").
// Berkas ini memuat pilihan bahasa, kerangka halaman, dan terjemahan halaman Metode dan Tentang.
// Bila teks Indonesia di halMetode() atau halTentang() berubah, ubah juga pasangannya di sini.
const EN = (() => {
  const diminta = new URLSearchParams(location.search).get("lang");
  try {
    if (diminta === "en" || diminta === "id") localStorage.setItem("bahasa", diminta);
    return (diminta || localStorage.getItem("bahasa")) === "en";
  } catch { return diminta === "en"; }
})();
const LOKAL = EN ? "en-GB" : "id-ID";
const jamak = n => n === 1 ? "" : "s";

// Tombol ID/EN. Halaman yang sedang dibuka dipertahankan, dan alamatnya bisa dibagikan dalam bahasa itu.
document.querySelectorAll("[data-bahasa]").forEach(b => {
  b.setAttribute("aria-pressed", String((b.dataset.bahasa === "en") === EN));
  b.addEventListener("click", () => {
    if ((b.dataset.bahasa === "en") === EN) return;
    try { localStorage.setItem("bahasa", b.dataset.bahasa); } catch { /* tanpa penyimpanan, alamatnya tetap membawa pilihan */ }
    location.href = `${location.pathname}?lang=${b.dataset.bahasa}${location.hash}`;
  });
});
if (EN) {
  document.documentElement.lang = "en";
  document.title = "NusaLex: Index of Indonesian Law Journals";
  document.querySelectorAll("[data-en]").forEach(el => { el.textContent = el.dataset.en; });
  document.querySelector("nav.utama").setAttribute("aria-label", "Main");
  document.querySelector(".merek img").alt = "APJHI logo";
  document.querySelector("footer.bawah").innerHTML = `<p>NusaLex by <a href="https://www.apjhi.org/">APJHI</a>, the Association of Indonesian Law Journal Managers (Asosiasi Pengelola Jurnal Hukum Indonesia).</p>
  <p>Data from <a href="https://openalex.org">OpenAlex</a> (CC0) and <a href="#/tentang">other sources</a>. <span id="tanggal"></span></p>
  <p>A listing here, or a Lex class, is neither accreditation nor a judgement of journal quality.</p>
  <p>© 2026 <a href="#/tentang">Mochammad Tanzil Multazam</a></p>`;
}

const PROVINSI_EN = { "DI Yogyakarta": "Yogyakarta", "DKI Jakarta": "Jakarta", "Jawa Barat": "West Java", "Jawa Tengah": "Central Java", "Jawa Timur": "East Java", "Kalimantan Barat": "West Kalimantan", "Kalimantan Selatan": "South Kalimantan", "Kalimantan Tengah": "Central Kalimantan", "Kalimantan Timur": "East Kalimantan", "Kalimantan Utara": "North Kalimantan", "Kepulauan Bangka Belitung": "Bangka Belitung Islands", "Kepulauan Riau": "Riau Islands", "Maluku Utara": "North Maluku", "Nusa Tenggara Barat": "West Nusa Tenggara", "Nusa Tenggara Timur": "East Nusa Tenggara", "Papua Barat": "West Papua", "Papua Barat Daya": "Southwest Papua", "Papua Pegunungan": "Highland Papua", "Papua Selatan": "South Papua", "Papua Tengah": "Central Papua", "Sulawesi Barat": "West Sulawesi", "Sulawesi Selatan": "South Sulawesi", "Sulawesi Tengah": "Central Sulawesi", "Sulawesi Tenggara": "Southeast Sulawesi", "Sulawesi Utara": "North Sulawesi", "Sumatera Barat": "West Sumatra", "Sumatera Selatan": "South Sumatra", "Sumatera Utara": "North Sumatra" };
const provinsi = p => EN ? PROVINSI_EN[p] || p : p;

// Kalimat yang tersimpan di data (catatan dan alasan kurasi). Yang belum punya terjemahan tampil apa adanya.
function catatan(t) {
  if (!EN) return t;
  let m;
  if ((m = t.match(/^Hanya (\d+) artikel tercatat dalam (\d+) tahun$/))) return `Only ${m[1]} article${jamak(+m[1])} recorded in ${m[2]} years`;
  if ((m = t.match(/^Tidak ada karya tercatat sejak (\d+)$/))) return `No works recorded since ${m[1]}`;
  return {
    "Jurnal multidisiplin: kurang dari separuh judul terbarunya bertema hukum": "Multidisciplinary journal: fewer than half of its recent titles are on law",
    "ISSN tidak tercatat di OpenAlex": "No ISSN recorded in OpenAlex",
    "Terindeks Scopus pada bidang hukum (ASJC 3308); porsi topik hukum di OpenAlex di bawah ambang": "Indexed in Scopus under Law (ASJC 3308); its share of law topics in OpenAlex is below the threshold",
    "Jurnal hukum anggota APJHI dan terindeks Scopus; porsi topik hukum di OpenAlex di bawah ambang": "Law journal, APJHI member, and indexed in Scopus; its share of law topics in OpenAlex is below the threshold",
    "Nama dan lingkupnya hukum; porsi topik hukum di OpenAlex di bawah ambang": "Its name and scope are law; its share of law topics in OpenAlex is below the threshold",
    "Bidang utamanya hukum persaingan usaha; porsi topik hukum di OpenAlex di bawah ambang": "Its main field is competition law; its share of law topics in OpenAlex is below the threshold"
  }[t] || t;
}

const BULAN_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const JUDUL_METODE_EN = { masuk: "How journals enter the index", periode: "Period behind each figure", metadata: "Metadata completeness", lex: "Scores and Lex classes", cabang: "Score within the same branch of law", asal: "Citation sources", penulis: "Author ranking", lembaga: "Authors by institution", bidang: "Authors' fields of writing", sinta: "SINTA rank", scopus: "Scopus and APJHI membership", volume: "Publication volume", sendiri: "Authors from the journal's own publisher", edisi: "Author diversity by issue", afiliasi: "Author affiliations", negara: "Author countries", penerbit: "Publisher pages", peta: "Map", kelompok: "Publisher types", batas: "Data limitations", badge: "Badge for journal websites", koreksi: "Corrections and updates" };

function metodeInggris(bagian, h2, kurasi, keluar) {
  const a = data.ambang, p = x => `${Math.round(x * 100)}%`, J = data.jendela.join("–");
  return `<h1>Methods</h1>
  <p>NusaLex measures the citation impact and metadata completeness of Indonesian law journals using open data from OpenAlex. The results are neither accreditation nor a judgement of quality.</p>
  <nav class="daftarIsi" aria-label="On this page"><ul>${bagian.map(([k, t]) => `<li><a href="#/metode/${k}">${t}</a></li>`).join("")}</ul></nav>
  ${h2("masuk")}
  <p>Each month, the index checks ${angka(data.jumlah_kandidat)} Indonesian journals in OpenAlex that carry law topics and have at least ${a.min_karya} works. Journals whose country is wrong or missing in OpenAlex are also checked if they are SINTA-accredited or have the word "hukum" (law) in their name, except those recorded in Malaysia, Brunei, or Singapore.</p>
  <h3>Is it a law journal?</h3>
  <p>OpenAlex assigns topics to every article. The share of law topics is calculated from the journal's 25 most frequent topics. Every topic in the Law subfield counts as law, plus ${Object.keys(a.topik_hukum_tambahan).length} topics that OpenAlex places elsewhere: comparative constitutional law, international law and human rights, and international labour law.</p>
  <ul><li>Law journal: a law share of at least ${p(a.porsi_inti)}, or ${p(a.porsi_inti_dengan_nama)} if its name mentions law or a legal term, such as hukum, law, syariah, konstitusi (constitution), or kenotariatan (notarial affairs).</li>
  <li>Law is not the main field: a share of at least ${p(a.porsi_terkait)}, or ${p(a.porsi_terkait_dengan_nama)} if its name mentions law or a legal term. These journals go to the Needs review list.</li>
  <li>Proceedings are not included.</li></ul>
  <p>OpenAlex places part of Islamic law outside the Law subfield. Topics on marriage, muamalah (Islamic commercial law), and Islamic studies are therefore counted when the journal's name clearly refers to Islamic law.</p>
  ${kurasi.length ? `<p>${angka(kurasi.length)} journals were added by manual curation although their share of law topics is below the threshold: ${kurasi.map(j => tautJurnal(j.id)).join(", ")}. The reason is given in each profile.</p>` : ""}
  ${keluar.length ? `<p>${angka(keluar.length)} journals were removed by manual curation, because the titles of their latest articles show that law is not their main field: ${keluar.map(j => tautJurnal(j.id)).join(", ")}. Their profiles can still be found by searching.</p>` : ""}
  <h3>Basic requirements</h3>
  <ul><li>A recorded ISSN.</li><li>Works recorded this year or last year.${a.bulan_tenggang ? ` From January to ${BULAN_EN[a.bulan_tenggang - 1]}, works from two years ago are still accepted, because OpenAlex is often late in recording new publications.` : ""}</li>
  <li>At least ${a.min_artikel_jendela} articles in ${J}.</li><li>Not flagged by OpenAlex as a suspected hijacked journal.</li></ul>
  <h3>What is not assessed</h3>
  <p>The index does not check the quality of peer review, publication ethics, or the suitability of editorial boards. There is no composite quality score.</p>
  ${h2("periode")}
  <p>Not every figure uses the same range of years:</p>
  <dl class="isian">
    <dt>${J}</dt><dd>Scores and Lex classes, within-branch scores, share in the top 10%, citation sources, metadata completeness, internal authors, author affiliations and countries, and shared citations. These are the last five full years at the time of calculation, and they move forward one year with the January update.</dd>
    ${afil?.edisi ? `<dt>Three years per journal</dt><dd>Issues in the journal profile, counted back from the journal's most recent publication year, including the current year.</dd>` : ""}
    <dt>${tahunVolume()[0]}–${tahunVolume()[2]}</dt><dd>The marks for a volume surge and for more than ${VOLUME.ratus} per year.</dd>
    <dt>All years</dt><dd>Citation counts, recorded works, and h-index.</dd>
    <dt>Specific dates</dt><dd>SINTA, Scopus, and APJHI membership, as stated in their sections.</dd></dl>
  ${h2("metadata")}
  <p>The six bars in the list show what percentage of articles published in ${J} have each item recorded in OpenAlex:</p>
  <ul>${INDIKATOR.map(([, n, d]) => `<li>${n}: ${d.charAt(0).toLowerCase()}${d.slice(1)}</li>`).join("")}</ul>
  <p>Metadata completeness does not affect the score or the Lex class.</p>
  ${papan ? `${h2("lex")}
  <p>The main measure for journals is citations per article. Citations from the same journal are not counted.</p>
  <ul><li>It covers articles published in ${J}, with all citations they had received by the data update.</li>
  <li>Each article's citations are divided by the average citations of articles in all indexed journals published in the same year. The journal's score is the average of those results.</li>
  <li>The share of articles in the top 10% most cited is shown so that one popular article does not mislead readers.</li>
  <li>The 95% interval is calculated by resampling the articles ${angka(papan.pengaruh_cfg.bootstrap)} times (bootstrap).</li>
  <li>Journals are divided into four classes by that interval, not by rank position:
    <ul class="kelas">${[1, 2, 3, 4].map(t => `<li>${lencana(t)} ${TINGKAT[t][0]}. ${TINGKAT[t][1]}</li>`).join("")}</ul></li>
  <li>Lex class is this index's own term for citation impact. It is not government accreditation and is not equivalent to a SINTA rank or a Scopus quartile.</li>
  <li>Journals in the same class should not be treated as different merely because of a small gap in their scores.</li>
  <li>Classes are set from unrounded figures. An interval shown as 1.0 or 2.0 may therefore lie slightly above or below the class boundary.</li>
  <li>Journals with fewer than ${papan.pengaruh_cfg.min_artikel} articles in ${J} are "Not scored". That is not a sign of low quality.</li>
  <li>Citation counts in the journal list cover all publication years, without self-citations. They are not used to set the class.</li>
  <li>The h-index in the journal profile comes directly from OpenAlex, so it still includes self-citations.</li>
  <li>Authors who cite their own work in another journal still count for the journal. Such citations are removed only from the author ranking.</li>
  <li>Citation habits differ between branches of law. ${papan.cabang ? `Articles published in ${J} in Islamic law journals are cited ${kali(papan.cabang[0])} times on average, compared with ${kali(papan.cabang[1])} times in other law journals. ` : ""}Lex classes do not correct for this, so branches that are cited more tend to place higher.${papan.nilai_cabang && a.cabang ? ` For comparison, see the <a href="#/metode/cabang">score within the same branch</a>.` : ""}</li>
  <li>Citations in court decisions, regulations, books, and articles without a reference list in OpenAlex are not visible.</li></ul>
  <p>The design draws on <a href="https://arxiv.org/abs/2502.18427">Thelwall and Jiang (2025)</a> on the suitability of OpenAlex for citation analysis, and <a href="https://econpapers.repec.org/paper/ucaucaiel/12.htm">Eisenberg and Wells (2014)</a> on grouping law journals.</p>
  ${papan.nilai_cabang && a.cabang ? `${h2("cabang")}
  <p>The journal profile also shows a score that compares the journal only with journals in the same branch: Islamic law, or law other than Islamic law.</p>
  <ul><li>The formula is the same as for the main score. Only the baseline differs: the average citations of articles in the same branch.</li>
  <li>This score is additional information. The Lex class, the badge, and the list order still use the score against all law journals.</li>
  <li>The branch is set from the share of articles published in ${J} whose main topic in OpenAlex is Islamic studies. A journal belongs to Islamic law if that share is at least ${p(a.cabang.porsi)}, or ${p(a.cabang.porsi_bernama)} if its name mentions Islam or sharia.</li>
  <li>${angka(data.jurnal.filter(j => j.cabang === "islam").length)} indexed journals belong to Islamic law and ${angka(data.jurnal.filter(j => j.cabang === "umum").length)} to the other branch. A few were assigned manually because OpenAlex reads articles on Islamic criminal law as general criminal law.</li>
  <li>Lex classes are not corrected by branch because the boundary between branches is not sharp, and citations from other fields are also a form of impact.</li></ul>` : ""}
  ${papan.asal ? `${h2("asal")}
  <p><a href="#/asal">See journals by the share of their two largest citing journals</a></p>
  <p>A high share is not evidence of misconduct. It can have ordinary causes, such as a narrow field, a shared publisher, or a special issue.</p>
  <ul><li>These shares do not change the score or the Lex class.</li>
  <li>Two figures are shown: the share of citations from the two largest citing journals, and the share from other journals of the same publisher. One journal can fall under both, so the figures should not be added together.</li>
  <li>On phones, they appear in the list only when they reach ${p(BATAS_DUA)} from two journals or ${p(BATAS_SAMA)} from the same publisher. The journal profile always shows the five largest citing journals.</li>
  <li>Shares are calculated against all of the journal's citations in OpenAlex, without self-citations. In the list, they are shown only when there are at least ${MIN_ASAL} citations.</li>
  <li>Only citing journals in this index can be named, which covers about ${persen(Object.values(papan.asal).reduce((n, a) => n + a.indeks, 0), Object.values(papan.asal).reduce((n, a) => n + a.total, 0))} of all citations. Concentration in journals outside the index is not visible.</li>
  <li>The journal profile also includes two tests: the score without the two largest citing journals, and the score without the same publisher. In each test, those citations are removed for all journals and the baseline average is recalculated. A journal's score can therefore rise slightly.</li>
  <li>Without the same publisher, ${angka(papan.pengaruh.filter(b => papan.asal[b[0]]?.tanpaP[3] !== b[6]).length)} of ${angka(papan.pengaruh.length)} journals change class. The main class does not use this test, because publishers with many law journals are affected more easily than those with only one.</li>
  <li>The same publisher is determined by the same rules as on the <a href="#/metode/penerbit">publisher pages</a>, so it can be wrong when the data are wrong.</li></ul>` : ""}
  ${h2("penulis")}
  <ul>
  <li>Only articles in indexed journals are counted.</li>
  <li>Shared citations: each article's citations without self-citations, divided by the average citations of law articles published in the same year, then divided by the number of authors. An author's score is the sum over all their articles in ${J}, with a minimum of ${papan.penulis_cfg?.min_artikel ?? 5} articles.</li>
  <li>A citation counts as a self-citation if the citing work was written by any author of the article, including co-authors.</li>
  <li>Self-citations are checked only for articles by authors competing for the top of the list. The baseline average, and the share of articles in the top 10% in the author list, therefore still include self-citations.</li>
  <li>The 95% interval shows how much the score depends on a handful of articles. A wide interval means the score can easily change.</li>
  <li>Total citations are also available, for all years or only for articles published in ${papan.jendela.join("–")}. That measure is not adjusted for year or number of authors, so it favours those who have long been active or often write with others.</li>
  <li>The list contains the top ${angka(papan.penulis.bagi.length)} authors for each measure, and ${angka(papan.penulis.baru.length)} for new authors. Choosing an affiliation type only filters that list.</li>
  <li>Exact ranks are given only down to ${BATAS_KELOMPOK[0]}. Below that, authors are shown in groups (${rentangUrut(1)} and ${rentangUrut(2)}) in alphabetical order, because the differences in score are too small compared with their intervals. Groups follow the overall ranking, also when the list is filtered.</li>
  <li>The h-index in the profile is calculated from articles in indexed journals only, without self-citations. It may be lower than in Google Scholar or Scopus.</li>
  <li>Profiles without an ORCID, or with a single name, are marked because their identity is uncertain.</li>
  <li>New authors are those whose first article in an indexed journal appeared in ${papan.jendela[0]} or later. Some may have been writing elsewhere for a long time.</li>
  <li>Authors are not given a Lex class. One person's articles are too few, and author identities in OpenAlex are not always accurate.</li>
  <li>Authors who drop out of every list are not deleted. Their profile becomes an archive: its figures stop updating, it is not ranked, and it is dated. If they enter a list again, the regular profile returns. Authors can ask for their archive to be deleted through the <a href="${REPO}/issues/new">correction page</a>, giving their OpenAlex ID.</li>
  <li>OpenAlex identifies authors automatically. Two people with the same name can be merged, and one person can be split into several profiles.</li>
  <li>Split profiles are combined when they have the same ORCID. They are not combined if their names share no word, or if both appear on the same article. Split profiles without an ORCID are combined only after a check, for example when the owner reports them (<a href="${REPO}/blob/main/data/gabung_penulis.csv">list and grounds</a>). Works wrongly attached to an author are removed in the same way (<a href="${REPO}/blob/main/data/bukan_karya.csv">list</a>). The <a href="${REPO}/blob/main/data/profil_ganda.csv">full list</a> is open.</li>
  <li>This ranking is not designed to assess lecturers' performance, promotion, or the quality of articles. Authors can request a correction from their profile page.</li></ul>
  <p>The design draws on <a href="https://doi.org/10.48550/arXiv.1501.04431">Waltman and van Eck (2015)</a> on dividing citations among authors, <a href="https://doi.org/10.1371/journal.pbio.3000384">Ioannidis et al. (2019)</a> on self-citation and side-by-side measures, and the <a href="https://doi.org/10.1038/520429a">Leiden Manifesto (2015)</a> on the limits of using metrics.</p>` : ""}
  ${h2("lembaga")}
  <ul><li>An author's institution is the affiliation recorded most often on their articles in indexed journals, the same one shown in their profile. Authors who have moved are counted at one institution only.</li>
  <li>The main figure is the number of authors with at least one article in ${J}, including students and people who wrote only once. It is not the number of law lecturers at the institution.</li>
  <li>OpenAlex author profiles are counted. A person split into several profiles may be counted more than once, while authors without a recorded affiliation are not counted.</li>
  <li>Secondary schools that OpenAlex wrongly matched to a university are detached from it, and different institutions with the same name are kept apart. The <a href="${REPO}/blob/main/data/lepas_afiliasi.csv">list of rules</a> is public.</li>
  <li>An article counts once for each institution whose authors took part, so the total over all institutions exceeds the number of articles.</li>
  <li>Only institutions with at least five authors, or with an author who has a profile, are included. The order shows numbers, not quality, and institutions are not given a class.</li></ul>
  ${h2("bidang")}
  <p>This section is a trial. Its accuracy is due to be checked by law lecturers on 200 random titles, and the results may change what is shown.</p>
  <ul><li>Fields are read from keywords in titles, in Indonesian and English, for 20 fields of law. OpenAlex topics are not used because most Indonesian law works fall into a few topics that are too general.</li>
  <li>It counts the author's articles in all journals and all years, if they appeared in an indexed journal or have a law topic in OpenAlex. Identical titles are counted once.</li>
  <li>Titles that touch several fields are divided equally. Titles without a keyword are not counted, and the profile states how many were read.</li>
  <li>Profiles show only the three largest fields, when at least five titles could be read.</li>
  <li>This shows topics written about, not expertise, education, or courses taught. Writing in many fields is common and is not misconduct.</li>
  <li>If OpenAlex merges two people into one profile, their fields are mixed too. Authors can report this with the Report wrong data button.</li></ul>
  <h3>Authors by field</h3>
  <ul><li>The list contains only authors with at least 3 articles in the field during the scoring period, making up at least 25% of their articles in indexed journals. This separates authors who write consistently in one field from those who write a lot everywhere.</li>
  <li>The order uses shared citations, with the same rules as the author ranking, but only from articles in that field. An article that touches two fields contributes half to each.</li>
  <li>Each field contains at most 500 authors. Small fields contain fewer, because the requirements are not relaxed.</li>
  <li>Exact ranks are given only down to 50. Below that, authors are shown in groups in alphabetical order.</li></ul>
  ${h2("sinta")}
  <p>SINTA is the Indonesian government's national journal accreditation. Its rank is shown for information and does not affect the score or the Lex class.</p>
  <ul><li>The main source is the SINTA lists in <a href="https://openalex.org/source-lists/sinta-s1">OpenAlex</a>${data.versi_sinta ? `, ${tgl(data.versi_sinta)} edition` : ""}. Those lists include only journals whose accreditation period covers the year of the edition.</li>
  <li>Indexed journals missing from those lists were checked on the SINTA website on 1 January 2027 by matching ISSNs. If a rank is still shown there but its period has passed, the final year is given, for example "SINTA 1, to 2025".</li>
  <li>A period that has passed does not always mean the rank was withdrawn. The journal may be waiting for the result of re-accreditation.</li>
  <li>"Not recorded" means we did not find a rank, not that the journal is unaccredited. Different ISSNs in OpenAlex and SINTA can be the cause.</li>
  <li>For official purposes, check the <a href="https://sinta.kemdiktisaintek.go.id/journals">SINTA website</a>.</li></ul>
  ${h2("scopus")}
  <ul><li>Scopus status is matched by ISSN with the November 2026 edition of the Scopus Source List. Journals that are newly accepted but not yet live are marked "Accepted by Scopus".</li>
  <li>The quartile is the best SJR 2025 quartile from SCImago. Journals new to Scopus do not have one yet.</li>
  <li>Journals whose ISSNs differ between OpenAlex and Scopus may be missed.</li>
  <li>These data are updated manually when a new Scopus list is available, not every month.</li>
  <li>The member mark means the journal appears in APJHI's data as of December 2026. It says nothing about whether the membership is still current.</li>
  <li>Scopus and APJHI membership are not used in calculating the score or the Lex class.${kurasi.length ? ` Scopus status was the reason for curation for ${angka(kurasi.filter(j => j.scopus).length)} of the ${angka(kurasi.length)} journals named in the first section.` : ""}</li></ul>
  ${h2("volume")}
  <p>The number of works per year is checked for ${tahunVolume()[0]}–${tahunVolume()[2]}. The latest year may be incomplete in OpenAlex, so the two years before it are also examined.</p>
  <ul><li>Volume surge: the number is at least ${VOLUME.kali} times the median of the previous three years and has risen by at least ${VOLUME.tambah} works.</li>
  <li>A journal is tested only if each comparison year has at least ${VOLUME.dasar} works. Journals that published many articles from the start are therefore not marked as surging.</li>
  <li>More than ${VOLUME.ratus} per year: over ${VOLUME.ratus} works in at least one of those three years.</li>
  <li>Neither is evidence of misconduct, and neither changes the score or the Lex class. There can be ordinary causes, such as more frequent issues, or simply that earlier years are incomplete in OpenAlex.</li>
  <li>OpenAlex may record an article more than once or count works other than articles, so the figures can differ from the journal's website.</li></ul>
  ${afil ? `${h2("sendiri")}
  <p>The share of authors whose affiliation is the same as the journal's publishing institution, for articles published in ${afil.jendela.join("–")}.</p>
  <ul><li>Authors are counted per article. Someone who wrote three articles is counted three times.</li>
  <li>The denominator includes only authors whose affiliation is recorded in OpenAlex. The share is shown when there are at least ${MIN_AFIL} of them, covering at least ${p(BATAS_AFIL)} of all the journal's authors.</li>
  <li>Only journals of public universities, private universities, and state institutions are included. Associations, foundations, and publishing companies are generally not places where authors are affiliated.</li>
  <li>Authors from any faculty of the publishing university count as authors from the publisher itself. Students and lecturers are not distinguished.</li>
  <li>A high share is not evidence of misconduct and does not change the score or the Lex class. It shows how open the journal is to outside authors.</li>
  <li>Institutions are identified automatically from their names and domains. A university that changed its name, or a wrong affiliation in OpenAlex, can make the figure inaccurate.</li></ul>` : ""}
  ${afil?.edisi ? `${h2("edisi")}
  <p>The journal profile groups articles by volume and number, for the journal's last three years of publication. A journal that last published in 2025, for example, shows issues from 2023–2025. Each issue shows:</p>
  <ul><li>Internal authors: the percentage of authors affiliated with the publishing institution, among authors with a recorded affiliation. Blank for associations, foundations, and private publishers.</li>
  <li>Outside institutions: the number of different institutions other than the publisher, not the number of authors. Foreign institutions are included.</li>
  <li>From other provinces: institutions in Indonesia located in a different province from the publisher. The province comes from the institution's location in OpenAlex, corrected for Banten and newly created provinces. For associations, foundations, and private publishers, it comes from the address on the journal's website or in Garuda. National-level state institutions are treated as located in Jakarta unless another address is recorded.</li>
  <li>Provinces: the number of provinces authors come from, including the publisher's.</li>
  <li>Countries: the number of countries authors come from, including Indonesia. Other countries are split into Southeast Asia and other regions.</li>
  <li>Institutions that OpenAlex does not recognise are not counted, so the figures may be lower than in reality. A university with many campuses is recorded in only one province.</li>
  <li>Issues follow the volume and number recorded in OpenAlex, usually from metadata the journal sent to Crossref. Articles without either go to "No issue number".</li>
  <li>There is no minimum number of authors per issue. In small issues, one or two authors can change the percentages considerably.</li>
  <li>These figures help readers see author diversity, but they are not an accreditation assessment and do not change the Lex class.</li></ul>` : ""}
  ${afil?.lembaga ? `${h2("afiliasi")}
  <ul><li>The journal profile shows up to 20 of the most frequent author institutions, for articles published in ${afil.jendela.join("–")}.</li>
  <li>Authors are counted per article. The denominator includes only authors whose institution OpenAlex recognises. Authors with two affiliations are counted in both.</li>
  <li>Shown when at least ${MIN_AFIL} authors have a recognised institution, covering at least ${p(BATAS_AFIL)} of all the journal's authors.</li>
  <li>The figure for the publishing university may differ slightly from the share of internal authors, because the latter also matches affiliation text and the university's former names.</li>
  <li>A university that changed its name may appear as two institutions.</li></ul>` : ""}
  ${afil?.negara ? `${h2("negara")}
  <ul><li>The country comes from the author's affiliation in OpenAlex, not from nationality. An Indonesian lecturer affiliated with a Malaysian university is counted under Malaysia.</li>
  <li>Authors are counted per article, for articles published in ${afil.jendela.join("–")}. Authors with affiliations in two countries are counted in both, so the percentages can add up to more than 100%.</li>
  <li>Foreign authors are those without any affiliation in Indonesia.</li>
  <li>Shown when the country of at least ${MIN_AFIL} authors is recorded, covering at least ${p(BATAS_AFIL)} of all the journal's authors.</li>
  <li>OpenAlex sometimes confuses universities with similar names, so a country that appears only once or twice is best checked in the article itself.</li>
  <li>The <a href="#/peta/dunia">author map</a> adds up all indexed journals, with no minimum per journal. Countries with fewer than ${PASTI} authors are treated as uncertain. Country shapes and borders on the map are for illustration only.</li></ul>` : ""}
  ${h2("penerbit")}
  <ul><li>Journals are grouped together if their publisher name is the same, or if their websites share the same university or government domain. Former names, university presses, and subordinate units are placed under the parent institution.</li>
  <li>The combined score is the average score of the publisher's scored journals, weighted by number of articles. Publishers are not given a Lex class.</li>
  <li>Only journals indexed here are counted. A publisher may have other law journals that are not yet included.</li></ul>
  ${afil?.provinsi ? `${h2("peta")}
  <ul><li>Journals are placed in the province of their publisher, not the province of their authors or article content.</li>
  <li>A university's province comes from the institution's location in OpenAlex. If missing, it comes from the address on the journal's website, Garuda, or the institution's name. National-level state institutions are treated as located in Jakarta unless another address is recorded.</li>
  <li>A university with many campuses is recorded in only one province.</li>
  <li>A high number of journals mostly reflects how many universities the province has, not their quality.</li>
  <li>Province boundaries on the map are simplified and for illustration only. They are not a reference for official boundaries.</li></ul>` : ""}
  ${h2("kelompok")}
  <ul>${Object.values(KELOMPOK).map(([t, d]) => `<li>${t}: ${d}.</li>`).join("")}
  <li>OpenAlex does not provide this grouping. The index determines it from the publisher name, then from the website domain (.go.id, .ac.id, .or.id, .co.id), with manual corrections.</li>
  <li>Scores and Lex classes do not change. Each group only filters the same ranking, so figures remain comparable between groups.</li>
  <li>The legal status of non-governmental institutions and private publishers is not checked against deeds or company records.</li>
  <li>Authors are grouped by the affiliation in their OpenAlex profile, which can lag behind when an author moves. Authors at foreign institutions are in the "Outside Indonesia" group.</li></ul>
  ${h2("batas")}
  <ul><li>Journals not yet in OpenAlex do not appear here. Journals with the wrong country in OpenAlex may be missed if they are not SINTA-accredited and their name does not contain the word "hukum".</li>
  <li>Empty metadata can mean that the journal has not sent it to Crossref, or that OpenAlex has not processed it.</li>
  <li>Journal website addresses use a manual correction where there is one, then DOAJ if the journal is listed there. Otherwise they come from links in its latest articles, then from OpenAlex, which sometimes still has an old address.</li>
  <li>Journal names come from OpenAlex. Names cut short there are completed manually.</li>
  <li>Publisher names come from OpenAlex. If missing or clearly wrong, the name is taken from the journal's website, then from Crossref.</li>
  <li>Citation counts follow OpenAlex's coverage and differ from Scopus or Google Scholar.</li></ul>
  ${h2("badge")}
  <p>Every indexed journal can display a badge from its profile page. There are two options: with the Lex class, or only an indexed mark. The badge follows the latest data, so the class shown can go up or down. The badge must not be used as proof of accreditation.</p>
  ${h2("koreksi")}
  <p>Data are updated automatically on the 3rd of each month. Last update: ${tgl(data.diperbarui)}. Journal classes and author positions can change with each update.</p>
  <p>Automatic decisions can be changed through manual curation that states its reason. <a href="${REPO}/issues/new">Request a correction</a> or <a href="${REPO}">see the code and curation notes</a>.</p>`;
}

const SUMBER_EN = {
  OpenAlex: "Lists of journals, articles, authors, citations, topics, metadata, and most SINTA ranks. Licensed CC0.",
  SINTA: "Ranks and accreditation years of journals not in the OpenAlex lists, checked on 1 January 2027.",
  DOAJ: "Website addresses of journals listed there, and publisher names not found in other sources. Its journal metadata are licensed CC BY-SA 4.0.",
  APJHI: "List of member journals as of December 2026.",
  Scopus: "Journal status in the November 2026 edition of the Scopus Source List. Scopus is owned by Elsevier B.V.",
  SCImago: "SJR 2025 quartiles.",
  Crossref: "Publisher names missing from OpenAlex.",
  Garuda: "Addresses of some non-university publishers, used to determine their province.",
  "indonesia-geodata": "Shapes of the 38 provinces on the map, simplified. Licensed MIT.",
  "Natural Earth": "Country shapes on the author map, via the world-atlas package. Public domain.",
  "Situs jurnal": "Publisher names and latest addresses, from each journal's own pages."
};
function tentangInggris() {
  return `<h1>About NusaLex</h1>
  <p>NusaLex is an index of Indonesian law journals. It covers citation impact, metadata completeness, and an author ranking, all calculated from open data.</p>
  <h2>Creator</h2>
  <p><b><a href="https://tanzilmultazam.github.io/mtanzilmultazam/" rel="noopener">Mochammad Tanzil Multazam</a></b><br>Universitas Muhammadiyah Sidoarjo<br><a href="https://orcid.org/0000-0002-6373-1199" rel="noopener">ORCID 0000-0002-6373-1199</a></p>
  <p>NusaLex was made for <a href="https://www.apjhi.org/" rel="noopener">APJHI</a>, the Association of Indonesian Law Journal Managers (Asosiasi Pengelola Jurnal Hukum Indonesia).</p>
  <h2>Copyright</h2>
  <p>© 2026 Mochammad Tanzil Multazam. This copyright covers the design, program code, and text of the NusaLex website.</p>
  <p>Data from other parties remain subject to the terms of their sources. The APJHI logo and name belong to APJHI. Journal badges may be displayed on the website of the journal concerned.</p>
  <h2>Data sources</h2>
  <dl class="isian sumber">${SUMBER.map(([n, u]) => `<dt>${u ? `<a href="${u}" rel="noopener">${n}</a>` : "Journal websites"}</dt><dd>${SUMBER_EN[n]}</dd>`).join("")}</dl>
  <p>How these data are processed is explained on the <a href="#/metode">Methods</a> page. OpenAlex data are updated monthly, most recently on ${tgl(data.diperbarui)}.</p>
  <h2>Corrections</h2>
  <p>Found an error in the data? <a href="${REPO}/issues/new" rel="noopener">Request a correction</a> and include links to the evidence.</p>`;
}
