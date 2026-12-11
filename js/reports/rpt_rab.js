// js/reports/rpt_rab.js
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

  function fmtSingkat(v) {
    const n = numVal(v);
    const abs = Math.abs(n);
    if (abs >= 1000000000) return (n / 1000000000).toFixed(1).replace('.', ',') + 'M';
    if (abs >= 1000000) return (n / 1000000).toFixed(1).replace('.', ',') + 'Jt';
    if (abs >= 1000) return (n / 1000).toFixed(0) + 'Rb';
    return String(n);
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

  function getTglRow(row) {
    const raw = pick(row, ['tanggal', 'tgl', 'tgl_rab', 'periode', 'created_at'], '');
    return String(raw || '').slice(0, 10);
  }

  function formatTglHurufAman(tgl) {
    if (!tgl) return '-';
    if (typeof formatTanggalBulanHuruf === 'function') {
      return formatTanggalBulanHuruf(tgl);
    }
    return String(tgl);
  }

  function formatRentangPeriode(tglAwal, tglAkhir) {
    const awalText = tglAwal ? formatTglHurufAman(tglAwal) : 'Awal';
    const akhirText = tglAkhir ? formatTglHurufAman(tglAkhir) : 'Akhir';
    if (!tglAwal && !tglAkhir) return 'Periode Semua Tanggal';
    return `Periode ${awalText} s.d. ${akhirText}`;
  }

  function parseYmdToUtcMs(ymd) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '').trim().slice(0, 10));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const dt = new Date(Date.UTC(year, month, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month ||
      dt.getUTCDate() !== day
    ) {
      return null;
    }
    return dt.getTime();
  }

  function hitungJumlahHari(tglAwal, tglAkhir) {
    const startMs = parseYmdToUtcMs(tglAwal);
    const endMs = parseYmdToUtcMs(tglAkhir);
    if (startMs === null || endMs === null) return 1;
    if (endMs < startMs) return 1;
    const diffDays = Math.floor((endMs - startMs) / 86400000) + 1;
    return diffDays > 1 ? diffDays : 1;
  }

  function lolosFilter(row, profil, sppgFilter, tglAwal, tglAkhir) {
    if (row.is_deleted === true) return false;
    if (typeof filterListSppg === 'function') {
      const check = filterListSppg(profil, [row]);
      if (!check || check.length === 0) return false;
    }
    if (sppgFilter && sppgFilter !== 'ALL') {
      if (String(row.idsppg || '').trim() !== String(sppgFilter).trim()) return false;
    }
    const tgl = getTglRow(row);
    if (tgl && tglAwal && tgl < tglAwal) return false;
    if (tgl && tglAkhir && tgl > tglAkhir) return false;
    return true;
  }

  async function fetchAman(tableName) {
    const { data, error } = await _supabase.from(tableName).select('*');
    if (error) {
      throw new Error(`Tabel "${tableName}": ${error.message}`);
    }
    return data || [];
  }

  async function fetchPejabatRab(idsppg) {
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
    const picYayasan = cari(j => j.includes('pic') && j.includes('yayasan'));
    const ploKeuangan = cari(j => j.includes('plo') && j.includes('keuangan'));

    return { kepalaSppg, picYayasan, ploKeuangan };
  }

  function mapRincianRows(rows, idKeys) {
    let sumJumlah = 0;
    const mapped = rows.map((r, idx) => {
      const idRab = pick(r, idKeys, '-');
      const tgl = getTglRow(r) || '-';
      const jenisBarang = pick(r, ['jenisbarang', 'jenis_barang'], '-');
      const kategoriLpdh = pick(r, ['kategorilpdh', 'kategori_lpdh'], '-');
      const namaBarang = pick(r, ['namabarang', 'nama_barang'], '-');
      const satuan = pick(r, ['satuan'], '-');
      const hargaSatuan = numVal(pick(r, ['hargasatuan', 'harga_satuan'], 0));
      const quantity = numVal(pick(r, ['quantity', 'qty', 'jumlah_qty'], 0));
      const rawJumlah = pick(r, ['jumlah', 'total', 'subtotal'], null);
      const jumlah = rawJumlah !== null ? numVal(rawJumlah) : (hargaSatuan * quantity);
      sumJumlah += jumlah;

      return {
        no: idx + 1,
        idRab,
        tgl,
        jenisBarang,
        kategoriLpdh,
        namaBarang,
        satuan,
        hargaSatuan,
        quantity,
        jumlah
      };
    });

    return { items: mapped, total: sumJumlah };
  }

  function buildDiagramGarisRab(dataPos) {
    const W = 420;
    const H = 195;
    const padL = 44;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = [0];
    dataPos.forEach(d => {
      allVals.push(d.pagu, d.rab, d.belum);
    });
    const minVal = Math.min(...allVals);
    const maxVal = Math.max(...allVals, 1000);
    const span = (maxVal - minVal) || 1;

    const getX = (i) => {
      if (dataPos.length <= 1) return padL + plotW / 2;
      return padL + (i * plotW) / (dataPos.length - 1);
    };
    const getY = (val) => padT + plotH - ((val - minVal) / span) * plotH;

    const ticks = 4;
    let gridSvg = '';
    for (let t = 0; t <= ticks; t++) {
      const val = minVal + (span * t) / ticks;
      const y = getY(val);
      gridSvg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"
              stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="${t === 0 ? '' : '3,3'}" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end"
              fill="#475569" font-size="8.5" font-family="Arial, sans-serif">${rptEscape(fmtSingkat(val))}</text>
      `;
    }

    if (minVal < 0 && maxVal > 0) {
      const yZero = getY(0);
      gridSvg += `
        <line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}"
              stroke="#64748b" stroke-width="1.1" />
      `;
    }

    const series = [
      { key: 'pagu', name: 'Pagu', color: '#2563eb', dy: -8 },
      { key: 'rab', name: 'RAB', color: '#059669', dy: 12 },
      { key: 'belum', name: 'Belum', color: '#d97706', dy: -8 }
    ];

    let linesSvg = '';
    series.forEach(s => {
      const pts = dataPos.map((d, i) => `${getX(i).toFixed(1)},${getY(d[s.key]).toFixed(1)}`).join(' ');
      linesSvg += `<polyline fill="none" stroke="${s.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />`;

      dataPos.forEach((d, i) => {
        const cx = getX(i);
        const cy = getY(d[s.key]);
        const labelY = Math.max(11, Math.min(H - padB - 4, cy + s.dy));
        linesSvg += `
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3" fill="#ffffff" stroke="${s.color}" stroke-width="1.8" />
          <text x="${cx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle"
                fill="${s.color}" font-size="7.5" font-weight="bold" font-family="Arial, sans-serif">${rptEscape(fmtSingkat(d[s.key]))}</text>
        `;
      });
    });

    let xLabelsSvg = '';
    dataPos.forEach((d, i) => {
      const cx = getX(i);
      xLabelsSvg += `
        <line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${H - padB}" stroke="#f1f5f9" stroke-width="0.8" />
        <text x="${cx.toFixed(1)}" y="${H - padB + 13}" text-anchor="middle"
              fill="#0f172a" font-size="8" font-weight="bold" font-family="Arial, sans-serif">${rptEscape(d.shortLabel || d.label)}</text>
      `;
    });

    return `
      <div style="border:1px solid #94a3b8;border-radius:6px;padding:7px;background:#ffffff;box-sizing:border-box;height:100%;">
        <div style="font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:5px;font-size:8.5pt;">
          4. Diagram Garis
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;font-size:7pt;line-height:1.2;">
          <span style="display:inline-flex;align-items:center;gap:3px;font-weight:600;color:#1d4ed8;">
            <span style="display:inline-block;width:9px;height:2px;background:#2563eb;"></span>Pagu
          </span>
          <span style="display:inline-flex;align-items:center;gap:3px;font-weight:600;color:#047857;">
            <span style="display:inline-block;width:9px;height:2px;background:#059669;"></span>RAB
          </span>
          <span style="display:inline-flex;align-items:center;gap:3px;font-weight:600;color:#b45309;">
            <span style="display:inline-block;width:9px;height:2px;background:#d97706;"></span>Belum
          </span>
        </div>
        <div style="width:100%;overflow:hidden;">
          <svg data-rab-chart="true" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
            ${xLabelsSvg}
            ${gridSvg}
            ${linesSvg}
          </svg>
        </div>
      </div>
    `;
  }

  function renderTabelRincianRab(title, mappedData) {
    const rows = mappedData.items;
    const sumJumlah = mappedData.total;

    const bodyHtml = rows.length
      ? rows.map((r) => `
          <tr style="break-inside:avoid;page-break-inside:avoid;">
            <td style="border:1px solid #94a3b8;padding:4px 5px;text-align:center;">${r.no}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;font-family:monospace;white-space:nowrap;">${rptEscape(r.idRab)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;white-space:nowrap;">${rptEscape(r.tgl)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;">${rptEscape(r.jenisBarang)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;">${rptEscape(r.kategoriLpdh)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;font-weight:500;">${rptEscape(r.namaBarang)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;text-align:center;">${rptEscape(r.satuan)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;text-align:right;white-space:nowrap;">${fmtRp(r.hargaSatuan)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;text-align:right;white-space:nowrap;">${fmtQty(r.quantity)}</td>
            <td style="border:1px solid #94a3b8;padding:4px 5px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(r.jumlah)}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="10" style="border:1px solid #94a3b8;padding:8px;text-align:center;color:#94a3b8;">Tidak ada data ${rptEscape(title)}.</td></tr>`;

    const totalRowHtml = rows.length
      ? `
        <tr style="background:#f1f5f9;font-weight:700;break-inside:avoid;page-break-inside:avoid;">
          <td colspan="9" style="border:1px solid #94a3b8;padding:5px 6px;text-align:right;">TOTAL ${rptEscape(title.toUpperCase())}</td>
          <td style="border:1px solid #94a3b8;padding:5px 6px;text-align:right;white-space:nowrap;">${fmtRp(sumJumlah)}</td>
        </tr>
      `
      : '';

    return {
      total: sumJumlah,
      html: `
        <div style="margin-top:16px;width:100%;box-sizing:border-box;">
          <div style="font-weight:700;color:#0f172a;margin-bottom:5px;font-size:9.5pt;">${rptEscape(title)}</div>
          <table style="width:100%;max-width:100%;border-collapse:collapse:1px solid #94a3b8;color:#0f172a;font-size:8pt;table-layout:auto;box-sizing:border-box;">
            <thead>
              <tr style="background:#f1f5f9;font-weight:700;text-align:center;">
                <th style="border:1px solid #94a3b8;padding:5px 5px;">No</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">ID RAB</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">tanggal</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">jenisbarang</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">kategorilpdh</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">namabarang</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">satuan</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">hargasatuan</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">quantity</th>
                <th style="border:1px solid #94a3b8;padding:5px 5px;">jumlah</th>
              </tr>
            </thead>
            <tbody>
              ${bodyHtml}
              ${totalRowHtml}
            </tbody>
          </table>
        </div>
      `
    };
  }

  function buildFooterRabHtml(sppg, tglAwal, pejabat) {
    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const tglText = formatTglHurufAman(tglAwal);

    const kepala = (pejabat && pejabat.kepalaSppg) || { nama: '____________________', nik: '____________________' };
    const pic = (pejabat && pejabat.picYayasan) || { nama: '____________________', nik: '____________________' };
    const plo = (pejabat && pejabat.ploKeuangan) || { nama: '____________________', nik: '____________________' };

    return `
      <div id="rpt-footer-block" style="margin-top:26px;width:100%;max-width:100%;display:table;table-layout:fixed;color:#0f172a;font-size:9.5pt;box-sizing:border-box;break-inside:avoid;page-break-inside:avoid;">
        <div style="display:table-cell;width:33.33%;vertical-align:top;padding:0 10px;text-align:center;">
          <div style="min-height:18px;line-height:1.35;">&nbsp;</div>
          <div style="line-height:1.35;">Mengetahui</div>
          <div style="line-height:1.35;">Kepala SPPG</div>
          <div style="height:56px;"></div>
          <div style="font-weight:700;text-decoration:underline;line-height:1.35;">${rptEscape(kepala.nama || '____________________')}</div>
          <div style="line-height:1.35;">NIP/NIK. ${rptEscape(kepala.nik || '____________________')}</div>
        </div>

        <div style="display:table-cell;width:33.33%;vertical-align:top;padding:0 10px;text-align:center;">
          <div style="min-height:18px;line-height:1.35;">&nbsp;</div>
          <div style="line-height:1.35;">Menyetujui</div>
          <div style="line-height:1.35;">PIC Yayasan</div>
          <div style="height:56px;"></div>
          <div style="font-weight:700;text-decoration:underline;line-height:1.35;">${rptEscape(pic.nama || '____________________')}</div>
          <div style="line-height:1.35;">NIP/NIK. ${rptEscape(pic.nik || '____________________')}</div>
        </div>

        <div style="display:table-cell;width:33.33%;vertical-align:top;padding:0 10px;text-align:center;">
          <div style="min-height:18px;line-height:1.35;">${rptEscape(kab)}, ${rptEscape(tglText)}</div>
          <div style="line-height:1.35;">Disusun Oleh,</div>
          <div style="line-height:1.35;">PLO Keuangan</div>
          <div style="height:56px;"></div>
          <div style="font-weight:700;text-decoration:underline;line-height:1.35;">${rptEscape(plo.nama || '____________________')}</div>
          <div style="line-height:1.35;">NIP/NIK. ${rptEscape(plo.nik || '____________________')}</div>
        </div>
      </div>
    `;
  }

  function exportRabToExcel(exportData) {
    if (typeof XLSX === 'undefined') {
      alert('Library SheetJS belum termuat.');
      return;
    }

    const {
      sppg,
      tglAwal,
      tglAkhir,
      sppgFilter,
      jumlahHari,
      pejabat,
      pagu,
      rab,
      belum,
      rincianBb,
      rincianOp,
      rincianIns
    } = exportData;

    const aoa = [];
    const namaInstansi = (sppg && sppg.namasppg) ? String(sppg.namasppg).toUpperCase() : 'SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)';
    const alamatInstansi = (sppg && sppg.alamat) ? String(sppg.alamat) : '';
    const periodeText = (tglAwal || tglAkhir)
      ? `${tglAwal || 'Awal'} s/d ${tglAkhir || 'Akhir'} (${jumlahHari} hari)`
      : 'Semua Tanggal';
    const sppgText = (sppgFilter && sppgFilter !== 'ALL') ? sppgFilter : 'Semua SPPG';

    aoa.push(['SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)']);
    aoa.push([namaInstansi]);
    if (alamatInstansi) aoa.push([`Alamat: ${alamatInstansi}`]);
    aoa.push([`Periode: ${periodeText} | Filter SPPG: ${sppgText}`]);
    aoa.push([]);
    aoa.push(['RENCANA ANGGARAN BIAYA (RAB)']);
    aoa.push([]);

    // 1. Pagu Anggaran | 2. RAB | 3. Tidak/Belum Dianggarkan
    aoa.push([
      'Komponen Pos',
      '1. Pagu Anggaran',
      '2. Rencana Anggaran Biaya (RAB)',
      '3. Tidak / Belum Dianggarkan'
    ]);
    aoa.push(['Bahan Baku', pagu.bahanBaku, rab.bahanBaku, belum.bahanBaku]);
    aoa.push(['Operasional', pagu.operasional, rab.operasional, belum.operasional]);
    aoa.push(['Insentif SPPG', pagu.insentif, rab.insentif, belum.insentif]);
    aoa.push(['TOTAL', pagu.total, rab.total, belum.total]);
    aoa.push([]);

    function appendRincianSection(judulSection, mapped) {
      aoa.push([judulSection]);
      aoa.push([
        'No',
        'ID RAB',
        'Tanggal',
        'Jenis Barang',
        'Kategori LPDH',
        'Nama Barang',
        'Satuan',
        'Harga Satuan',
        'Quantity',
        'Jumlah'
      ]);

      if (!mapped.items.length) {
        aoa.push(['-', 'Tidak ada data', '', '', '', '', '', 0, 0, 0]);
      } else {
        mapped.items.forEach(item => {
          aoa.push([
            item.no,
            item.idRab,
            item.tgl,
            item.jenisBarang,
            item.kategoriLpdh,
            item.namaBarang,
            item.satuan,
            item.hargaSatuan,
            item.quantity,
            item.jumlah
          ]);
        });
      }

      aoa.push([
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        `TOTAL ${judulSection.toUpperCase()}`,
        mapped.total
      ]);
      aoa.push([]);
    }

    appendRincianSection('4. Rab Bahan Baku', rincianBb);
    appendRincianSection('5. Rab Operasional', rincianOp);
    appendRincianSection('6. Rab Insentif SPPG', rincianIns);

    const kab = (sppg && sppg.kabupaten) ? sppg.kabupaten : 'Pangandaran';
    const tglTtd = formatTglHurufAman(tglAwal);
    const kepala = (pejabat && pejabat.kepalaSppg) || { nama: '____________________', nik: '____________________' };
    const pic = (pejabat && pejabat.picYayasan) || { nama: '____________________', nik: '____________________' };
    const plo = (pejabat && pejabat.ploKeuangan) || { nama: '____________________', nik: '____________________' };

    aoa.push(['', 'Mengetahui', '', 'Menyetujui', '', '', `${kab}, ${tglTtd}`]);
    aoa.push(['', 'Kepala SPPG', '', 'PIC Yayasan', '', '', 'Disusun Oleh, PLO Keuangan']);
    aoa.push([]);
    aoa.push([]);
    aoa.push(['', kepala.nama || '', '', pic.nama || '', '', '', plo.nama || '']);
    aoa.push(['', `NIP/NIK. ${kepala.nik || ''}`, '', `NIP/NIK. ${pic.nik || ''}`, '', '', `NIP/NIK. ${plo.nik || ''}`]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 24 },
      { wch: 22 },
      { wch: 24 },
      { wch: 24 },
      { wch: 20 },
      { wch: 28 },
      { wch: 12 },
      { wch: 16 },
      { wch: 14 },
      { wch: 18 }
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'RAB Lengkap');
    XLSX.writeFile(wb, `rab_sppg_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  window.REPORT_REGISTRY.rab = {
    key: 'rab',
    label: 'Rencana Anggaran Biaya (RAB)',
    judulBody: 'RENCANA ANGGARAN BIAYA',
    filePrefix: 'rab_sppg',
    exportExcel: exportRabToExcel,

    async buildBody({ profil, tglAwal, tglAkhir, sppgFilter }) {
      const [kpmRaw, bbRaw, opRaw, insRaw, pejabat] = await Promise.all([
        fetchAman('master_kpm'),
        fetchAman('rab_bahan_baku'),
        fetchAman('rab_operasional'),
        fetchAman('rab_insentif_sppg'),
        fetchPejabatRab(sppgFilter)
      ]);

      const kpmRows = kpmRaw.filter(r => {
        if (r.is_deleted === true) return false;
        if (typeof filterListSppg === 'function') {
          const check = filterListSppg(profil, [r]);
          if (!check || check.length === 0) return false;
        }
        if (sppgFilter && sppgFilter !== 'ALL') {
          if (String(r.idsppg || '').trim() !== String(sppgFilter).trim()) return false;
        }
        return true;
      });

      let sumPktKecil = 0;
      let sumPktBesar = 0;
      let sumPaket = 0;

      kpmRows.forEach(r => {
        sumPktKecil += numVal(r.jumlahpaketkecil);
        sumPktBesar += numVal(r.jumlahpaketbesar);
        sumPaket += numVal(r.jumlahpaket);
      });

      const jumlahHari = hitungJumlahHari(tglAwal, tglAkhir);

      const paguBahanBakuHarian = (sumPktKecil * 8000) + (sumPktBesar * 10000);
      const paguOperasionalHarian = sumPaket * 3000;
      const paguInsentifHarian = sumPaket * 2000;

      const paguBahanBaku = paguBahanBakuHarian * jumlahHari;
      const paguOperasional = paguOperasionalHarian * jumlahHari;
      const paguInsentif = paguInsentifHarian * jumlahHari;
      const paguTotal = paguBahanBaku + paguOperasional + paguInsentif;

      const bbRows = bbRaw.filter(r => lolosFilter(r, profil, sppgFilter, tglAwal, tglAkhir));
      const opRows = opRaw.filter(r => lolosFilter(r, profil, sppgFilter, tglAwal, tglAkhir));
      const insRows = insRaw.filter(r => lolosFilter(r, profil, sppgFilter, tglAwal, tglAkhir));

      const mappedBb = mapRincianRows(bbRows, ['idrab_bahan_baku', 'idrab', 'id']);
      const mappedOp = mapRincianRows(opRows, ['idrabop', 'idrab_operasional', 'idrab', 'id']);
      const mappedIns = mapRincianRows(insRows, ['idrabinsentifsppg', 'idrab_insentif_sppg', 'idrab', 'id']);

      const t4 = renderTabelRincianRab('4. Rab Bahan Baku', mappedBb);
      const t5 = renderTabelRincianRab('5. Rab Operasional', mappedOp);
      const t6 = renderTabelRincianRab('6. Rab Insentif SPPG', mappedIns);

      const rabBahanBaku = t4.total;
      const rabOperasional = t5.total;
      const rabInsentif = t6.total;
      const rabTotal = rabBahanBaku + rabOperasional + rabInsentif;

      const belumBahanBaku = paguBahanBaku - rabBahanBaku;
      const belumOperasional = paguOperasional - rabOperasional;
      const belumInsentif = paguInsentif - rabInsentif;
      const belumTotal = paguTotal - rabTotal;

      const periodeHeadingHtml = `
        <div style="text-align:center;font-weight:600;color:#0f172a;font-size:9.5pt;margin-top:3px;">
          ${rptEscape(formatRentangPeriode(tglAwal, tglAkhir))}
        </div>
      `;

      const infoHariHtml = jumlahHari > 1
        ? `<div style="font-size:7pt;color:#475569;margin-bottom:4px;">(${jumlahHari} hari: ${rptEscape(tglAwal)} s/d ${rptEscape(tglAkhir)})</div>`
        : '';

      const diagramGarisHtml = buildDiagramGarisRab([
        { label: 'Bahan Baku', shortLabel: 'BB', pagu: paguBahanBaku, rab: rabBahanBaku, belum: belumBahanBaku },
        { label: 'Operasional', shortLabel: 'Ops', pagu: paguOperasional, rab: rabOperasional, belum: belumOperasional },
        { label: 'Insentif SPPG', shortLabel: 'Ins', pagu: paguInsentif, rab: rabInsentif, belum: belumInsentif },
        { label: 'Total Keseluruhan', shortLabel: 'Total', pagu: paguTotal, rab: rabTotal, belum: belumTotal }
      ]);

      const empatPanelSejajarHtml = `
        <div style="margin-top:12px;width:100%;max-width:100%;display:flex;align-items:stretch;gap:6px;box-sizing:border-box;break-inside:avoid;page-break-inside:avoid;">
          <div style="flex:1 1 23%;min-width:0;border:1px solid #94a3b8;border-radius:6px;padding:7px;background:#ffffff;box-sizing:border-box;">
            <div style="font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:6px;font-size:8.5pt;">
              1. Pagu Anggaran
            </div>
            ${infoHariHtml}
            <table style="width:100%;border-collapse:collapse;color:#0f172a;font-size:7.8pt;">
              <tbody>
                <tr>
                  <td style="padding:3px 2px;">Bahan Baku</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(paguBahanBaku)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Operasional</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(paguOperasional)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Insentif SPPG</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(paguInsentif)}</td>
                </tr>
                <tr style="border-top:1px solid #94a3b8;font-weight:700;background:#f8fafc;">
                  <td style="padding:4px 2px;">Total Pagu</td>
                  <td style="padding:4px 2px;text-align:right;white-space:nowrap;">${fmtRp(paguTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="flex:1 1 23%;min-width:0;border:1px solid #94a3b8;border-radius:6px;padding:7px;background:#ffffff;box-sizing:border-box;">
            <div style="font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:6px;font-size:8.5pt;">
              2. RAB
            </div>
            <table style="width:100%;border-collapse:collapse;color:#0f172a;font-size:7.8pt;">
              <tbody>
                <tr>
                  <td style="padding:3px 2px;">Bahan Baku</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(rabBahanBaku)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Operasional</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(rabOperasional)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Insentif SPPG</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;">${fmtRp(rabInsentif)}</td>
                </tr>
                <tr style="border-top:1px solid #94a3b8;font-weight:700;background:#f8fafc;">
                  <td style="padding:4px 2px;">Total RAB</td>
                  <td style="padding:4px 2px;text-align:right;white-space:nowrap;">${fmtRp(rabTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="flex:1 1 25%;min-width:0;border:1px solid #94a3b8;border-radius:6px;padding:7px;background:#ffffff;box-sizing:border-box;">
            <div style="font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:6px;font-size:8.5pt;">
              3. Tidak/ Belum Dianggarkan
            </div>
            <table style="width:100%;border-collapse:collapse;color:#0f172a;font-size:7.8pt;">
              <tbody>
                <tr>
                  <td style="padding:3px 2px;">Bahan Baku</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;color:${belumBahanBaku < 0 ? '#be123c' : '#0f172a'};">${fmtRp(belumBahanBaku)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Operasional</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;color:${belumOperasional < 0 ? '#be123c' : '#0f172a'};">${fmtRp(belumOperasional)}</td>
                </tr>
                <tr>
                  <td style="padding:3px 2px;">Insentif SPPG</td>
                  <td style="padding:3px 2px;text-align:right;font-weight:600;white-space:nowrap;color:${belumInsentif < 0 ? '#be123c' : '#0f172a'};">${fmtRp(belumInsentif)}</td>
                </tr>
                <tr style="border-top:1px solid #94a3b8;font-weight:700;background:#f8fafc;">
                  <td style="padding:4px 2px;">Total Belum</td>
                  <td style="padding:4px 2px;text-align:right;white-space:nowrap;color:${belumTotal < 0 ? '#be123c' : '#0f172a'};">${fmtRp(belumTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="flex:1 1 29%;min-width:0;box-sizing:border-box;">
            ${diagramGarisHtml}
          </div>
        </div>
      `;

      const totalBaris = bbRows.length + opRows.length + insRows.length;

      return {
        count: totalBaris,
        customFooterHtml: buildFooterRabHtml(null, tglAwal, pejabat),
        attachFooter: (sppg) => buildFooterRabHtml(sppg, tglAwal, pejabat),
        excelPayload: {
          tglAwal,
          tglAkhir,
          sppgFilter,
          jumlahHari,
          pejabat,
          pagu: {
            bahanBaku: paguBahanBaku,
            operasional: paguOperasional,
            insentif: paguInsentif,
            total: paguTotal
          },
          rab: {
            bahanBaku: rabBahanBaku,
            operasional: rabOperasional,
            insentif: rabInsentif,
            total: rabTotal
          },
          belum: {
            bahanBaku: belumBahanBaku,
            operasional: belumOperasional,
            insentif: belumInsentif,
            total: belumTotal
          },
          rincianBb: mappedBb,
          rincianOp: mappedOp,
          rincianIns: mappedIns
        },
        html: `
          <div style="width:100%;max-width:100%;box-sizing:border-box;">
            <div style="height:12px;"></div>
            <div style="text-align:center;font-weight:700;text-decoration:underline;text-transform:uppercase;color:#0f172a;font-size:11.5pt;">
              RENCANA ANGGARAN BIAYA
            </div>
            ${periodeHeadingHtml}
            <div style="height:8px;"></div>
            ${empatPanelSejajarHtml}
            ${t4.html}
            ${t5.html}
            ${t6.html}
          </div>
        `
      };
    }
  };
})();
