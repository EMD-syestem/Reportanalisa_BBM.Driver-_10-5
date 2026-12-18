
const SUPABASE_URL = "https://nwtwluzbgsjdobjywest.supabase.co";

const SUPABASE_KEY =
"sb_publishable_Xtwe8a9UKmcNNTfZin1-rw_eSU39rEY";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let databaseBBM = [];
let databaseBiodata = [];

let databaseReportLoading = false;
let databaseReportPromise = null;
let chartBBM = null;
let databaseReportReady = false;

/* =====================================================
   KAMUS GAMBAR PETA
===================================================== */
const gambarLokasi = {
  "KENALI ASAM": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/kenali.png?raw=true",
  "BAJUBANG": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/bajubang.png?raw=true",
  "BETUNG": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/betung.png?raw=true",
  "KETALING": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/ktt.png?raw=true",
  "PUSPA": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/puspa.png?raw=true",
  "SKB": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/SKB.png?raw=true",
  "SUNGAI GELAM": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/sgc.png?raw=true",
  "TEMPINO": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/tempino.png?raw=true",
  "SETITI": "https://github.com/EMD-syestem/MNT-Projek--indoper/blob/main/setiti.png?raw=true",
  "DEFAULT": "https://raw.githubusercontent.com/EMD-syestem/MNT-Projek--indoper/main/web.jpg"
};

/* =====================================================
   API CALLS
===================================================== */
async function ambilDataAPI(action) {
  const url = `${API_REPORT}?action=${encodeURIComponent(action)}&_=${Date.now()}`;
  const response = await fetch(url, { method: "GET", cache: "no-store" });
  if (!response.ok) throw new Error("HTTP " + response.status);

  const result = await response.json();
  if (Array.isArray(result)) return result;
  if (result && result.success === true && Array.isArray(result.data))
    return result.data;
  if (result && result.success === false) throw new Error(result.message);

  throw new Error("Format respons tidak sesuai");
}



/* =========================================================
   LOAD MASTER DATA - SUPABASE
   DRIVER DAN KENDARAAN SAJA
========================================================= */

async function loadDatabaseReport() {

    if (databaseReportLoading) {
        return databaseReportPromise;
    }

    databaseReportLoading = true;

    databaseReportPromise = (async () => {

        databaseReportReady = false;

        try {

            console.log("Mengambil master data Supabase...");

            /* =================================
               1. DATA DRIVER
            ================================= */

            const { data: dataDriver, error: errorDriver } =
                await supabaseClient
                    .from("driver")
                    .select(`
                        nama_driver,
                        photo_driver,
                        fleet_code,
                        departement,
                        lokasi,
                        schedule
                    `);

            if (errorDriver) throw errorDriver;


            /* =================================
               2. DATA KENDARAAN
            ================================= */

            const { data: dataKendaraan, error: errorKendaraan } =
                await supabaseClient
                    .from("kendaraan")
                    .select(`
                        photo_kendaraan,
                        jenis_kendaraan,
                        kapasitas_tanki_bbm,
                        tipe_kendaraan,
                        lokasi_kerja,
                        fleet_code
                    `);

            if (errorKendaraan) throw errorKendaraan;


            /* =================================
               3. GABUNG DATA DRIVER DAN KENDARAAN
            ================================= */

            databaseBiodata = (dataDriver || []).map(driver => {

                const kendaraan = (dataKendaraan || []).find(v =>
                    String(v.fleet_code || "").trim().toUpperCase() ===
                    String(driver.fleet_code || "").trim().toUpperCase()
                ) || {};

                return {

                    namaDriver: driver.nama_driver,
                    photoDriver: driver.photo_driver,
                    fleetCode: driver.fleet_code,
                    departement: driver.departement,
                    lokasi: driver.lokasi,
                    scedul: driver.schedule,

                    photoKendaraan: kendaraan.photo_kendaraan,
                    jenisKendaraan: kendaraan.jenis_kendaraan,
                    kapasitasTankiBBM: kendaraan.kapasitas_tanki_bbm,
                    tipeKendaraan: kendaraan.tipe_kendaraan,
                    lokasiKerja: kendaraan.lokasi_kerja

                };

            });


            /* =================================
               4. KOSONGKAN TRANSAKSI SAAT AWAL
            ================================= */

            databaseBBM = [];

            databaseReportReady = true;

            console.log("MASTER DATA BERHASIL DIMUAT");
            console.log("Total driver:", dataDriver?.length || 0);
            console.log("Total kendaraan:", dataKendaraan?.length || 0);
            console.log("Transaksi BBM: menunggu pencarian");

            return true;

        } catch (error) {

            databaseReportReady = false;

            console.error("Gagal load master data:", error);

            alert(
                "Master data gagal dimuat:\n" +
                error.message
            );

            return false;

        } finally {

            databaseReportLoading = false;
            databaseReportPromise = null;

        }

    })();

    return databaseReportPromise;
}

document.addEventListener("DOMContentLoaded", async () => {

    console.log("Memulai pemuatan dashboard...");

    resetDashboard();

    const berhasil = await loadDatabaseReport();

    console.log("Status pemuatan master data:", berhasil);
    console.log("databaseReportReady:", databaseReportReady);
    console.log("Jumlah biodata:", databaseBiodata.length);

});
/* =====================================================
   UTILITIES (Normalisasi & Format)
===================================================== */
const normalisasi = (val) =>
  String(val ?? "").trim().toUpperCase().replace(/\s+/g, " ");

