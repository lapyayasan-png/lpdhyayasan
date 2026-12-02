// js/reports/rpt_maker.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
  const ROMAWI_BULAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  function numVal(v) {
    return Number(v || 0) || 0;
  }

  function fmtRp(v) {
    const n = numVal(v);
    const hasDec = Math.abs(n % 1) > 0.000001;
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: hasDec ? 2 : 0,
      maximumFractionDigits: hasDec ? 2 : 0
    }).format(n);
  }

  function pick(row, keys, fallback = '-') {
    for (const k of keys) {
      if (row && row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
        return row[k];
      }
    }
    return fallback;
  }

  function getTanggalMaker(row) {
    const raw = pick(row, ['tanggalmaker', 'tanggal_maker', 'tgl_maker', 'tanggal', 'tgl', 'created_at'], '');
    return String(raw || '').slice(0, 10);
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
    if (!rawDate) return '-';
    if (typeof formatTanggalBulanHuruf === 'function') {
      const hasil = formatTanggalBulanHuruf(rawDate);
      if (hasil && hasil !== '-') return hasil;
    }
    const str = String(rawDate).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const bulanIndo = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    if (isoMatch) {
      const tgl = Number(isoMatch[3]);
      const blnIdx = Number(isoMatch[2]) - 1;
      const thn = isoMatch[1];
      if (blnIdx >= 0 && blnIdx < 12) return `${tgl} ${bulanIndo[blnIdx]} ${thn}`;
    }
    return formatTanggalSlashID(str);
  }

  function parseDateParts(rawDate) {
    const str = String(rawDate || '').trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return {
        year: isoMatch[1],
        month: Number(isoMatch[2]),
        day: isoMatch[3]
      };
    }
    const now = new Date();
    return {
      year: String(now.getFullYear()),
      month: now.getMonth() + 1,
      day: String(now.getDate()).padStart(2, '0')
    };
  }

  function buildNomorApproval(tglAkhirForm, sppgFilter, sampleRow) {
    const tglAcuan = tglAkhirForm
      || (sampleRow ? getTanggalMaker(sampleRow) : '')
      || new Date().toISOString().slice(0, 10);
    const parts = parseDateParts(tglAcuan);
    const romawi = ROMAWI_BULAN[(parts.month - 1 + 12) % 12] || 'I';
    const kodeSppg = (sppgFilter && sppgFilter !== 'ALL')
      ? String(sppgFilter).trim()
      : String((sampleRow && sampleRow.idsppg) || 'SPPG').trim();

    return `APR-001/${parts.day}-${kodeSppg}/${romawi}/${parts.year}`;
  }

  async function fetchAman(tableName) {
    const { data, error } = await _supabase.from(tableName).select('*');
    if (error) {
      throw new Error(`Tabel/View "${tableName}": ${error.message}`);
    }
    return data || [];
  }

  async function fetchPejabatMaker(idsppg) {
    const rows = (await fetchAman('master_petugas')).filter(r => r.is_deleted !== true);
    const pool = (idsppg && idsppg !== 'ALL')
      ? rows.filter(r => String(r.idsppg || '').trim() === String(idsppg).trim())
      : rows;

    const picRow = pool.find(r => String(r.jabatan || '').toLowerCase().includes('pic'))
      || rows.find(r => String(r.jabatan || '').toLowerCase().includes('pic'))
      || { nama: '____________________', nik: '____________________', jabatan: 'PIC Yayasan' };

    const kepalaRow = pool.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'))
      || rows.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'))
      || { nama: '____________________', nik: '____________________', jabatan: 'Kepala SPPG' };

    return {
      pic: {
        nama: String(pick(picRow, ['nama', 'namapetugas', 'nama_petugas'], '____________________')),
        nik: String(pick(picRow, ['nik', 'nip', 'nip_nik'], '____________________')),
        jabatan: String(pick(picRow, ['jabatan'], 'PIC Yayasan'))
      },
      kepala: {
        nama: String(pick(kepalaRow, ['nama', 'namapetugas', 'nama_petugas'], '____________________')),
        nik: String(pick(kepalaRow, ['nik', 'nip', 'nip_nik'], '____________________')),
        jabatan: String(pick(kepalaRow, ['jabatan'], 'Kepala SPPG'))
      }
    };
  }

  function getMakerColumnsAndRows(rows) {
    const headers = [
      'No.',
      'Tanggal Maker',
      'tanggalbast',
      'Nomorbast',
      'Kegiatan',
      'Uraian',
      'Nama Suplier',
      'Nama Bank',
      'Nomor Rekening',
      'Nama Di rekening',
      'Jumlah',
      'Ket.'
    ];

    let totalJumlah = 0;
    const dataRows = rows.map((r, idx) => {
      const tglMaker = formatTanggalSlashID(getTanggalMaker(r));
      const rawTglBast = pick(r, ['tanggalbast', 'tanggal_bast', 'tgl_bast'], '');
      const tglBast = rawTglBast ? formatTanggalSlashID(rawTglBast) : '-';
      const noBast = String(pick(r, ['nomorbast', 'nomor_bast', 'no_bast'], '-'));
      const kegiatan = String(pick(r, ['jenisbarang', 'jenis_barang', 'kegiatan'], '-'));
      const uraian = String(pick(r, ['namamaker', 'nama_maker', 'uraian'], '-'));
      const namaSuplier = String(pick(r, ['nama_suplier', 'namasuplier', 'suplier'], '-'));
      const namaBank = String(pick(r, ['namabankk_suplier', 'namabank_suplier', 'nama_bank', 'bank'], '-'));
      const noRek = String(pick(r, ['nomorrekening_suplier', 'nomor_rekening_suplier', 'no_rekening', 'norekening'], '-'));
      const namaRek = String(pick(r, ['namadirekening_suplier', 'nama_di_rekening', 'nama_rekening'], '-'));
      const jumlahNum = numVal(pick(r, ['jumlah', 'nominal', 'total'], 0));
      totalJumlah += jumlahNum;

      return {
        no: idx + 1,
        tglMaker,
        tglBast,
        noBast,
        kegiatan,
        uraian,
        namaSuplier,
        namaBank,
        noRek,
        namaRek,
        jumlahNum,
        jumlahFmt: fmtRp(jumlahNum),
        ket: ''
      };
    });

    return { headers, dataRows, totalJumlah };
  }

  function buildTabelMakerHtml(rows) {
    const { headers, dataRows, totalJumlah } = getMakerColumnsAndRows(rows);

    const bodyHtml = dataRows.map(d => `
      <tr>
        <td style="border:1px solid #94a3b8;padding:5px 6px;text-align:center;color:#0f172a;">${d.no}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;white-space:nowrap;color:#0f172a;">${rptEscape(d.tglMaker)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;white-space:nowrap;color:#0f172a;">${rptEscape(d.tglBast)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.noBast)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.kegiatan)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.uraian)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.namaSuplier)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.namaBank)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.noRek)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">${rptEscape(d.namaRek)}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;text-align:right;font-weight:600;white-space:nowrap;color:#0f172a;">${d.jumlahFmt}</td>
        <td style="border:1px solid #94a3b8;padding:5px 6px;color:#0f172a;">&nbsp;</td>
      </tr>
    `).join('');

    return `
      <table style="width:100%;border-collapse:collapse;border:1px solid #94a3b8;color:#0f172a;font-size:8.5pt;margin-top:8px;margin-bottom:14px;">
        <thead>
          <tr style="background-color:#f1f5f9;font-weight:700;text-align:center;">
            ${headers.map(h => `<th style="border:1px solid #94a3b8;padding:6px 5px;color:#0f172a;">${rptEscape(h)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${bodyHtml}
          <tr style="background-color:#f8fafc;font-weight:700;">
            <td colspan="10" style="border:1px solid #94a3b8;padding:6px 6px;text-align:right;color:#0f172a;">TOTAL</td>
            <td style="border:1px solid #94a3b8;padding:6px 6px;text-align:right;white-space:nowrap;color:#0f172a;">${fmtRp(totalJumlah)}</td>
            <td style="border:1px solid #94a3b8;padding:6px 6px;color:#0f172a;">&nbsp;</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  function buildFooterMakerHtml(sppg, tglAkhirForm, pejabat) {
    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const tglAcuan = tglAkhirForm || new Date().toISOString().slice(0, 10);
    const tglText = formatTanggalIndoPanjang(tglAcuan);

    const pic = (pejabat && pejabat.pic) || { nama: '____________________', nik: '____________________' };
    const kepala = (pejabat && pejabat.kepala) || { nama: '____________________', nik: '____________________' };

    return `
      <div style="margin-top:14px;width:100%;color:#0f172a;font-size:9pt;line-height:1.4;">
        <div style="display:table;width:100%;table-layout:fixed;">
          <div style="display:table-cell;width:55%;"></div>
          <div style="display:table-cell;width:45%;text-align:center;vertical-align:top;">
            <div>${rptEscape(kab)}, ${rptEscape(tglText)}</div>
            <div style="font-weight:600;margin-top:2px;">Mitra/ PIC yayasan</div>
            <div style="height:48px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${rptEscape(pic.nama)}</div>
            <div>NIP/NIK. ${rptEscape(pic.nik)}</div>
          </div>
        </div>

        <div style="margin-top:16px;display:table;width:100%;table-layout:fixed;">
          <div style="display:table-cell;width:55%;"></div>
          <div style="display:table-cell;width:45%;text-align:center;vertical-align:top;">
            <div style="font-weight:600;text-align:left;padding-left:24px;">Telah diperiksa dan di Aprove.</div>
            <div style="text-align:left;padding-left:24px;margin-top:2px;">Tanggal :</div>
            <div style="font-weight:600;margin-top:4px;">Kepala SPPG</div>
            <div style="height:48px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${rptEscape(kepala.nama)}</div>
            <div>NIP/NIK. ${rptEscape(kepala.nik)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function gambarKopSppgMakerLandscape(doc, sppg, marginX, startY) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const centerX = pageWidth / 2;
    let y = startY;

    const namaSppg = String((sppg && sppg.namasppg) || 'DAPUR SEHAT AKBAR SENTOSA').toUpperCase();
    const alamat = (sppg && sppg.alamat) || '-';
    const rt = (sppg && sppg.rt) || '-';
    const rw = (sppg && sppg.rw) || '-';
    const desa = (sppg && sppg.desa) || '-';
    const kec = (sppg && sppg.kecamatan) || '-';
    const kab = (sppg && sppg.kabupaten) || '-';
    const prop = (sppg && sppg.propinsi) || '-';
    const email = (sppg && sppg.email) || '-';
    const notelp = (sppg && sppg.notelp) || '-';

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)', centerX, y, { align: 'center' });
    y += 4.8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(namaSppg, centerX, y, { align: 'center' });
    y += 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Alamat : ${alamat} RT ${rt} RW ${rw} Desa ${desa}`, centerX, y, { align: 'center' });
    y += 3.8;
    doc.text(`Kecamatan ${kec} Kabupaten ${kab}`, centerX, y, { align: 'center' });
    y += 3.8;
    doc.text(String(prop), centerX, y, { align: 'center' });
    y += 3.8;
    doc.text(`Email : ${email} | Telp : ${notelp}`, centerX, y, { align: 'center' });
    y += 2.8;

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 1.1;
    doc.setLineWidth(0.2);
    doc.line(marginX, y, pageWidth - marginX, y);

    return y + 5.5;
  }

  function exportMakerToPdfLandscape({ sppg, rows, pejabat, tglAkhir, noApproval, filePrefix }) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('Library jsPDF belum termuat.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 12;
    const usableW = pageWidth - (marginX * 2);
    const bottomLimit = pageHeight - 12;

    let y = gambarKopSppgMakerLandscape(doc, sppg, marginX, 12);

    const judul = 'PENGAJUAN APROVAL';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(judul, pageWidth / 2, y, { align: 'center' });
    const titleW = doc.getTextWidth(judul);
    doc.setLineWidth(0.35);
    doc.line((pageWidth - titleW) / 2, y + 1, (pageWidth + titleW) / 2, y + 1);
    y += 4.8;

    const nomorFix = noApproval || buildNomorApproval(tglAkhir, 'ALL', (rows && rows[0]) || null);
    doc.setFontSize(9.5);
    doc.text(`No. ${nomorFix}`, pageWidth / 2, y, { align: 'center' });
    y += 6;

    const pic = (pejabat && pejabat.pic) || { nama: '____________________', nik: '____________________', jabatan: 'PIC Yayasan' };
    const kepala = (pejabat && pejabat.kepala) || { nama: '____________________', nik: '____________________', jabatan: 'Kepala SPPG' };

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('yang bertanda tangan dibawah ini :', marginX, y);
    y += 4.2;

    [
      ['Nama', pic.nama, true],
      ['NIP/NIK', pic.nik, false],
      ['Jabatan', pic.jabatan, false]
    ].forEach(([lbl, val, boldVal]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(lbl, marginX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(':', marginX + 22, y);
      doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
      doc.text(String(val || '-'), marginX + 25, y);
      y += 4;
    });
    y += 1;

    doc.setFont('helvetica', 'normal');
    doc.text('Mengajukan aproval atas maker yang telah dibuat, dengan rincian sebagai berikut :', marginX, y);
    y += 3;

    const { headers, dataRows, totalJumlah } = getMakerColumnsAndRows(rows || []);
    const body = dataRows.map(d => [
      String(d.no),
      d.tglMaker,
      d.tglBast,
      d.noBast,
      d.kegiatan,
      d.uraian,
      d.namaSuplier,
      d.namaBank,
      d.noRek,
      d.namaRek,
      d.jumlahFmt,
      ''
    ]);

    body.push([
      { content: 'TOTAL', colSpan: 10, styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] } },
      { content: fmtRp(totalJumlah), styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] } },
      { content: '', styles: { fillColor: [248, 250, 252] } }
    ]);

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX, top: 12, bottom: 12 },
      tableWidth: usableW,
      head: [headers],
      body,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7,
        textColor: [15, 23, 42],
        lineColor: [148, 163, 184],
        lineWidth: 0.25,
        cellPadding: { top: 1.8, right: 1.3, bottom: 1.8, left: 1.3 },
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle'
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 18, halign: 'center' },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 38, halign: 'left' },
        4: { cellWidth: 19, halign: 'left' },
        5: { cellWidth: 52, halign: 'left' },
        6: { cellWidth: 29, halign: 'left' },
        7: { cellWidth: 17, halign: 'left' },
        8: { cellWidth: 26, halign: 'left' },
        9: { cellWidth: 22, halign: 'left' },
        10: { cellWidth: 24, halign: 'right' },
        11: { cellWidth: 13, halign: 'center' }
      }
    });

    let signY = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y) + 6;
    if (signY + 56 > bottomLimit) {
      doc.addPage();
      signY = 18;
    }

    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const tglText = formatTanggalIndoPanjang(tglAkhir || new Date().toISOString().slice(0, 10));
    const signCenterX = marginX + (usableW * 0.72);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`${kab}, ${tglText}`, signCenterX, signY, { align: 'center' });
    signY += 4.2;

    doc.setFont('helvetica', 'bold');
    doc.text('Mitra/ PIC yayasan', signCenterX, signY, { align: 'center' });
    signY += 16;

    const namaPic = String(pic.nama || '____________________');
    doc.text(namaPic, signCenterX, signY, { align: 'center' });
    const wPic = doc.getTextWidth(namaPic);
    doc.setLineWidth(0.25);
    doc.line(signCenterX - (wPic / 2), signY + 0.7, signCenterX + (wPic / 2), signY + 0.7);
    signY += 4;

    doc.setFont('helvetica', 'normal');
    doc.text(`NIP/NIK. ${pic.nik}`, signCenterX, signY, { align: 'center' });
    signY += 7;

    doc.setFont('helvetica', 'bold');
    doc.text('Telah diperiksa dan di Aprove.', signCenterX - 28, signY, { align: 'left' });
    signY += 4;

    doc.setFont('helvetica', 'normal');
    doc.text('Tanggal :', signCenterX - 28, signY, { align: 'left' });
    signY += 4.4;

    doc.setFont('helvetica', 'bold');
    doc.text('Kepala SPPG', signCenterX, signY, { align: 'center' });
    signY += 16;

    const namaKep = String(kepala.nama || '____________________');
    doc.text(namaKep, signCenterX, signY, { align: 'center' });
    const wKep = doc.getTextWidth(namaKep);
    doc.line(signCenterX - (wKep / 2), signY + 0.7, signCenterX + (wKep / 2), signY + 0.7);
    signY += 4;

    doc.setFont('helvetica', 'normal');
    doc.text(`NIP/NIK. ${kepala.nik}`, signCenterX, signY, { align: 'center' });

    doc.save(`${filePrefix || 'pengajuan_approval_maker'}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  function exportMakerExcelTabelSaja({ rows, filePrefix }) {
    if (typeof XLSX === 'undefined') {
      alert('Library SheetJS belum termuat.');
      return;
    }

    const { headers, dataRows, totalJumlah } = getMakerColumnsAndRows(rows || []);
    const aoa = [
      headers,
      ...dataRows.map(d => [
        d.no,
        d.tglMaker,
        d.tglBast,
        d.noBast,
        d.kegiatan,
        d.uraian,
        d.namaSuplier,
        d.namaBank,
        d.noRek,
        d.namaRek,
        d.jumlahNum,
        ''
      ]),
      ['', '', '', '', '', '', '', '', '', 'TOTAL', totalJumlah, '']
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Data Maker');
    XLSX.writeFile(wb, `${filePrefix || 'pengajuan_approval_maker'}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  window.REPORT_REGISTRY.data_maker = {
    key: 'data_maker',
    label: 'Data Maker',
    judulBody: 'PENGAJUAN APROVAL',
    filePrefix: 'pengajuan_approval_maker',
    exportMakerPdfLandscape,
    exportExcel: exportMakerExcelTabelSaja,

    async buildBody({ profil, tglAwal, tglAkhir, sppgFilter }) {
      const [rawRows, pejabat] = await Promise.all([
        fetchAman('maker'),
        fetchPejabatMaker(sppgFilter)
      ]);

      let rows = (rawRows || []).filter(r => r.is_deleted !== true);

      rows = rows.filter(r => {
        const st = String(pick(r, ['statusmaker', 'status_maker', 'status'], '')).trim().toLowerCase();
        return st === 'sudah maker';
      });

      if (typeof filterListSppg === 'function') {
        rows = filterListSppg(profil, rows);
      }

      if (sppgFilter && sppgFilter !== 'ALL') {
        rows = rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim());
      }

      rows = rows.filter(r => {
        const tgl = getTanggalMaker(r);
        if (tgl && tglAwal && tgl < tglAwal) return false;
        if (tgl && tglAkhir && tgl > tglAkhir) return false;
        return true;
      });

      rows.sort((a, b) => {
        const tglA = getTanggalMaker(a);
        const tglB = getTanggalMaker(b);
        if (tglA !== tglB) return tglA.localeCompare(tglB);
        return String(pick(a, ['idmaker', 'id'], '')).localeCompare(String(pick(b, ['idmaker', 'id'], '')), 'id', { numeric: true });
      });

      const noApproval = buildNomorApproval(tglAkhir, sppgFilter, rows[0] || null);
      const pic = pejabat.pic;

      const headerPengajuanHtml = `
        <div style="margin-top:10px;text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:11.5pt;">
          PENGAJUAN APROVAL
        </div>
        <div style="text-align:center;font-weight:600;color:#0f172a;font-size:9.5pt;margin-top:2px;margin-bottom:12px;">
          No. ${rptEscape(noApproval)}
        </div>

        <div style="color:#0f172a;font-size:9.5pt;line-height:1.45;margin-bottom:8px;">
          <div style="margin-bottom:6px;">yang bertanda tangan dibawah ini :</div>
          <table style="border-collapse:collapse;margin-bottom:8px;font-size:9.5pt;">
            <tbody>
              <tr>
                <td style="padding:1px 8px 1px 0;font-weight:600;width:90px;">Nama</td>
                <td style="padding:1px 6px 1px 0;">:</td>
                <td style="padding:1px 0;font-weight:600;">${rptEscape(pic.nama)}</td>
              </tr>
              <tr>
                <td style="padding:1px 8px 1px 0;font-weight:600;">NIP/NIK</td>
                <td style="padding:1px 6px 1px 0;">:</td>
                <td style="padding:1px 0;">${rptEscape(pic.nik)}</td>
              </tr>
              <tr>
                <td style="padding:1px 8px 1px 0;font-weight:600;">Jabatan</td>
                <td style="padding:1px 6px 1px 0;">:</td>
                <td style="padding:1px 0;">${rptEscape(pic.jabatan)}</td>
              </tr>
            </tbody>
          </table>
          <div>Mengajukan aproval atas maker yang telah dibuat, dengan rincian sebagai berikut :</div>
        </div>
      `;

      const excelPayload = { rows, pejabat, tglAkhir, noApproval, filePrefix: 'pengajuan_approval_maker' };

      if (!rows.length) {
        return {
          count: 0,
          excelPayload,
          attachFooter: (sppg) => buildFooterMakerHtml(sppg, tglAkhir, pejabat),
          html: `
            ${headerPengajuanHtml}
            <div style="border:1px solid #94a3b8;padding:16px 12px;text-align:center;color:#64748b;font-size:9.5pt;">
              Tidak ada data Maker berstatus "Sudah Maker" pada filter yang dipilih.
            </div>
          `
        };
      }

      return {
        count: rows.length,
        excelPayload,
        attachFooter: (sppg) => buildFooterMakerHtml(sppg, tglAkhir, pejabat),
        html: headerPengajuanHtml + buildTabelMakerHtml(rows)
      };
    }
  };
})();