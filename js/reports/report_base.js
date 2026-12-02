// js/reports/report_base.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function formatTanggalBulanHuruf(isoDate) {
  if (!isoDate) {
    const now = new Date();
    return `${now.getDate()} ${NAMA_BULAN_ID[now.getMonth()]} ${now.getFullYear()}`;
  }
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const thn = parts[0];
  const blnIdx = parseInt(parts[1], 10) - 1;
  const tgl = parseInt(parts[2], 10);
  return `${tgl} ${NAMA_BULAN_ID[blnIdx] || parts[1]} ${thn}`;
}

function rptEscape(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Ambil detail SPPG untuk Kop/Head & Kabupaten Footer
async function fetchInfoSppgUntukReport(idsppg) {
  const { data } = await _supabase.rpc('list_master_sppg');
  const list = data || [];
  if (!list.length) return null;
  if (idsppg && idsppg !== 'ALL') {
    return list.find(s => String(s.idsppg || '').trim() === String(idsppg).trim()) || list[0];
  }
  return list[0];
}

// Ambil Kepala SPPG dari master_petugas (jabatan mengandung 'kepala')
async function fetchKepalaSppg(idsppg) {
  const { data } = await _supabase.from('master_petugas').select('*');
  const rows = (data || []).filter(r => r.is_deleted !== true);
  const filteredSppg = (idsppg && idsppg !== 'ALL')
    ? rows.filter(r => String(r.idsppg || '').trim() === String(idsppg).trim())
    : rows;

  const kepala = filteredSppg.find(r =>
    String(r.jabatan || '').toLowerCase().includes('kepala')
  );
  return kepala || { nama: '____________________', nik: '____________________' };
}

// Bangun HTML Head resmi (semua laporan pakai ini)
function buildHtmlHeadReport(sppg) {
  const s = sppg || {};
  const namaSppg = String(s.namasppg || 'NAMA SPPG BELUM DIISI').toUpperCase();
  const alamatParts = [
    s.alamat || '',
    s.rt ? `RT ${s.rt}` : '',
    s.rw ? `RW ${s.rw}` : '',
    s.desa ? `Desa ${s.desa}` : ''
  ].filter(Boolean).join(' ');

  const kecKab = [
    s.kecamatan ? `Kecamatan ${s.kecamatan}` : '',
    s.kabupaten ? `Kabupaten ${s.kabupaten}` : ''
  ].filter(Boolean).join(' ');

  const propinsi = s.propinsi || s.provinsi || '';
  const kontak = [
    s.email ? `Email: ${s.email}` : '',
    s.notelp ? `Telp: ${s.notelp}` : ''
  ].filter(Boolean).join(' | ');

  return `
    <div id="rpt-head-block" class="text-center border-b-2 border-slate-800 pb-3 text-slate-900">
      <div style="font-size:12pt; line-height:1.35;">SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)</div>
      <div style="font-size:14pt; font-weight:700; line-height:1.35;">${rptEscape(namaSppg)}</div>
      <div style="font-size:10pt; line-height:1.35;">Alamat : ${rptEscape(alamatParts || '-')}</div>
      <div style="font-size:10pt; line-height:1.35;">${rptEscape(kecKab || '-')}</div>
      <div style="font-size:10pt; line-height:1.35;">${rptEscape(propinsi || '-')}</div>
      <div style="font-size:10pt; line-height:1.35;">${rptEscape(kontak || '-')}</div>
    </div>
  `;
}

// Bangun HTML Footer resmi
function buildHtmlFooterReport(sppg, tglAkhir, kepala) {
  const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
  const tglText = formatTanggalBulanHuruf(tglAkhir);
  const namaKepala = (kepala && kepala.nama) ? kepala.nama : '____________________';
  const nikKepala = (kepala && kepala.nik) ? kepala.nik : '____________________';

  return `
    <div id="rpt-footer-block" class="mt-8 flex justify-end text-slate-900" style="font-size:10pt;">
      <div class="text-left min-w-[240px]">
        <div>${rptEscape(kab)}, ${rptEscape(tglText)}</div>
        <div>Kepala SPPG</div>
        <div style="height:64px;"></div>
        <div class="font-bold underline">${rptEscape(namaKepala)}</div>
        <div>NIP/NIK. ${rptEscape(nikKepala)}</div>
      </div>
    </div>
  `;
}

// Helper ekstrak baris Head & Footer SPPG
function getKopDanFooterStrings(sppg, tglAkhir, kepala) {
  const s = sppg || {};
  const namaSppg = String(s.namasppg || '').toUpperCase();
  const alamatParts = [
    s.alamat || '',
    s.rt ? `RT ${s.rt}` : '',
    s.rw ? `RW ${s.rw}` : '',
    s.desa ? `Desa ${s.desa}` : ''
  ].filter(Boolean).join(' ');
  const kecKab = [
    s.kecamatan ? `Kecamatan ${s.kecamatan}` : '',
    s.kabupaten ? `Kabupaten ${s.kabupaten}` : ''
  ].filter(Boolean).join(' ');
  const propinsi = s.propinsi || s.provinsi || '-';
  const kontak = [
    s.email ? `Email: ${s.email}` : '',
    s.notelp ? `Telp: ${s.notelp}` : ''
  ].filter(Boolean).join(' | ');

  const kab = s.kabupaten || 'Pangandaran';
  const tglText = formatTanggalBulanHuruf(tglAkhir);
  const namaKepala = (kepala && kepala.nama) || '____________________';
  const nikKepala = (kepala && kepala.nik) || '____________________';

  return {
    headLines: [
      'SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)',
      namaSppg || 'NAMA SPPG BELUM DIISI',
      'Alamat : ' + (alamatParts || '-'),
      kecKab || '-',
      propinsi,
      kontak || '-'
    ],
    kabTgl: `${kab}, ${tglText}`,
    namaKepala,
    nikKepala
  };
}

// =========================================================================
// EXPORT LANGSUNG KE FILE PDF MULTI-HALAMAN (TANPA DIALOG PRINT CHROME)
// =========================================================================
function exportCurrentReportToPdf(metaExport) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert('Library jsPDF belum termuat. Pastikan koneksi internet aktif.');
    return;
  }

  const tableEl = document.querySelector('#previewKonten table');
  if (!tableEl) {
    alert('Tidak ada tabel data untuk diunduh ke PDF pada tampilan saat ini.');
    return;
  }

  const { sppg, judulBody, tglAkhir, kepala, filePrefix } = metaExport;
  const info = getKopDanFooterStrings(sppg, tglAkhir, kepala);

  // Hitung jumlah kolom untuk menentukan orientasi Portrait vs Landscape otomatis
  const firstHeaderRow = tableEl.querySelector('thead tr');
  const colCount = firstHeaderRow ? firstHeaderRow.children.length : 6;
  const isLandscape = colCount >= 9;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  let y = 14;

  // --- 1. RENDER HEAD (KOP SPPG 6 BARIS) ---
  doc.setTextColor(15, 23, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(info.headLines[0], pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(info.headLines[1], pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (let i = 2; i <= 5; i++) {
    doc.text(info.headLines[i], pageWidth / 2, y, { align: 'center' });
    y += 4.5;
  }

  // Garis bawah kop
  y += 1;
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);

  // --- 2. JUDUL BODY (2 spasi atas & bawah) ---
  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  const titleStr = String(judulBody || 'LAPORAN').toUpperCase();
  doc.text(titleStr, pageWidth / 2, y, { align: 'center' });

  // Garis bawah judul
  const titleWidth = doc.getTextWidth(titleStr);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - titleWidth) / 2, y + 1.2, (pageWidth + titleWidth) / 2, y + 1.2);

  y += 8;

  // --- 3. TABEL DATA MULTI-HALAMAN (AUTO-TABLE) ---
  // Deteksi kolom rata kanan dari class text-right di HTML
  const columnStyles = {};
  const sampleRow = tableEl.querySelector('tbody tr');
  if (sampleRow) {
    Array.from(sampleRow.children).forEach((td, idx) => {
      if (td.classList.contains('text-right')) {
        columnStyles[idx] = { halign: 'right' };
      } else if (td.classList.contains('text-center')) {
        columnStyles[idx] = { halign: 'center' };
      }
    });
  }

  doc.autoTable({
    html: tableEl,
    startY: y,
    margin: { left: marginX, right: marginX, top: 14, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'helvetica',
      fontSize: isLandscape ? 7.5 : 9,
      cellPadding: isLandscape ? 1.5 : 2,
      textColor: [15, 23, 42],
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      valign: 'middle'
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center'
    },
    columnStyles,
    didParseCell(data) {
      // Beri gaya bold & abu lembut pada baris TOTAL di bagian bawah tabel
      if (data.section === 'body' && data.row.raw && data.row.raw.classList && data.row.raw.classList.contains('font-bold')) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    }
  });

  // --- 4. RENDER FOOTER TANDA TANGAN KEPALA SPPG ---
  let finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY + 10 : y + 20;
  const neededFooterHeight = 36;

  // Jika sisa ruang bawah halaman tidak cukup untuk blok tanda tangan, buat halaman baru
  if (finalY + neededFooterHeight > pageHeight - 12) {
    doc.addPage();
    finalY = 20;
  }

  const signX = pageWidth - marginX - 68;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(info.kabTgl, signX, finalY);
  doc.text('Kepala SPPG', signX, finalY + 5);

  const namaY = finalY + 24;
  doc.setFont('helvetica', 'bold');
  doc.text(info.namaKepala, signX, namaY);
  const namaW = doc.getTextWidth(info.namaKepala);
  doc.setLineWidth(0.3);
  doc.line(signX, namaY + 1, signX + namaW, namaY + 1);

  doc.setFont('helvetica', 'normal');
  doc.text(`NIP/NIK. ${info.nikKepala}`, signX, namaY + 5.5);

  // Nomor halaman di pojok kanan bawah tiap halaman
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7, { align: 'right' });
  }

  doc.save(`${filePrefix || 'laporan'}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

// Fallback PDF untuk laporan yang belum punya modul khusus di REPORT_REGISTRY
function exportDomTableToPdfFallback(judul, filePrefix) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    window.print();
    return;
  }
  const tableEl = document.querySelector('#previewKonten table');
  if (!tableEl) {
    window.print();
    return;
  }
  const { jsPDF } = window.jspdf;
  const firstHeaderRow = tableEl.querySelector('thead tr');
  const colCount = firstHeaderRow ? firstHeaderRow.children.length : 6;
  const doc = new jsPDF({
    orientation: colCount >= 9 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(String(judul || 'LAPORAN').toUpperCase(), 14, 15);

  doc.autoTable({
    html: tableEl,
    startY: 20,
    margin: { left: 12, right: 12, top: 14, bottom: 14 },
    theme: 'grid',
    showHead: 'everyPage',
    styles: { fontSize: 8, cellPadding: 1.8 }
  });

  doc.save(`${filePrefix || 'laporan'}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

// =========================================================================
// EXPORT EXCEL (.XLSX) MEMPERTAHANKAN HEAD, BODY TABLE, DAN FOOTER
// =========================================================================
function exportCurrentReportToExcel(metaExport) {
  if (typeof XLSX === 'undefined') {
    alert('Library SheetJS belum termuat.');
    return;
  }
  const tableEl = document.querySelector('#previewKonten table');
  if (!tableEl) {
    alert('Tidak ada tabel laporan untuk diunduh ke Excel.');
    return;
  }

  const { sppg, judulBody, tglAkhir, kepala, filePrefix } = metaExport;
  const info = getKopDanFooterStrings(sppg, tglAkhir, kepala);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.table_to_sheet(tableEl, { origin: 'A11' });

  XLSX.utils.sheet_add_aoa(ws, [
    [info.headLines[0]],
    [info.headLines[1]],
    [info.headLines[2]],
    [info.headLines[3]],
    [info.headLines[4]],
    [info.headLines[5]],
    [''],
    [''],
    [judulBody],
    ['']
  ], { origin: 'A1' });

  const range = XLSX.utils.decode_range(ws['!ref'] || 'A11:H11');
  const fRow = range.e.r + 3;

  XLSX.utils.sheet_add_aoa(ws, [
    ['', '', '', '', '', info.kabTgl],
    ['', '', '', '', '', 'Kepala SPPG'],
    [''],
    [''],
    ['', '', '', '', '', info.namaKepala],
    ['', '', '', '', '', `NIP/NIK. ${info.nikKepala}`]
  ], { origin: { r: fRow, c: 0 } });

  XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
  XLSX.writeFile(wb, `${filePrefix || 'laporan'}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}