const ambilField = (obj, field) => {
  if (!obj) return "";
  const key = Object.keys(obj).find((k) => k.toLowerCase() === field.toLowerCase());
  return key ? obj[key] : "";
};

const escapeHTML = (val) =>
  String(val ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

const angka = (val) => {
  if (typeof val === "number") return isFinite(val) ? val : 0;
  let str = String(val ?? "").trim().replace(/\s/g, "");
  if (!str) return 0;
  if (str.includes(",")) str = str.replace(/\./g, "").replace(",", ".");
  const num = Number(str);
  return isFinite(num) ? num : 0;
};


/* =====================================================
   NORMALISASI FOTO
   GOOGLE DRIVE → GOOGLEUSERCONTENT
   GITHUB → RAW GITHUB
===================================================== */

const normalisasiFoto = (url) => {

    if (!url) return "";

    url = String(url).trim();

    // 1. GOOGLE DRIVE / GOOGLE USERCONTENT
    if (
        url.includes("drive.google.com") ||
        url.includes("docs.google.com") ||
        url.includes("lh3.googleusercontent.com")
    ) {

        let fileId = "";

        // Format Google Drive: /file/d/ID/view
        let match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);

        // Format Google Drive: ?id=ID
        if (!match) {
            match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        }

        // Format thumbnail Google Drive
        if (!match) {
            match = url.match(/thumbnail\?id=([a-zA-Z0-9_-]+)/);
        }

        if (match && match[1]) {
            fileId = match[1];

            return `https://lh3.googleusercontent.com/d/${fileId}=w1000`;
        }

        // Jika ID tidak ditemukan, jangan mengubah URL
        return url;
    }

    // 2. GITHUB
    if (url.includes("github.com") && url.includes("/blob/")) {

        url = url
            .replace("github.com", "raw.githubusercontent.com")
            .replace("/blob/", "/");
    }

    return url;
};


/* === DIPERBARUI: Deteksi Otomatis Nama Kolom Foto KM === */
const ambilFotoKM = (row) => {
  if (!row) return "";
  
  // 1. Cari otomatis berdasarkan keyword di nama kolom (foto, photo, image, bukti + km, odo)
  const keys = Object.keys(row);
  const kmKey = keys.find(k => {
    const lowK = k.toLowerCase();
    return (lowK.includes('foto') || lowK.includes('photo') || lowK.includes('image') || lowK.includes('bukti')) &&
           (lowK.includes('km') || lowK.includes('odo'));
  });
  
  if (kmKey && row[kmKey]) return normalisasiFoto(row[kmKey]);

  // 2. Fallback: cari berdasarkan daftar nama kolom yang umum
  const candidates = [
    "Foto KM", "FotoKM", "foto_km", "photoKM", "Photo KM",
    "Foto_KM", "ImageKM", "Image KM", "Foto Odometer", "Odometer",
    "Foto", "Photo", "Bukti"
  ];
  
  for (const f of candidates) {
    const v = ambilField(row, f);
    if (v) return normalisasiFoto(v);
  }
  
  return "";
};

const ambilFleetCode = (val) => normalisasi(val).split(/\s+/)[0] || "";

const parseTanggal = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const text = String(val).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const ind = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ind) return new Date(Number(ind[3]), Number(ind[2]) - 1, Number(ind[1]));
  const d = new Date(text);
  return isNaN(d.getTime()) ? null : d;
};

const formatTanggal = (val) => {
  const d = parseTanggal(val);
  if (!d) return "-";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

/* =====================================================
   FUNGSI UPDATE PETA
===================================================== */
function updateMapLocation(lokasiText) {
  if (!lokasiText) return;

  const lokasiNorm = String(lokasiText).toUpperCase().trim();
  let urlGambar = gambarLokasi["DEFAULT"];

  for (const key in gambarLokasi) {
    if (lokasiNorm.includes(key)) {
      urlGambar = gambarLokasi[key];
      break;
    }
  }

  const imgElement = document.getElementById("miniMap");
  if (imgElement) {
    imgElement.style.opacity = 0;
    setTimeout(() => {
      imgElement.src = urlGambar;
      imgElement.style.opacity = 1;
    }, 300);
  }
}

/* =====================================================
   LOGIKA FILTER & RENDER
===================================================== */
function filterDataKendaraan() {
  const nopol = normalisasi(document.getElementById("nopol")?.value);
  const fleet = ambilFleetCode(nopol);
  const t1 = document.getElementById("tanggal1")?.value;
  const t2 = document.getElementById("tanggal2")?.value;

  if (!nopol || !t1 || !t2) return [];
  const mulai = parseTanggal(t1);
  const selesai = parseTanggal(t2);
  if (!mulai || !selesai) return [];

  mulai.setHours(0, 0, 0, 0);
  selesai.setHours(23, 59, 59, 999);

  return databaseBBM.filter((row) => {
    const kendaraan = normalisasi(ambilField(row, "KRP-Nopol"));
    const cocok = kendaraan === nopol || ambilFleetCode(kendaraan) === fleet;
    if (!cocok) return false;
    const tgl = parseTanggal(ambilField(row, "Date"));
    return tgl && tgl >= mulai && tgl <= selesai;
  });
}

function cariBiodataKendaraan(nopol) {
  const fleet = ambilFleetCode(nopol);
  return databaseBiodata.find((item) => ambilFleetCode(item.fleetCode) === fleet) || {};
}

function ambilSemuaDriverKendaraan(nopol) {
  const fleet = ambilFleetCode(nopol);
  return databaseBiodata.filter((bio) => ambilFleetCode(bio.fleetCode) === fleet);
}

function hitungTotalBBMDriver(nama, dataBBM) {
  const n = normalisasi(nama);
  return dataBBM
    .filter((row) => normalisasi(ambilField(row, "Driver")) === n)
    .reduce((sum, row) => sum + angka(ambilField(row, "QTY (L)")), 0);
}

function isiFotoDriver(elementId, foto, nama) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const url = normalisasiFoto(foto);
  if (url) {
    el.innerHTML = `<img src="${escapeHTML(url)}" alt="${escapeHTML(nama)}" onerror="this.style.display='none'; this.parentElement.innerHTML='<span>No Photo</span>';">`;
  } else {
    el.innerHTML = `<span>No Photo</span>`;
  }
}

