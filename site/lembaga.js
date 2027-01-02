"use strict";
// OpenAlex mencatat banyak kampus Indonesia dengan nama Inggris. Berkas ini menampilkannya dalam bahasa Indonesia.
const LEMBAGA = {
  "Indonesian Muslim University of Makassar": "Universitas Muslim Indonesia",
  "State Islamic University Ar-Raniry": "Universitas Islam Negeri Ar-Raniry",
  "Sunan Gunung Djati State Islamic University Bandung": "Universitas Islam Negeri Sunan Gunung Djati Bandung",
  "Sunan Kalijaga Islamic University": "Universitas Islam Negeri Sunan Kalijaga Yogyakarta",
  "Sunan Kalijaga State Islamic University Yogyakarta": "Universitas Islam Negeri Sunan Kalijaga Yogyakarta",
  "Sunan Ampel State Islamic University Surabaya": "Universitas Islam Negeri Sunan Ampel Surabaya",
  "Alauddin Islamic State University": "Universitas Islam Negeri Alauddin Makassar",
  "Imam Bonjol State Islamic University": "Universitas Islam Negeri Imam Bonjol Padang",
  "Jakarta State Islamic University": "Universitas Islam Negeri Syarif Hidayatullah Jakarta",
  "State Islamic University (UIN) Walisongo Semarang": "Universitas Islam Negeri Walisongo Semarang",
  "State Islamic University of North Sumatra": "Universitas Islam Negeri Sumatera Utara",
  "State Islamic University of Sultan Syarif Kasim II": "Universitas Islam Negeri Sultan Syarif Kasim Riau",
  "State Islamic Institute of Fattahul Muluk": "Institut Agama Islam Negeri Fattahul Muluk Papua",
  "State Institute on Islamic Studies Purwokerto": "Universitas Islam Negeri Prof. K.H. Saifuddin Zuhri Purwokerto",
  "State College of Islamic Studies (STAIN) Kediri": "Sekolah Tinggi Agama Islam Negeri Kediri",
  "The Graduate School of Antasari State Islamic University of Banjarmasin": "Pascasarjana Universitas Islam Negeri Antasari Banjarmasin",
  "North Sumatra Muhammadiyah University": "Universitas Muhammadiyah Sumatera Utara",
  "Islamic University of North Sumatra": "Universitas Islam Sumatera Utara",
  "Bandung Islamic University": "Universitas Islam Bandung",
  "Sultan Agung Islamic University": "Universitas Islam Sultan Agung",
  "Darul Ulum Islamic University": "Universitas Islam Darul Ulum",
  "Ganesha University of Education": "Universitas Pendidikan Ganesha",
  "University of National Education": "Universitas Pendidikan Nasional",
  "International University of Batam": "Universitas Internasional Batam",
  "Batam International University": "Universitas Internasional Batam",
  "Atma Jaya Catholic University of Indonesia": "Universitas Katolik Indonesia Atma Jaya",
  "Atma Jaya University, Yogyakarta": "Universitas Atma Jaya Yogyakarta",
  "Soegijapranata Catholic University": "Universitas Katolik Soegijapranata",
  "Widya Karya Catholic University": "Universitas Katolik Widya Karya",
  "Parahyangan Catholic University": "Universitas Katolik Parahyangan",
  "Satya Wacana Christian University": "Universitas Kristen Satya Wacana",
  "Maranatha Christian University": "Universitas Kristen Maranatha",
  "Ibn Khaldun Bogor University": "Universitas Ibn Khaldun Bogor",
  "University of August 17, 1945 Banyuwangi": "Universitas 17 Agustus 1945 Banyuwangi",
  "University Merdeka Malang": "Universitas Merdeka Malang",
  "Musamus Merauke University": "Universitas Musamus Merauke",
  "Indonesia Defense University": "Universitas Pertahanan Republik Indonesia",
  "University of West Sulawesi": "Universitas Sulawesi Barat",
  "West Sulawesi University": "Universitas Sulawesi Barat",
  "Padang State University": "Universitas Negeri Padang",
  "Maritime University of Raja Ali Haji": "Universitas Maritim Raja Ali Haji",
  "Nahdlatul Ulama Islamic University": "Universitas Islam Nahdlatul Ulama Jepara",
  "Audit Board of Indonesia": "Badan Pemeriksa Keuangan Republik Indonesia",
  "University of Petroleum": "Universitas Proklamasi 45 Yogyakarta", // situs jurnalnya di up45.ac.id
  "Constitutional Court of the Republic of Indonesia": "Mahkamah Konstitusi Republik Indonesia",
  "Faculty of Medicine Universitas Indonesia": "Fakultas Kedokteran Universitas Indonesia",
  "Bandung Institute of Technology": "Institut Teknologi Bandung",
  "Sumatera Institute of Technology": "Institut Teknologi Sumatera",
  "Indonesia University of Education": "Universitas Pendidikan Indonesia",
  "IPB University": "Institut Pertanian Bogor",
  "Indonesia Open University": "Universitas Terbuka",
  "Universitas Trunodjoyo Madura": "Universitas Trunojoyo Madura",
  "Manado State University": "Universitas Negeri Manado",
  "Yogyakarta State University": "Universitas Negeri Yogyakarta",
  "Jakarta State Polytechnic": "Politeknik Negeri Jakarta",
  "Syarif Hidayatullah State Islamic University Jakarta": "Universitas Islam Negeri Syarif Hidayatullah Jakarta",
  "Walisongo State Islamic University": "Universitas Islam Negeri Walisongo Semarang",
  "UIN Sunan Ampel Surabaya": "Universitas Islam Negeri Sunan Ampel Surabaya",
  "UIN Raden Mas Said Surakarta": "Universitas Islam Negeri Raden Mas Said Surakarta",
  "UIN Syekh Wasil Kediri": "Universitas Islam Negeri Syekh Wasil Kediri",
  "North Sumatra Islamic University": "Universitas Islam Sumatera Utara", // uisu.ac.id, bukan UINSU
  "Muhammadiyah University Purwokerto": "Universitas Muhammadiyah Purwokerto",
  "Atma Jaya University Yogyakarta": "Universitas Atma Jaya Yogyakarta",
  "Artha Wacana Christian University": "Universitas Kristen Artha Wacana",
  "Krida Wacana Christian University": "Universitas Kristen Krida Wacana",
  "Petra Christian University": "Universitas Kristen Petra",
  "De La Salle Catholic University": "Universitas Katolik De La Salle Manado",
  "National Research and Innovation Agency": "Badan Riset dan Inovasi Nasional",
  "Indonesian Institute of Sciences": "Lembaga Ilmu Pengetahuan Indonesia",
  "Muhammadiyah University of North Maluku": "Universitas Muhammadiyah Maluku Utara",
  "Al-Ihya Islamic University of Kuningan": "Universitas Islam Al-Ihya Kuningan",
  "Regional Government of Trenggalek": "Pemerintah Kabupaten Trenggalek",
  "Ministry of Higher Education, Science and Technology of the Republic of Indonesia": "Kementerian Pendidikan Tinggi, Sains, dan Teknologi",
  "Ministry of Foreign Affairs": "Kementerian Luar Negeri",
  "Ministry of Finance": "Kementerian Keuangan",
  "Ministry of Home Affairs": "Kementerian Dalam Negeri",
  "Ministry of Religious Affairs": "Kementerian Agama",
  "Ministry of Public Works, Republic of Indonesia": "Kementerian Pekerjaan Umum",
  "Ministry of Marine Affairs and Fisheries": "Kementerian Kelautan dan Perikanan",
  "Ministry of Education and Culture": "Kementerian Pendidikan dan Kebudayaan",
  "Ministry of Environment and Forestry, Republic of Indonesia": "Kementerian Lingkungan Hidup dan Kehutanan",
  "Ministry of Research, Technology and Higher Education": "Kementerian Riset, Teknologi, dan Pendidikan Tinggi",
  "Indonesian Bakti University of Banyuwangi": "Universitas Bakti Indonesia Banyuwangi",
  "Islamic Institute of DDI Sidnreng Rappang": "Institut Agama Islam Darud Dawah Wal Irsyad Sidenreng Rappang",
  "Institute of Transportation and Logistic Trisakti": "Institut Transportasi dan Logistik Trisakti",
  "Informatics and Business Institute Darmajaya": "Institut Informatika dan Bisnis Darmajaya",
  "Research and Development Agency of East Java Province": "Badan Penelitian dan Pengembangan Provinsi Jawa Timur"
};
// Lembaga asing, nama diri, atau yang belum pasti: biarkan apa adanya.
const TETAP = new Set(["Kampala International University", "Gümüşhane University", "University of Customs and Finance",
  "Airlangga University Press", "Muhammadiyah University Press", "President University",
  "Perbanas Institute", "International Women University", "LSPR Institute of Communication and Business"]);

// Kampus luar negeri memakai nama aslinya (site/lembaga_asing.js).
const ASING = typeof LEMBAGA_ASING !== "undefined" ? LEMBAGA_ASING : typeof require === "function" ? require("./lembaga_asing.js").LEMBAGA_ASING : new Set();

function lembaga(nama) {
  if (!nama || TETAP.has(nama) || ASING.has(nama)) return nama;
  if (LEMBAGA[nama]) return LEMBAGA[nama];
  let m;
  if ((m = nama.match(/^Muhammadiyah University of (.+)$/))) return `Universitas Muhammadiyah ${m[1]}`;
  if ((m = nama.match(/^State University of (.+)$/))) return `Universitas Negeri ${m[1]}`;
  if ((m = nama.match(/^Islamic University of (.+)$/))) return `Universitas Islam ${m[1]}`;
  if ((m = nama.match(/^University of ([^,]+)$/))) return `Universitas ${m[1]}`;
  if ((m = nama.match(/^((?:(?!\b(?:State|Islamic|International|Catholic|Christian|Technology|Medical|National)\b)[^,])+) University$/))) return `Universitas ${m[1]}`;
  return nama;
}
if (typeof module !== "undefined") module.exports = { lembaga };
