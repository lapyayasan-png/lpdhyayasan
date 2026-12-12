// js/reports/rpt_bast_barang.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
  function normSppg(v) {
    return String(v ?? '').trim().toUpperCase();
  }

  function numVal(v) {
    return Number(v || 0) || 0;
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

  function getTglBast(row) {
    const raw = pick(row, [
      'tanggal_bast', 'tanggalbast', 'tanggal_penerimaan', 'tgl_penerimaan',
      'tanggal', 'tgl', 'created_at'
    ], '');
    return String(raw || '').slice(0, 10);
  }

  function getTglPo(row) {
    const raw = pick(row, ['tanggalpo', 'tanggal_po', 'tgl_po'], '');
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

  function getNamaHariIndo(rawDate) {
    const namaHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const str = String(rawDate || '').trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const dt = new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])));
      if (!Number.isNaN(dt.getTime())) {
        return namaHari[dt.getUTCDay()];
      }
    }
    const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      const dt = new Date(Date.UTC(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1])));
      if (!Number.isNaN(dt.getTime())) {
        return namaHari[dt.getUTCDay()];
      }
    }
    const now = new Date();
    return namaHari[now.getDay()];
  }

  function gabungAlamat(parts) {
    const list = (parts || [])
      .map(p => String(p ?? '').trim())
      .filter(p => p && p !== '-');
    return list.length ? list.join(', ') : '-';
  }

  async function fetchAman(tableName) {
    const { data, error } = await _supabase.from(tableName).select('*');
    if (error) {
      throw new Error(`Tabel/View "${tableName}": ${error.message}`);
    }
    return data || [];
  }

  async function fetchKepalaSppgDetail(idsppg) {
    const rows = (await fetchAman('master_petugas')).filter(r => r.is_deleted !== true);
    const target = normSppg(idsppg);
    const pool = (target && target !== 'ALL')
      ? rows.filter(r => normSppg(r.idsppg) === target)
      : rows;

    const kepala = pool.find(r => String(r.jabatan || '').toLowerCase().includes('kepala'))
      || (!target || target === 'ALL' ? rows.find(r => String(r.jabatan || '').toLowerCase().includes('kepala')) : null)
      || { nama: '____________________', nik: '____________________' };

    return {
      nama: String(pick(kepala, ['nama', 'namapetugas', 'nama_petugas'], '____________________')),
      nik: String(pick(kepala, ['nik', 'nip', 'nip_nik'], '____________________'))
    };
  }

  async function fetchSuplierBySppg(idsppg) {
    const rows = (await fetchAman('master_suplier')).filter(r => r.is_deleted !== true);
    const target = normSppg(idsppg);
    if (!target || target === 'ALL') return rows;
    return rows.filter(r => normSppg(r.idsppg || r.id_sppg || r.sppg_id) === target);
  }

  function resolveSuplierMilikSppg(sampleRow, suplierListSppg, targetSppg) {
    const rowSppg = normSppg(pick(sampleRow, ['idsppg', 'id_sppg', 'sppg_id'], ''));
    const effectiveSppg = (targetSppg && normSppg(targetSppg) !== 'ALL')
      ? normSppg(targetSppg)
      : rowSppg;

    const namaViewSuplier = String(pick(sampleRow, [
      'nama_suplier', 'namasuplier', 'nama_supplier', 'namasupplier',
      'pemilik_suplier', 'pemiliksuplier', 'pemilik', 'suplier'
    ], '')).trim();

    const alamatViewFallback = gabungAlamat([
      pick(sampleRow, ['alamat_suplier', 'alamatsuplier', 'alamat_supplier', 'alamat'], ''),
      pick(sampleRow, ['rt_suplier', 'rtsuplier', 'rt_supplier', 'rt'], ''),
      pick(sampleRow, ['rw_suplier', 'rwsuplier', 'rw_supplier', 'rw'], ''),
      pick(sampleRow, ['desa_suplier', 'desasuplier', 'desa'], ''),
      pick(sampleRow, ['kecamatan_suplier', 'kecamatansuplier', 'kecamatan'], ''),
      pick(sampleRow, ['kabupaten_suplier', 'kabupatensuplier', 'kabupaten'], '')
    ]);

    const idSupRow = String(pick(sampleRow, ['idsuplier', 'id_suplier', 'id_supplier', 'idsupplier'], '')).trim().toLowerCase();
    const namaSupRow = namaViewSuplier.toLowerCase();

    const pool = Array.isArray(suplierListSppg) ? suplierListSppg : [];
    const matched = pool.find(s => {
      const sSppg = normSppg(pick(s, ['idsppg', 'id_sppg', 'sppg_id'], ''));
      if (effectiveSppg && sSppg && sSppg !== effectiveSppg) return false;

      const sId = String(pick(s, ['idsuplier', 'id_suplier', 'id_supplier', 'idsupplier', 'id'], '')).trim().toLowerCase();
      const sNama = String(pick(s, ['namasuplier', 'nama_suplier', 'nama_supplier', 'nama'], '')).trim().toLowerCase();
      const sPemilik = String(pick(s, ['pemilik_suplier', 'pemiliksuplier', 'pemilik_supplier', 'pemiliksupplier', 'pemilik'], '')).trim().toLowerCase();

      if (idSupRow && sId && idSupRow === sId) return true;
      if (namaSupRow && ((sNama && namaSupRow === sNama) || (sPemilik && namaSupRow === sPemilik))) return true;
      return false;
    });

    if (!matched) {
      return {
        namaPemilik: namaViewSuplier || '____________________',
        alamatPihakPertama: alamatViewFallback
      };
    }

    const namaDariMaster = String(pick(matched, [
      'nama_suplier', 'namasuplier', 'nama_supplier', 'namasupplier',
      'pemilik_suplier', 'pemiliksuplier', 'pemilik_supplier', 'pemiliksupplier',
      'pemilik', 'nama'
    ], '')).trim();

    const alamatDariMaster = gabungAlamat([
      pick(matched, ['alamat_suplier', 'alamatsuplier', 'alamat_supplier', 'alamat'], ''),
      pick(matched, ['rt_supplier', 'rt_suplier', 'rtsuplier', 'rt'], ''),
      pick(matched, ['rw_supplier', 'rwsuplier', 'rw'], ''),
      pick(matched, ['desa_suplier', 'desasuplier', 'desa'], ''),
      pick(matched, ['kecamatan_suplier', 'kecamatansuplier', 'kecamatan'], ''),
      pick(matched, ['kabupaten_suplier', 'kabupatensuplier', 'kabupaten'], '')
    ]);

    return {
      namaPemilik: namaDariMaster || namaViewSuplier || '____________________',
      alamatPihakPertama: alamatDariMaster !== '-' ? alamatDariMaster : alamatViewFallback
    };
  }

  function extractBastInfo(sampleRow, sppgMaster, kepala, tglAkhirForm, suplierListSppg = [], targetSppg = 'ALL') {
    const nomorBast = String(pick(sampleRow, [
      'nomorbast', 'nomor_bast', 'no_bast', 'idbast', 'id'
    ], '-'));
    const nomorPo = String(pick(sampleRow, ['nomorpo', 'nomor_po', 'no_po', 'idpo'], '-'));
    const tglPoRaw = getTglPo(sampleRow);
    const tanggalPo = tglPoRaw ? formatTanggalSlashID(tglPoRaw) : '-';

    const tglBastRaw = getTglBast(sampleRow) || tglAkhirForm || new Date().toISOString().slice(0, 10);
    const tanggalPenerimaan = formatTanggalIndoPanjang(tglBastRaw);

    const tglAcuanHari = tglAkhirForm || tglBastRaw;
    const namaHari = getNamaHariIndo(tglAcuanHari);
    const tanggalPanjang = formatTanggalIndoPanjang(tglAcuanHari);

    const { namaPemilik, alamatPihakPertama } = resolveSuplierMilikSppg(
      sampleRow,
      suplierListSppg,
      targetSppg
    );

    const namaKepala = (kepala && kepala.nama) ? kepala.nama : '____________________';
    const nikKepala = (kepala && kepala.nik) ? kepala.nik : '____________________';

    const alamatSppg = gabungAlamat([
      sppgMaster && sppgMaster.alamat,
      sppgMaster && sppgMaster.rt ? `RT ${sppgMaster.rt}` : '',
      sppgMaster && sppgMaster.rw ? `RW ${sppgMaster.rw}` : '',
      sppgMaster && sppgMaster.desa ? `Desa ${sppgMaster.desa}` : '',
      sppgMaster && sppgMaster.kecamatan ? `Kec. ${sppgMaster.kecamatan}` : '',
      sppgMaster && sppgMaster.kabupaten ? `Kab. ${sppgMaster.kabupaten}` : ''
    ]);

    return {
      nomorBast,
      nomorPo,
      tanggalPo,
      tanggalPenerimaan,
      namaHari,
      tanggalPanjang,
      namaPemilik,
      alamatPihakPertama,
      namaKepala,
      nikKepala,
      alamatSppg
    };
  }

  function buildTabelBast(items) {
    const rowsHtml = items.map((r, idx) => {
      const namaBarang = pick(r, ['namabarang', 'nama_barang'], '-');
      const qtyDipesan = numVal(pick(r, [
        'quantity_po', 'quantitypo', 'qty_po', 'jumlah_po', 'quantity', 'jumlah'
      ], 0));
      const qtyBaik = numVal(pick(r, [
        'jumlah_baik', 'qty_baik', 'quantity_baik', 'diterima_baik',
        'quantity_po', 'quantitypo', 'qty_po', 'jumlah_po', 'quantity', 'jumlah'
      ], qtyDipesan));

      return `
        <tr>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;color:#0f172a;">${idx + 1}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:left;font-weight:500;color:#0f172a;">${rptEscape(namaBarang)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;color:#0f172a;">${fmtQty(qtyDipesan)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;color:#0f172a;">${fmtQty(qtyBaik)}</td>
          <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;color:#0f172a;">&nbsp;</td>
        </tr>
      `;
    }).join('');

    return `
      <table style="width:100%;border-collapse:collapse;border:1px solid #94a3b8;color:#0f172a;font-size:9.5pt;margin-top:8px;margin-bottom:12px;">
        <thead>
          <tr style="background-color:#f1f5f9;font-weight:700;text-align:center;">
            <th style="border:1px solid #94a3b8;padding:7px 8px;width:44px;color:#0f172a;">No</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Nama Barang</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Jumlah Dipesan</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Jumlah Diterima Kondisi baik</th>
            <th style="border:1px solid #94a3b8;padding:7px 8px;color:#0f172a;">Jumlah Diterima Kondisi Rusak</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  }

  function buildSatuDokumenBastHtml(sppg, group, kepala, tglAkhirForm, suplierListSppg = [], targetSppg = 'ALL') {
    const info = extractBastInfo(group.sample, sppg, kepala, tglAkhirForm, suplierListSppg, targetSppg);

    return `
      <div style="color:#0f172a;font-size:9.5pt;line-height:1.45;">
        <div style="margin-top:10px;text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;font-size:11.5pt;">
          BERITA ACARA SERAH TERIMA BARANG
        </div>
        <div style="text-align:center;font-weight:600;margin-top:2px;margin-bottom:14px;">
          No. ${rptEscape(info.nomorBast)}
        </div>

        <p style="margin:0 0 8px 0;text-align:justify;">
          Pada hari ini <b>${rptEscape(info.namaHari)}</b> tanggal <b>${rptEscape(info.tanggalPanjang)}</b>, sesuai dengan :
        </p>

        <table style="border-collapse:collapse;margin-bottom:10px;font-size:9.5pt;">
          <tbody>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;white-space:nowrap;">Nomor PO</td>
              <td style="padding:1px 6px 1px 0;">:</td>
              <td style="padding:1px 0;font-weight:700;color:#1d4ed8;">${rptEscape(info.nomorPo)}</td>
            </tr>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;white-space:nowrap;">Tanggal PO</td>
              <td style="padding:1px 6px 1px 0;">:</td>
              <td style="padding:1px 0;">${rptEscape(info.tanggalPo)}</td>
            </tr>
            <tr>
              <td style="padding:1px 8px 1px 0;font-weight:600;white-space:nowrap;">Tanggal Penerimaan</td>
              <td style="padding:1px 6px 1px 0;">:</td>
              <td style="padding:1px 0;">${rptEscape(info.tanggalPenerimaan)}</td>
            </tr>
          </tbody>
        </table>

        <p style="margin:0 0 8px 0;">kami yang tercantum dibawah ini :</p>

        <table style="border-collapse:collapse;width:100%;margin-bottom:8px;font-size:9.5pt;">
          <tbody>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;width:110px;font-weight:600;vertical-align:top;">Nama</td>
              <td style="padding:1.5px 6px 1.5px 0;width:12px;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;font-weight:600;vertical-align:top;">${rptEscape(info.namaPemilik)}</td>
            </tr>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;font-weight:600;vertical-align:top;">Jabatan</td>
              <td style="padding:1.5px 6px 1.5px 0;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;vertical-align:top;">Pimpinan/ Pemilik Usaha</td>
            </tr>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;font-weight:600;vertical-align:top;">Alamat</td>
              <td style="padding:1.5px 6px 1.5px 0;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;vertical-align:top;">${rptEscape(info.alamatPihakPertama)}</td>
            </tr>
          </tbody>
        </table>
        <p style="margin:0 0 10px 0;">
          sebagai pihak yang menyerahkan, selanjutnya disebut <b>PIHAK PERTAMA</b>
        </p>

        <table style="border-collapse:collapse;width:100%;margin-bottom:8px;font-size:9.5pt;">
          <tbody>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;width:110px;font-weight:600;vertical-align:top;">Nama</td>
              <td style="padding:1.5px 6px 1.5px 0;width:12px;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;font-weight:600;vertical-align:top;">${rptEscape(info.namaKepala)}</td>
            </tr>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;font-weight:600;vertical-align:top;">Jabatan</td>
              <td style="padding:1.5px 6px 1.5px 0;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;vertical-align:top;">Kepala SPPG</td>
            </tr>
            <tr>
              <td style="padding:1.5px 8px 1.5px 0;font-weight:600;vertical-align:top;">Alamat SPPG</td>
              <td style="padding:1.5px 6px 1.5px 0;vertical-align:top;">:</td>
              <td style="padding:1.5px 0;vertical-align:top;">${rptEscape(info.alamatSppg)}</td>
            </tr>
          </tbody>
        </table>
        <p style="margin:0 0 10px 0;">
          sebagai pihak yang menerima, selanjutnya disebut <b>PIHAK KEDUA</b>
        </p>

        <p style="margin:0 0 6px 0;text-align:justify;">
          PIHAK PERTAMA menyerahkan pesanan dari PIHAK KEDUA. PIHAK KEDUA telah menerima dalam jumlah yang lengkap dan kondisi yang baik sesuai dengan rincian berikut :
        </p>

        ${buildTabelBast(group.items)}

        <p style="margin:0 0 18px 0;text-align:justify;">
          Berita acara serah terima ini sebagai bukti proses pemesanan hingga pengiriman barang kepada PIHAK KEDUA, untuk selanjutnya dicatat pada buku penerimaan barang. Demikian berita acara ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.
        </p>

        <div style="width:100%;display:table;table-layout:fixed;font-size:9.5pt;">
          <div style="display:table-cell;width:50%;vertical-align:top;padding:0 12px;text-align:center;">
            <div style="font-weight:700;">PIHAK PERTAMA</div>
            <div style="height:56px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${rptEscape(info.namaPemilik)}</div>
          </div>

          <div style="display:table-cell;width:50%;vertical-align:top;padding:0 12px;text-align:center;">
            <div style="font-weight:700;">PIHAK KEDUA</div>
            <div style="height:56px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${rptEscape(info.namaKepala)}</div>
            <div>NIP/NIK. ${rptEscape(info.nikKepala)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function gambarKopSppgBastPortrait(doc, sppg, marginX, startY) {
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

  function exportBastBarangToPdfPortrait({ sppg, groups, kepala, tglAkhir, suplierList, sppgFilter, filePrefix }) {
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
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 12;
    const usableW = pageWidth - (marginX * 2);
    const bottomLimit = pageHeight - 14;

    if (!groups || !groups.length) {
      let y = gambarKopSppgBastPortrait(doc, sppg, marginX, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('BERITA ACARA SERAH TERIMA BARANG', pageWidth / 2, y, { align: 'center' });
      y += 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Tidak ada data BAST Barang pada filter yang dipilih.', pageWidth / 2, y, { align: 'center' });
      doc.save(`${filePrefix || 'bast_barang_sppg'}_${new Date().toISOString().slice(0, 10)}.pdf`);
      return;
    }

    groups.forEach((group, gIdx) => {
      if (gIdx > 0) {
        doc.addPage();
      }

      let y = gambarKopSppgBastPortrait(doc, sppg, marginX, 14);
      const info = extractBastInfo(group.sample, sppg, kepala, tglAkhir, suplierList, sppgFilter);

      const judul = 'BERITA ACARA SERAH TERIMA BARANG';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(judul, pageWidth / 2, y, { align: 'center' });
      const titleW = doc.getTextWidth(judul);
      doc.setLineWidth(0.35);
      doc.line((pageWidth - titleW) / 2, y + 1, (pageWidth + titleW) / 2, y + 1);
      y += 5;

      doc.setFontSize(9.5);
      doc.text(`No. ${info.nomorBast}`, pageWidth / 2, y, { align: 'center' });
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const pembuka = `Pada hari ini ${info.namaHari} tanggal ${info.tanggalPanjang}, sesuai dengan :`;
      const pembukaLines = doc.splitTextToSize(pembuka, usableW);
      doc.text(pembukaLines, marginX, y);
      y += (pembukaLines.length * 4.2) + 1.5;

      const refItems = [
        ['Nomor PO', info.nomorPo],
        ['Tanggal PO', info.tanggalPo],
        ['Tanggal Penerimaan', info.tanggalPenerimaan]
      ];
      refItems.forEach(([lbl, val]) => {
        doc.setFont('helvetica', 'bold');
        doc.text(lbl, marginX, y);
        doc.setFont('helvetica', 'normal');
        doc.text(':', marginX + 36, y);
        doc.text(String(val), marginX + 39, y);
        y += 4.2;
      });
      y += 2;

      doc.text('kami yang tercantum dibawah ini :', marginX, y);
      y += 5;

      const pihak1 = [
        ['Nama', info.namaPemilik, true],
        ['Jabatan', 'Pimpinan/ Pemilik Usaha', false],
        ['Alamat', info.alamatPihakPertama, false]
      ];
      pihak1.forEach(([lbl, val, boldVal]) => {
        doc.setFont('helvetica', 'bold');
        doc.text(lbl, marginX, y);
        doc.setFont('helvetica', 'normal');
        doc.text(':', marginX + 26, y);
        doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
        const wrapped = doc.splitTextToSize(String(val || '-'), usableW - 29);
        doc.text(wrapped, marginX + 29, y);
        y += wrapped.length * 4;
      });
      y += 1.5;

      doc.setFont('helvetica', 'normal');
      const p1Ket = doc.splitTextToSize('sebagai pihak yang menyerahkan, selanjutnya disebut PIHAK PERTAMA', usableW);
      doc.text(p1Ket, marginX, y);
      y += (p1Ket.length * 4.2) + 2.5;

      const pihak2 = [
        ['Nama', info.namaKepala, true],
        ['Jabatan', 'Kepala SPPG', false],
        ['Alamat SPPG', info.alamatSppg, false]
      ];
      pihak2.forEach(([lbl, val, boldVal]) => {
        doc.setFont('helvetica', 'bold');
        doc.text(lbl, marginX, y);
        doc.setFont('helvetica', 'normal');
        doc.text(':', marginX + 26, y);
        doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
        const wrapped = doc.splitTextToSize(String(val || '-'), usableW - 29);
        doc.text(wrapped, marginX + 29, y);
        y += wrapped.length * 4;
      });
      y += 1.5;

      doc.setFont('helvetica', 'normal');
      const p2Ket = doc.splitTextToSize('sebagai pihak yang menerima, selanjutnya disebut PIHAK KEDUA', usableW);
      doc.text(p2Ket, marginX, y);
      y += (p2Ket.length * 4.2) + 3;

      const pengantarTabel = doc.splitTextToSize(
        'PIHAK PERTAMA menyerahkan pesanan dari PIHAK KEDUA. PIHAK KEDUA telah menerima dalam jumlah yang lengkap dan kondisi yang baik sesuai dengan rincian berikut :',
        usableW
      );
      doc.text(pengantarTabel, marginX, y);
      y += (pengantarTabel.length * 4.2) + 2;

      const bodyRows = group.items.map((r, idx) => {
        const namaBarang = String(pick(r, ['namabarang', 'nama_barang'], '-'));
        const qtyDipesan = numVal(pick(r, [
          'quantity_po', 'quantitypo', 'qty_po', 'jumlah_po', 'quantity', 'jumlah'
        ], 0));
        const qtyBaik = numVal(pick(r, [
          'jumlah_baik', 'qty_baik', 'quantity_baik', 'diterima_baik',
          'quantity_po', 'quantitypo', 'qty_po', 'jumlah_po', 'quantity', 'jumlah'
        ], qtyDipesan));

        return [
          String(idx + 1),
          namaBarang,
          fmtQty(qtyDipesan),
          fmtQty(qtyBaik),
          ''
        ];
      });

      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX, top: 14, bottom: 14 },
        tableWidth: usableW,
        head: [[
          'No',
          'Nama Barang',
          'Jumlah Dipesan',
          'Jumlah Diterima Kondisi baik',
          'Jumlah Diterima Kondisi Rusak'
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
          1: { cellWidth: 75, halign: 'left' },
          2: { cellWidth: 30, halign: 'right' },
          3: { cellWidth: 35, halign: 'right' },
          4: { cellWidth: 35, halign: 'center' }
        }
      });

      let penutupY = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y) + 5;
      const penutupText = 'Berita acara serah terima ini sebagai bukti proses pemesanan hingga pengiriman barang kepada PIHAK KEDUA, untuk selanjutnya dicatat pada buku penerimaan barang. Demikian berita acara ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.';
      const penutupLines = doc.splitTextToSize(penutupText, usableW);

      if (penutupY + (penutupLines.length * 4.2) + 34 > bottomLimit) {
        doc.addPage();
        penutupY = 20;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(penutupLines, marginX, penutupY);
      let signY = penutupY + (penutupLines.length * 4.2) + 8;

      const leftCenterX = marginX + (usableW * 0.25);
      const rightCenterX = marginX + (usableW * 0.75);

      doc.setFont('helvetica', 'bold');
      doc.text('PIHAK PERTAMA', leftCenterX, signY, { align: 'center' });
      doc.text('PIHAK KEDUA', rightCenterX, signY, { align: 'center' });
      signY += 20;

      const namaP1 = String(info.namaPemilik || '____________________');
      const namaP2 = String(info.namaKepala || '____________________');

      doc.text(namaP1, leftCenterX, signY, { align: 'center' });
      const wP1 = doc.getTextWidth(namaP1);
      doc.setLineWidth(0.3);
      doc.line(leftCenterX - (wP1 / 2), signY + 0.8, leftCenterX + (wP1 / 2), signY + 0.8);

      doc.text(namaP2, rightCenterX, signY, { align: 'center' });
      const wP2 = doc.getTextWidth(namaP2);
      doc.line(rightCenterX - (wP2 / 2), signY + 0.8, rightCenterX + (wP2 / 2), signY + 0.8);
      signY += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.text(`NIP/NIK. ${info.nikKepala}`, rightCenterX, signY, { align: 'center' });
    });

    doc.save(`${filePrefix || 'bast_barang_sppg'}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  window.REPORT_REGISTRY.bast_barang = {
    key: 'bast_barang',
    label: 'Berita Acara Serah Terima (BAST) Barang',
    judulBody: 'BERITA ACARA SERAH TERIMA BARANG',
    filePrefix: 'bast_barang_sppg',
    exportBastPdfPortrait: exportBastBarangToPdfPortrait,

    async buildBody({ profil, tglAwal, tglAkhir, sppgFilter }) {
      const [rawRows, kepala, suplierList] = await Promise.all([
        fetchAman('view_cetak_po_dan_bast'),
        fetchKepalaSppgDetail(sppgFilter),
        fetchSuplierBySppg(sppgFilter)
      ]);

      let rows = (rawRows || []).filter(r => r.is_deleted !== true);

      if (typeof filterListSppg === 'function') {
        rows = filterListSppg(profil, rows);
      }

      if (sppgFilter && normSppg(sppgFilter) !== 'ALL') {
        const targetSppg = normSppg(sppgFilter);
        rows = rows.filter(r => normSppg(r.idsppg) === targetSppg);
      }

      rows = rows.filter(r => {
        const tgl = getTglBast(r) || getTglPo(r);
        if (tgl && tglAwal && tgl < tglAwal) return false;
        if (tgl && tglAkhir && tgl > tglAkhir) return false;
        return true;
      });

      rows.sort((a, b) => {
        const tglA = getTglBast(a) || getTglPo(a);
        const tglB = getTglBast(b) || getTglPo(b);
        if (tglA !== tglB) return tglA.localeCompare(tglB);
        const bastA = String(pick(a, ['nomorbast', 'nomor_bast', 'no_bast', 'nomorpo', 'nomor_po'], ''));
        const bastB = String(pick(b, ['nomorbast', 'nomor_bast', 'no_bast', 'nomorpo', 'nomor_po'], ''));
        return bastA.localeCompare(bastB, 'id', { numeric: true, sensitivity: 'base' });
      });

      if (!rows.length) {
        return {
          count: 0,
          excelPayload: { groups: [], kepala, tglAkhir, suplierList, sppgFilter },
          attachFooter: () => '',
          html: `
            <div style="margin-top:12px;text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:11.5pt;">
              BERITA ACARA SERAH TERIMA BARANG
            </div>
            <div style="height:14px;"></div>
            <div style="border:1px solid #94a3b8;padding:18px 12px;text-align:center;color:#64748b;font-size:10pt;">
              Tidak ada data BAST Barang pada filter yang dipilih.
            </div>
          `
        };
      }

      const groupedMap = new Map();
      rows.forEach((r, idx) => {
        const keyBast = String(pick(r, [
          'nomorbast', 'nomor_bast', 'no_bast', 'nomorpo', 'nomor_po'
        ], `__bast_${idx}`)).trim();
        if (!groupedMap.has(keyBast)) {
          groupedMap.set(keyBast, { sample: r, items: [] });
        }
        groupedMap.get(keyBast).items.push(r);
      });

      const groups = Array.from(groupedMap.values());

      return {
        count: groups.length,
        excelPayload: { groups, kepala, tglAkhir, suplierList, sppgFilter },
        attachFooter: (sppg) => groups.map((group, gIdx) => {
          const pemisahAtas = gIdx > 0
            ? `
              <div style="height:28px;"></div>
              <hr style="border:none;border-top:2px dashed #cbd5e1;margin:0 0 22px 0;" />
              ${typeof buildHtmlHeadReport === 'function' ? buildHtmlHeadReport(sppg) : ''}
            `
            : '';

          return `
            <div class="rpt-bast-page-group">
              ${pemisahAtas}
              ${buildSatuDokumenBastHtml(sppg, group, kepala, tglAkhir, suplierList, sppgFilter)}
            </div>
          `;
        }).join(''),
        html: ''
      };
    }
  };
})();
