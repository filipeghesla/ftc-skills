// FTC Skills — código compartilhado entre as páginas
const CFG = window.FTC_CONFIG;
const DEMO = !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
const sb = DEMO ? null : window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- países ----------
const COUNTRY_CODES = ('AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');
const BR_STATES = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
let _regionNames;
function countryName(cc) {
  try { _regionNames ??= new Intl.DisplayNames(['pt-BR'], { type: 'region' }); return _regionNames.of(cc); }
  catch { return cc; }
}
function flag(cc) {
  if (!/^[A-Z]{2}$/.test(cc || '')) return '🏳️';
  return String.fromCodePoint(...[...cc].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}
function countryOptions(selected = 'BR') {
  return COUNTRY_CODES
    .map(cc => ({ cc, name: countryName(cc) }))
    .sort((a, b) => (a.cc === 'BR' ? -1 : b.cc === 'BR' ? 1 : a.name.localeCompare(b.name, 'pt-BR')))
    .map(({ cc, name }) => `<option value="${cc}" ${cc === selected ? 'selected' : ''}>${flag(cc)} ${esc(name)}</option>`)
    .join('');
}
function teamLocation(t) {
  const parts = [t.city, t.state].filter(Boolean).join(' / ');
  return `${flag(t.country)}&nbsp; ${esc(parts ? parts + ' · ' : '')}${esc(countryName(t.country))}`;
}

// ---------- YouTube ----------
function youtubeId(url) {
  try {
    const u = new URL(String(url).trim());
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else { const m = u.pathname.match(/^\/(shorts|live|embed)\/([^/?#]+)/); if (m) id = m[2]; }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
function videoEmbed(id) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) return '';
  return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vídeo" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" loading="lazy"></iframe></div>`;
}
function openVideo(id, title) {
  let dlg = $('#video-modal');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'video-modal'; dlg.className = 'video-modal';
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { dlg.innerHTML = ''; });
    document.body.appendChild(dlg);
  }
  dlg.innerHTML = `<header><strong>${esc(title)}</strong><button class="btn secondary small" onclick="this.closest('dialog').close()">${icon('x')} Fechar</button></header>${videoEmbed(id)}
    <p class="small muted" style="margin:10px 0 0"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Abrir no YouTube ↗</a></p>`;
  dlg.showModal();
}

// ---------- datas (Brasília = UTC-3, sem horário de verão) ----------
const BRT = 'America/Sao_Paulo';
function brtParts(d = new Date()) {
  const x = new Date(d.getTime() - 3 * 3600e3);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), dow: x.getUTCDay() };
}
function weekStartBRT(now = new Date()) {
  const p = brtParts(now);
  return new Date(Date.UTC(p.y, p.m, p.d - ((p.dow + 6) % 7), 3)); // segunda 00:00 BRT
}
function monthRangeBRT(y, m) { return [new Date(Date.UTC(y, m, 1, 3)), new Date(Date.UTC(y, m + 1, 1, 3))]; }
function todayBRT() { const p = brtParts(); return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; }
function fmtDate(iso) { return new Date(iso).toLocaleDateString('pt-BR', { timeZone: BRT }); }
function fmtDateTime(iso) { return new Date(iso).toLocaleString('pt-BR', { timeZone: BRT, dateStyle: 'short', timeStyle: 'short' }); }
function fmtDay(ymd) { const [y, m, d] = String(ymd).split('-'); return `${d}/${m}/${y}`; }
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
function deadlineDate() { return new Date(CFG.DEADLINE); }
function isClosed() { return Date.now() > deadlineDate().getTime(); }
function countdownText() {
  const ms = deadlineDate() - Date.now();
  if (ms <= 0) return 'Encerrado';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
  return `${d} dias e ${h}h`;
}

// ---------- ranking ----------
// Melhor envio aprovado de cada equipe; empate → quem enviou primeiro fica na frente.
// field = 'official_score' (total) ou 'official_auto_score' (autônomo).
function bestPerTeam(rows, field = 'official_score') {
  const best = new Map();
  for (const r of rows) {
    if (!r.team || r[field] == null) continue;
    const key = r.team.team_number;
    const cur = best.get(key);
    if (!cur || r[field] > cur[field] ||
      (r[field] === cur[field] && r.created_at < cur.created_at)) best.set(key, r);
  }
  return [...best.values()].sort((a, b) => b[field] - a[field] || a.created_at.localeCompare(b.created_at));
}

async function fetchApproved() {
  if (DEMO) return demoRows();
  const { data, error } = await sb.from('submissions')
    .select('id, official_score, official_auto_score, youtube_id, played_on, created_at, team:teams(team_number, team_name, country, state, city)')
    .eq('status', 'approved');
  if (error) throw error;
  return data;
}

// ---------- sessão ----------
async function getSession() {
  if (DEMO) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}
async function getMyTeam(session) {
  if (!session) return null;
  const { data } = await sb.from('teams').select('*').eq('id', session.user.id).maybeSingle();
  return data;
}
async function checkAdmin(session) {
  if (!session) return false;
  const { data } = await sb.rpc('is_admin');
  return !!data;
}

// ---------- ícones (traço estilo Lucide) ----------
const ICONS = {
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
};
function icon(name) { return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`; }

// ---------- layout ----------
const PAGE_TITLES = { leaderboard: 'Leaderboard', regras: 'Regras', equipe: 'Minha equipe', admin: 'Revisão', enviar: 'Enviar vídeo' };
async function initPage(active) {
  const session = await getSession();
  const admin = await checkAdmin(session);
  const links = [
    ['index.html', 'Leaderboard', 'leaderboard', 'trophy'],
    ['regras.html', 'Regras', 'regras', 'book'],
    ['equipe.html', session ? 'Minha equipe' : 'Entrar', 'equipe', session ? 'users' : 'login'],
  ];
  if (admin) links.push(['admin.html', 'Revisão (admin)', 'admin', 'shield']);
  links.push(['enviar.html', 'Enviar vídeo', 'enviar', 'upload', 'cta']);
  const email = session?.user?.email || '';
  $('#site-header').outerHTML = `
    <header class="site-header"><div class="container">
      <a class="brand" href="index.html" aria-label="FTC Skills, página inicial">
        <span class="mark" aria-hidden="true"><i></i><i></i></span>
        <span class="word">FTC<br><b>Skills</b></span>
      </a>
      <span class="season"><span class="dot"></span>Temporada 2026–27</span>
      <nav class="nav" aria-label="Navegação">
        ${links.filter(l => l[4] !== 'cta').map(([href, label, key]) =>
          `<a href="${href}" class="${key === active ? 'active' : ''}" ${key === active ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        <a class="btn dark small" href="enviar.html">Enviar vídeo ↗</a>
      </nav>
    </div></header>
    ${DEMO ? '<div class="demo-banner">Modo demonstração: dados fictícios. Configure o Supabase em <code>js/config.js</code> para colocar o site no ar.</div>' : ''}`;
  $('#site-footer').outerHTML = `
    <footer class="site-footer"><div class="container">
      <div class="foot-cols">
        <div>
          <div class="foot-title">FTC Skills</div>
          <nav class="foot-nav">
            <a href="index.html">Leaderboard</a><a href="regras.html">Regras</a><a href="enviar.html">Enviar vídeo</a>
            <a href="https://ftcbrasil.com.br" target="_blank" rel="noopener">FTC Brasil ↗</a>
            ${CFG.INSTAGRAM_URL ? `<a href="${esc(CFG.INSTAGRAM_URL)}" target="_blank" rel="noopener">Instagram ↗</a>` : ''}
          </nav>
        </div>
        <a class="sponsor" href="https://stemos.com.br" target="_blank" rel="noopener" aria-label="stemOS, patrocinadora da premiação">
          <span>Premiação</span><img src="img/stemos-logo.png" alt="stemOS · Next Level Robotics" width="124" height="50">
        </a>
      </div>
      <p class="foot-legal">Site feito pela stemOS. Torneio independente, sem afiliação oficial com a <i>FIRST</i>®. <i>FIRST</i>® e <i>FIRST</i>® Tech Challenge são marcas registradas da For Inspiration and Recognition of Science and Technology (<i>FIRST</i>).</p>
    </div></footer>`;
  return { session, admin };
}

function showAlert(el, type, msg) {
  el.className = `alert ${type}`;
  el.textContent = msg;
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function friendlyError(err) {
  const m = err?.message || String(err);
  if (/duplicate key.*team_number|teams_team_number_key/.test(m)) return 'Esse número de equipe já está cadastrado. Se for o seu time, fale com a organização.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada e o spam).';
  if (/User already registered/i.test(m)) return 'Esse e-mail já tem conta. Use "Entrar".';
  if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  return m;
}

// ---------- dados de demonstração ----------
function demoRows() {
  const t = (n, name, country, state, city) => ({ team_number: n, team_name: name, country, state, city });
  const teams = [
    t(16062, 'Robô Ciência', 'BR', 'SP', 'São Paulo'), t(19800, 'Pantanal Bots', 'BR', 'MT', 'Cuiabá'),
    t(21455, 'Tech Tucanos', 'BR', 'RJ', 'Rio de Janeiro'), t(14200, 'Ipê Robotics', 'BR', 'DF', 'Brasília'),
    t(23011, 'Capivara Code', 'BR', 'PR', 'Curitiba'), t(11115, 'Gluten Free', 'US', 'MN', 'Minneapolis'),
    t(16379, 'KookyBotz', 'US', 'CA', 'San Jose'), t(18420, 'RoboLeones', 'MX', '', 'Monterrey'),
    t(22105, 'Nordeste Mech', 'BR', 'PE', 'Recife'), t(20331, 'Gaúchos FTC', 'BR', 'RS', 'Porto Alegre'),
  ];
  const scores = [212, 188, 176, 154, 141, 236, 221, 167, 133, 120];
  const ids = ['dQw4w9WgXcQ', 'M7lc1UVf-VE', 'aqz-KE-bpKQ'];
  const rows = [];
  teams.forEach((team, i) => {
    const day = 2 + (i % 6);
    rows.push({ id: i, official_score: scores[i], official_auto_score: Math.round(scores[i] * .35) - i, youtube_id: ids[i % 3], played_on: `2026-12-0${day}`, created_at: `2026-12-0${day}T15:00:00Z`, team });
    if (i % 2 === 0) rows.push({ id: 100 + i, official_score: scores[i] - 25, official_auto_score: Math.round(scores[i] * .4), youtube_id: ids[(i + 1) % 3], played_on: '2026-11-28', created_at: '2026-11-28T15:00:00Z', team });
  });
  return rows;
}
