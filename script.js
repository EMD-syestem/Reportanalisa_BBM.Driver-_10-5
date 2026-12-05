/* =========================================================
   REPORT BBM PER DRIVER
   DATA DATABASE + FOTO SHEET BIODATA
========================================================= */

const DRIVER_REPORT_API =
"https://script.google.com/macros/s/AKfycbwjtytxeYgaHbdowGoX7FpgBHheFt5jM-jP5N71CUdFgK74PoY68gepkZQx2rvHnRiNUw/exec";

// ==========================================
// 1. JALANKAN SAAT HALAMAN PERTAMA KALI DIBUKA
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const filterMonthInput = document.getElementById("filterMonth");
  
  // Set bulan otomatis ke bulan saat ini (Contoh format: 2026-12)
  if (filterMonthInput && !filterMonthInput.value) {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = today.getFullYear();
    filterMonthInput.value = `${year}-${month}`;
  }

  // Panggil fungsi load dengan parameter 'true' (menandakan ini load pertama)
  // Beri jeda sedikit agar transisi loading terlihat halus
  setTimeout(() => {
    loadDriverReport(true); 
  }, 800);
});

// ==========================================
// 2. FUNGSI UTAMA LOAD DATA
// ==========================================
function loadDriverReport(isInitialLoad = false) {

  const selectedMonth = document.getElementById("filterMonth")?.value || "";
  const body = document.getElementById("driverReportBody");
  const filterOverlay = document.getElementById("filterLoadingOverlay");
  const initialLoader = document.getElementById("initialReportLoader");

  if (!body) return;

  // Jika BUKAN load pertama (berarti user ganti filter bulan), tampilkan loading overlay
  if (!isInitialLoad && filterOverlay) {
    filterOverlay.style.display = "flex";
  }

  body.innerHTML = `
    <tr>
      <td colspan="5">Memuat data transaksi dan foto driver...</td>
    </tr>
  `;

  // Helper functions (Normalisasi, Tanggal, Liter, HTML) tetap sama
  function normalizeName(name) {
    return String(name || "").trim().replace(/\s+/g, " ").toLowerCase();
  }

  function getDateKey(value) {
    if (!value) return "";
    const str = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
    const indo = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (indo) {
      return indo[3] + "-" + String(indo[2]).padStart(2, "0") + "-" + String(indo[1]).padStart(2, "0");
    }
    const date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function formatTanggal(dateKey) {
    const [year, month, day] = dateKey.split("-");
    return `${day}/${month}/${year}`;
  }

  function parseLiter(value) {
    if (typeof value === "number") return isFinite(value) ? value : 0;
    let str = String(value || "0").trim();
    if (str.includes(",")) str = str.replace(/\./g, "").replace(",", ".");
    const number = parseFloat(str);
    return isFinite(number) ? number : 0;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  // ==========================================
  // FETCH DATA
  // ==========================================
  Promise.all([
    fetch(DRIVER_REPORT_API + "?action=getAllData").then(response => {
      if (!response.ok) throw new Error("Gagal mengambil Database");
      return response.json();
    }),
    fetch(DRIVER_REPORT_API + "?action=readBiodata").then(response => {
      if (!response.ok) throw new Error("Gagal mengambil Biodata");
      return response.json();
    })
  ])
  .then(([transactionData, biodataResponse]) => {

    if (!Array.isArray(transactionData)) throw new Error("Format data transaksi tidak valid");
    if (!biodataResponse.success || !Array.isArray(biodataResponse.data)) throw new Error("Data Biodata tidak valid");

    const photoMap = {};
    biodataResponse.data.forEach(person => {
      const nama = normalizeName(person.namaDriver);
      if (nama) photoMap[nama] = person.photoDriver || "";
    });

    const filteredData = transactionData.filter(row => {
      const dateKey = getDateKey(row["Date"]);
      if (!dateKey) return false;
      if (selectedMonth && dateKey.substring(0, 7) !== selectedMonth) return false;
      return true;
    });

    if (filteredData.length === 0) {
      body.innerHTML = `<tr><td colspan="5">Tidak ada data pada bulan yang dipilih</td></tr>`;
      return; // Keluar dari fungsi, biarkan finally yang menutup loading
    }

    const driverMap = {};
    filteredData.forEach(row => {
      const driver = String(row["Driver"] || "-").trim();
      const driverKey = normalizeName(driver);
      const tanggal = getDateKey(row["Date"]);
      const nopol = row["KRP-Nopol"] || row["KRP Nopol"] || row["Nopol"] || row["No Polisi"] || row["Inisial Kendaraan"] || "-";
      const liter = parseLiter(row["QTY (L)"]);

      if (!driverMap[driverKey]) {
        driverMap[driverKey] = { nama: driver, tanggal: {}, total: 0 };
      }
      if (!driverMap[driverKey].tanggal[tanggal]) driverMap[driverKey].tanggal[tanggal] = {};
      if (!driverMap[driverKey].tanggal[tanggal][nopol]) driverMap[driverKey].tanggal[tanggal][nopol] = 0;

      driverMap[driverKey].tanggal[tanggal][nopol] += liter;
      driverMap[driverKey].total += liter;
    });

    let html = "";
    const drivers = Object.keys(driverMap).sort((a, b) => driverMap[a].nama.localeCompare(driverMap[b].nama, "id"));

    drivers.forEach(driverKey => {
      const driver = driverMap[driverKey];
      const photo = photoMap[driverKey] || "https://i.postimg.cc/NMRDPgT5/GS-dispacer.jpg";

      let tanggalHTML = "";
      let kendaraanHTML = "";
      const tanggalList = Object.keys(driver.tanggal).sort();

      tanggalList.forEach(tanggal => {
        const kendaraan = driver.tanggal[tanggal];
        Object.keys(kendaraan).sort().forEach(nopol => {
          const liter = kendaraan[nopol];
          tanggalHTML += `<div class="driver-report-item">${formatTanggal(tanggal)}</div>`;
          kendaraanHTML += `<div class="driver-report-item"><span>${escapeHTML(nopol)}</span><strong>${liter.toFixed(2)} L</strong></div>`;
        });
      });

      html += `
        <tr>
          <td><img src="${escapeHTML(photo)}" class="driver-report-photo" alt="Foto ${escapeHTML(driver.nama)}" loading="lazy" onerror="this.onerror=null;this.src='https://i.postimg.cc/NMRDPgT5/GS-dispacer.jpg';"></td>
          <td><span class="driver-report-name">${escapeHTML(driver.nama)}</span></td>
          <td><div class="driver-report-stack">${tanggalHTML}</div></td>
          <td><div class="driver-report-stack">${kendaraanHTML}</div></td>
          <td><strong class="driver-report-total">${driver.total.toFixed(2)} L</strong></td>
        </tr>
      `;
    });

    body.innerHTML = html;
    console.log("✅ Driver Report berhasil dimuat:", drivers.length, "driver");
  })
  .catch(error => {
    console.error("❌ Driver Report Error:", error);
    body.innerHTML = `<tr><td colspan="5">Gagal memuat report: ${escapeHTML(error.message)}</td></tr>`;
  })
  .finally(() => {
    // SELALU jalankan ini di akhir, baik sukses maupun gagal
    // 1. Hilangkan Initial Loader (dengan efek fade out)
    if (initialLoader) {
      initialLoader.style.opacity = "0";
      initialLoader.style.visibility = "hidden";
      setTimeout(() => { initialLoader.style.display = "none"; }, 500);
    }
    
    // 2. Hilangkan Filter Loading Overlay
    if (filterOverlay) {
      filterOverlay.style.display = "none";
    }
  });
}

/* =========================================================
   FILTER PENCARIAN NAMA DRIVER
========================================================= */

function filterDriverReport() {

  const searchInput = document.getElementById("searchDriver");

  const tableBody = document.getElementById("driverReportBody");

  if (!searchInput || !tableBody) return;

  const keyword = searchInput.value
    .toLowerCase()
    .trim();

  const rows = tableBody.querySelectorAll("tr");

  let visibleCount = 0;

  rows.forEach(row => {

    const cells = row.querySelectorAll("td");

    // Lewati baris pesan / loading
    if (cells.length < 5) return;

    const driverName = cells[1].innerText
      .toLowerCase()
      .trim();

    const match = driverName.includes(keyword);

    row.style.display = match ? "" : "none";

    if (match) visibleCount++;

  });

  // Tampilkan pesan jika tidak ada hasil
  let noResult = document.getElementById("driverSearchNoResult");

  if (!noResult) {

    noResult = document.createElement("tr");

    noResult.id = "driverSearchNoResult";

    noResult.innerHTML = `
      <td colspan="5" style="
        text-align:center;
        padding:20px;
        color:#00cfff;
        font-weight:bold;
      ">
        Nama driver tidak ditemukan.
      </td>
    `;

    tableBody.appendChild(noResult);

  }

  noResult.style.display =
    keyword && visibleCount === 0 ? "" : "none";

}


/* =========================================================
   RESET PENCARIAN DRIVER
========================================================= */

function clearDriverSearch() {

  const searchInput = document.getElementById("searchDriver");

  if (!searchInput) return;

  searchInput.value = "";

  filterDriverReport();

}

/* =========================================================
   DOWNLOAD REPORT BBM PER DRIVER
   EXCELJS + FOTO DRIVER
========================================================= */

async function downloadExcel(withPhoto = true) {

  const table = document.getElementById("driverReportTable");

  if (!table) {
    alert("Tabel Report Driver tidak ditemukan!");
    return;
  }

  const rows = table.querySelectorAll("tbody tr");

  if (!rows.length || !rows[0].querySelector("img") &&
      rows[0].innerText.includes("Tidak ada data")) {
    alert("Tidak ada data untuk di-download!");
    return;
  }

  const monthValue =
    document.getElementById("filterMonth")?.value || "Semua_Bulan";

  const monthName = monthValue.replace("-", "_");

  const button = event?.currentTarget;

  try {

    if (button) {
      button.disabled = true;
      button.dataset.oldText = button.innerText;
      button.innerText = "⏳ Membuat Excel...";
    }

    // ==========================================
    // BUAT WORKBOOK
    // ==========================================

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "General Service Pertamina Jambi";
    workbook.subject = "Report BBM Per Driver";
    workbook.title = "Report BBM Per Driver";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Report BBM Driver");

    worksheet.columns = [
      { header: "Photo Driver", key: "photo", width: 16 },
      { header: "Nama Driver", key: "nama", width: 28 },
      { header: "Tanggal", key: "tanggal", width: 25 },
      { header: "KRP Nopol", key: "nopol", width: 35 },
      { header: "Total (L)", key: "total", width: 18 }
    ];

    // ==========================================
    // JUDUL REPORT
    // ==========================================

    worksheet.mergeCells("A1:E1");

    worksheet.getCell("A1").value =
      "FUEL EFFICIENCY MONITORING SYSTEM";

    worksheet.getCell("A1").font = {
      name: "Arial",
      size: 16,
      bold: true,
      color: { argb: "FFFFFFFF" }
    };

    worksheet.getCell("A1").alignment = {
      horizontal: "center",
      vertical: "middle"
    };

    worksheet.getCell("A1").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "063B63" }
    };

    worksheet.getRow(1).height = 32;

    worksheet.mergeCells("A2:E2");

    worksheet.getCell("A2").value =
      "REPORT BBM PER DRIVER | PERIODE: " + monthValue;

    worksheet.getCell("A2").font = {
      name: "Arial",
      size: 11,
      bold: true,
      color: { argb: "FF007FAE" }
    };

    worksheet.getCell("A2").alignment = {
      horizontal: "center",
      vertical: "middle"
    };

    worksheet.getRow(2).height = 24;

    // ==========================================
    // HEADER TABEL
    // ==========================================

    const headerRow = worksheet.getRow(4);

    headerRow.values = [
      "Photo Driver",
      "Nama Driver",
      "Tanggal",
      "KRP Nopol",
      "Total (L)"
    ];

    headerRow.height = 28;

    headerRow.eachCell(cell => {

      cell.font = {
        name: "Arial",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" }
      };

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "0878AC" }
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle"
      };

      cell.border = {
        top: { style: "thin", color: { argb: "FFFFFFFF" } },
        bottom: { style: "thin", color: { argb: "FFFFFFFF" } },
        left: { style: "thin", color: { argb: "FFFFFFFF" } },
        right: { style: "thin", color: { argb: "FFFFFFFF" } }
      };

    });

    // ==========================================