function isiKontainerDriver(index, driver) {
  const bio = driver?.biodata || {};
  isiFotoDriver(`driverPhoto${index}`, bio.photoDriver || "", driver?.nama || "");

  document.getElementById(`driverName${index}`).textContent = driver?.nama || "Nama Driver";
  document.getElementById(`driverDept${index}`).textContent = bio.departement || "Departement";

  const lokasi = bio.lokasi || "Lokasi";
  document.getElementById(`driverLokasi${index}`).textContent = lokasi;

  if (index === 1) {
    updateMapLocation(lokasi);
  }

  document.getElementById(`driverBBM${index}`).textContent = driver
    ? `BBM: ${driver.totalBBM.toFixed(2)} L`
    : "Total BBM";
  document.getElementById(`driverSchedule${index}`).textContent = driver
    ? bio.scedul || "-"
    : "Schedule";
}

function tampilkanDriver(nopol, dataBBM) {
  const drivers = ambilSemuaDriverKendaraan(nopol);
  if (!drivers.length) {
    for (let i = 1; i <= 3; i++) isiKontainerDriver(i, null);
    return;
  }

  const list = drivers
    .map((bio) => {
      const nama = String(bio.namaDriver || "").trim();
      return {
        nama,
        biodata: bio,
        totalBBM: hitungTotalBBMDriver(nama, dataBBM)
      };
    })
    .sort((a, b) => b.totalBBM - a.totalBBM);

  for (let i = 1; i <= 3; i++) isiKontainerDriver(i, list[i - 1] || null);
}

function tampilkanKendaraan(nopol) {
  const panel = document.getElementById("vehiclePanel");
  const foto = normalisasiFoto(cariBiodataKendaraan(nopol).photoKendaraan);
  panel.innerHTML = foto
    ? `<img src="${escapeHTML(foto)}" alt="Kendaraan" onerror="this.parentElement.innerHTML='<span>No Image</span>'">`
    : `<span>Foto tidak tersedia</span>`;
}

/* === DIPERBARUI: Tabel dengan 7 Kolom (Tambah Foto KM) === */
function tampilkanTabelBBM(data) {
  const tbody = document.getElementById("reportBody");
  if (!data || !data.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px;">Tidak ada data pada periode ini.</td></tr>`;
    return;
  }
  tbody.innerHTML = data.map((row) => {
    const fotoUrl = ambilFotoKM(row);
    const fotoCell = fotoUrl
      ? `<a href="${escapeHTML(fotoUrl)}" target="_blank" rel="noopener">
           <img src="${escapeHTML(fotoUrl)}" class="foto-km-thumb" alt="Foto KM"
                onerror="this.replaceWith(document.createTextNode('-'));">
         </a>`
      : "-";

    return `
    <tr>
      <td>${escapeHTML(formatTanggal(ambilField(row, "Date")))}</td>
      <td>${escapeHTML(ambilField(row, "Fungsi") || "-")}</td>
      <td>${escapeHTML(ambilField(row, "WKP") || "-")}</td>
      <td>${escapeHTML(ambilField(row, "Driver") || "-")}</td>
      <td style="font-weight: 600; color: var(--cyan-glow);">${angka(ambilField(row, "QTY (L)")).toFixed(2)}</td>
      <td>${escapeHTML(ambilField(row, "Real perjalanan") || 0)}</td>
      <td>${fotoCell}</td>
    </tr>`;
  }).join("");
}

