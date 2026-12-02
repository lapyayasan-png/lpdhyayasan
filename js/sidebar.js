// js/sidebar.js - MASTER MENU KIRI FINAL, TANPA KEDIP V4 + SINGLE SESSION GUARD
// + Aturan per-halaman buat KA PLO: Suplier & Barang cuma View
// + PUSAT FILTER SPPG: KA PLO cuma liat SPPG-nya sendiri, semua halaman pake fungsi di sini

const SESSION_TIMEOUT_SECONDS = 90;
const SESSION_HEARTBEAT_MS = 30000;
let _sessionHeartbeatTimer = null;

const MENU_CONFIG = {
  superuser: [
    { type:'link', label:'Dashboard', href:'dashboard.html', icon:'fa-chart-pie', key:'dashboard' },
    { type:'group', label:'Data Master', icon:'fa-database', children:[
      { label:'Master SPPG', href:'master_sppg.html', key:'master_sppg' },
      { label:'Master Petugas', href:'master_petugas.html', key:'master_petugas' },
      { label:'Master KPM', href:'master_kpm.html', key:'master_kpm' },
      { label:'Master Relawan', href:'master_relawan.html', key:'master_relawan' },
      { label:'Master Suplier', href:'master_suplier.html', key:'master_suplier' },
      { label:'Master Barang', href:'master_barang.html', key:'master_barang' },
    ]},
    { type:'group', label:'RAB', icon:'fa-calculator', children:[
      { label:'RAB Bahan Baku', href:'rab_bahan_baku.html', key:'rab_bahan_baku' },
      { label:'RAB Operasional', href:'rab_operasional.html', key:'rab_operasional' },
      { label:'RAB Insentif SPPG', href:'rab_insentif_sppg.html', key:'rab_insentif_sppg' },
    ]},
    { type:'group', label:'Aktifitas', icon:'fa-list-check', children:[
      { label:'PO Barang', href:'po_barang.html', key:'po_barang' },
      { label:'BAST Barang', href:'bast_barang.html', key:'bast_barang' },
    ]},
    { type:'group', label:'Data Update', icon:'fa-pen-to-square', children:[
      { label:'Data PM On Going', href:'data_pm_on_going.html', key:'data_pm_on_going' },
      { label:'Absen Relawan', href:'absen_relawan.html', key:'absen_relawan' },
    ]},
    { type:'link', label:'Maker', href:'maker.html', icon:'fa-user-check', key:'maker' },
    { type:'group', label:'Keuangan', icon:'fa-wallet', children:[
      { label:'Saldo Awal', href:'saldo_awal.html', key:'keuangan_saldo_awal' },
      { label:'Pemasukan', href:'pemasukan.html', key:'keuangan_pemasukan' },
      { label:'Pengeluaran', href:'pengeluaran.html', key:'keuangan_pengeluaran' },
      { label:'Mutasi Pos', href:'mutasi_pos.html', key:'keuangan_mutasi_pos' },
    ]},
    { type:'link', label:'Cetak Laporan', href:'cetak_laporan.html', icon:'fa-print', key:'cetak_laporan' },
    { type:'link', label:'Approve User', href:'approve.html', icon:'fa-user-check', key:'approve', amber:true, badge:'badgeApprove' },
  ],
  admin: [
    { type:'link', label:'Dashboard', href:'dashboard.html', icon:'fa-chart-pie', key:'dashboard' },
    { type:'group', label:'Data Master', icon:'fa-database', children:[
      { label:'Master Suplier', href:'master_suplier.html', key:'master_suplier' },
      { label:'Master Barang', href:'master_barang.html', key:'master_barang' },
    ]},
  ],
  asistenlapangan: [
    { type:'link', label:'Dashboard', href:'dashboard.html', icon:'fa-chart-pie', key:'dashboard' },
    { type:'group', label:'Data Master', icon:'fa-database', children:[
      { label:'Master KPM', href:'master_kpm.html', key:'master_kpm' },
      { label:'Master Relawan', href:'master_relawan.html', key:'master_relawan' },
    ]},
    { type:'group', label:'Data Update', icon:'fa-pen-to-square', children:[
      { label:'Data PM On Going', href:'data_pm_on_going.html', key:'data_pm_on_going' },
      { label:'Absen Relawan', href:'absen_relawan.html', key:'absen_relawan' },
    ]},
  ],
  ka_plo_pic: [
    { type:'link', label:'Dashboard', href:'dashboard.html', icon:'fa-chart-pie', key:'dashboard' },
    { type:'group', label:'Data Master', icon:'fa-database', children:[
      { label:'Master SPPG', href:'master_sppg.html', key:'master_sppg' },
      { label:'Master Petugas', href:'master_petugas.html', key:'master_petugas' },
      { label:'Master KPM', href:'master_kpm.html', key:'master_kpm' },
      { label:'Master Relawan', href:'master_relawan.html', key:'master_relawan' },
      { label:'Master Suplier', href:'master_suplier.html', key:'master_suplier' },
      { label:'Master Barang', href:'master_barang.html', key:'master_barang' },
    ]},
    { type:'group', label:'RAB', icon:'fa-calculator', children:[
      { label:'RAB Bahan Baku', href:'rab_bahan_baku.html', key:'rab_bahan_baku' },
      { label:'RAB Operasional', href:'rab_operasional.html', key:'rab_operasional' },
      { label:'RAB Insentif SPPG', href:'rab_insentif_sppg.html', key:'rab_insentif_sppg' },
    ]},
    { type:'group', label:'Aktifitas', icon:'fa-list-check', children:[
      { label:'PO Barang', href:'po_barang.html', key:'po_barang' },
      { label:'BAST Barang', href:'bast_barang.html', key:'bast_barang' },
    ]},
    { type:'group', label:'Data Update', icon:'fa-pen-to-square', children:[
      { label:'Data PM On Going', href:'data_pm_on_going.html', key:'data_pm_on_going' },
      { label:'Absen Relawan', href:'absen_relawan.html', key:'absen_relawan' },
    ]},
    { type:'link', label:'Maker', href:'maker.html', icon:'fa-user-check', key:'maker' },
    { type:'group', label:'Keuangan', icon:'fa-wallet', children:[
      { label:'Saldo Awal', href:'saldo_awal.html', key:'keuangan_saldo_awal' },
      { label:'Pemasukan', href:'pemasukan.html', key:'keuangan_pemasukan' },
      { label:'Pengeluaran', href:'pengeluaran.html', key:'keuangan_pengeluaran' },
      { label:'Mutasi Pos', href:'mutasi_pos.html', key:'keuangan_mutasi_pos' },
    ]},
    { type:'link', label:'Cetak Laporan', href:'cetak_laporan.html', icon:'fa-print', key:'cetak_laporan' },
  ],
};

