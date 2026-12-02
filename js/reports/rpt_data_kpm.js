// js/reports/rpt_data_kpm.js
window.REPORT_REGISTRY = window.REPORT_REGISTRY || {};

(function () {
  function numVal(v) {
    return Number(v || 0) || 0;
  }

  function fmtInt(v) {
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(numVal(v));
  }

  function fmtRp(v) {
    const n = numVal(v);
    const hasDec = Math.abs(n % 1) > 0.000001;
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: hasDec ? 2 : 0,
      maximumFractionDigits: hasDec ? 2 : 0
    }).format(n);
  }

  window.REPORT_REGISTRY.data_kpm = {
    key: 'data_kpm',
    label: 'Data KPM',
    judulBody: 'DAFTAR PENERIMA MANFAAT (KPM)',
    filePrefix: 'data_kpm_sppg',

    async buildBody({ profil, sppgFilter }) {
      const { data, error } = await _supabase
        .from('master_kpm')
        .select('*');

      if (error) throw new Error(error.message);

      let rows = (data || []).filter(r => r.is_deleted !== true);
      rows = filterListSppg(profil, rows);

      if (sppgFilter && sppgFilter !== 'ALL') {
        rows = rows.filter(r => String(r.idsppg || '').trim() === String(sppgFilter).trim());
      }

      rows.sort((a, b) => {
        const idA = String(a.idmasterkpm || '');
        const idB = String(b.idmasterkpm || '');
        return idA.localeCompare(idB, 'id');
      });

      const tot = {
        balita: 0,
        tk_paud: 0,
        sd_1_3: 0,
        sd_4_6: 0,
        smp: 0,
        sma: 0,
        bumil: 0,
        busui: 0,
        jumlahpaketkecil: 0,
        jumlahpaketbesar: 0,
        jumlahpaket: 0,
        jumlahhargapaketkecil: 0,
        jumlahhargapaketbesar: 0,
        totalhargapaket: 0
      };

      const bodyRowsHtml = rows.length
        ? rows.map((r, idx) => {
            const namaInstansi = r.namainstansi || r.nama_instansi || r.nama || r.namakpm || '-';
            const balita = numVal(r.balita);
            const tkPaud = numVal(r.tk_paud);
            const sd13 = numVal(r.sd_1_3);
            const sd46 = numVal(r.sd_4_6);
            const smp = numVal(r.smp);
            const sma = numVal(r.sma);
            const bumil = numVal(r.bumil);
            const busui = numVal(r.busui);
            const jmlKecil = numVal(r.jumlahpaketkecil);
            const jmlBesar = numVal(r.jumlahpaketbesar);
            const jmlTotal = numVal(r.jumlahpaket);
            const hrgKecil = numVal(r.jumlahhargapaketkecil);
            const hrgBesar = numVal(r.jumlahhargapaketbesar);
            const hrgTotal = numVal(r.totalhargapaket);

            tot.balita += balita;
            tot.tk_paud += tkPaud;
            tot.sd_1_3 += sd13;
            tot.sd_4_6 += sd46;
            tot.smp += smp;
            tot.sma += sma;
            tot.bumil += bumil;
            tot.busui += busui;
            tot.jumlahpaketkecil += jmlKecil;
            tot.jumlahpaketbesar += jmlBesar;
            tot.jumlahpaket += jmlTotal;
            tot.jumlahhargapaketkecil += hrgKecil;
            tot.jumlahhargapaketbesar += hrgBesar;
            tot.totalhargapaket += hrgTotal;

            return `
              <tr>
                <td class="border border-slate-400 px-2 py-1 text-center">${idx + 1}</td>
                <td class="border border-slate-400 px-2 py-1 font-mono whitespace-nowrap">${rptEscape(r.idmasterkpm || '-')}</td>
                <td class="border border-slate-400 px-2 py-1 font-medium">${rptEscape(namaInstansi)}</td>
                <td class="border border-slate-400 px-2 py-1">${rptEscape(r.kategoriinstansi || '-')}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(balita)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(tkPaud)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(sd13)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(sd46)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(smp)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(sma)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(bumil)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(busui)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(jmlKecil)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right">${fmtInt(jmlBesar)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right font-semibold">${fmtInt(jmlTotal)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right whitespace-nowrap">${fmtRp(hrgKecil)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right whitespace-nowrap">${fmtRp(hrgBesar)}</td>
                <td class="border border-slate-400 px-2 py-1 text-right font-semibold whitespace-nowrap">${fmtRp(hrgTotal)}</td>
              </tr>
            `;
          }).join('')
        : `<tr><td colspan="18" class="border border-slate-400 px-3 py-4 text-center text-slate-400">Tidak ada data KPM untuk SPPG terpilih.</td></tr>`;

      const totalRowHtml = rows.length
        ? `
          <tr class="bg-slate-100 font-bold">
            <td colspan="4" class="border border-slate-400 px-2 py-1.5 text-center">TOTAL</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.balita)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.tk_paud)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.sd_1_3)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.sd_4_6)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.smp)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.sma)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.bumil)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.busui)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.jumlahpaketkecil)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.jumlahpaketbesar)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right">${fmtInt(tot.jumlahpaket)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right whitespace-nowrap">${fmtRp(tot.jumlahhargapaketkecil)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right whitespace-nowrap">${fmtRp(tot.jumlahhargapaketbesar)}</td>
            <td class="border border-slate-400 px-2 py-1.5 text-right whitespace-nowrap">${fmtRp(tot.totalhargapaket)}</td>
          </tr>
        `
        : '';

      return {
        count: rows.length,
        html: `
          <div style="height:24px;"></div>
          <div class="text-center font-bold underline uppercase text-slate-900" style="font-size:12pt;">
            DAFTAR PENERIMA MANFAAT (KPM)
          </div>
          <div style="height:24px;"></div>

          <table class="w-full border-collapse border border-slate-400 text-slate-900" style="font-size:9pt;">
            <thead>
              <tr class="bg-slate-100 font-bold text-center">
                <th class="border border-slate-400 px-2 py-1.5">No</th>
                <th class="border border-slate-400 px-2 py-1.5">ID KPM</th>
                <th class="border border-slate-400 px-2 py-1.5">Nama Instansi / KPM</th>
                <th class="border border-slate-400 px-2 py-1.5">Kategori</th>
                <th class="border border-slate-400 px-2 py-1.5">Balita</th>
                <th class="border border-slate-400 px-2 py-1.5">TK/PAUD</th>
                <th class="border border-slate-400 px-2 py-1.5">SD 1-3</th>
                <th class="border border-slate-400 px-2 py-1.5">SD 4-6</th>
                <th class="border border-slate-400 px-2 py-1.5">SMP</th>
                <th class="border border-slate-400 px-2 py-1.5">SMA</th>
                <th class="border border-slate-400 px-2 py-1.5">Bumil</th>
                <th class="border border-slate-400 px-2 py-1.5">Busui</th>
                <th class="border border-slate-400 px-2 py-1.5">Jml Pkt Kecil</th>
                <th class="border border-slate-400 px-2 py-1.5">Jml Pkt Besar</th>
                <th class="border border-slate-400 px-2 py-1.5">Jml Paket</th>
                <th class="border border-slate-400 px-2 py-1.5">Hrg Pkt Kecil (Rp)</th>
                <th class="border border-slate-400 px-2 py-1.5">Hrg Pkt Besar (Rp)</th>
                <th class="border border-slate-400 px-2 py-1.5">Total Harga (Rp)</th>
              </tr>
            </thead>
            <tbody>
              ${bodyRowsHtml}
              ${totalRowHtml}
            </tbody>
          </table>
        `
      };
    }
  };
})();