function tampilkanGrafikBBM(data) {
  const canvas = document.getElementById("bbmChart");
  if (!canvas || typeof Chart === "undefined") return;

  const rekap = {};
  data.forEach((row) => {
    const tgl = formatTanggal(ambilField(row, "Date"));
    rekap[tgl] = (rekap[tgl] || 0) + angka(ambilField(row, "QTY (L)"));
  });

  const labels = Object.keys(rekap).sort((a, b) => {
    const [da, ma, ya] = a.split("/");
    const [db, mb, yb] = b.split("/");
    return new Date(ya, ma - 1, da) - new Date(yb, mb - 1, db);
  });

  const values = labels.map((t) => rekap[t]);

  if (chartBBM) chartBBM.destroy();

  Chart.defaults.color = "#8eb6ce";
  Chart.defaults.font.family = "Roboto";

  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 400);
  gradient.addColorStop(0, "rgba(76, 215, 255, 0.5)");
  gradient.addColorStop(1, "rgba(76, 215, 255, 0.0)");

  chartBBM = new Chart(canvas, {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Liter",
          data: values,
          borderColor: "#4cd7ff",
          borderWidth: 3,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: "#4cd7ff",
          pointBorderColor: "#fff",
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#e8f8ff", font: { size: 11, weight: "bold" } }
        }
      },
      scales: {
        x: {
          ticks: { color: "#8eb6ce", font: { size: 10 } },
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#8eb6ce", font: { size: 10 } },
          grid: { color: "rgba(255,255,255,0.05)" }
        }
      }
    }
  });
}

/* =====================================================
   KONTROL UTAMA
===================================================== */
function resetDashboard() {
  for (let i = 1; i <= 3; i++) isiKontainerDriver(i, null);

  document.getElementById("vehiclePanel").innerHTML = "<span>Photo Kendaraan</span>";
  document.getElementById("reportBody").innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px;">Pilih kendaraan dan periode, lalu tekan Cari.</td></tr>`;

  updateMapLocation("DEFAULT");

  if (chartBBM) {
    chartBBM.destroy();
    chartBBM = null;
  }
}




/* =========================================================
   LOAD TRANSAKSI SUPABASE
   FILTER TANGGAL DAN KRP NOPOL
   FILTER DATA DUPLIKAT
========================================================= */

async function muatDashboard() {

    const nopol = normalisasi(
        document.getElementById("nopol")?.value
    );

    const t1 = document.getElementById("tanggal1")?.value;
    const t2 = document.getElementById("tanggal2")?.value;

    if (!nopol || !t1 || !t2) {
        alert("Harap lengkapi kendaraan dan tanggal.");
        return;
    }

    if (t1 > t2) {
        alert("Tanggal awal tidak boleh melebihi tanggal akhir.");
        return;
    }

    const tombol = document.getElementById("tombolCari");
    const teksTombol = tombol?.textContent;

    try {

        if (tombol) {
            tombol.disabled = true;
            tombol.textContent = "Mengambil Data...";
        }

        console.log("========== PENCARIAN SUPABASE ==========");
        console.log("KRP Nopol:", nopol);
        console.log("Tanggal:", t1, "s/d", t2);

        let seluruhData = [];

        const LIMIT = 1000;
        let selesai = false;

        for (let page = 0; page < 20 && !selesai; page++) {

            const from = page * LIMIT;
            const to = from + LIMIT - 1;

            const { data, error } = await supabaseClient
                .from("transaksi_bbm")
                .select("*")
                .eq("krp_nopol", nopol)
                .gte("tanggal", t1)
                .lte("tanggal", t2)
                .order("tanggal", { ascending: true })
                .order("id", { ascending: true })
                .range(from, to);

            if (error) throw error;

            if (!data || data.length === 0) {
                selesai = true;
                break;
            }

            seluruhData.push(...data);

            console.log(
                "Halaman:", page + 1,
                "Jumlah:", data.length
            );

            if (data.length < LIMIT) {
                selesai = true;
            }
        }

        /* =================================================
           FILTER TRANSAKSI DUPLIKAT
           Transaksi identik hanya ditampilkan satu kali
        ================================================= */

        const dataUnik = [];
        const dataSudahAda = new Set();

        seluruhData.forEach(row => {

            const kunci = [
                row.tanggal,
                normalisasi(row.fungsi),
                normalisasi(row.wkp),
                normalisasi(row.driver),
                normalisasi(row.krp_nopol),
                normalisasi(row.km_awal),
                normalisasi(row.km_akhir),
                normalisasi(row.qty),
                normalisasi(row.real_perjalanan)
            ].join("|");

            if (!dataSudahAda.has(kunci)) {
                dataSudahAda.add(kunci);
                dataUnik.push(row);
            }

        });

        console.log("TOTAL DATA SUPABASE:", seluruhData.length);
        console.log("TOTAL SETELAH FILTER DUPLIKAT:", dataUnik.length);

        /* =================================================
           FORMAT DATA UNTUK RENDER LAMA
        ================================================= */

        databaseBBM = dataUnik.map(row => ({

            "Date": row.tanggal,
            "Fungsi": row.fungsi,
            "WKP": row.wkp,
            "Driver": row.driver,
            "KRP-Nopol": row.krp_nopol,
            "QTY (L)": row.qty,
            "Real perjalanan": row.real_perjalanan,
            "Foto KM": row.foto_km,
            "foto_km": row.foto_km

        }));

        console.log("TOTAL TRANSAKSI TAMPIL:", databaseBBM.length);
        console.log("CONTOH DATA:", databaseBBM[0]);

        /* =================================================
           RENDER DASHBOARD
        ================================================= */

        tampilkanDriver(nopol, databaseBBM);

        tampilkanKendaraan(nopol);

        tampilkanTabelBBM(databaseBBM);

        tampilkanGrafikBBM(databaseBBM);

        console.log("PENCARIAN SUPABASE SELESAI");

        if (databaseBBM.length === 0) {
            console.warn("Tidak ditemukan transaksi.");
        }

    } catch (error) {

        console.error("GAGAL MENGAMBIL TRANSAKSI:", error);

        alert(
            "Pencarian data gagal:\n" +
            (error.message || error)
        );

    } finally {

        if (tombol) {
            tombol.disabled = false;
            tombol.textContent = teksTombol || "Cari Data";
        }

    }
}