// Aturan default per role
const ROLE_RULES = {
  superuser: { can_add:true, can_edit:true, can_delete:true },
  admin: { can_add:true, can_edit:false, can_delete:true },
  asistenlapangan: { can_add:true, can_edit:true, can_delete:false },
  ka_plo_pic: { can_add:true, can_edit:true, can_delete:false },
};

// ATURAN KHUSUS PER HALAMAN
// KA PLO: Suplier & Barang cuma View Only
// Asisten: KPM & Relawan BOLEH hapus (dia yang megang di lapangan)
const PER_PAGE_RULES = {
  ka_plo_pic: {
    'master_suplier.html': { can_add:false, can_edit:false, can_delete:false },
    'master_barang.html': { can_add:false, can_edit:false, can_delete:false },
  },
  asistenlapangan: {
    'master_kpm.html': { can_add:true, can_edit:true, can_delete:true },
    'master_relawan.html': { can_add:true, can_edit:true, can_delete:true },
  },
};

// ===== PUSAT FILTER SPPG - V4 =====
function getMyIdSppg(profil){
  return (profil && profil.idsppg ? String(profil.idsppg).trim() : '');
}

function isKaPlo(profil){
  return profil && profil.role === 'ka_plo_pic';
}

function harusFilterSppg(profil){
  return isKaPlo(profil) && getMyIdSppg(profil) !== '';
}

function lolosFilterSppg(profil, item){
  if(!harusFilterSppg(profil)) return true;
  if(!item) return false;
  return String(item.idsppg || '').trim() === getMyIdSppg(profil);
}

function filterListSppg(profil, list){
  if(!list) return [];
  return list.filter(item => lolosFilterSppg(profil, item));
}

function bolehBukaDetailSppg(profil, dataRow){
  if(!harusFilterSppg(profil)) return true;
  if(!dataRow) return false;
  return String(dataRow.idsppg || '').trim() === getMyIdSppg(profil);
}

function paksaIdSppgSimpan(profil, idsppgInput){
  if(harusFilterSppg(profil)) return getMyIdSppg(profil);
  return (idsppgInput || '').trim() || null;
}

function kunciInputIdSppg(profil, inputId){
  const el = document.getElementById(inputId);
  if(!el) return;
  if(harusFilterSppg(profil)){
    el.value = getMyIdSppg(profil);
    el.disabled = true;
  } else {
    el.disabled = false;
  }
}

