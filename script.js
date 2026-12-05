/* =====================================================
   KONFIGURASI & STATE
===================================================== */
const API_REPORT =
  "https://script.google.com/macros/s/AKfycbwjtytxeYgaHbdowGoX7FpgBHheFt5jM-jP5N71CUdFgK74PoY68gepkZQx2rvHnRiNUw/exec";

let databaseBBM = [];
let databaseBiodata = [];
let chartBBM = null;
let databaseReportReady = false;

/* =====================================================
   API CALLS
===================================================== */
async function ambilDataAPI(action) {
  const url = `${API_REPORT}?action=${encodeURIComponent(
    action
  )}&_=${Date.now()}`;
  const response = await fetch(url, { method: "GET", cache: "no-store" });
  if (!response.ok) throw new Error("HTTP " + response.status);

  const result = await response.json();
  if (Array.isArray(result)) return result;
  if (result && result.success === true && Array.isArray(result.data))
    return result.data;
  if (result && result.success === false) throw new Error(result.message);

  throw new Error("Format respons tidak sesuai");
}

async function loadDatabaseReport() {
  databaseReportReady = false;
  try {
    const [bbm, biodata] = await Promise.all([
      ambilDataAPI("getAllData"),
      ambilDataAPI("readBiodata")
    ]);
    databaseBBM = bbm;
    databaseBiodata = biodata;
    databaseReportReady = true;
    return true;
  } catch (error) {
    console.error("Gagal load database:", error);
    alert("Data gagal dimuat.\n\n" + error.message);
    return false;
  }
}

/* =====================================================
   UTILITIES (Normalisasi & Format)
===================================================== */
const normalisasi = (val) =>
  String(val ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

const ambilField = (obj, field) => {
  if (!obj) return "";
  const key = Object.keys(obj).find(
    (k) => k.toLowerCase() === field.toLowerCase()
  );
  return key ? obj[key] : "";
};

const escapeHTML = (val) =>
  String(val ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        c
      ])
  );

const angka = (val) => {
  if (typeof val === "number") return isFinite(val) ? val : 0;
  let str = String(val ?? "")
    .trim()
    .replace(/\s/g, "");
  if (!str) return 0;
  if (str.includes(",")) str = str.replace(/\./g, "").replace(",", ".");
  const num = Number(str);
  return isFinite(num) ? num : 0;
};

const normalisasiFoto = (url) => {
  if (!url) return "";
  url = String(url).trim();
  if (url.includes("github.com") && url.includes("/blob/")) {
    url = url
      .replace("github.com", "raw.githubusercontent.com")
      .replace("/blob/", "/");
  }
  return url;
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
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1
  ).padStart(2, "0")}/${d.getFullYear()}`;
};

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
  return (
    databaseBiodata.find((item) => ambilFleetCode(item.fleetCode) === fleet) ||
    {}
  );
}

function ambilSemuaDriverKendaraan(nopol) {
  const fleet = ambilFleetCode(nopol);
  return databaseBiodata.filter(
    (bio) => ambilFleetCode(bio.fleetCode) === fleet
  );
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
    el.innerHTML = `<img src="${escapeHTML(url)}" alt="${escapeHTML(
      nama
    )}" onerror="this.style.display='none'; this.parentElement.innerHTML='<span>No Photo</span>';">`;
  } else {
    el.innerHTML = `<span>No Photo</span>`;
  }
}

function isiKontainerDriver(index, driver) {
  const bio = driver?.biodata || {};
  isiFotoDriver(
    `driverPhoto${index}`,
    bio.photoDriver || "",
    driver?.nama || ""
  );
  document.getElementById(`driverName${index}`).textContent =
    driver?.nama || "Nama Driver";
  document.getElementById(`driverDept${index}`).textContent =
    bio.departement || "Departement";
  document.getElementById(`driverLokasi${index}`).textContent =
    bio.lokasi || "Lokasi";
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
    ? `<img src="${escapeHTML(
        foto
      )}" alt="Kendaraan" onerror="this.parentElement.innerHTML='<span>No Image</span>'">`
    : `<span>Foto tidak tersedia</span>`;
}