async function cariData() {

    console.log("========== CARI DATA ==========");
    console.log("databaseReportReady:", databaseReportReady);
    console.log("databaseReportLoading:", databaseReportLoading);
    console.log("databaseReportPromise:", databaseReportPromise);

    if (databaseReportLoading && databaseReportPromise) {
        await databaseReportPromise;
    }

    if (!databaseReportReady) {
        alert("Master data belum siap. Periksa proses pemuatan Supabase.");
        return;
    }

    await muatDashboard();
}

async function testKoneksiSupabase() {

    console.log("PROJECT URL:", SUPABASE_URL);

    const { data, error, count } = await supabaseClient
        .from("kendaraan")
        .select("fleet_code, jenis_kendaraan", {
            count: "exact"
        })
        .limit(5);

    console.log("HASIL DATA:", data);
    console.log("JUMLAH DATA:", count);
    console.log("ERROR:", error);

}


/* =========================================================
   DOWNLOAD EXCEL - DASHBOARD BBM 1 SHEET
   (23 Kolom A-W, dilengkapi Proxy Gambar untuk CORS)
========================================================= */
async function downloadExcel() {

  // 1. VALIDASI
  if (typeof ExcelJS === "undefined") { alert("Library ExcelJS belum dimuat."); return; }
  if (!databaseReportReady) { alert("Database belum siap."); return; }

  const nopol    = document.getElementById("nopol")?.value    || "";
  const tanggal1 = document.getElementById("tanggal1")?.value || "";
  const tanggal2 = document.getElementById("tanggal2")?.value || "";

  if (!nopol || !tanggal1 || !tanggal2) {
    alert("Pilih kendaraan dan periode terlebih dahulu."); return;
  }
  if (typeof filterDataKendaraan !== "function") {
    alert("Fungsi filterDataKendaraan tidak ditemukan."); return;
  }

  const data = filterDataKendaraan();
  if (!Array.isArray(data) || data.length === 0) {
    alert("Tidak ada data pada kendaraan dan periode tersebut."); return;
  }

  // HELPER TANGGAL
  function konversiTanggalExcel(nilai) {
    if (!nilai) return null;
    if (nilai instanceof Date) {
      if (isNaN(nilai.getTime())) return null;
      return new Date(nilai.getUTCFullYear(), nilai.getUTCMonth(), nilai.getUTCDate());
    }
    const teks = String(nilai).trim();
    if (teks.includes("T")) {
      const t = new Date(teks);
      if (!isNaN(t.getTime())) {
        return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + 1);
      }
    }
    const a = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (a) return new Date(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
    const b = teks.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (b) return new Date(Number(b[3]), Number(b[2]) - 1, Number(b[1]));
    return nilai;
  }

  // HELPER PROXY UNTUK MENGHINDARI CORS
  const getProxyUrl = (url) => {
    if (!url) return "";
    // Gunakan images.weserv.nl untuk fetch gambar dari domain luar (Google Drive, dll)
    return `https://images.weserv.nl/?url=${encodeURIComponent(url)}`;
  };

  const tombol = document.querySelector(".download-btn");
  const teksTombol = tombol?.textContent || "Download to Excel";

  try {
    if (tombol) { tombol.disabled = true; tombol.textContent = "Membuat Excel..."; }
    console.log("Mulai membuat Excel:", data.length, "record");

    // 2. WORKBOOK
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Fuel Efficiency Monitoring System";
    workbook.subject = "Report Analisa BBM Kendaraan";
    workbook.title   = "Report Analisa BBM Kendaraan";
    workbook.created = new Date();

    const ws = workbook.addWorksheet("Dashboard BBM");
    ws.views = [{ state: "frozen", ySplit: 4, showGridLines: false }];
    ws.properties.defaultRowHeight = 24;

    // 3. WARNA
    const warna = {
      background: "071321", panel: "102B43", panel2: "153B56",
      cell: "0B2033", cyan: "4CD7FF", putih: "E8F8FF",
      biru: "087EAA", border: "26718F", header: "123B59"
    };

    // 4. LEBAR KOLOM — 23 kolom (A–W)
    const widths = [
      13, 13, 13, 13, 13, 13, 13,        // A–G   (7)
      12, 12, 12, 12, 12, 12, 12, 12, 12,// H–P  (9)
      15, 20, 17, 22, 13, 20,            // Q–V  (6)
      16                                 // W  → Foto KM
    ];
    widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });

    // LAYOUT KUNCI
    const HEADER_ROW     = 7;
    const DATA_START_ROW = 8;
    const DATA_END_ROW   = DATA_START_ROW + data.length - 1;
    const SIDE_PANEL_END = 32;
    const TOTAL_ROW      = Math.max(SIDE_PANEL_END, DATA_END_ROW + 1);

    // 5. HELPER STYLE
    function isiWarna(cell, fill, fontColor = warna.putih, bold = false, size = 10) {
      cell.fill   = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
      cell.font   = { name: "Roboto", size, bold, color: { argb: fontColor } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = {
        top:    { style: "thin", color: { argb: warna.border } },
        bottom: { style: "thin", color: { argb: warna.border } },
        left:   { style: "thin", color: { argb: warna.border } },
        right:  { style: "thin", color: { argb: warna.border } }
      };
    }

    // Background full sheet — 23 kolom
    const jumlahBaris = Math.max(TOTAL_ROW + 3, 34);
    for (let r = 1; r <= jumlahBaris; r++) {
      for (let c = 1; c <= 23; c++) {
        ws.getCell(r, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: warna.background } };
      }
    }

    // 6. HEADER UTAMA
    ws.mergeCells("A1:W2");
    const header = ws.getCell("A1");
    header.value = "REPORT ANALISA BBM KENDARAAN SCHEDULE 10:5";
    header.font  = { name: "Roboto", size: 19, bold: true, color: { argb: "FFFFFF" } };
    header.alignment = { vertical: "middle", horizontal: "center" };
    header.fill  = { type: "pattern", pattern: "solid", fgColor: { argb: warna.header } };
    ws.getRow(1).height = 32;
    ws.getRow(2).height = 24;

    // 7. JUDUL PANEL
    ws.mergeCells("A4:G4");
    ws.mergeCells("H4:P4");
    ws.mergeCells("Q4:W4");
    ws.getCell("A4").value = "IDENTITAS DRIVER";
    ws.getCell("H4").value = "ANALISA KENDARAAN";
    ws.getCell("Q4").value = "DATA BBM KENDARAAN";
    ["A4", "H4", "Q4"].forEach(a => isiWarna(ws.getCell(a), warna.panel2, warna.cyan, true, 12));
    ws.getRow(4).height = 32;

    // 8. HELPER FOTO
    function cariSumberFoto(element) {
      if (!element) return "";
      const img = element.matches?.("img") ? element : element.querySelector?.("img");
      if (img) return img.currentSrc || img.src || "";
      const bg = getComputedStyle(element).backgroundImage;
      if (bg && bg !== "none") {
        const m = bg.match(/url\(["']?(.*?)["']?\)/);
        if (m) return m[1];
      }
      return "";
    }

    async function masukkanFoto(src, col1, row1, col2, row2) {
      if (!src) return false;
      const fetchUrl = (typeof normalisasiFoto === "function") ? normalisasiFoto(src) : src;
      try {
        // Gunakan PROXY untuk menghindari CORS
        const proxyUrl = fetchUrl.startsWith("http") ? getProxyUrl(fetchUrl) : fetchUrl;
        const res = await fetch(proxyUrl, { mode: "cors", cache: "force-cache" });
        if (!res.ok) throw new Error("Foto gagal diakses: " + res.status);
        
        const blob = await res.blob();
        if (!blob.type.startsWith("image/")) throw new Error("File bukan gambar.");
        
        const base64 = await new Promise((resolve, reject) => {
          const rd = new FileReader();
          rd.onload = () => resolve(rd.result);
          rd.onerror = reject;
          rd.readAsDataURL(blob);
        });
        const ext = blob.type.includes("png") ? "png" : blob.type.includes("gif") ? "gif" : "jpeg";
        const id = workbook.addImage({ base64, extension: ext });
        ws.addImage(id, { tl: { col: col1, row: row1 }, br: { col: col2, row: row2 }, editAs: "oneCell" });
        return true;
      } catch (err) {
        console.warn("Foto tidak berhasil dimasukkan:", fetchUrl, err);
        return false;
      }
    }

    // 9. KARTU DRIVER — 3 kartu (5–13, 14–22, 23–32)
    const startRows = [5, 14, 23];
    const endRows = [13, 22, 32];

    for (let i = 0; i < 3; i++) {
      const nomor = i + 1;
      const r = startRows[i];
      const endRow = endRows[i];
      const fotoElement = document.getElementById("driverPhoto" + nomor);
      const nama       = document.getElementById("driverName" + nomor)?.textContent?.trim()     || "Nama Driver";
      const departemen = document.getElementById("driverDept" + nomor)?.textContent?.trim()     || "Departement";
      const lokasi     = document.getElementById("driverLokasi" + nomor)?.textContent?.trim()   || "Lokasi";
      const totalBBM   = document.getElementById("driverBBM" + nomor)?.textContent?.trim()      || "Total BBM";
      const schedule   = document.getElementById("driverSchedule" + nomor)?.textContent?.trim() || "Schedule";

      const rowName = r;
      const rowDept = r + 2;
      const rowLoc  = r + 4;
      const rowBBM  = r + 6;
      const contentEndRow = r + 7;

      ws.mergeCells(`A${r}:B${endRow}`);

      ws.mergeCells(`C${rowName}:G${rowName + 1}`);
      ws.mergeCells(`C${rowDept}:G${rowDept + 1}`);
      ws.mergeCells(`C${rowLoc}:G${rowLoc + 1}`);
      ws.mergeCells(`C${rowBBM}:D${rowBBM + 1}`);
      ws.mergeCells(`E${rowBBM}:G${rowBBM + 1}`);

      [
        [`C${rowName}`, nama,       warna.cell,   warna.putih, 11],
        [`C${rowDept}`, departemen, warna.cell,   warna.putih, 10],
        [`C${rowLoc}`,  lokasi,     warna.cell,   warna.putih, 10],
        [`C${rowBBM}`,  totalBBM,   warna.panel2, warna.cyan,  10],
        [`E${rowBBM}`,  schedule,   warna.panel2, warna.cyan,  10]
      ].forEach(([a, v, fill, fc, sz]) => {
        isiWarna(ws.getCell(a), fill, fc, true, sz);
        ws.getCell(a).value = v;
      });

      if (contentEndRow < endRow) {
        ws.mergeCells(`C${contentEndRow + 1}:G${endRow}`);
        const spacerCell = ws.getCell(`C${contentEndRow + 1}`);
        spacerCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: warna.cell } };
        spacerCell.value = "";
        spacerCell.border = {
          top: { style: undefined }, bottom: { style: undefined },
          left: { style: undefined }, right: { style: undefined }
        };
      }

      await masukkanFoto(cariSumberFoto(fotoElement), 0, r - 1, 2, endRow);
    }

    // 10. FILTER KENDARAAN & PERIODE
    ws.mergeCells("H5:P5");
    ws.mergeCells("H6:P6");
    ws.getCell("H5").value = "KRP-NOPOL : " + nopol;
    ws.getCell("H6").value = "PERIODE : " + tanggal1 + " s/d " + tanggal2;
    ["H5", "H6"].forEach(a => isiWarna(ws.getCell(a), warna.panel2, warna.putih, true, 11));

    // 11. FOTO KENDARAAN
    for (let r = 7; r <= 13; r++) {
      for (let c = 8; c <= 16; c++) isiWarna(ws.getCell(r, c), warna.panel);
    }
    await masukkanFoto(cariSumberFoto(document.getElementById("vehiclePanel")), 7, 6, 16, 13);

    // 12. GRAFIK
    ws.mergeCells("H14:P14");
    ws.getCell("H14").value = "GRAFIK PEMAKAIAN BBM";
    isiWarna(ws.getCell("H14"), warna.panel2, warna.cyan, true, 12);
    ws.getRow(14).height = 26;

    const canvas = document.getElementById("bbmChart");
    if (canvas && canvas.width > 0 && canvas.height > 0) {
      try {
        const chartImage = canvas.toDataURL("image/png", 1);
        const chartId = workbook.addImage({ base64: chartImage, extension: "png" });
        ws.addImage(chartId, { tl: { col: 7, row: 14 }, br: { col: 16, row: 24 }, editAs: "oneCell" });
      } catch (err) { console.warn("Grafik tidak dapat dimasukkan:", err); }
    }

    // 13. PETA
    ws.mergeCells("H25:P25");
    ws.getCell("H25").value = "PETA LOKASI";
    isiWarna(ws.getCell("H25"), warna.panel2, warna.cyan, true, 12);
    ws.getRow(25).height = 26;

    for (let r = 26; r <= 32; r++) {
      for (let c = 8; c <= 16; c++) isiWarna(ws.getCell(r, c), warna.panel);
    }
    const mapElement = document.getElementById("miniMap");
    if (mapElement) await masukkanFoto(cariSumberFoto(mapElement), 7, 25, 16, 32);

    // ============================================================
    // 14. TABEL BBM (Q–W) — 7 KOLOM termasuk FOTO KM
    // ============================================================
    ws.mergeCells("Q5:W5");
    ws.mergeCells("Q6:W6");
    ws.getCell("Q5").value = "KENDARAAN : " + nopol;
    ws.getCell("Q6").value = "JUMLAH RECORD : " + data.length;
    isiWarna(ws.getCell("Q5"), warna.panel2, warna.cyan, true, 11);
    isiWarna(ws.getCell("Q6"), warna.panel2, warna.putih, true, 11);

    // HEADER TABEL (7 kolom: Q–W)
    const headers = ["Date", "Fungsi", "WKP", "Driver", "QTY (L)", "Real Perjalanan", "Foto KM"];
    headers.forEach((h, idx) => {
      const cell = ws.getCell(HEADER_ROW, 17 + idx);
      cell.value = h;
      isiWarna(cell, warna.header, warna.cyan, true, 10);
    });
    ws.getRow(HEADER_ROW).height = 32;

    // PRELOAD SEMUA FOTO KM SECARA PARALEL (DENGAN PROXY)
    const fotoCache = await Promise.all(
      data.map(row => {
        const url = ambilFotoKM(row);
        if (!url) return Promise.resolve(null);
        return (async () => {
          try {
            const proxyUrl = getProxyUrl(url); // Gunakan Proxy
            const res = await fetch(proxyUrl, { mode: "cors", cache: "force-cache" });
            if (!res.ok) throw new Error("HTTP " + res.status);
            
            const blob = await res.blob();
            if (!blob.type.startsWith("image/")) throw new Error("Not image");
            
            const base64 = await new Promise((resolve, reject) => {
              const rd = new FileReader();
              rd.onload = () => resolve(rd.result);
              rd.onerror = reject;
              rd.readAsDataURL(blob);
            });
            const ext = blob.type.includes("png") ? "png"
                      : blob.type.includes("gif") ? "gif" : "jpeg";
            return { base64, ext };
          } catch (err) {
            console.warn("Foto KM gagal:", url, err);
            return null;
          }
        })();
      })
    );

    // TULIS DATA + THUMBNAIL FOTO
    for (let index = 0; index < data.length; index++) {
      const row = data[index];
      const r = DATA_START_ROW + index;
      const tanggal = konversiTanggalExcel(ambilField(row, "Date"));

      const values = [
        tanggal,
        ambilField(row, "Fungsi") || "-",
        ambilField(row, "WKP") || "-",
        ambilField(row, "Driver") || "-",
        angka(ambilField(row, "QTY (L)")),
        angka(ambilField(row, "Real perjalanan"))
      ];

      values.forEach((v, ci) => {
        const cell = ws.getCell(r, 17 + ci);
        cell.value = v;
        isiWarna(cell,
          index % 2 === 0 ? warna.panel : warna.cell,
          ci === 4 ? warna.cyan : warna.putih,
          ci === 4, 9);
        cell.alignment = {
          vertical: "middle",
          horizontal: ci >= 4 ? "right" : "left",
          wrapText: true
        };
        if (ci === 0 && tanggal instanceof Date) cell.numFmt = "dd/mm/yyyy";
        if (ci >= 4) cell.numFmt = '#,##0.00';
      });

      // FOTO KM cell (kolom W = index 23)
      const fotoCell = ws.getCell(r, 23);
      isiWarna(fotoCell,
        index % 2 === 0 ? warna.panel : warna.cell,
        warna.putih, false, 9);
      fotoCell.alignment = { vertical: "middle", horizontal: "center" };

      const foto = fotoCache[index];
      if (foto) {
        const imgId = workbook.addImage({ base64: foto.base64, extension: foto.ext });
        ws.addImage(imgId, {
          tl: { col: 22 + 0.05, row: (r - 1) + 0.06 },
          ext: { width: 90, height: 60 },
          editAs: "oneCell"
        });
        ws.getRow(r).height = 68;   // baris lebih tinggi untuk foto
      } else {
        fotoCell.value = "-";
        ws.getRow(r).height = 24;
      }
    }

    // PADDING — baris kosong selang-seling sampai TEPAT sebelum TOTAL_ROW (7 kolom Q–W)
    for (let r = DATA_END_ROW + 1; r < TOTAL_ROW; r++) {
      const isEven = (r - DATA_START_ROW) % 2 === 0;
      for (let c = 17; c <= 23; c++) {
        const cell = ws.getCell(r, c);
        isiWarna(cell, isEven ? warna.panel : warna.cell);
        cell.value = "";
        cell.alignment = { vertical: "middle", horizontal: "center" };
      }
      ws.getRow(r).height = 24;
    }

    // BARIS TOTAL
    ws.mergeCells(`Q${TOTAL_ROW}:T${TOTAL_ROW}`);
    ws.mergeCells(`V${TOTAL_ROW}:W${TOTAL_ROW}`);
    ws.getCell(`Q${TOTAL_ROW}`).value = "TOTAL PEMAKAIAN BBM";
    ws.getCell(`U${TOTAL_ROW}`).value = { formula: `SUM(U${DATA_START_ROW}:U${DATA_END_ROW})` };
    ws.getCell(`U${TOTAL_ROW}`).numFmt = '#,##0.00';
    ws.getCell(`V${TOTAL_ROW}`).value = "Liter";

    ["Q", "U", "V"].forEach(col => {
      isiWarna(ws.getCell(`${col}${TOTAL_ROW}`), warna.biru, "FFFFFF", true, 11);
    });
    ws.getCell(`U${TOTAL_ROW}`).alignment = { vertical: "middle", horizontal: "right" };
    ws.getRow(TOTAL_ROW).height = 30;

    // 15. AUTOFILTER
    ws.autoFilter = { from: "Q7", to: `W${DATA_END_ROW}` };

    // 16. PRINT
    ws.pageSetup = {
      orientation: "landscape", paperSize: 9, fitToPage: true,
      fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.2, right: 0.2, top: 0.3, bottom: 0.3, header: 0.1, footer: 0.1 }
    };
    ws.pageSetup.printArea = `A1:W${Math.max(TOTAL_ROW, 32)}`;

    // 17. DOWNLOAD
    const buffer = await workbook.xlsx.writeBuffer();
    if (!buffer || buffer.byteLength === 0) throw new Error("Buffer Excel kosong.");

    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url  = URL.createObjectURL(blob);
    const namaFile = "REPORT_BBM_" + nopol.replace(/[^a-zA-Z0-9_-]/g, "_")
                    + "_" + tanggal1 + "_sd_" + tanggal2 + ".xlsx";

    const link = document.createElement("a");
    link.href = url; link.download = namaFile; link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 3000);

    const totalBBM = data.reduce((s, row) => s + angka(ambilField(row, "QTY (L)")), 0);
    alert(
      "DOWNLOAD EXCEL BERHASIL!\n\n" +
      "Kendaraan: " + nopol + "\n" +
      "Jumlah record: " + data.length + "\n" +
      "Total BBM: " + totalBBM.toFixed(2) + " Liter"
    );

  } catch (error) {
    console.error("DOWNLOAD EXCEL ERROR:", error);
    alert("DOWNLOAD EXCEL GAGAL!\n\n" + (error?.message || String(error)));
  } finally {
    if (tombol) { tombol.disabled = false; tombol.textContent = teksTombol; }
  }
}