async function isiDatalistSppg(profil, datalistId){
  const dl = document.getElementById(datalistId);
  if(!dl) return;
  if(harusFilterSppg(profil)){
    dl.innerHTML = `<option value="${getMyIdSppg(profil)}"></option>`;
    return;
  }
  const { data } = await _supabase.rpc('list_master_sppg');
  if(data) dl.innerHTML = data.map(s=>`<option value="${s.idsppg||''}">${s.namasppg||''}</option>`).join('');
}

function labelRole(role){
  return {superuser:'Superuser',admin:'Admin',ka_plo_pic:'KA PLO / PIC',asistenlapangan:'Asisten Lapangan'}[role] || 'Aktif';
}

function setSubtitleSppg(profil, elId, teksAwal){
  const el = document.getElementById(elId);
  if(!el) return;
  if(harusFilterSppg(profil)){
    el.textContent = `${teksAwal}: ${getMyIdSppg(profil)} - Klik pada nama untuk melihat detail dan melakukan perubahan data.`;
  } else {
    el.textContent = teksAwal + ' - Klik pada nama untuk melihat detail dan melakukan perubahan data.';
  }
}

function aturFormSesuaiIzin(izinHalaman, btnSubmitId, teksEdit){
  const btn = document.getElementById(btnSubmitId);
  if(izinHalaman.can_edit){
    document.querySelectorAll('#editForm input, #editForm textarea, #editForm select').forEach(i=>{
      const id = i.id;
      if(id==='edit_id' || id==='edit_idpetugas' || id==='edit_idsuplier' || id==='edit_idmasterbarang') return;
      if(id==='edit_idsppg') return;
      i.disabled = false;
    });
    if(btn){ btn.style.display='inline-block'; btn.textContent = teksEdit || 'Simpan Perubahan'; }
    return true;
  } else {
    document.querySelectorAll('#editForm input, #editForm textarea, #editForm select').forEach(i=>{ i.disabled = true; });
    if(btn) btn.style.display='none';
    return false;
  }
}

function getCachedAuth(){
  try{
    return JSON.parse(sessionStorage.getItem('lpdh_auth') || '{}');
  }catch(e){ return {}; }
}

function getCachedProfil(){
  return getCachedAuth().profil || null;
}

function getCachedSessionToken(){
  return getCachedAuth().sessionToken || null;
}

function setCachedAuth(profil, sessionToken){
  sessionStorage.setItem('lpdh_auth', JSON.stringify({ profil, sessionToken }));
}

async function logoutSingleSession(redirectUrl = '../index.html'){
  if(_sessionHeartbeatTimer){
    clearInterval(_sessionHeartbeatTimer);
    _sessionHeartbeatTimer = null;
  }
  const token = getCachedSessionToken();
  try{
    if(typeof _supabase !== 'undefined'){
      await _supabase.rpc('release_single_session', { p_token: token });
      await _supabase.auth.signOut();
    }
  }catch(e){}
  sessionStorage.removeItem('lpdh_auth');
  window.location.replace(redirectUrl);
}

function startSessionHeartbeat(token){
  if(_sessionHeartbeatTimer) clearInterval(_sessionHeartbeatTimer);
  if(!token || typeof _supabase === 'undefined') return;

  const ping = async () => {
    try{
      const { data, error } = await _supabase.rpc('touch_single_session', { p_token: token });
      if(error || data !== true){
        await logoutSingleSession('../index.html');
      }
    }catch(e){}
  };

  _sessionHeartbeatTimer = setInterval(ping, SESSION_HEARTBEAT_MS);
}

function isMenuAllowed(role, currentFile, currentMenuKey){
  const menus = MENU_CONFIG[role] || [];
  for(const m of menus){
    if(currentFile && m.href === currentFile) return true;
    if(currentMenuKey && m.key === currentMenuKey) return true;
    if(m.children){
      for(const c of m.children){
        if(currentFile && c.href === currentFile) return true;
        if(currentMenuKey && c.key === currentMenuKey) return true;
      }
    }
  }
  return false;
}

