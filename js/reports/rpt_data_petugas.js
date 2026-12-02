// js/reports/rpt_data_petugas.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
  const URUTAN_JABATAN = [
    'kepala sppg',
    'plo gizi',
    'plo keuangan',
    'asisten lapangan',
    'pic yayasan'
  ];

  const BULAN_INDO = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  function rankJabatan(jabatan) {
    const j = String(jabatan || '').toLowerCase().trim();
    const exactIdx = URUTAN_JABATAN.indexOf(j);
    if (exactIdx !== -1) return exactIdx;

    if (j.includes('kepala')) return 0;
    if (j.includes('gizi')) return 1;
    if (j.includes('keuangan')) return 2;
    if (j.includes('asisten') || j.includes('lapangan')) return 3;
    if (j.includes('pic') || j.includes('yayasan')) return 4;
    return 99;
  }

  function formatTanggalSlashID(rawDate) {
    if (!rawDate) return '-';
    const str = String(rawDate).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;
    }
    return str;
  }

  function formatTanggalIndoPanjang(rawDate) {
    const fallbackToday = new Date();
    const targetStr = rawDate && String(rawDate).trim() !== ''
      ? String(rawDate).trim()
      : `${fallbackToday.getFullYear()}-${String(fallbackToday.getMonth() + 1).padStart(2, '0')}-${String(fallbackToday.getDate()).padStart(2, '0')}`;

    const isoMatch = targetStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const tgl = Number(isoMatch[3]);
      const blnIdx = Number(isoMatch[2]) - 1;
      const thn = isoMatch[1];
      if (blnIdx >= 0 && blnIdx < 12) {
        return `${tgl} ${BULAN_INDO[blnIdx]} ${thn}`;
      }
    }

    const dmyMatch = targetStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      const tgl = Number(dmyMatch[1]);
      const blnIdx = Number(dmyMatch[2]) - 1;
      const thn = dmyMatch[3];
      if (blnIdx >= 0 && blnIdx < 12) {
        return `${tgl} ${BULAN_INDO[blnIdx]} ${thn}`;
      }
    }

    return formatTanggalSlashID(targetStr);
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escXml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function bangunStrukturDokumen({ sppg, rows, tglAkhir, kepala }) {
    const infoSppg = sppg || {};
    const namaDapur = String(infoSppg.namasppg || infoSppg.nama_sppg || 'NAMA DAPUR SPPG').toUpperCase();
    const alamat = String(infoSppg.alamat || '-').trim();
    const rt = String(infoSppg.rt || '-').trim();
    const rw = String(infoSppg.rw || '-').trim();
    const desa = String(infoSppg.desa || '-').trim();
    const kec = String(infoSppg.kecamatan || '-').trim();
    const kab = String(infoSppg.kabupaten || 'Cilacap').trim();
    const prop = String(infoSppg.propinsi || infoSppg.provinsi || '-').trim();
    const email = String(infoSppg.email || '-').trim();
    const notelp = String(infoSppg.notelp || infoSppg.no_telp || '-').trim();

    // Baris A1:H6
    const kopBaris = {
      A1: 'SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)',
      A2: namaDapur,
      A3: `${alamat}, RT ${rt} / RW ${rw}, Desa ${desa}`,
      A4: `Kecamatan ${kec}, Kabupaten ${kab}`,
      A5: prop,
      A6: `Email: ${email} | Telp: ${notelp}`
    };

    // Baris A9:H9
    const judulDokumen = 'DAFTAR PETUGAS SPPG';

    // Baris A11:H11
    const headers = [
      'No.',
      'Nama Petugas',
      'Jabatan',
      'NIP/NIK',
      'No. Telp',
      'E-mail',
      'TMT',
      'Status Keaktifan'
    ];

    // Body mulai Baris 12
    const bodyRows = rows.map((r, idx) => ([
      idx + 1,
      String(r.nama || '-').trim(),
      String(r.jabatan || '-').trim(),
      String(r.nik || r.nip || '-').trim(),
      String(r.notelp || '-').trim(),
      String(r.email || '-').trim(),
      formatTanggalSlashID(r.tmt),
      String(r.status || '-').trim()
    ]));

    // Pejabat Kepala SPPG
    const kepalaDariRows = rows.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'));
    const namaKepala = String(
      (kepala && (kepala.nama || kepala.namapetugas)) ||
      (kepalaDariRows && kepalaDariRows.nama) ||
      '____________________'
    ).trim();
    const nikKepala = String(
      (kepala && (kepala.nik || kepala.nip)) ||
      (kepalaDariRows && kepalaDariRows.nik) ||
      '____________________'
    ).trim();

    const tglFormatted = formatTanggalIndoPanjang(tglAkhir);
    const tempatTanggal = `${kab}, ${tglFormatted}`;

    return {
      kopBaris,
      judulDokumen,
      headers,
      bodyRows,
      tandaTangan: {
        tempatTanggal,
        jabatan: 'Kepala SPPG',
        nama: namaKepala,
        nipNik: `NIP/NIK. ${nikKepala}`
      }
    };
  }

  // GENERATOR EXCEL (.xls / SpreadsheetML 2003 XML ber-border asli & merge cell persis A1:H6, A9:H9, A11:H11)
  // Tanda tangan berada di Kolom G (ss:Index="7", MergeAcross="1" sampai H)
  function downloadExcelBerborder(struktur, filename) {
    const { kopBaris, judulDokumen, headers, bodyRows, tandaTangan } = struktur;

    const colWidths = [38, 155, 115, 115, 95, 145, 95, 95];
    const colsXml = colWidths
      .map(w => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`)
      .join('');

    const bodyXmlRows = bodyRows.length
      ? bodyRows.map(row => `
          <Row ss:Height="20">
            <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(row[0])}</Data></Cell>
            <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escXml(row[1])}</Data></Cell>
            <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escXml(row[2])}</Data></Cell>
            <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escXml(row[3])}</Data></Cell>
            <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escXml(row[4])}</Data></Cell>
            <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escXml(row[5])}</Data></Cell>
            <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escXml(row[6])}</Data></Cell>
            <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escXml(row[7])}</Data></Cell>
          </Row>
        `).join('')
      : `
          <Row ss:Height="22">
            <Cell ss:MergeAcross="7" ss:StyleID="CellCenter"><Data ss:Type="String">Tidak ada data petugas untuk SPPG terpilih.</Data></Cell>
          </Row>
        `;

    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#000000"/>
  </Style>
  <Style ss:ID="KopTitle">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/>
  </Style>
  <Style ss:ID="KopDapur">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1"/>
  </Style>
  <Style ss:ID="KopSub">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10"/>
  </Style>
  <Style ss:ID="KopBottomBorder">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3"/>
   </Borders>
  </Style>
  <Style ss:ID="JudulUnderline">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="12" ss:Bold="1" ss:Underline="Single"/>
  </Style>
  <Style ss:ID="TableHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
   </Borders>
  </Style>
  <Style ss:ID="CellCenter">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Calibri" ss:Size="10"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
   </Borders>
  </Style>
  <Style ss:ID="CellLeft">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Calibri" ss:Size="10"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/>
   </Borders>
  </Style>
  <Style ss:ID="SignText">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10"/>
  </Style>
  <Style ss:ID="SignBoldUnderline">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Underline="Single"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Daftar Petugas SPPG">
  <Table ss:ExpandedColumnCount="8" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="18">
   ${colsXml}
   <!-- Baris 1: A1:H1 -->
   <Row ss:Index="1" ss:Height="20">
    <Cell ss:MergeAcross="7" ss:StyleID="KopTitle"><Data ss:Type="String">${escXml(kopBaris.A1)}</Data></Cell>
   </Row>
   <!-- Baris 2: A2:H2 -->
   <Row ss:Index="2" ss:Height="22">
    <Cell ss:MergeAcross="7" ss:StyleID="KopDapur"><Data ss:Type="String">${escXml(kopBaris.A2)}</Data></Cell>
   </Row>
   <!-- Baris 3: A3:H3 -->
   <Row ss:Index="3" ss:Height="18">
    <Cell ss:MergeAcross="7" ss:StyleID="KopSub"><Data ss:Type="String">${escXml(kopBaris.A3)}</Data></Cell>
   </Row>
   <!-- Baris 4: A4:H4 -->
   <Row ss:Index="4" ss:Height="18">
    <Cell ss:MergeAcross="7" ss:StyleID="KopSub"><Data ss:Type="String">${escXml(kopBaris.A4)}</Data></Cell>
   </Row>
   <!-- Baris 5: A5:H5 -->
   <Row ss:Index="5" ss:Height="18">
    <Cell ss:MergeAcross="7" ss:StyleID="KopSub"><Data ss:Type="String">${escXml(kopBaris.A5)}</Data></Cell>
   </Row>
   <!-- Baris 6: A6:H6 -->
   <Row ss:Index="6" ss:Height="19">
    <Cell ss:MergeAcross="7" ss:StyleID="KopBottomBorder"><Data ss:Type="String">${escXml(kopBaris.A6)}</Data></Cell>
   </Row>
   <!-- Baris 7 & 8: Kosong -->
   <Row ss:Index="7" ss:Height="14"/>
   <Row ss:Index="8" ss:Height="14"/>
   <!-- Baris 9: A9:H9 Judul Bergaris Bawah -->
   <Row ss:Index="9" ss:Height="22">
    <Cell ss:MergeAcross="7" ss:StyleID="JudulUnderline"><Data ss:Type="String">${escXml(judulDokumen)}</Data></Cell>
   </Row>
   <!-- Baris 10: Kosong -->
   <Row ss:Index="10" ss:Height="14"/>
   <!-- Baris 11: A11:H11 Header Tabel -->
   <Row ss:Index="11" ss:Height="24">
    ${headers.map(h => `<Cell ss:StyleID="TableHeader"><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('')}
   </Row>
   <!-- Baris 12+: Body Tabel -->
   ${bodyXmlRows}
   <!-- Jarak 2 Baris Setelah Body -->
   <Row ss:Height="18"/>
   <Row ss:Height="18"/>
   <!-- Kolom G (Index 7): Kabupaten, Tanggal Akhir Form -->
   <Row ss:Height="18">
    <Cell ss:Index="7" ss:MergeAcross="1" ss:StyleID="SignText"><Data ss:Type="String">${escXml(tandaTangan.tempatTanggal)}</Data></Cell>
   </Row>
   <!-- Kolom G (Index 7): Tepat dibawahnya Kepala SPPG -->
   <Row ss:Height="18">
    <Cell ss:Index="7" ss:MergeAcross="1" ss:StyleID="SignText"><Data ss:Type="String">${escXml(tandaTangan.jabatan)}</Data></Cell>
   </Row>
   <!-- Jarak 5 Baris -->
   <Row ss:Height="16"/>
   <Row ss:Height="16"/>
   <Row ss:Height="16"/>
   <Row ss:Height="16"/>
   <Row ss:Height="16"/>
   <!-- Nama Kepala SPPG & NIP/NIK di Kolom G -->
   <Row ss:Height="18">
    <Cell ss:Index="7" ss:MergeAcross="1" ss:StyleID="SignBoldUnderline"><Data ss:Type="String">${escXml(tandaTangan.nama)}</Data></Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:Index="7" ss:MergeAcross="1" ss:StyleID="SignText"><Data ss:Type="String">${escXml(tandaTangan.nipNik)}</Data></Cell>
   </Row>
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <PageSetup>
    <Layout x:Orientation="Landscape"/>
    <PageMargins x:Bottom="0.5" x:Left="0.5" x:Right="0.5" x:Top="0.5"/>
   </PageSetup>
   <FitToPage/>
   <Print>
    <FitWidth>1</FitWidth>
    <FitHeight>0</FitHeight>
   </Print>
  </WorksheetOptions>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // GENERATOR PDF (jsPDF + AutoTable) - Tata letak, urutan baris, lebar kolom A-H,
  // border body, dan posisi tanda tangan Kolom G identik 100% dengan Excel!
  function downloadPdfDariStruktur(struktur, filename) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('Library jsPDF belum termuat.');
      return;
    }

    const { kopBaris, judulDokumen, headers, bodyRows, tandaTangan } = struktur;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    const pageWidth = doc.internal.pageSize.getWidth(); // 297 mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 210 mm
    const marginX = 12;
    const usableW = pageWidth - (marginX * 2); // 273 mm
    const centerX = pageWidth / 2;

    let y = 13;
    doc.setTextColor(15, 23, 42);

    // A1:H1
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(kopBaris.A1, centerX, y, { align: 'center' });
    y += 5;

    // A2:H2
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(kopBaris.A2, centerX, y, { align: 'center' });
    y += 4.5;

    // A3:H3 s/d A6:H6
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(kopBaris.A3, centerX, y, { align: 'center' });
    y += 4;
    doc.text(kopBaris.A4, centerX, y, { align: 'center' });
    y += 4;
    doc.text(kopBaris.A5, centerX, y, { align: 'center' });
    y += 4;
    doc.text(kopBaris.A6, centerX, y, { align: 'center' });
    y += 3;

    // Garis bawah kop
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 1.1;
    doc.setLineWidth(0.2);
    doc.line(marginX, y, pageWidth - marginX, y);

    // Jarak 2 baris (Baris 7 & 8) -> Baris 9 Judul bergaris bawah
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(judulDokumen, centerX, y, { align: 'center' });
    const titleW = doc.getTextWidth(judulDokumen);
    doc.setLineWidth(0.35);
    doc.line(centerX - (titleW / 2), y + 1.2, centerX + (titleW / 2), y + 1.2);

    // Jarak 1 baris (Baris 10) -> Baris 11 Header & Baris 12+ Body
    y += 6;

    // Proporsi lebar kolom A..H (Total = 273 mm)
    const colWidths = [12, 48, 36, 36, 32, 53, 26, 30];

    const tableBody = bodyRows.length
      ? bodyRows.map(r => r.map(v => String(v)))
      : [[{ content: 'Tidak ada data petugas untuk SPPG terpilih.', colSpan: 8, styles: { halign: 'center' } }]];

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX, top: 12, bottom: 12 },
      tableWidth: usableW,
      head: [headers],
      body: tableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [15, 23, 42],
        lineColor: [71, 85, 105],
        lineWidth: 0.25,
        cellPadding: { top: 2.2, right: 2, bottom: 2.2, left: 2 },
        valign: 'middle',
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [226, 232, 240],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: colWidths[0], halign: 'center' },
        1: { cellWidth: colWidths[1], halign: 'left' },
        2: { cellWidth: colWidths[2], halign: 'left' },
        3: { cellWidth: colWidths[3], halign: 'center' },
        4: { cellWidth: colWidths[4], halign: 'left' },
        5: { cellWidth: colWidths[5], halign: 'left' },
        6: { cellWidth: colWidths[6], halign: 'center' },
        7: { cellWidth: colWidths[7], halign: 'center' }
      }
    });

    // Koordinat X awal Kolom G (setelah kolom A+B+C+D+E+F)
    const colGStartX = marginX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + colWidths[5];

    // Jarak 2 baris setelah body (~10 mm)
    let signY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 10;

    if (signY + 38 > pageHeight - 10) {
      doc.addPage();
      signY = 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(tandaTangan.tempatTanggal, colGStartX, signY);
    signY += 4.8;
    doc.text(tandaTangan.jabatan, colGStartX, signY);

    // Jarak 5 baris (~22 mm)
    signY += 22;

    doc.setFont('helvetica', 'bold');
    doc.text(tandaTangan.nama, colGStartX, signY);
    const namaW = doc.getTextWidth(tandaTangan.nama);
    doc.setLineWidth(0.3);
    doc.line(colGStartX, signY + 1, colGStartX + namaW, signY + 1);

    signY += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.text(tandaTangan.nipNik, colGStartX, signY);

    const outName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    doc.save(outName);
  }

  window.REPORT_REGISTRY.data_petugas = {
    key: 'data_petugas',
    label: 'Data Petugas',
    judulBody: 'DAFTAR PETUGAS SPPG',
    filePrefix: 'daftar_petugas_sppg',

    exportExcel({ sppg, rows, tglAkhir, kepala, filePrefix }) {
      const struktur = bangunStrukturDokumen({ sppg, rows: rows || [], tglAkhir, kepala });
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadExcelBerborder(struktur, `${filePrefix || 'daftar_petugas_sppg'}_${dateTag}.xls`);
    },

    exportPetugasPdf({ sppg, rows, tglAkhir, kepala, filePrefix }) {
      const struktur = bangunStrukturDokumen({ sppg, rows: rows || [], tglAkhir, kepala });
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadPdfDariStruktur(struktur, `${filePrefix || 'daftar_petugas_sppg'}_${dateTag}.pdf`);
    },

    async buildBody({ profil, tglAkhir, sppgFilter }) {
      const [resPetugas, sppg, kepala] = await Promise.all([
        _supabase.from('master_petugas').select('*'),
        typeof fetchInfoSppgUntukReport === 'function' ? fetchInfoSppgUntukReport(sppgFilter) : Promise.resolve(null),
        typeof fetchKepalaSppg === 'function' ? fetchKepalaSppg(sppgFilter) : Promise.resolve(null)
      ]);

      if (resPetugas.error) throw new Error(resPetugas.error.message);

      let rows = (resPetugas.data || []).filter(r => r.is_deleted !== true);
      if (typeof filterListSppg === 'function') {
        rows = filterListSppg(profil, rows);
      }

      if (sppgFilter && sppgFilter !== 'ALL') {
        rows = rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim());
      }

      rows.sort((a, b) => {
        const rankA = rankJabatan(a.jabatan);
        const rankB = rankJabatan(b.jabatan);
        if (rankA !== rankB) return rankA - rankB;
        return String(a.nama || '').localeCompare(String(b.nama || ''), 'id');
      });

      const struktur = bangunStrukturDokumen({ sppg, rows, tglAkhir, kepala });
      const { kopBaris, judulDokumen, headers, bodyRows, tandaTangan } = struktur;

      const bodyRowsHtml = bodyRows.length
        ? bodyRows.map(r => `
            <tr>
              <td class="border border-slate-600 px-2 py-1.5 text-center">${escHtml(r[0])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5 font-medium">${escHtml(r[1])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5">${escHtml(r[2])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5 text-center font-mono">${escHtml(r[3])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5">${escHtml(r[4])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5">${escHtml(r[5])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5 text-center whitespace-nowrap">${escHtml(r[6])}</td>
              <td class="border border-slate-600 px-2.5 py-1.5 text-center">${escHtml(r[7])}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="8" class="border border-slate-600 px-3 py-4 text-center text-slate-400">Tidak ada data petugas untuk SPPG terpilih.</td></tr>`;

      const html = `
        <div class="w-full text-slate-900" style="font-family: Calibri, Arial, sans-serif;">
          <!-- A1:H6 KOP SURAT -->
          <div class="text-center border-b-2 border-slate-800 pb-2.5">
            <div class="font-bold uppercase tracking-wide" style="font-size:11pt;">${escHtml(kopBaris.A1)}</div>
            <div class="font-extrabold uppercase" style="font-size:13pt;">${escHtml(kopBaris.A2)}</div>
            <div style="font-size:9.5pt;">${escHtml(kopBaris.A3)}</div>
            <div style="font-size:9.5pt;">${escHtml(kopBaris.A4)}</div>
            <div style="font-size:9.5pt;">${escHtml(kopBaris.A5)}</div>
            <div style="font-size:9.5pt;">${escHtml(kopBaris.A6)}</div>
          </div>

          <!-- Jarak 2 baris (Baris 7 & 8) -->
          <div style="height:24px;"></div>

          <!-- A9:H9 JUDUL BERGARIS BAWAH -->
          <div class="text-center font-bold underline uppercase" style="font-size:12pt;">
            ${escHtml(judulDokumen)}
          </div>

          <!-- Jarak 1 baris (Baris 10) -->
          <div style="height:14px;"></div>

          <!-- A11:H11 HEADER & BARIS 12+ BODY DENGAN GARIS KOTAK -->
          <table class="w-full border-collapse border border-slate-600 text-slate-900" style="font-size:10pt; table-layout:fixed;">
            <colgroup>
              <col style="width:4.4%;">
              <col style="width:17.6%;">
              <col style="width:13.2%;">
              <col style="width:13.2%;">
              <col style="width:11.7%;">
              <col style="width:19.4%;">
              <col style="width:9.5%;">
              <col style="width:11.0%;">
            </colgroup>
            <thead>
              <tr class="bg-slate-200 font-bold text-center">
                ${headers.map(h => `<th class="border border-slate-600 px-2 py-2">${escHtml(h)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${bodyRowsHtml}
            </tbody>
          </table>

          <!-- Jarak 2 baris setelah body -->
          <div style="height:28px;"></div>

          <!-- Kolom G (Mulai setelah lebar A+B+C+D+E+F = 79.5%) -->
          <table class="w-full border-collapse" style="font-size:10pt; table-layout:fixed;">
            <colgroup>
              <col style="width:79.5%;">
              <col style="width:20.5%;">
            </colgroup>
            <tbody>
              <tr>
                <td></td>
                <td class="text-left leading-snug">
                  <div>${escHtml(tandaTangan.tempatTanggal)}</div>
                  <div>${escHtml(tandaTangan.jabatan)}</div>
                  <!-- Jarak 5 baris -->
                  <div style="height:75px;"></div>
                  <div class="font-bold underline">${escHtml(tandaTangan.nama)}</div>
                  <div>${escHtml(tandaTangan.nipNik)}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      `;

      return {
        count: rows.length,
        skipDefaultHead: true,
        attachFooter: () => '',
        html,
        excelPayload: {
          rows,
          tglAkhir,
          kepala,
          filePrefix: 'daftar_petugas_sppg'
        }
      };
    }
  };
})();