// HELPER AMBIL TEKS TABEL TANPA DUPLIKAT
// ==========================================

function getCellText(cell) {

  // Ambil teks langsung dari isi cell
  // innerText sudah mencakup teks elemen anak

  return (cell.innerText || "")
    .replace(/\r/g, "")
    .split("\n")
    .map(text => text.trim())
    .filter(Boolean)
    .filter((text, index, arr) => arr.indexOf(text) === index)
    .join("\n");

}
   // ==========================================
// HELPER KONVERSI FOTO KE BASE64
// KHUSUS GITHUB + URL GAMBAR LAIN
// ==========================================

async function getImageBase64(url) {

  try {

    if (!url) return null;

    let imageURL = url;

    // --------------------------------------
    // UBAH URL GITHUB BLOB MENJADI RAW
    // --------------------------------------

    if (imageURL.includes("github.com") &&
        imageURL.includes("/blob/")) {

      const parsedURL = new URL(imageURL);
      const parts = parsedURL.pathname.split("/").filter(Boolean);

      if (parts.length >= 5 && parts[2] === "blob") {

        const owner = parts[0];
        const repo = parts[1];
        const branch = parts[3];
        const filePath = parts.slice(4).join("/");

        imageURL =
          `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;

      }

    }

    console.log("Mengambil foto:", imageURL);

    // --------------------------------------
    // AMBIL FILE GAMBAR
    // --------------------------------------

    const response = await fetch(imageURL, {
      method: "GET",
      mode: "cors",
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error(
        "HTTP Error: " + response.status
      );
    }

    const blob = await response.blob();

    // --------------------------------------
    // TENTUKAN FORMAT GAMBAR
    // EXCELJS MENDUKUNG PNG DAN JPEG
    // --------------------------------------

    let extension = "";

    if (blob.type.includes("png")) {

      extension = "png";

    } else if (
      blob.type.includes("jpeg") ||
      blob.type.includes("jpg")
    ) {

      extension = "jpeg";

    } else {

      const path = new URL(imageURL).pathname.toLowerCase();

      if (path.endsWith(".png")) {
        extension = "png";
      } else if (
        path.endsWith(".jpg") ||
        path.endsWith(".jpeg")
      ) {
        extension = "jpeg";
      } else {
        throw new Error(
          "Format foto tidak didukung: " + blob.type
        );
      }

    }

    // --------------------------------------
    // KONVERSI BLOB KE BASE64
    // --------------------------------------

    const dataURL = await new Promise((resolve, reject) => {

      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);

      reader.onerror = () => reject(
        new Error("Gagal membaca file gambar")
      );

      reader.readAsDataURL(blob);

    });

    return {
      base64: dataURL,
      extension: extension
    };

  } catch (error) {

    console.error(
      "Foto gagal diproses:",
      url,
      error.message || error
    );

    return null;

  }

}
    
    // ==========================================
    // DATA TABEL
    // ==========================================

    let excelRow = 5;
    let totalLiter = 0;
    let successPhoto = 0;
    let failedPhoto = 0;

    // Ambil kata kunci pencarian nama driver
    const searchKeyword = (
      document.getElementById("searchDriver")?.value || ""
    ).toLowerCase().trim();

    for (const tr of rows) {

      // Lewati baris yang sedang disembunyikan oleh filter
      if (tr.style.display === "none") continue;

      const cells = tr.querySelectorAll("td");

      if (cells.length < 5) continue;

      const nama = getCellText(cells[1]);

      // Sesuaikan hasil Excel dengan pencarian nama driver
      if (
        searchKeyword &&
        !nama.toLowerCase().includes(searchKeyword)
      ) continue;

      const tanggal = getCellText(cells[2]);
      const nopol = getCellText(cells[3]);
      const totalText = getCellText(cells[4]);

      const total = parseFloat(
        totalText.replace(/[^\d.-]/g, "")
      ) || 0;

      const row = worksheet.getRow(excelRow);

      row.getCell(1).value = "";
      row.getCell(2).value = nama;
      row.getCell(3).value = tanggal;
      row.getCell(4).value = nopol;
      row.getCell(5).value = total;

      row.height = withPhoto ? 58 : 45;

      // ==========================================
      // MASUKKAN FOTO DRIVER
      // ==========================================

      if (withPhoto) {

        const img = cells[0].querySelector("img");

        if (img && img.src) {

          const imageData = await getImageBase64(img.src);

          if (imageData) {

            const imageId = workbook.addImage({
              base64: imageData.base64,
              extension: imageData.extension
            });

            worksheet.addImage(imageId, {
              tl: {
                col: 0.18,
                row: excelRow - 1 + 0.08
              },
              ext: {
                width: 48,
                height: 48
              }
            });

            successPhoto++;

          } else {

            failedPhoto++;

          }

        } else {

          failedPhoto++;

        }

      }

      // ==========================================
      // FORMAT ISI TABEL
      // ==========================================

      row.eachCell({ includeEmpty: true }, cell => {

        cell.font = {
          name: "Arial",
          size: 10,
          color: { argb: "FF173B52" }
        };

        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true
        };

        cell.border = {
          top: { style: "thin", color: { argb: "FFD4E5EF" } },
          bottom: { style: "thin", color: { argb: "FFD4E5EF" } },
          left: { style: "thin", color: { argb: "FFD4E5EF" } },
          right: { style: "thin", color: { argb: "FFD4E5EF" } }
        };

        if (excelRow % 2 === 0) {

          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFEAF5FA" }
          };

        }

      });

      row.getCell(2).font = {
        name: "Arial",
        size: 10,
        bold: true,
        color: { argb: "FF0878AC" }
      };

      row.getCell(5).font = {
        name: "Arial",
        size: 11,
        bold: true,
        color: { argb: "FF008B55" }
      };

      row.getCell(5).numFmt = '#,##0.00 "L"';

      totalLiter += total;

      excelRow++;

    } // PENUTUP FOR LOOP


    // ==========================================
    // CEK APAKAH ADA DATA HASIL FILTER
    // ==========================================

    if (excelRow === 5) {

      alert("Tidak ada data driver yang sesuai dengan pencarian!");

      return;

    }


    // ==========================================
    // TOTAL KESELURUHAN
    // ==========================================

    const totalRow = worksheet.getRow(excelRow);

    totalRow.getCell(2).value = "TOTAL KESELURUHAN";
    totalRow.getCell(5).value = totalLiter;

    totalRow.height = 30;

    totalRow.eachCell({ includeEmpty: true }, cell => {

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "063B63" }
      };

      cell.font = {
        name: "Arial",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" }
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle"
      };

      cell.border = {
        top: { style: "medium", color: { argb: "00CFFF" } },
        bottom: { style: "thin", color: { argb: "FFFFFFFF" } }
      };

    });

    totalRow.getCell(5).numFmt = '#,##0.00 "L"';


    // ==========================================
    // PENGATURAN CETAK
    // ==========================================

    worksheet.views = [
      {
        state: "frozen",
        xSplit: 0,
        ySplit: 4
      }
    ];

    worksheet.pageSetup = {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9
    };


    // ==========================================
    // DOWNLOAD FILE EXCEL
    // ==========================================

    const buffer = await workbook.xlsx.writeBuffer();

    const blob = new Blob(
      [buffer],
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }
    );

    const filename =
      `Report_BBM_Per_Driver_${monthName}` +
      (withPhoto ? "_Dengan_Foto" : "_Data_Saja") +
      ".xlsx";

    saveAs(blob, filename);

    console.log("✅ Excel berhasil dibuat");
    console.log("Foto berhasil:", successPhoto);
    console.log("Foto gagal:", failedPhoto);

    if (withPhoto && failedPhoto > 0) {

      alert(
        "Excel berhasil dibuat.\n\n" +
        "Foto berhasil dimasukkan: " + successPhoto +
        "\nFoto gagal dimasukkan: " + failedPhoto +
        "\n\nPeriksa izin akses dan CORS URL foto."
      );

    }

  } catch (error) {

    console.error("❌ Download Excel Error:", error);

    alert("Gagal membuat Excel: " + error.message);

  } finally {

    if (button) {

      button.disabled = false;

      button.innerText =
        button.dataset.oldText || "Download Excel";

    }

  }

}