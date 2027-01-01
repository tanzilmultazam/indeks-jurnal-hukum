// Membuat bentuk negara untuk peta penulis: site/data/peta_dunia.json. Cukup dijalankan sekali.
// Pemakaian, di folder kosong: npm i world-atlas@2.0.2 topojson-client@3 d3-geo@3 i18n-iso-countries@7 countries-list@3
//   node /alamat/repo/scripts/susun_peta_dunia.mjs /alamat/repo $PWD
// Sumber bentuk: Natural Earth (domain publik) lewat world-atlas (ISC). Negara kecil digambar sebagai titik.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const [repo, kerja] = process.argv.slice(2), perlu = createRequire(`${kerja}/x.js`);
const { feature } = perlu("topojson-client"), iso = perlu("i18n-iso-countries");
const d3 = await import(perlu.resolve("d3-geo"));
const baca = n => { const t = JSON.parse(readFileSync(`${kerja}/node_modules/world-atlas/countries-${n}.json`)); return feature(t, t.objects.countries).features; };
const kode = f => f.id ? iso.numericToAlpha2(f.id) : { Kosovo: "XK" }[f.properties.name]; // wilayah tanpa kode ISO digambar tanpa data
// Dipotong di Samudra Atlantik (30° BB) agar Indonesia berada di dekat tengah.
const besar = baca("110m").filter(f => f.id !== "010"), L = 1112, T = 530;
const proyeksi = d3.geoEqualEarth().rotate([-150, 0]).fitSize([L, T], { type: "FeatureCollection", features: besar });
const jalur = d3.geoPath(proyeksi).digits(1), bulat = p => p.map(x => +x.toFixed(1));
const negara = {}, lain = [];
for (const f of besar) { const k = kode(f), d = jalur(f); if (!d) continue; if (k) negara[k] = { d }; else lain.push(d); }
const terpakai = new Set(Object.values(JSON.parse(readFileSync(`${repo}/site/data/afiliasi.json`)).negara).flatMap(x => x[3].map(y => y[0])));
for (const f of baca("50m")) { const k = kode(f); if (k && !negara[k]) negara[k] = { t: bulat(jalur.centroid(f)) }; }
// Negara yang bentuknya terlalu kecil untuk diketuk juga diberi titik.
for (const f of besar) { const k = kode(f); if (negara[k] && jalur.area(f) < 12) negara[k].t = bulat(jalur.centroid(f)); }
// Anggota PBB per kawasan, untuk daftar negara yang belum punya penulis. Wilayah bukan anggota dikeluarkan.
const BUKAN = new Set("AX AS AI AQ AW BM BQ BV IO KY CX CC CK CW FK FO GF PF TF GI GL GP GU GG HK HM IM JE MO MQ YT MS NC NU NF MP PN PR RE BL SH MF PM SX GS SJ TW TK TC UM VA VG VI WF EH PS XK".split(" "));
const benua = perlu("countries-list").countries, KAWASAN = { AS: "asia", AF: "afrika", EU: "eropa", NA: "amerika", SA: "amerika", OC: "oseania" }, pbb = { asia: [], afrika: [], eropa: [], amerika: [], oseania: [] };
for (const k of Object.keys(iso.getAlpha2Codes()).sort()) if (!BUKAN.has(k)) pbb[KAWASAN[benua[k].continent]].push(k);
if (Object.values(pbb).flat().length !== 193) throw new Error("Anggota PBB harus 193");
negara.TV ??= { t: bulat(proyeksi([179.2, -8.5])) };
console.log("tanpa bentuk:", [...terpakai].filter(k => !negara[k]), "tanpa kode:", lain.length, Object.keys(negara).length);
writeFileSync(`${repo}/site/data/peta_dunia.json`, JSON.stringify({ ukuran: [L, T], negara: Object.fromEntries(Object.entries(negara).sort()), lain, pbb }));