function renderSidebar(role, currentFile){
  const container = document.getElementById('sidebar-container');
  if(!container) return;
  const menus = MENU_CONFIG[role] || MENU_CONFIG['admin'];
  let html = `<div class="p-4 border-b font-bold text-lg text-blue-600 flex items-center gap-2"><i class="fa-solid fa-building-shield"></i><span class="nav-text">LPDH Yayasan</span></div><nav class="flex-1 overflow-y-auto p-3 space-y-2 text-sm text-slate-700">`;
  menus.forEach(m=>{
    if(m.type==='link'){
      const active = currentFile===m.href ? 'bg-blue-50 text-blue-600 font-semibold' : '';
      const amber = m.amber ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold' : 'hover:bg-blue-50 hover:text-blue-600 font-medium';
      const iconColor = m.amber ? 'text-amber-500' : 'text-slate-400';
      html += `<a href="${m.href}" class="menu-item flex items-center gap-3 px-3 py-2.5 rounded-lg ${amber} ${active} transition whitespace-nowrap"><i class="fa-solid ${m.icon} w-5 text-center ${iconColor}"></i><span class="nav-text">${m.label}</span>${m.badge ? `<span id="${m.badge}" class="nav-text ml-auto text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded-full hidden">0</span>` : ''}</a>`;
    } else {
      const isActive = m.children.some(c=>c.href===currentFile);
      html += `<div class="menu-group"><button type="button" onclick="toggleSubmenu(this)" class="w-full flex justify-between px-3 py-2.5 rounded-lg ${isActive?'bg-slate-100 text-blue-600 font-medium':'hover:bg-slate-100'}"><span class="flex gap-3"><i class="fa-solid ${m.icon} w-5 text-center ${isActive?'text-blue-600':'text-slate-400'}"></i><span class="nav-text">${m.label}</span></span><i class="fa-solid fa-chevron-down text-xs menu-chevron transition-transform ${isActive?'rotate-180':''}"></i></button><div class="submenu-container pl-8 py-1 space-y-1 ml-4 border-l-2 border-blue-100 ${isActive?'':'hidden'}">`;
      m.children.forEach(c=>{
        const active = currentFile===c.href ? 'bg-blue-50 text-blue-600 font-semibold' : '';
        html += `<a href="${c.href}" class="block px-3 py-1.5 rounded ${active}">${c.label}</a>`;
      });
      html += `</div></div>`;
    }
  });
  html += `</nav>`;
  container.innerHTML = html;
}

function toggleSubmenu(btn){
  const sub = btn.nextElementSibling;
  const chevron = btn.querySelector('.menu-chevron');
  if(sub) sub.classList.toggle('hidden');
  if(chevron) chevron.classList.toggle('rotate-180');
}

function toggleSidebar(){
  const s = document.getElementById('sidebar-container');
  if(!s) return;
  s.classList.toggle('w-72');
  s.classList.toggle('w-20');
  document.querySelectorAll('.nav-text').forEach(e=>e.classList.toggle('hidden'));
}

function getIzinHalaman(role, currentFile){
  const base = ROLE_RULES[role] || ROLE_RULES['admin'];
  const override = (PER_PAGE_RULES[role] && PER_PAGE_RULES[role][currentFile]) || null;
  if(!override) return { can_view:true, can_add:base.can_add, can_edit:base.can_edit, can_delete:base.can_delete };
  return { can_view:true, can_add:override.can_add, can_edit:override.can_edit, can_delete:override.can_delete };
}

async function initSidebar(currentMenuKey){
  const currentFile = window.location.pathname.split('/').pop() || (currentMenuKey ? `${currentMenuKey}.html` : '');
  let profil = getCachedProfil();
  let token = getCachedSessionToken();

  if(profil && token){
    renderSidebar(profil.role, currentFile);
    if(!isMenuAllowed(profil.role, currentFile, currentMenuKey)){
      window.location.replace('dashboard.html');
      return null;
    }
    const { data: valid } = await _supabase.rpc('touch_single_session', { p_token: token });
    if(valid !== true){
      await logoutSingleSession('../index.html');
      return null;
    }
    startSessionHeartbeat(token);
    return { profil, izinHalaman: getIzinHalaman(profil.role, currentFile) };
  }

  const { data:{session} } = await _supabase.auth.getSession();
  if(!session){ window.location.replace('../index.html'); return null; }

  const { data: rows } = await _supabase.rpc('get_my_profile');
  profil = rows && rows[0] ? rows[0] : null;
  if(!profil || profil.status!=='disetujui'){
    await _supabase.auth.signOut();
    sessionStorage.removeItem('lpdh_auth');
    window.location.replace('../index.html');
    return null;
  }

  token = token || (window.crypto && typeof window.crypto.randomUUID === 'function'
    ? window.crypto.randomUUID()
    : 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 12));

  const { data: claimRes } = await _supabase.rpc('claim_single_session', {
    p_token: token,
    p_timeout_seconds: SESSION_TIMEOUT_SECONDS
  });

  if(!claimRes || claimRes.ok !== true){
    await _supabase.auth.signOut();
    sessionStorage.removeItem('lpdh_auth');
    window.location.replace('../index.html');
    return null;
  }

  setCachedAuth(profil, token);
  startSessionHeartbeat(token);
  renderSidebar(profil.role, currentFile);
  if(!isMenuAllowed(profil.role, currentFile, currentMenuKey)){
    window.location.replace('dashboard.html');
    return null;
  }
  return { profil, izinHalaman: getIzinHalaman(profil.role, currentFile) };
}