function tampilkanTabelBBM(data) {
  const tbody = document.getElementById("reportBody");
  if (!data || !data.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px;">Tidak ada data pada periode ini.</td></tr>`;
    return;
  }
  tbody.innerHTML = data
    .map(
      (row) => `
    <tr>
      <td>${escapeHTML(formatTanggal(ambilField(row, "Date")))}</td>
      <td>${escapeHTML(ambilField(row, "Fungsi") || "-")}</td>
      <td>${escapeHTML(ambilField(row, "WKP") || "-")}</td>
      <td>${escapeHTML(ambilField(row, "Driver") || "-")}</td>
      <td style="font-weight: 600; color: var(--cyan-glow);">${angka(
        ambilField(row, "QTY (L)")
      ).toFixed(2)}</td>
      <td>${escapeHTML(ambilField(row, "Real perjalanan") || 0)}</td>
    </tr>
  `
    )
    .join("");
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

  // Konfigurasi Chart dengan tema kaca tebal
  Chart.defaults.color = "#8eb6ce";
  Chart.defaults.font.family = "Roboto";

  // Membuat efek Gradient untuk area di bawah garis
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 400);
  gradient.addColorStop(0, "rgba(76, 215, 255, 0.5)"); // Warna atas (transparan)
  gradient.addColorStop(1, "rgba(76, 215, 255, 0.0)"); // Warna bawah (hilang)

  chartBBM = new Chart(canvas, {
    type: "line", // Tipe Grafik Garis
    data: {
      labels: labels,
      datasets: [
        {
          label: "Liter",
          data: values,
          borderColor: "#4cd7ff", // Warna garis
          borderWidth: 3, // Ketebalan garis
          backgroundColor: gradient, // Isi area di bawah garis
          fill: true, // Mengaktifkan isi area
          tension: 0.4, // Membuat garis melengkung halus
          pointBackgroundColor: "#4cd7ff", // Warna titik
          pointBorderColor: "#fff", // Warna batas titik
          pointBorderWidth: 2, // Ketebalan batas titik
          pointRadius: 4, // Ukuran titik
          pointHoverRadius: 6 // Ukuran titik saat di-hover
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
  document.getElementById("vehiclePanel").innerHTML =
    "<span>Photo Kendaraan</span>";
  document.getElementById(
    "reportBody"
  ).innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px;">Pilih kendaraan dan periode, lalu tekan Cari.</td></tr>`;
  if (chartBBM) {
    chartBBM.destroy();
    chartBBM = null;
  }
}

function muatDashboard() {
  const nopol = document.getElementById("nopol")?.value;
  const t1 = document.getElementById("tanggal1")?.value;
  const t2 = document.getElementById("tanggal2")?.value;

  if (!nopol || !t1 || !t2) {
    alert("Harap lengkapi kendaraan dan tanggal.");
    return;
  }

  const data = filterDataKendaraan();
  tampilkanDriver(nopol, data);
  tampilkanKendaraan(nopol);
  tampilkanTabelBBM(data);
  tampilkanGrafikBBM(data);
}

function cariData() {
  if (!databaseReportReady) {
    alert("Data belum siap, harap tunggu.");
    return;
  }
  muatDashboard();
}

document.addEventListener("DOMContentLoaded", async () => {
  resetDashboard();
  await loadDatabaseReport();
});



/* =========================================================
   DOWNLOAD EXCEL - DASHBOARD BBM 1 SHEET
   Layout 3 panel mengikuti dashboard CodePen
   FIX: Tidak ada merge cells yang bertumpuk
   FIX: Konversi tanggal ISO ke tanggal lokal Indonesia
========================================================= */

async function downloadExcel() {

  // =====================================================
  // 1. VALIDASI
  // =====================================================

  if (typeof ExcelJS === "undefined") {
    alert("Library ExcelJS belum dimuat.");
    return;
  }

  if (!databaseReportReady) {
    alert("Database belum siap.");
    return;
  }

  const nopol = document.getElementById("nopol")?.value || "";
  const tanggal1 = document.getElementById("tanggal1")?.value || "";
  const tanggal2 = document.getElementById("tanggal2")?.value || "";

  if (!nopol || !tanggal1 || !tanggal2) {
    alert("Pilih kendaraan dan periode terlebih dahulu.");
    return;
  }

  if (typeof filterDataKendaraan !== "function") {
    alert("Fungsi filterDataKendaraan tidak ditemukan.");
    return;
  }

  const data = filterDataKendaraan();

  if (!Array.isArray(data) || data.length === 0) {
    alert("Tidak ada data pada kendaraan dan periode tersebut.");
    return;
  }

  // =====================================================
  // HELPER KONVERSI TANGGAL UNTUK EXCEL
  // =====================================================

  function konversiTanggalExcel(nilai) {

    if (!nilai) return null;

    // Jika sudah berupa Date
    if (nilai instanceof Date) {

      if (isNaN(nilai.getTime())) return null;

      return new Date(
        nilai.getUTCFullYear(),
        nilai.getUTCMonth(),
        nilai.getUTCDate()
      );
    }

    const teks = String(nilai).trim();

    // Format ISO: 2026-11-01T17:00:00.000Z
    if (teks.includes("T")) {

      const tanggal = new Date(teks);

      if (!isNaN(tanggal.getTime())) {

        return new Date(
          tanggal.getUTCFullYear(),
          tanggal.getUTCMonth(),
          tanggal.getUTCDate() + 1
        );
      }
    }

    // Format YYYY-MM-DD
    const cocok = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (cocok) {

      return new Date(
        Number(cocok[1]),
        Number(cocok[2]) - 1,
        Number(cocok[3])
      );
    }

    // Format DD/MM/YYYY
    const cocokIndonesia = teks.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (cocokIndonesia) {

      return new Date(
        Number(cocokIndonesia[3]),
        Number(cocokIndonesia[2]) - 1,
        Number(cocokIndonesia[1])
      );
    }

    return nilai;
  }

  const tombol = document.querySelector(".download-btn");
  const teksTombol = tombol?.textContent || "Download to Excel";

  try {

    if (tombol) {
      tombol.disabled = true;
      tombol.textContent = "Membuat Excel...";
    }

    console.log("Mulai membuat Excel:", data.length, "record");

    // =====================================================
    // 2. WORKBOOK
    // =====================================================

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Fuel Efficiency Monitoring System";
    workbook.subject = "Report Analisa BBM Kendaraan";
    workbook.title = "Report Analisa BBM Kendaraan";
    workbook.created = new Date();

    const ws = workbook.addWorksheet("Dashboard BBM");

    ws.views = [{
      state: "frozen",
      ySplit: 7,
      showGridLines: false
    }];

    ws.properties.defaultRowHeight = 22;

    // =====================================================
    // 3. WARNA
    // =====================================================

    const warna = {
      background: "071321",
      panel: "102B43",
      panel2: "153B56",
      cell: "0B2033",
      cyan: "4CD7FF",
      putih: "E8F8FF",
      biru: "087EAA",
      border: "26718F"
    };

    // =====================================================
    // 4. LEBAR KOLOM
    // =====================================================

    const widths = [
      13, 13, 13, 13, 13, 13, 13,
      12, 12, 12, 12, 12, 12, 12, 12, 12,
      15, 20, 17, 22, 13, 20
    ];

    widths.forEach((width, index) => {
      ws.getColumn(index + 1).width = width;
    });

    // =====================================================
    // 5. HELPER STYLE
    // =====================================================

    function isiWarna(cell, fill, fontColor = warna.putih, bold = false, size = 10) {

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: fill }
      };

      cell.font = {
        name: "Roboto",
        size,
        bold,
        color: { argb: fontColor }
      };

      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true
      };

      cell.border = {
        top: { style: "thin", color: { argb: warna.border } },
        bottom: { style: "thin", color: { argb: warna.border } },
        left: { style: "thin", color: { argb: warna.border } },
        right: { style: "thin", color: { argb: warna.border } }
      };
    }

    // Background
    const jumlahBaris = Math.max(data.length + 12, 32);

    for (let r = 1; r <= jumlahBaris; r++) {
      for (let c = 1; c <= 22; c++) {
        ws.getCell(r, c).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: warna.background }
        };
      }
    }

    // =====================================================
    // 6. HEADER UTAMA
    // =====================================================

    ws.mergeCells("A1:V2");

    const header = ws.getCell("A1");

    header.value = "REPORT ANALISA BBM KENDARAAN SCHEDULE 10:5";

    header.font = {
      name: "Roboto",
      size: 19,
      bold: true,
      color: { argb: "FFFFFF" }
    };

    header.alignment = {
      vertical: "middle",
      horizontal: "center"
    };

    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "123B59" }
    };

    ws.getRow(1).height = 30;
    ws.getRow(2).height = 22;

    // =====================================================
    // 7. JUDUL PANEL
    // =====================================================

    ws.mergeCells("A4:G4");
    ws.mergeCells("H4:P4");
    ws.mergeCells("Q4:V4");

    ws.getCell("A4").value = "IDENTITAS DRIVER";
    ws.getCell("H4").value = "ANALISA KENDARAAN";
    ws.getCell("Q4").value = "DATA BBM KENDARAAN";

    ["A4", "H4", "Q4"].forEach(address => {
      isiWarna(
        ws.getCell(address),
        warna.panel2,
        warna.cyan,
        true,
        12
      );
    });

    ws.getRow(4).height = 30;

    // =====================================================
    // 8. HELPER FOTO
    // Mengambil foto dari elemen dashboard
    // =====================================================

    function cariSumberFoto(element) {

      if (!element) return "";

      const img = element.matches?.("img")
        ? element
        : element.querySelector?.("img");

      if (img) {
        return img.currentSrc || img.src || "";
      }

      const background = getComputedStyle(element).backgroundImage;

      if (background && background !== "none") {
        const match = background.match(/url\(["']?(.*?)["']?\)/);
        if (match) return match[1];
      }

      return "";
    }

    async function masukkanFoto(src, col1, row1, col2, row2) {

      if (!src) return false;

      try {

        const response = await fetch(src, {
          mode: "cors",
          cache: "force-cache"
        });

        if (!response.ok) {
          throw new Error("Foto gagal diakses: " + response.status);
        }

        const blob = await response.blob();

        if (!blob.type.startsWith("image/")) {
          throw new Error("File bukan gambar.");
        }

        const base64 = await new Promise((resolve, reject) => {

          const reader = new FileReader();

          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;

          reader.readAsDataURL(blob);

        });

        const extension = blob.type.includes("png")
          ? "png"
          : blob.type.includes("gif")
            ? "gif"
            : "jpeg";

        const imageId = workbook.addImage({
          base64,
          extension
        });

        ws.addImage(imageId, {
          tl: { col: col1, row: row1 },
          br: { col: col2, row: row2 },
          editAs: "oneCell"
        });

        return true;

      } catch (error) {

        console.warn("Foto tidak berhasil dimasukkan:", src, error);
        return false;

      }
    }

    // =====================================================
    // 9. KARTU DRIVER
    // Sumber data: elemen dashboard yang sedang tampil
    // =====================================================

    const barisDriver = [5, 13, 21];

    for (let i = 0; i < 3; i++) {

      const nomor = i + 1;
      const r = barisDriver[i];

      const fotoElement = document.getElementById("driverPhoto" + nomor);

      const nama = document.getElementById("driverName" + nomor)?.textContent?.trim() || "Nama Driver";

      const departemen = document.getElementById("driverDept" + nomor)?.textContent?.trim() || "Departement";

      const lokasi = document.getElementById("driverLokasi" + nomor)?.textContent?.trim() || "Lokasi";

      const totalBBM = document.getElementById("driverBBM" + nomor)?.textContent?.trim() || "Total BBM";

      const schedule = document.getElementById("driverSchedule" + nomor)?.textContent?.trim() || "Schedule";

      // PENTING:
      // Tidak ada merge seluruh kartu.
      // Setiap area merge berdiri sendiri.

      // Foto
      ws.mergeCells(`A${r}:B${r + 5}`);

      // Nama
      ws.mergeCells(`C${r}:G${r + 1}`);

      // Departemen
      ws.mergeCells(`C${r + 2}:G${r + 3}`);

      // Lokasi
      ws.mergeCells(`C${r + 4}:G${r + 5}`);

      // Total BBM
      ws.mergeCells(`C${r + 6}:D${r + 7}`);

      // Schedule
      ws.mergeCells(`E${r + 6}:G${r + 7}`);

      const informasi = [
        [`C${r}`, nama],
        [`C${r + 2}`, departemen],
        [`C${r + 4}`, lokasi],
        [`C${r + 6}`, totalBBM],
        [`E${r + 6}`, schedule]
      ];

      informasi.forEach(([address, value]) => {

        isiWarna(
          ws.getCell(address),
          warna.cell,
          warna.putih,
          true,
          10
        );

        ws.getCell(address).value = value;

      });

      ["C" + (r + 6), "E" + (r + 6)].forEach(address => {

        ws.getCell(address).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: warna.panel2 }
        };

        ws.getCell(address).font = {
          name: "Roboto",
          size: 10,
          bold: true,
          color: { argb: warna.cyan }
        };

      });

      // Foto driver dari DOM
      await masukkanFoto(
        cariSumberFoto(fotoElement),
        0, r - 1,
        2, r + 5
      );

      for (let j = r; j <= r + 7; j++) {
        ws.getRow(j).height = 24;
      }

    }

    // =====================================================
    // 10. FILTER KENDARAAN DAN PERIODE
    // =====================================================

    ws.mergeCells("H5:P5");
    ws.mergeCells("H6:P6");

    ws.getCell("H5").value = "KRP-NOPOL : " + nopol;

    ws.getCell("H6").value =
      "PERIODE : " +
      tanggal1 +
      " s/d " +
      tanggal2;

    ["H5", "H6"].forEach(address => {

      isiWarna(
        ws.getCell(address),
        warna.panel2,
        warna.putih,
        true,
        11
      );

    });

    // =====================================================
    // 11. FOTO KENDARAAN
    // Tidak menggunakan mergeCells
    // =====================================================

    for (let r = 8; r <= 14; r++) {
      for (let c = 8; c <= 16; c++) {
        isiWarna(
          ws.getCell(r, c),
          warna.panel
        );
      }
    }

    const vehiclePanel = document.getElementById("vehiclePanel");

    await masukkanFoto(
      cariSumberFoto(vehiclePanel),
      7, 7,
      16, 14
    );

    // =====================================================
    // 12. GRAFIK BBM
    // =====================================================

    ws.mergeCells("H16:P16");

    ws.getCell("H16").value = "GRAFIK PEMAKAIAN BBM";

    isiWarna(
      ws.getCell("H16"),
      warna.panel2,
      warna.cyan,
      true,
      12
    );

    const canvas = document.getElementById("bbmChart");

    if (canvas && canvas.width > 0 && canvas.height > 0) {

      try {

        const chartImage = canvas.toDataURL("image/png", 1);

        const chartId = workbook.addImage({
          base64: chartImage,
          extension: "png"
        });

        ws.addImage(chartId, {
          tl: { col: 7, row: 16 },
          br: { col: 16, row: 29 },
          editAs: "oneCell"
        });

      } catch (error) {

        console.warn("Grafik tidak dapat dimasukkan:", error);

      }

    }

    // =====================================================
    // 13. TABEL BBM
    // Seluruh record hasil filter
    // =====================================================

    ws.mergeCells("Q5:V5");
    ws.mergeCells("Q6:V6");

    ws.getCell("Q5").value = "KENDARAAN : " + nopol;
    ws.getCell("Q6").value = "JUMLAH RECORD : " + data.length;

    isiWarna(ws.getCell("Q5"), warna.panel2, warna.cyan, true);
    isiWarna(ws.getCell("Q6"), warna.panel2, warna.putih, true);

    const headerRow = 7;

    const headers = [
      "Date",
      "Fungsi",
      "WKP",
      "Driver",
      "QTY (L)",
      "Real Perjalanan"
    ];

    headers.forEach((header, index) => {

      const cell = ws.getCell(headerRow, 17 + index);

      cell.value = header;

      isiWarna(
        cell,
        "123B59",
        warna.cyan,
        true,
        10
      );

    });

    ws.getRow(headerRow).height = 32;

    // Pastikan helper data tersedia
    if (
      typeof ambilField !== "function" ||
      typeof angka !== "function"
    ) {
      throw new Error("Fungsi ambilField() atau angka() tidak ditemukan.");
    }

    data.forEach((row, index) => {

      const r = headerRow + index + 1;

      // KONVERSI TANGGAL
      const tanggal = konversiTanggalExcel(
        ambilField(row, "Date")
      );

      const values = [
        tanggal,
        ambilField(row, "Fungsi") || "-",
        ambilField(row, "WKP") || "-",
        ambilField(row, "Driver") || "-",
        angka(ambilField(row, "QTY (L)")),
        angka(ambilField(row, "Real perjalanan"))
      ];

      values.forEach((value, colIndex) => {

        const cell = ws.getCell(r, 17 + colIndex);

        cell.value = value;

        isiWarna(
          cell,
          index % 2 === 0 ? warna.panel : warna.cell,
          colIndex === 4 ? warna.cyan : warna.putih,
          colIndex === 4,
          9
        );

        cell.alignment = {
          vertical: "middle",
          horizontal: colIndex >= 4 ? "right" : "left",
          wrapText: true
        };

        // FORMAT TANGGAL INDONESIA
        if (colIndex === 0 && tanggal instanceof Date) {
          cell.numFmt = "dd/mm/yyyy";
        }

        // FORMAT ANGKA
        if (colIndex >= 4) {
          cell.numFmt = '#,##0.00';
        }

      });

      ws.getRow(r).height = 23;

    });

    // =====================================================
    // 14. TOTAL BBM
    // Q:T = label, U = total QTY, V = kosong
    // =====================================================

    const barisTotal = headerRow + data.length + 1;
    const barisAkhirData = headerRow + data.length;

    ws.mergeCells(`Q${barisTotal}:T${barisTotal}`);

    ws.getCell(`Q${barisTotal}`).value = "TOTAL PEMAKAIAN BBM";

    ws.getCell(`U${barisTotal}`).value = {
      formula: `SUM(U8:U${barisAkhirData})`
    };

    ws.getCell(`U${barisTotal}`).numFmt = '#,##0.00';

    isiWarna(
      ws.getCell(`Q${barisTotal}`),
      warna.biru,
      "FFFFFF",
      true,
      11
    );

    isiWarna(
      ws.getCell(`U${barisTotal}`),
      warna.biru,
      "FFFFFF",
      true,
      11
    );

    ws.getRow(barisTotal).height = 30;

    // =====================================================
    // 15. FILTER TABEL
    // =====================================================

    ws.autoFilter = {
      from: "Q7",
      to: `V${barisAkhirData}`
    };

    // =====================================================
    // 16. PENGATURAN CETAK
    // =====================================================

    ws.pageSetup = {
      orientation: "landscape",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.2,
        right: 0.2,
        top: 0.3,
        bottom: 0.3,
        header: 0.1,
        footer: 0.1
      }
    };

    ws.pageSetup.printArea = `A1:V${barisTotal}`;

    // =====================================================
    // 17. DOWNLOAD FILE
    // =====================================================

    const buffer = await workbook.xlsx.writeBuffer();

    if (!buffer || buffer.byteLength === 0) {
      throw new Error("Buffer Excel kosong.");
    }

    const blob = new Blob(
      [buffer],
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }
    );

    const url = URL.createObjectURL(blob);

    const namaFile =
      "REPORT_BBM_" +
      nopol.replace(/[^a-zA-Z0-9_-]/g, "_") +
      "_" + tanggal1 +
      "_sd_" + tanggal2 +
      ".xlsx";

    const link = document.createElement("a");

    link.href = url;
    link.download = namaFile;
    link.style.display = "none";

    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 3000);

    // Total QTY dihitung dari seluruh record
    const totalBBM = data.reduce(
      (sum, row) =>
        sum + angka(ambilField(row, "QTY (L)")),
      0
    );

    console.log("Excel berhasil dibuat:", namaFile);
    console.log("Jumlah record:", data.length);
    console.log("Total BBM:", totalBBM);

    alert(
      "DOWNLOAD EXCEL BERHASIL!\n\n" +
      "Kendaraan: " + nopol + "\n" +
      "Jumlah record: " + data.length + "\n" +
      "Total BBM: " + totalBBM.toFixed(2) + " Liter"
    );

  } catch (error) {

    console.error("DOWNLOAD EXCEL ERROR:", error);
    console.error("Pesan:", error?.message);
    console.error("Stack:", error?.stack);

    alert(
      "DOWNLOAD EXCEL GAGAL!\n\n" +
      (error?.message || String(error))
    );

  } finally {

    if (tombol) {
      tombol.disabled = false;
      tombol.textContent = teksTombol;
    }

  }

}
