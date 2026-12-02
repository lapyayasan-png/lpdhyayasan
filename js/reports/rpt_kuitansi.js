// js/reports/rpt_kuitansi.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
  const BULAN_INDO = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  function escapeHtmlLocal(str) {
    if (typeof rptEscape === 'function') return rptEscape(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function numVal(v) {
    return Number(v || 0) || 0;
  }

  function fmtRupiah(v) {
    const n = numVal(v);
    const hasDec = Math.abs(n % 1) > 0.000001;
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: hasDec ? 2 : 0,
      maximumFractionDigits: hasDec ? 2 : 0
    }).format(n);
  }

  function pick(row, keys, fallback = '') {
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

  function formatTanggalIndo(rawDate) {
    if (!rawDate) return '-';
    if (typeof formatTanggalBulanHuruf === 'function') {
      const hasil = formatTanggalBulanHuruf(rawDate);
      if (hasil && hasil !== '-') return hasil;
    }
    const str = String(rawDate).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const tgl = Number(isoMatch[3]);
      const blnIdx = Number(isoMatch[2]) - 1;
      const thn = isoMatch[1];
      if (blnIdx >= 0 && blnIdx < 12) return `${tgl} ${BULAN_INDO[blnIdx]} ${thn}`;
    }
    return str;
  }

  function terbilangIndonesia(nilai) {
    const satuan = [
      '', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima',
      'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'
    ];

    function konversi(n) {
      n = Math.floor(Math.abs(n));
      if (n < 12) return satuan[n];
      if (n < 20) return konversi(n - 10) + ' Belas';
      if (n < 100) {
        return konversi(Math.floor(n / 10)) + ' Puluh' + (n % 10 ? ' ' + konversi(n % 10) : '');
      }
      if (n < 200) {
        return 'Seratus' + (n - 100 ? ' ' + konversi(n - 100) : '');
      }
      if (n < 1000) {
        return konversi(Math.floor(n / 100)) + ' Ratus' + (n % 100 ? ' ' + konversi(n % 100) : '');
      }
      if (n < 2000) {
        return 'Seribu' + (n - 1000 ? ' ' + konversi(n - 1000) : '');
      }
      if (n < 1000000) {
        return konversi(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 ? ' ' + konversi(n % 1000) : '');
      }
      if (n < 1000000000) {
        return konversi(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 ? ' ' + konversi(n % 1000000) : '');
      }
      if (n < 1000000000000) {
        return konversi(Math.floor(n / 1000000000)) + ' Miliar' + (n % 1000000000 ? ' ' + konversi(n % 1000000000) : '');
      }
      return konversi(Math.floor(n / 1000000000000)) + ' Triliun' + (n % 1000000000000 ? ' ' + konversi(n % 1000000000000) : '');
    }

    const angka = Math.abs(Number(nilai || 0));
    const bulat = Math.floor(angka);
    const sen = Math.round((angka - bulat) * 100);

    if (bulat === 0 && sen === 0) return 'Nol Rupiah';
    let out = bulat > 0 ? `${konversi(bulat)} Rupiah` : '';
    if (sen > 0) {
      out += (out ? ' ' : '') + `${konversi(sen)} Sen`;
    }
    return out.trim();
  }

  function bersihkanUntukPembayaran(rawNamaMaker) {
    const teks = String(rawNamaMaker || '').trim();
    if (!teks) return '-';
    const dibersihkan = teks.replace(/^pembayaran\s+/i, '').trim();
    return dibersihkan || teks;
  }

  async function fetchAman(tableName) {
    const { data, error } = await _supabase.from(tableName).select('*');
    if (error) {
      throw new Error(`Tabel "${tableName}": ${error.message}`);
    }
    return data || [];
  }

  async function fetchKepalaSppgLokal(sppgFilter) {
    if (typeof fetchKepalaSppg === 'function') {
      const kep = await fetchKepalaSppg(sppgFilter);
      if (kep && (kep.nama || kep.nik)) {
        return {
          nama: String(kep.nama || '____________________'),
          nik: String(kep.nik || '____________________')
        };
      }
    }

    const rows = (await fetchAman('master_petugas')).filter(r => r.is_deleted !== true);
    const pool = (sppgFilter && sppgFilter !== 'ALL')
      ? rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim())
      : rows;

    const kepalaRow = pool.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'))
      || rows.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'))
      || { nama: '____________________', nik: '____________________' };

    return {
      nama: String(pick(kepalaRow, ['nama', 'namapetugas', 'nama_petugas'], '____________________')),
      nik: String(pick(kepalaRow, ['nik', 'nip', 'nip_nik'], '____________________'))
    };
  }

  function cariNikPenerima(row, suplierRows) {
    const langsung = String(pick(row, ['nik_penerima', 'nik_suplier', 'nik'], '')).trim();
    if (langsung) return langsung;

    const namaRek = String(pick(row, ['namadirekening_suplier', 'nama_di_rekening', 'nama_rekening'], '')).trim().toLowerCase();
    const namaSup = String(pick(row, ['nama_suplier', 'namasuplier', 'suplier'], '')).trim().toLowerCase();
    const idSup = String(pick(row, ['idsuplier', 'id_suplier'], '')).trim().toLowerCase();

    const found = (suplierRows || []).find(s => {
      if (s.is_deleted === true) return false;
      const sId = String(pick(s, ['idsuplier', 'id_suplier', 'id'], '')).trim().toLowerCase();
      const sRek = String(pick(s, ['namadirekening', 'namadirekening_suplier', 'nama_rekening'], '')).trim().toLowerCase();
      const sNama = String(pick(s, ['nama_suplier', 'namasuplier', 'nama'], '')).trim().toLowerCase();
      if (idSup && sId && idSup === sId) return true;
      if (namaRek && sRek && namaRek === sRek) return true;
      if (namaRek && sNama && namaRek === sNama) return true;
      if (namaSup && sNama && namaSup === sNama) return true;
      return false;
    });

    if (found) {
      const nikSup = String(pick(found, ['nik', 'nip', 'nik_ktp', 'no_ktp'], '')).trim();
      if (nikSup) return nikSup;
    }
    return '____________________';
  }

  function normalisasiItemKuitansi(row, suplierRows) {
    const idMaker = String(pick(row, ['idmaker', 'id_maker', 'id'], '-'));
    const tglRaw = getTanggalMaker(row);
    const tanggalFmt = formatTanggalIndo(tglRaw);
    const posAnggaran = String(pick(row, ['jenisbarang', 'jenis_barang', 'kegiatan'], '-'));
    const sudahTerimaDari = 'PLO Keuangan';
    const jumlahNum = numVal(pick(row, ['jumlah', 'nominal', 'total'], 0));
    const uangSejumlah = terbilangIndonesia(jumlahNum);
    const untukPembayaran = bersihkanUntukPembayaran(pick(row, ['namamaker', 'nama_maker', 'uraian'], '-'));
    const jumlahNominalFmt = fmtRupiah(jumlahNum);
    const namaPenerima = String(pick(row, ['namadirekening_suplier', 'nama_di_rekening', 'nama_rekening', 'nama_suplier'], '____________________'));
    const nikPenerima = cariNikPenerima(row, suplierRows);

    return {
      raw: row,
      idMaker,
      tglRaw,
      tanggalFmt,
      posAnggaran,
      sudahTerimaDari,
      uangSejumlah,
      untukPembayaran,
      jumlahNum,
      jumlahNominalFmt,
      namaPenerima,
      nikPenerima
    };
  }

  function buildLembarKuitansiHtml(item, sppg, tglAkhirForm, kepala) {
    const kabupaten = String((sppg && sppg.kabupaten) || 'Pangandaran');
    const tglFooter = formatTanggalIndo(tglAkhirForm || item.tglRaw || new Date().toISOString().slice(0, 10));
    const kepNama = String((kepala && kepala.nama) || '____________________');
    const kepNik = String((kepala && kepala.nik) || '____________________');

    return `
      <div class="kuitansi-lembar" style="width:100%;color:#0f172a;font-size:9.5pt;line-height:1.4;page-break-inside:avoid;break-inside:avoid;">
        <br><br>
        <div style="text-align:center;font-weight:700;font-size:12pt;letter-spacing:0.5px;text-decoration:underline;text-transform:uppercase;">
          KUITANSI
        </div>
        <div style="text-align:center;font-weight:600;font-size:9.5pt;margin-top:2px;margin-bottom:12px;">
          No. ${escapeHtmlLocal(item.idMaker)}
        </div>

        <table style="width:100%;border-collapse:collapse;font-size:9.5pt;color:#0f172a;margin-bottom:12px;">
          <tbody>
            <tr>
              <td style="padding:3.5px 8px 3.5px 0;width:155px;font-weight:600;vertical-align:top;">Tanggal</td>
              <td style="padding:3.5px 8px 3.5px 0;width:12px;vertical-align:top;">:</td>
              <td style="padding:3.5px 0;vertical-align:top;">${escapeHtmlLocal(item.tanggalFmt)}</td>
            </tr>
            <tr>
              <td style="padding:3.5px 8px 3.5px 0;font-weight:600;vertical-align:top;">Pos Anggaran</td>
              <td style="padding:3.5px 8px 3.5px 0;vertical-align:top;">:</td>
              <td style="padding:3.5px 0;vertical-align:top;">${escapeHtmlLocal(item.posAnggaran)}</td>
            </tr>
            <tr>
              <td style="padding:3.5px 8px 3.5px 0;font-weight:600;vertical-align:top;">Sudah terima dari</td>
              <td style="padding:3.5px 8px 3.5px 0;vertical-align:top;">:</td>
              <td style="padding:3.5px 0;font-weight:600;vertical-align:top;">${escapeHtmlLocal(item.sudahTerimaDari)}</td>
            </tr>
            <tr>
              <td style="padding:3.5px 8px 3.5px 0;font-weight:600;vertical-align:top;">Uang sejumlah</td>
              <td style="padding:3.5px 8px 3.5px 0;vertical-align:top;">:</td>
              <td style="padding:4.5px 10px;background-color:#f8fafc;border:1px solid #94a3b8;font-style:italic;font-weight:600;vertical-align:top;">
                # ${escapeHtmlLocal(item.uangSejumlah)} #
              </td>
            </tr>
            <tr>
              <td style="padding:3.5px 8px 3.5px 0;font-weight:600;vertical-align:top;">Untuk Pembayaran</td>
              <td style="padding:3.5px 8px 3.5px 0;vertical-align:top;">:</td>
              <td style="padding:3.5px 0;vertical-align:top;">${escapeHtmlLocal(item.untukPembayaran)}</td>
            </tr>
          </tbody>
        </table>

        <div style="margin-top:6px;margin-bottom:14px;display:inline-block;border:1.5px solid #0f172a;background-color:#f8fafc;padding:6px 14px;">
          <span style="font-size:8.5pt;font-weight:700;text-transform:uppercase;color:#334155;margin-right:10px;">Jumlah Nominal :</span>
          <span style="font-size:11pt;font-weight:800;color:#0f172a;">${escapeHtmlLocal(item.jumlahNominalFmt)}</span>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:9.5pt;color:#0f172a;">
          <tbody>
            <tr>
              <td style="width:50%;vertical-align:top;padding-right:16px;">
                <div style="height:19px;"></div>
                <div style="font-weight:600;">Mengetahui/ setuju bayar</div>
                <div>Kepala</div>
                <div style="height:52px;"></div>
                <div style="font-weight:700;text-decoration:underline;">${escapeHtmlLocal(kepNama)}</div>
                <div>NIP/NIK. ${escapeHtmlLocal(kepNik)}</div>
              </td>
              <td style="width:50%;vertical-align:top;padding-left:16px;">
                <div>${escapeHtmlLocal(kabupaten)}, ${escapeHtmlLocal(tglFooter)}</div>
                <div style="font-weight:600;">Yang Menerima,</div>
                <div style="height:71px;"></div>
                <div style="font-weight:700;text-decoration:underline;">${escapeHtmlLocal(item.namaPenerima)}</div>
                <div>NIP/NIK. ${escapeHtmlLocal(item.nikPenerima)}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function exportKuitansiToPdf({ sppg, items, tglAkhir, kepala, filePrefix }) {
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

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 16;
    const centerX = pageWidth / 2;
    const kabupaten = String((sppg && sppg.kabupaten) || 'Pangandaran');
    const tglFooter = formatTanggalIndo(tglAkhir || new Date().toISOString().slice(0, 10));
    const kepNama = String((kepala && kepala.nama) || '____________________');
    const kepNik = String((kepala && kepala.nik) || '____________________');

    const list = items && items.length ? items : [];
    list.forEach((item, idx) => {
      if (idx > 0) doc.addPage('a4', 'portrait');

      let y = 13;
      const namaSppg = String((sppg && sppg.namasppg) || 'DAPUR SEHAT AKBAR SENTOSA').toUpperCase();
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)', centerX, y, { align: 'center' });
      y += 4.6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(namaSppg, centerX, y, { align: 'center' });
      y += 4.2;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`Alamat : ${(sppg && sppg.alamat) || '-'} RT ${(sppg && sppg.rt) || '-'} RW ${(sppg && sppg.rw) || '-'} Desa ${(sppg && sppg.desa) || '-'}`, centerX, y, { align: 'center' });
      y += 3.7;
      doc.text(`Kecamatan ${(sppg && sppg.kecamatan) || '-'} Kabupaten ${(sppg && sppg.kabupaten) || '-'}`, centerX, y, { align: 'center' });
      y += 3.7;
      doc.text(String((sppg && sppg.propinsi) || '-'), centerX, y, { align: 'center' });
      y += 3.7;
      doc.text(`Email : ${(sppg && sppg.email) || '-'} | Telp : ${(sppg && sppg.notelp) || '-'}`, centerX, y, { align: 'center' });
      y += 2.6;

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.6);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 1.1;
      doc.setLineWidth(0.2);
      doc.line(marginX, y, pageWidth - marginX, y);

      // 2 spasi baris kosong di bawah head
      y += 11;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('KUITANSI', centerX, y, { align: 'center' });
      const titleW = doc.getTextWidth('KUITANSI');
      doc.setLineWidth(0.35);
      doc.line((pageWidth - titleW) / 2, y + 1, (pageWidth + titleW) / 2, y + 1);
      y += 5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`No. ${item.idMaker}`, centerX, y, { align: 'center' });
      y += 8.5;

      const labelX = marginX;
      const colonX = marginX + 44;
      const valX = marginX + 48;
      const maxValW = pageWidth - marginX - valX;

      const fields = [
        ['Tanggal', item.tanggalFmt, false],
        ['Pos Anggaran', item.posAnggaran, false],
        ['Sudah terima dari', item.sudahTerimaDari, true],
        ['Uang sejumlah', `# ${item.uangSejumlah} #`, true],
        ['Untuk Pembayaran', item.untukPembayaran, false]
      ];

      fields.forEach(([lbl, val, isBold]) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text(lbl, labelX, y);
        doc.setFont('helvetica', 'normal');
        doc.text(':', colonX, y);
        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
        const lines = doc.splitTextToSize(String(val || '-'), maxValW);
        doc.text(lines, valX, y);
        y += Math.max(5.5, lines.length * 4.5);
      });

      y += 4;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.35);
      const boxW = 92;
      const boxH = 10;
      doc.rect(marginX, y, boxW, boxH, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`Jumlah Nominal : ${item.jumlahNominalFmt}`, marginX + 3.5, y + 6.3);
      y += boxH + 11;

      const kiriX = marginX;
      const kananX = pageWidth / 2 + 12;
      let signY = y;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`${kabupaten}, ${tglFooter}`, kananX, signY);

      signY += 4.6;
      doc.setFont('helvetica', 'bold');
      doc.text('Mengetahui/ setuju bayar', kiriX, signY);
      doc.text('Yang Menerima,', kananX, signY);

      signY += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.text('Kepala', kiriX, signY);

      signY += 18;
      doc.setFont('helvetica', 'bold');
      doc.text(kepNama, kiriX, signY);
      const wKep = doc.getTextWidth(kepNama);
      doc.setLineWidth(0.25);
      doc.line(kiriX, signY + 0.8, kiriX + wKep, signY + 0.8);

      doc.text(item.namaPenerima, kananX, signY);
      const wPen = doc.getTextWidth(item.namaPenerima);
      doc.line(kananX, signY + 0.8, kananX + wPen, signY + 0.8);

      signY += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.text(`NIP/NIK. ${kepNik}`, kiriX, signY);
      doc.text(`NIP/NIK. ${item.nikPenerima}`, kananX, signY);
    });

    doc.save(`${filePrefix || 'kuitansi'}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  function exportKuitansiToExcel({ items, filePrefix }) {
    if (typeof XLSX === 'undefined') {
      alert('Library SheetJS belum termuat.');
      return;
    }

    const headers = [
      'No. (idmaker)',
      'Tanggal',
      'Pos Anggaran',
      'Sudah terima dari',
      'Uang sejumlah',
      'Untuk Pembayaran',
      'Jumlah Nominal',
      'Nama Penerima',
      'NIP/NIK Penerima'
    ];

    const aoa = [
      headers,
      ...(items || []).map(it => [
        it.idMaker,
        it.tanggalFmt,
        it.posAnggaran,
        it.sudahTerimaDari,
        it.uangSejumlah,
        it.untukPembayaran,
        it.jumlahNum,
        it.namaPenerima,
        it.nikPenerima
      ])
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Kuitansi');
    XLSX.writeFile(wb, `${filePrefix || 'kuitansi'}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function buildKuitansiData({ profil, tglAwal, tglAkhir, sppgFilter }) {
    const [rawMaker, suplierRows, kepala] = await Promise.all([
      fetchAman('maker'),
      fetchAman('master_suplier'),
      fetchKepalaSppgLokal(sppgFilter)
    ]);

    let rows = (rawMaker || []).filter(r => r.is_deleted !== true);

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

    const items = rows.map(r => normalisasiItemKuitansi(r, suplierRows));
    return { items, kepala };
  }

  window.REPORT_REGISTRY.kuitansi = {
key: 'kuitansi',
    label: 'Kuitansi',
    judulBody: 'KUITANSI',
    filePrefix: 'kuitansi',
    exportKuitansiPdf: exportKuitansiToPdf,
    exportExcel: exportKuitansiToExcel,
    buildKuitansiData,
    renderItemsHtml(items, sppg, tglAkhir, kepala) {
      if (!items || !items.length) {
        return `
          <br><br>
          <div style="border:1px solid #94a3b8;padding:18px 12px;text-align:center;color:#64748b;font-size:9.5pt;">
            Tidak ada data kuitansi pada filter yang dipilih.
          </div>
        `;
      }
      const headHtml = (typeof buildHtmlHeadReport === 'function') ? buildHtmlHeadReport(sppg) : '';
      return items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        const breakStyle = !isLast ? 'page-break-after:always;break-after:page;' : '';
        return `
          <div class="kuitansi-single-sheet" style="width:100%;page-break-inside:avoid;break-inside:avoid;${breakStyle}">
            ${headHtml}
            ${buildLembarKuitansiHtml(item, sppg, tglAkhir, kepala)}
          </div>
        `;
      }).join('');
    },

    async buildBody({ profil, tglAwal, tglAkhir, sppgFilter }) {
      const { items, kepala } = await buildKuitansiData({ profil, tglAwal, tglAkhir, sppgFilter });
      const sppg = (typeof fetchInfoSppgUntukReport === 'function')
        ? await fetchInfoSppgUntukReport(sppgFilter)
        : null;

      return {
        count: items.length,
        skipDefaultHead: true,
        attachFooter: () => '',
        excelPayload: { items, tglAkhir, kepala, filePrefix: 'kuitansi' },
        html: window.REPORT_REGISTRY.kuitansi.renderItemsHtml(items, sppg, tglAkhir, kepala)
      };
    }
  };
})();