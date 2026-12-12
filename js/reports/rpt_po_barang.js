// js/reports/rpt_po_barang.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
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

  function fmtQty(v) {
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

  function normPart(v) {
    return String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function getTglPo(row) {
    const raw = pick(row, ['tanggalpo', 'tanggal_po', 'tanggal', 'tgl', 'created_at'], '');
    return String(raw || '').slice(0, 10);
  }

  function getTglRab(row) {
    const raw = pick(row, ['tanggal_rab', 'tanggalrab', 'tanggal', 'tgl_rab'], '');
    return String(raw || '').slice(0, 10);
  }

  function getGroupKeyPo(row, fallbackIdx = 0) {
    const tglRab = normPart(getTglRab(row)) || 'tanpa_tgl_rab';
    const idSup = normPart(pick(row, ['idsuplier', 'id_suplier', 'namasuplier', 'nama_suplier'], '')) || 'tanpa_suplier';
    const jns = normPart(pick(row, ['jenisbarang', 'jenis_barang'], '')) || 'tanpa_jenis';
    const noPo = normPart(pick(row, ['nomorpo', 'nomor_po', 'no_po'], '')) || `po_${fallbackIdx}`;
    return `${tglRab}||${idSup}||${jns}||${noPo}`;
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

  function joinBagian(a, b) {
    const x = String(a || '').trim();
    const y = String(b || '').trim();
    const validX = x && x !== '-' ? x : '';
    const validY = y && y !== '-' ? y : '';
    if (validX && validY) return `${validX}, ${validY}`;
    return validX || validY || '-';
  }

  async function fetchAman(tableName) {
    const { data, error } = await _supabase.from(tableName).select('*');
    if (error) {
      throw new Error(`Tabel/View "${tableName}": ${error.message}`);
    }
    return data || [];
  }

  async function fetchPejabatPo(idsppg) {
    const rows = (await fetchAman('master_petugas')).filter(r => r.is_deleted !== true);
    const pool = (idsppg && idsppg !== 'ALL')
      ? rows.filter(r => String(r.idsppg || '').trim() === String(idsppg).trim())
      : rows;

    const cari = (matcher) => {
      return pool.find(r => matcher(String(r.jabatan || '').toLowerCase()))
        || rows.find(r => matcher(String(r.jabatan || '').toLowerCase()))
        || { nama: '____________________', nik: '____________________' };
    };

    const kepalaSppg = cari(j => j.includes('kepala'));
    const picYayasan = cari(j => j.includes('pic'));

    return { kepalaSppg, picYayasan };
  }

  function extractInfoPo(sampleRow) {
    const tanggalPo = formatTanggalSlashID(getTglPo(sampleRow) || '-');
    const tanggalRab = formatTanggalSlashID(getTglRab(sampleRow) || '-');
    const nomorPo = String(pick(sampleRow, ['nomorpo', 'nomor_po', 'no_po'], '-'));
    const jenisBarang = String(pick(sampleRow, ['jenisbarang', 'jenis_barang'], '-'));

    const namaSuplier = String(pick(sampleRow, ['namasuplier', 'nama_suplier', 'suplier'], '-'));
    const alamatSuplier = String(pick(sampleRow, ['alamat_suplier', 'alamatsuplier', 'alamat'], '-'));
    const rtRw = joinBagian(
      pick(sampleRow, ['rt_suplier', 'rtsuplier'], ''),
      pick(sampleRow, ['rwsuplier', 'rw_suplier'], '')
    );
    const desaKec = joinBagian(
      pick(sampleRow, ['desa_suplier', 'desasuplier'], ''),
      pick(sampleRow, ['kecamatan_suplier', 'kecamatansuplier'], '')
    );
    const kabProp = joinBagian(
      pick(sampleRow, ['kabupaten_suplier', 'kabupatensuplier'], ''),
      pick(sampleRow, ['propinsi_suplier', 'provinsi_suplier', 'propinsisuplier'], '')
    );
    const notelpSuplier = String(pick(sampleRow, ['notelp_suplier', 'notelpsuplier', 'no_telp_suplier', 'notelp'], '-'));

    return {
      tanggalPo,
      tanggalRab,
      nomorPo,
      jenisBarang,
      namaSuplier,
      alamatSuplier,
      rtRw,
      desaKec,
      kabProp,
      notelpSuplier
    };
  }

  function buildInfoKiriPo(sampleRow) {
    const info = extractInfoPo(sampleRow);
    return `
      <div style="margin-top:10px;margin-bottom:12px;text-align:left;color:#0f172a;font-size:9.5pt;line-height:1.45;">
        <table style="border-collapse:collapse;margin-bottom:8px;">
          <tbody>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;color:#0f172a;">Tanggal PO</td>
              <td style="padding:1px 6px 1px 0;color:#0f172a;">:</td>
              <td style="padding:1px 0;font-weight:600;color:#0f172a;">${rptEscape(info.tanggalPo)}</td>
            </tr>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;color:#0f172a;">Tanggal RAB</td>
              <td style="padding:1px 6px 1px 0;color:#0f172a;">:</td>
              <td style="padding:1px 0;font-weight:600;color:#0f172a;">${rptEscape(info.tanggalRab)}</td>
            </tr>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;color:#0f172a;">Nomor PO</td>
              <td style="padding:1px 6px 1px 0;color:#0f172a;">:</td>
              <td style="padding:1px 0;font-weight:700;color:#1d4ed8;">${rptEscape(info.nomorPo)}</td>
            </tr>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;color:#0f172a;">Jenis Barang</td>
              <td style="padding:1px 6px 1px 0;color:#0f172a;">:</td>
              <td style="padding:1px 0;font-weight:600;color:#0f172a;">${rptEscape(info.jenisBarang)}</td>
            </tr>
          </tbody>
        </table>

        <div style="font-weight:700;margin-bottom:2px;color:#0f172a;">Kepada :</div>
        <div style="font-weight:700;color:#0f172a;">${rptEscape(info.namaSuplier)}</div>
        <div style="color:#0f172a;">${rptEscape(info.alamatSuplier)}</div>
        <div style="color:#0f172a;">${rptEscape(info.rtRw)}</div>
        <div style="color:#0f172a;">${rptEscape(info.desaKec)}</div>
        <div style="color:#0f172a;">${rptEscape(info.kabProp)}</div>
        <div style="color:#0f172a;">Telp: ${rptEscape(info.notelpSuplier)}</div>
      </div>
    `;
  }

  function buildTabelPo(items) {
    let grandTotal = 0;

    const rowsHtml = items.map((r, idx) => {
      const namaBarang = pick(r, ['namabarang', 'nama_barang'], '-');
      const satuan = pick(r, ['satuan'], '-');
      const qtyPo = numVal(pick(r, ['quantity_po', 'quantitypo', 'qty_po', 'quantity'], 0));
      const hargaSatuanPo = numVal(pick(r, ['hargasatuan_po', 'hargasatuanpo', 'harga_satuan_po', 'hargasatuan'], 0));
      const rawJumlahPo = pick(r, ['jumlah_po', 'jumlahpo', 'jumlah'], null);
      const jumlahPo = rawJumlahPo !== null ? numVal(rawJumlahPo) : (qtyPo * hargaSatuanPo);

      grandTotal += jumlahPo;

      return `
        <tr>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;color:#0f172a;">${idx + 1}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:left;font-weight:500;color:#0f172a;">${rptEscape(namaBarang)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;color:#0f172a;">${rptEscape(satuan)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;color:#0f172a;">${fmtQty(qtyPo)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;color:#0f172a;">${fmtRp(hargaSatuanPo)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;font-weight:600;color:#0f172a;">${fmtRp(jumlahPo)}</td>
        </tr>
      `;
    }).join('');

    return `
      <table style="width:100%;border-collapse:collapse;border:1px solid #94a3b8;color:#0f172a;font-size:9.5pt;">
        <thead>
          <tr style="background-color:#f1f5f9;font-weight:700;text-align:center;">
            <th style="border:1px solid #94a3b8;padding:7px 8px;width:44px;color:#0f172a;">No</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Nama Barang</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Satuan</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Quantity PO</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Harga Satuan PO</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Jumlah PO</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr style="background-color:#f8fafc;font-weight:700;">
            <td colspan="5" style="border:1px solid #94a3b8;padding:7px 8px;text-align:right;color:#0f172a;">TOTAL PO</td>
            <td style="border:1px solid #94a3b8;padding:7px 8px;text-align:right;color:#0f172a;">${fmtRp(grandTotal)}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  function buildFooterPoHtml(sppg, tglAkhirForm, pejabat) {
    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const tglText = formatTanggalIndoPanjang(tglAkhirForm);

    const kepala = (pejabat && pejabat.kepalaSppg) || { nama: '____________________', nik: '____________________' };
    const pic = (pejabat && pejabat.picYayasan) || { nama: '____________________', nik: '____________________' };

    return `
      <div class="rpt-po-footer-block" style="margin-top:22px;width:100%;display:table;table-layout:fixed;color:#0f172a;font-size:9.5pt;">
        <div style="display:table-cell;width:50%;vertical-align:top;padding:0 12px;text-align:center;">
          <div style="min-height:18px;line-height:1.35;">&nbsp;</div>
          <div style="line-height:1.35;">Mengetahui/ Menyetujui</div>
          <div style="line-height:1.35;">Kepala</div>
          <div style="height:52px;"></div>
          <div style="font-weight:700;text-decoration:underline;line-height:1.35;">${rptEscape(kepala.nama || '____________________')}</div>
          <div style="line-height:1.35;">NIP/NIK. ${rptEscape(kepala.nik || '____________________')}</div>
        </div>

        <div style="display:table-cell;width:50%;vertical-align:top;padding:0 12px;text-align:center;">
          <div style="min-height:18px;line-height:1.35;">${rptEscape(kab)}, ${rptEscape(tglText)}</div>
          <div style="line-height:1.35;">Pemesan</div>
          <div style="line-height:1.35;">Mitra/ PIC Yayasan</div>
          <div style="height:52px;"></div>
          <div style="font-weight:700;text-decoration:underline;line-height:1.35;">${rptEscape(pic.nama || '____________________')}</div>
          <div style="line-height:1.35;">NIP/NIK. ${rptEscape(pic.nik || '____________________')}</div>
        </div>
      </div>
    `;
  }

  function gambarKopSppgPortrait(doc, sppg, marginX, startY) {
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
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(namaSppg, centerX, y, { align: 'center' });
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Alamat : ${alamat} RT ${rt} RW ${rw} Desa ${desa}`, centerX, y, { align: 'center' });
    y += 4;
    doc.text(`Kecamatan ${kec} Kabupaten ${kab}`, centerX, y, { align: 'center' });
    y += 4;
    doc.text(String(prop), centerX, y, { align: 'center' });
    y += 4;
    doc.text(`Email : ${email} | Telp : ${notelp}`, centerX, y, { align: 'center' });
    y += 3;

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 1.1;
    doc.setLineWidth(0.2);
    doc.line(marginX, y, pageWidth - marginX, y);

    return y + 6;
  }

  function exportPoBarangToPdfPortrait({ sppg, groups, tglAkhir, pejabat, filePrefix }) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('Library jsPDF belum termuat.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();   // 210 mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm
    const marginX = 12;
    const usableW = pageWidth - (marginX * 2);            // 186 mm
    const bottomLimit = pageHeight - 14;

    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const kepala = (pejabat && pejabat.kepalaSppg) || { nama: '____________________', nik: '____________________' };
    const pic = (pejabat && pejabat.picYayasan) || { nama: '____________________', nik: '____________________' };

    if (!groups || !groups.length) {
      let y = gambarKopSppgPortrait(doc, sppg, marginX, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('PURCHASE ORDER (PO) BARANG', pageWidth / 2, y, { align: 'center' });
      y += 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Tidak ada data PO Barang pada filter yang dipilih.', pageWidth / 2, y, { align: 'center' });
      doc.save(`${filePrefix || 'po_barang_sppg'}_${new Date().toISOString().slice(0, 10)}.pdf`);
      return;
    }

    groups.forEach((group, gIdx) => {
      if (gIdx > 0) {
        doc.addPage();
      }

      // 1. KOP SURAT DI AWAL HALAMAN
      let y = gambarKopSppgPortrait(doc, sppg, marginX, 14);

      // 2. JUDUL DOKUMEN
      const judul = 'PURCHASE ORDER (PO) BARANG';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(judul, pageWidth / 2, y, { align: 'center' });
      const titleW = doc.getTextWidth(judul);
      doc.setLineWidth(0.35);
      doc.line((pageWidth - titleW) / 2, y + 1, (pageWidth + titleW) / 2, y + 1);
      y += 7;

      // 3. INFO TANGGAL PO, TANGGAL RAB, NOMOR PO, JENIS BARANG & KEPADA SUPLIER
      const info = extractInfoPo(group.sample);
      const labelX = marginX;
      const colonX = marginX + 26;
      const valX = marginX + 29;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Tanggal PO', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(':', colonX, y);
      doc.setFont('helvetica', 'bold');
      doc.text(info.tanggalPo, valX, y);
      y += 4.5;

      doc.setFont('helvetica', 'bold');
      doc.text('Tanggal RAB', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(':', colonX, y);
      doc.setFont('helvetica', 'bold');
      doc.text(info.tanggalRab, valX, y);
      y += 4.5;

      doc.setFont('helvetica', 'bold');
      doc.text('Nomor PO', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(':', colonX, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(29, 78, 216);
      doc.text(info.nomorPo, valX, y);
      doc.setTextColor(15, 23, 42);
      y += 4.5;

      doc.setFont('helvetica', 'bold');
      doc.text('Jenis Barang', labelX, y);
      doc.setFont('helvetica', 'normal');
      doc.text(':', colonX, y);
      doc.setFont('helvetica', 'bold');
      doc.text(info.jenisBarang, valX, y);
      y += 6.5;

      doc.setFont('helvetica', 'bold');
      doc.text('Kepada :', labelX, y);
      y += 4.2;
      doc.text(info.namaSuplier, labelX, y);
      y += 4.2;

      doc.setFont('helvetica', 'normal');
      const alamatLines = [
        info.alamatSuplier,
        info.rtRw,
        info.desaKec,
        info.kabProp,
        `Telp: ${info.notelpSuplier}`
      ];
      alamatLines.forEach(line => {
        const wrapped = doc.splitTextToSize(String(line || '-'), usableW);
        doc.text(wrapped, labelX, y);
        y += wrapped.length * 4;
      });

      y += 2.5;

      // 4. TABEL BARANG PO (LEBAR TOTAL = 186mm, PAS MARGIN KIRI-KANAN)
      let grandTotal = 0;
      const bodyRows = group.items.map((r, idx) => {
        const namaBarang = String(pick(r, ['namabarang', 'nama_barang'], '-'));
        const satuan = String(pick(r, ['satuan'], '-'));
        const qtyPo = numVal(pick(r, ['quantity_po', 'quantitypo', 'qty_po', 'quantity'], 0));
        const hargaSatuanPo = numVal(pick(r, ['hargasatuan_po', 'hargasatuanpo', 'harga_satuan_po', 'hargasatuan'], 0));
        const rawJumlahPo = pick(r, ['jumlah_po', 'jumlahpo', 'jumlah'], null);
        const jumlahPo = rawJumlahPo !== null ? numVal(rawJumlahPo) : (qtyPo * hargaSatuanPo);
        grandTotal += jumlahPo;

        return [
          String(idx + 1),
          namaBarang,
          satuan,
          fmtQty(qtyPo),
          fmtRp(hargaSatuanPo),
          fmtRp(jumlahPo)
        ];
      });

      bodyRows.push([
        {
          content: 'TOTAL PO',
          colSpan: 5,
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] }
        },
        {
          content: fmtRp(grandTotal),
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] }
        }
      ]);

      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX, top: 14, bottom: 14 },
        tableWidth: usableW,
        head: [[
          'No',
          'Nama Barang',
          'Satuan',
          'Quantity PO',
          'Harga Satuan PO',
          'Jumlah PO'
        ]],
        body: bodyRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          textColor: [15, 23, 42],
          lineColor: [148, 163, 184],
          lineWidth: 0.25,
          cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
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
          0: { cellWidth: 11, halign: 'center' },
          1: { cellWidth: 65, halign: 'left' },
          2: { cellWidth: 20, halign: 'center' },
          3: { cellWidth: 24, halign: 'right' },
          4: { cellWidth: 32, halign: 'right' },
          5: { cellWidth: 34, halign: 'right', fontStyle: 'bold' }
        }
      });

      // 5. TANDA TANGAN KIRI & KANAN (PINDAH HALAMAN BARU JIKA SISA RUANG < 42mm)
      let signY = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y) + 10;
      if (signY + 38 > bottomLimit) {
        doc.addPage();
        signY = 20;
      }

      const leftCenterX = marginX + (usableW * 0.25);
      const rightCenterX = marginX + (usableW * 0.75);
      const tglAcuan = tglAkhir || getTglPo(group.sample);
      const tglText = formatTanggalIndoPanjang(tglAcuan);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);

      // Baris 1: Kota, Tanggal (kanan)
      doc.text(`${kab}, ${tglText}`, rightCenterX, signY, { align: 'center' });
      signY += 4.5;

      // Baris 2: Jabatan atas
      doc.text('Mengetahui/ Menyetujui', leftCenterX, signY, { align: 'center' });
      doc.text('Pemesan', rightCenterX, signY, { align: 'center' });
      signY += 4.5;

      // Baris 3: Jabatan bawah
      doc.text('Kepala', leftCenterX, signY, { align: 'center' });
      doc.text('Mitra/ PIC Yayasan', rightCenterX, signY, { align: 'center' });
      signY += 20;

      // Baris 4: Nama pejabat + garis bawah
      const namaKepala = String(kepala.nama || '____________________');
      const namaPic = String(pic.nama || '____________________');

      doc.setFont('helvetica', 'bold');
      doc.text(namaKepala, leftCenterX, signY, { align: 'center' });
      const wKepala = doc.getTextWidth(namaKepala);
      doc.setLineWidth(0.3);
      doc.line(leftCenterX - (wKepala / 2), signY + 0.8, leftCenterX + (wKepala / 2), signY + 0.8);

      doc.text(namaPic, rightCenterX, signY, { align: 'center' });
      const wPic = doc.getTextWidth(namaPic);
      doc.line(rightCenterX - (wPic / 2), signY + 0.8, rightCenterX + (wPic / 2), signY + 0.8);
      signY += 4.5;

      // Baris 5: NIP/NIK
      doc.setFont('helvetica', 'normal');
      doc.text(`NIP/NIK. ${kepala.nik || '____________________'}`, leftCenterX, signY, { align: 'center' });
      doc.text(`NIP/NIK. ${pic.nik || '____________________'}`, rightCenterX, signY, { align: 'center' });
    });

    doc.save(`${filePrefix || 'po_barang_sppg'}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  window.REPORT_REGISTRY.po_barang = {
    key: 'po_barang',
    label: 'Purchase Order (PO) Barang',
    judulBody: 'PURCHASE ORDER (PO) BARANG',
    filePrefix: 'po_barang_sppg',
    exportPoPdfPortrait: exportPoBarangToPdfPortrait,

    async buildBody({ profil, tglAwal, tglAkhir, sppgFilter }) {
      const [rawRows, pejabat] = await Promise.all([
        fetchAman('view_cetak_po_dan_bast'),
        fetchPejabatPo(sppgFilter)
      ]);

      let rows = (rawRows || []).filter(r => r.is_deleted !== true);

      if (typeof filterListSppg === 'function') {
        rows = filterListSppg(profil, rows);
      }

      if (sppgFilter && sppgFilter !== 'ALL') {
        rows = rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim());
      }

      rows = rows.filter(r => {
        const tgl = getTglPo(r);
        if (tgl && tglAwal && tgl < tglAwal) return false;
        if (tgl && tglAkhir && tgl > tglAkhir) return false;
        return true;
      });

      rows.sort((a, b) => {
        const tglA = getTglPo(a);
        const tglB = getTglPo(b);
        if (tglA !== tglB) return tglA.localeCompare(tglB);
        const rabA = getTglRab(a);
        const rabB = getTglRab(b);
        if (rabA !== rabB) return rabA.localeCompare(rabB);
        const supA = normPart(pick(a, ['idsuplier', 'id_suplier', 'namasuplier', 'nama_suplier'], ''));
        const supB = normPart(pick(b, ['idsuplier', 'id_suplier', 'namasuplier', 'nama_suplier'], ''));
        if (supA !== supB) return supA.localeCompare(supB, 'id', { numeric: true, sensitivity: 'base' });
        const jnsA = normPart(pick(a, ['jenisbarang', 'jenis_barang'], ''));
        const jnsB = normPart(pick(b, ['jenisbarang', 'jenis_barang'], ''));
        if (jnsA !== jnsB) return jnsA.localeCompare(jnsB, 'id', { numeric: true, sensitivity: 'base' });
        const poA = String(pick(a, ['nomorpo', 'nomor_po', 'no_po'], ''));
        const poB = String(pick(b, ['nomorpo', 'nomor_po', 'no_po'], ''));
        return poA.localeCompare(poB, 'id', { numeric: true, sensitivity: 'base' });
      });

      if (!rows.length) {
        return {
          count: 0,
          excelPayload: { groups: [], pejabat, tglAkhir },
          attachFooter: (sppg) => buildFooterPoHtml(sppg, tglAkhir, pejabat),
          html: `
            <div style="height:14px;"></div>
            <div style="text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:12pt;">
              PURCHASE ORDER (PO) BARANG
            </div>
            <div style="height:14px;"></div>
            <div style="border:1px solid #94a3b8;padding:18px 12px;text-align:center;color:#64748b;font-size:10pt;">
              Tidak ada data PO Barang pada filter yang dipilih.
            </div>
          `
        };
      }

      const groupedMap = new Map();
      rows.forEach((r, idx) => {
        const keyPo = getGroupKeyPo(r, idx);
        if (!groupedMap.has(keyPo)) {
          groupedMap.set(keyPo, { sample: r, items: [] });
        }
        groupedMap.get(keyPo).items.push(r);
      });

      const groups = Array.from(groupedMap.values());

      return {
        count: groups.length,
        excelPayload: { groups, pejabat, tglAkhir },
        attachFooter: (sppg) => groups.map((group, gIdx) => {
          const tglAcuan = tglAkhir || getTglPo(group.sample);
          const pemisahAtas = gIdx > 0
            ? `
              <div style="height:28px;"></div>
              <hr style="border:none;border-top:2px dashed #cbd5e1;margin:0 0 22px 0;" />
              ${typeof buildHtmlHeadReport === 'function' ? buildHtmlHeadReport(sppg) : ''}
              <div style="height:12px;"></div>
              <div style="text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:12pt;">
                PURCHASE ORDER (PO) BARANG
              </div>
            `
            : '';

          return `
            <div class="rpt-po-page-group">
              ${pemisahAtas}
              ${buildInfoKiriPo(group.sample)}
              ${buildTabelPo(group.items)}
              ${buildFooterPoHtml(sppg, tglAcuan, pejabat)}
            </div>
          `;
        }).join(''),
        html: `
          <div style="height:12px;"></div>
          <div style="text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:12pt;">
            PURCHASE ORDER (PO) BARANG
          </div>
        `
      };
    }
  };
})();
