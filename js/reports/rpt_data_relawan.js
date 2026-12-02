// js/reports/rpt_data_relawan.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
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

  function parseTanggalMs(rawDate) {
    if (!rawDate) return 0;
    const str = String(rawDate).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const ms = Date.parse(str);
      if (!Number.isNaN(ms)) return ms;
      return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
    const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      return Date.UTC(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    }
    const ms = Date.parse(str);
    return Number.isNaN(ms) ? 0 : ms;
  }

  function formatRupiahAngka(val) {
    if (val === null || val === undefined || String(val).trim() === '') return '-';
    const cleaned = String(val).replace(/[^0-9.-]+/g, '');
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return String(val);
    const hasDec = Math.abs(n % 1) > 0.000001;
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: hasDec ? 2 : 0,
      maximumFractionDigits: hasDec ? 2 : 0
    }).format(n);
  }

  function ambilUpdateSalaryTerbaruPerRelawan(rows) {
    const mapTerbaru = new Map();

    rows.forEach((row, index) => {
      const key = String(row.idrelawan || row.nik || `__idx_${index}`).trim();
      const tglMs = parseTanggalMs(row.tanggalupdatesalary);
      const existing = mapTerbaru.get(key);

      if (!existing) {
        mapTerbaru.set(key, { row, tglMs, index });
      } else if (tglMs > existing.tglMs || (tglMs === existing.tglMs && index > existing.index)) {
        mapTerbaru.set(key, { row, tglMs, index });
      }
    });

    return Array.from(mapTerbaru.values()).map(item => item.row);
  }

  window.REPORT_REGISTRY.data_relawan = {
    key: 'data_relawan',
    label: 'Data Relawan',
    judulBody: 'DATA RELAWAN',
    filePrefix: 'data_relawan_sppg',

    async buildBody({ profil, sppgFilter }) {
      const { data, error } = await _supabase
        .from('master_relawan')
        .select('*');

      if (error) throw new Error(error.message);

      let rows = (data || []).filter(r =>
        r.is_deleted !== true &&
        String(r.status || '').trim().toLowerCase() === 'aktif'
      );

      if (typeof filterListSppg === 'function') {
        rows = filterListSppg(profil, rows);
      }

      if (sppgFilter && sppgFilter !== 'ALL') {
        rows = rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim());
      }

      // Pastikan data yang dipakai per relawan adalah yang memiliki tanggalupdatesalary terbaru
      rows = ambilUpdateSalaryTerbaruPerRelawan(rows);

      // Urutkan berdasarkan idrelawan
      rows.sort((a, b) => {
        const idA = String(a.idrelawan || '').trim();
        const idB = String(b.idrelawan || '').trim();
        const byId = idA.localeCompare(idB, 'id', { numeric: true, sensitivity: 'base' });
        if (byId !== 0) return byId;
        return String(a.nama || '').localeCompare(String(b.nama || ''), 'id');
      });

      const bodyRowsHtml = rows.length
        ? rows.map((r, idx) => `
            <tr>
              <td class="border border-slate-400 px-2.5 py-1.5 text-center">${idx + 1}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 font-mono whitespace-nowrap">${rptEscape(r.idrelawan || '-')}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 font-medium">${rptEscape(r.nama || '-')}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 font-mono whitespace-nowrap">${rptEscape(r.nik || '-')}</td>
              <td class="border border-slate-400 px-2.5 py-1.5">${rptEscape(r.jabatan || '-')}</td>
              <td class="border border-slate-400 px-2.5 py-1.5">${rptEscape(r.pendidikan_terakhir || '-')}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 text-right whitespace-nowrap">${rptEscape(formatRupiahAngka(r.salary))}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 text-center whitespace-nowrap">${rptEscape(formatTanggalSlashID(r.tanggalupdatesalary))}</td>
              <td class="border border-slate-400 px-2.5 py-1.5 whitespace-nowrap">${rptEscape(r.notelp || '-')}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="9" class="border border-slate-400 px-3 py-4 text-center text-slate-400">Tidak ada data relawan aktif untuk SPPG terpilih.</td></tr>`;

      return {
        count: rows.length,
        html: `
          <div style="height:24px;"></div>
          <div class="text-center font-bold underline uppercase text-slate-900" style="font-size:12pt;">
            DATA RELAWAN
          </div>
          <div style="height:24px;"></div>

          <table class="w-full border-collapse border border-slate-400 text-slate-900" style="font-size:10pt;">
            <thead>
              <tr class="bg-slate-100 font-bold text-center">
                <th class="border border-slate-400 px-2.5 py-2 w-12">No</th>
                <th class="border border-slate-400 px-2.5 py-2">ID Relawan</th>
                <th class="border border-slate-400 px-2.5 py-2">Nama</th>
                <th class="border border-slate-400 px-2.5 py-2">NIK</th>
                <th class="border border-slate-400 px-2.5 py-2">Jabatan</th>
                <th class="border border-slate-400 px-2.5 py-2">Pendidikan Terakhir</th>
                <th class="border border-slate-400 px-2.5 py-2">Salary</th>
                <th class="border border-slate-400 px-2.5 py-2">Tgl Update Salary</th>
                <th class="border border-slate-400 px-2.5 py-2">No. Telp</th>
              </tr>
            </thead>
            <tbody>
              ${bodyRowsHtml}
            </tbody>
          </table>
        `
      };
    }
  };
})();