import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

/* ---------- Utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => (v === null || v === undefined || v === '') ? 0 : Number(v) || 0;
const fmt = (v, d) => v === null || v === undefined ? '–' : (d === undefined ? String(v) : Number(v).toFixed(d)).replace('.', ',');
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const isoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const TODAY = () => isoLocal(new Date());
const dObj = d => new Date(d + 'T12:00:00');
const dShort = d => d ? (x => x.getDate() + ' ' + MES[x.getMonth()])(dObj(d)) : '–';
const hhmm = t => t ? String(t).slice(0, 5) : '';
const dateBox = d => { const x = dObj(d); return `<div class="date"><b>${x.getDate()}</b><span>${MES[x.getMonth()]}</span></div>`; };
const byDate = k => (a, b) => String(a[k]).localeCompare(String(b[k]));

const TABLES = {
  equipo: '*', cuerpo_tecnico: 'dni,nombre,apellidos,cargo,titulacion,telefono,email', dirige: '*',
  jugador: 'dni,nombre,apellidos,fecha_nacimiento,genero,posicion,dorsal,altura_cm,peso_kg,pierna_dominante,anos_federado,email,cod_equipo',
  macrociclo: '*', mesociclo: '*', microciclo: '*', sesion: '*', ejercicio: '*', compone: '*', asiste: '*',
  ejecuta: '*', partido: '*', juega: '*', test: '*', evalua: '*', diagnostica: '*'
};
let DB = {};
let ME = null;            // perfil: {rol, dni, nombre, apellidos, detalle, cod_equipo}
let TEL = {};             // teléfonos (solo cuerpo técnico)
const S = { view: 'inicio', sel: {} };
const isCT = () => ME?.rol === 'ct';

const find = (t, k, v) => (DB[t] || []).find(r => r[k] === v);
const jug = dni => find('jugador', 'dni', dni);
const ct = dni => find('cuerpo_tecnico', 'dni', dni);
const jname = dni => { const j = jug(dni); return j ? j.nombre + ' ' + (j.apellidos || '').split(' ')[0] : dni; };
const ses = c => find('sesion', 'cod_sesion', c);
const ej = c => find('ejercicio', 'cod_ejercicio', c) || { nombre: c };
const srpe = a => num(a.rpe) * num(a.minutos);
const conCarga = a => a.minutos !== null && a.minutos !== undefined;
const WELL = [['calidad_sueno', 'Calidad del sueño'], ['fatiga', 'Fatiga'], ['dolor_muscular', 'Dolor muscular'], ['estres', 'Estrés'], ['estado_animo', 'Estado de ánimo']];
const tieneWell = a => WELL.some(([k]) => a[k] !== null && a[k] !== undefined);
const wellMedia = a => { const v = WELL.map(([k]) => a[k]).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((t, x) => t + num(x), 0) / v.length : null; };

const head = (t, sub, extra = '') => `<div class="view-head"><div><h2>${t}</h2>${sub ? `<div class="muted">${sub}</div>` : ''}</div>${extra}</div>`;
const estadoPill = e => `<span class="pill ${e === 'Realizada' ? 'p-ok' : e === 'Planificada' ? 'p-acc' : 'p-mut'}">${esc(e || '–')}</span>`;
const dots = (v, max = 5) => { if (v === null || v === undefined) return '<span class="muted">–</span>'; v = num(v); const cls = v >= 4 ? '' : v >= 3 ? 'mid' : 'low'; return `<span class="dots ${cls}" title="${v} de ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span>`; };
const empty = m => `<div class="empty">${m}</div>`;

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 3000); }

/* ---------- Acceso ---------- */
const forms = { login: $('#f-login'), signup: $('#f-signup'), reset: $('#f-reset') };
function authMode(m) {
  Object.entries(forms).forEach(([k, f]) => f.hidden = k !== m);
  $('#auth-tabs').hidden = m === 'reset';
  $('#auth-title').textContent = m === 'signup' ? 'Crea tu cuenta' : m === 'reset' ? 'Nueva contraseña' : 'Entra en la pista';
  document.querySelectorAll('#auth-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  authMsg('');
}
function authMsg(text, kind = 'err') { const m = $('#auth-msg'); m.hidden = !text; m.className = 'msg ' + kind; m.textContent = text; }
function busy(form, on) { const b = form.querySelector('button[type=submit]'); b.disabled = on; }
const redirectURL = () => location.origin + location.pathname;

function traducirError(e) {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('database error') || m.includes('email_no_autorizado')) return 'Ese email no está en la plantilla del club. Usa el email que tienes registrado o pídele al cuerpo técnico que lo añada.';
  if (m.includes('invalid login')) return 'Email o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Todavía no has confirmado tu email. Busca el correo de confirmación (mira también en spam).';
  if (m.includes('already registered')) return 'Ya existe una cuenta con ese email. Entra o recupera la contraseña.';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.';
  if (m.includes('password')) return 'La contraseña no es válida: usa al menos 8 caracteres.';
  return 'No se ha podido completar: ' + (e?.message || 'error desconocido');
}

document.querySelectorAll('#auth-tabs button').forEach(b => b.onclick = () => authMode(b.dataset.mode));

forms.login.onsubmit = async e => {
  e.preventDefault(); const fd = new FormData(e.target); busy(e.target, true); authMsg('');
  const { error } = await sb.auth.signInWithPassword({ email: fd.get('email').trim(), password: fd.get('password') });
  busy(e.target, false);
  if (error) authMsg(traducirError(error));
};

forms.signup.onsubmit = async e => {
  e.preventDefault(); const fd = new FormData(e.target);
  if (fd.get('password') !== fd.get('password2')) return authMsg('Las contraseñas no coinciden.');
  busy(e.target, true); authMsg('');
  const { data, error } = await sb.auth.signUp({ email: fd.get('email').trim(), password: fd.get('password'), options: { emailRedirectTo: redirectURL() } });
  busy(e.target, false);
  if (error) return authMsg(traducirError(error));
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
    return authMsg('Ya existe una cuenta con ese email. Entra o recupera la contraseña.');
  if (!data.session) { e.target.reset(); authMsg('Cuenta creada. Te hemos enviado un email para confirmarla; ábrelo desde este dispositivo y entrarás directamente.', 'ok'); }
};

$('#forgot').onclick = async () => {
  const email = forms.login.email.value.trim();
  if (!email) return authMsg('Escribe primero tu email y vuelve a pulsar.');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectURL() });
  authMsg(error ? traducirError(error) : 'Si el email está registrado, te llegará un enlace para cambiar la contraseña.', error ? 'err' : 'ok');
};

forms.reset.onsubmit = async e => {
  e.preventDefault(); const fd = new FormData(e.target); busy(e.target, true);
  const { error } = await sb.auth.updateUser({ password: fd.get('password') });
  busy(e.target, false);
  if (error) return authMsg(traducirError(error));
  recovering = false; toast('Contraseña cambiada'); arrancar();
};

$('#logout').onclick = async () => { await sb.auth.signOut(); };

let recovering = false, started = false;
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') { recovering = true; mostrar('auth'); authMode('reset'); return; }
  if (recovering) return;
  if (event === 'SIGNED_OUT' || !session) { started = false; ME = null; DB = {}; mostrar('auth'); authMode('login'); return; }
  if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && !started) { started = true; setTimeout(arrancar, 0); }
});

function mostrar(p) { $('#loading').hidden = p !== 'loading'; $('#auth').hidden = p !== 'auth'; $('#app').hidden = p !== 'app'; }

async function arrancar() {
  mostrar('loading');
  const { data: perfil, error } = await sb.rpc('mi_perfil');
  if (error || !perfil) {
    await sb.auth.signOut(); mostrar('auth'); authMode('login');
    authMsg(error ? 'No se ha podido conectar con la base de datos. Inténtalo de nuevo.' : 'Tu cuenta no está vinculada a ningún jugador ni miembro del cuerpo técnico. Habla con el club.');
    return;
  }
  ME = perfil;
  try { await cargarDatos(); } catch (e) { mostrar('auth'); authMsg('No se han podido cargar los datos: ' + e.message); return; }
  if (isCT()) { const { data } = await sb.rpc('telefonos_plantilla'); TEL = Object.fromEntries((data || []).map(r => [r.dni, r.telefono])); }
  const eq = equipoActual();
  $('#team-sub').textContent = eq ? eq.nombre + ' · ' + (eq.division || '') : '';
  $('#who-name').textContent = ME.nombre + ' ' + (ME.apellidos || '');
  $('#who-role').textContent = ME.detalle || '';
  mostrar('app');
  go(location.hash.slice(1) || 'inicio');
}

async function cargarDatos(only) {
  const names = only || Object.keys(TABLES);
  const res = await Promise.all(names.map(t => sb.from(t).select(TABLES[t])));
  res.forEach((r, i) => { if (r.error) throw new Error(names[i] + ': ' + r.error.message); DB[names[i]] = r.data || []; });
}

function equipoActual() {
  const cod = ME.cod_equipo || (DB.dirige.find(d => d.dni_ct === ME.dni) || {}).cod_equipo || DB.equipo[0]?.cod_equipo;
  return find('equipo', 'cod_equipo', cod);
}

/* ---------- Navegación ---------- */
const VIEWS = [['inicio', 'Hoy'], ['wellness', 'Wellness'], ['plan', 'Planificación'], ['sesiones', 'Sesiones'], ['cargas', 'Cargas'], ['partidos', 'Partidos'], ['tests', 'Tests'], ['salud', 'Lesiones'], ['equipo', 'Equipo'], ['tablas', 'Tablas']];
function go(v) {
  if (!VIEWS.some(x => x[0] === v)) v = 'inicio';
  if (v === 'tablas' && !isCT()) v = 'inicio';
  S.view = v;
  $('#tabs').innerHTML = VIEWS.filter(([k]) => k !== 'tablas' || isCT()).map(([k, l]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ''}>${l}</a>`).join('');
  $('#view').innerHTML = R[v]();
  (AFTER[v] || (() => { }))();
}
addEventListener('hashchange', () => { if (ME) { go(location.hash.slice(1)); scrollTo(0, 0); } });
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const [k, v] = a.dataset.act.split(':'); S.sel[k] = v;
  if (a.tagName !== 'A') go(S.view);
});

/* ---------- Gráficos y tablas ---------- */
function bars(items, { unit = '', w = 560, h = 190 } = {}) {
  if (!items.length) return empty('Sin datos todavía.');
  const max = Math.max(...items.map(i => i.v)) * 1.15 || 1, pl = 36, pb = 30, pt = 14, bw = (w - pl - 10) / items.length;
  const ticks = [0, .5, 1].map(f => Math.round(max * f / 1.15));
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">`;
  ticks.forEach(t => { const y = h - pb - (t / max) * (h - pb - pt); s += `<line class="gl" x1="${pl}" x2="${w - 6}" y1="${y}" y2="${y}"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end">${t}</text>`; });
  items.forEach((it, i) => {
    const bh = (it.v / max) * (h - pb - pt), x = pl + i * bw + bw * .18, y = h - pb - bh;
    s += `<rect class="bar ${it.hl ? 'hl' : ''}" x="${x}" y="${y}" width="${bw * .64}" height="${bh}" rx="3"/><text class="vl" x="${x + bw * .32}" y="${y - 4}" text-anchor="middle">${fmt(it.v)}${unit}</text><text x="${x + bw * .32}" y="${h - 10}" text-anchor="middle">${esc(it.l)}</text>`;
  });
  return s + '</svg>';
}
const table = (rows, cols) => `<div class="tbl"><table><thead><tr>${cols.map(c => `<th class="${c.n ? 'n' : ''}">${c.h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c.n ? 'n' : ''}">${c.f ? c.f(r) : esc(r[c.k] ?? '–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ---------- Datos derivados ---------- */
const proximas = () => DB.sesion.filter(s => s.estado === 'Planificada' && s.fecha >= TODAY()).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
const microDe = fecha => DB.microciclo.find(m => m.fecha_inicio <= fecha && m.fecha_fin >= fecha);
const miWell = cod => DB.asiste.find(a => a.cod_sesion === cod && a.dni_jugador === ME.dni);
const plantilla = () => { const eq = equipoActual(); return DB.jugador.filter(j => !eq || j.cod_equipo === eq.cod_equipo).sort((a, b) => num(a.dorsal) - num(b.dorsal)); };

/* ---------- Vistas ---------- */
const R = {}, AFTER = {};

R.inicio = () => {
  const hoy = dObj(TODAY());
  const next = proximas()[0];
  const tareas = next ? DB.compone.filter(c => c.cod_sesion === next.cod_sesion).sort((a, b) => a.orden - b.orden) : [];
  const lastM = DB.partido.filter(p => p.fecha <= TODAY()).sort(byDate('fecha')).pop();
  const mic = microDe(TODAY());
  const weekSes = mic ? DB.sesion.filter(s => s.cod_microciclo === mic.cod_microciclo) : [];
  const weekA = DB.asiste.filter(a => weekSes.some(s => s.cod_sesion === a.cod_sesion) && conCarga(a));
  const carga = weekA.reduce((t, a) => t + srpe(a), 0);

  let side;
  if (isCT()) {
    const activas = DB.diagnostica.filter(d => !d.fecha_alta || d.fecha_alta > TODAY());
    const pl = plantilla();
    const resp = next ? DB.asiste.filter(a => a.cod_sesion === next.cod_sesion && tieneWell(a)) : [];
    side = `<div class="card"><div class="eyebrow">Estado de la plantilla</div><h3>Disponibilidad</h3>
      <div class="stats"><div class="stat"><div class="v">${pl.length - activas.length}/${pl.length}</div><div class="l">disponibles</div></div><div class="stat"><div class="v">${activas.length}</div><div class="l">lesionados</div></div>
      ${next ? `<div class="stat"><div class="v">${resp.length}/${pl.length}</div><div class="l">wellness enviados</div></div>` : ''}</div>
      <p style="margin:12px 0 0"><a href="#wellness" style="color:var(--accent);font-weight:700">Ver el wellness de la plantilla</a></p></div>`;
  } else {
    const done = next && miWell(next.cod_sesion) && tieneWell(miWell(next.cod_sesion));
    side = `<div class="card"><div class="eyebrow">Antes de entrenar</div><h3>Wellness ${next ? (done ? '<span class="pill p-ok">Enviado</span>' : '<span class="pill p-warn">Pendiente</span>') : ''}</h3>
      ${next ? `<p class="muted" style="margin:0 0 10px">Rellénalo antes de la sesión del ${DIAS_L[dObj(next.fecha).getDay()]} ${dShort(next.fecha)}.</p>
      <a class="btn" href="#wellness">${done ? 'Ver o cambiar mis respuestas' : 'Rellenar ahora'}</a>` : `<p class="muted" style="margin:0">No hay ninguna sesión planificada todavía. Cuando el cuerpo técnico la cree, podrás rellenarlo.</p>`}</div>`;
  }

  return head('Hola, ' + esc(ME.nombre), DIAS_L[hoy.getDay()] + ' ' + hoy.getDate() + ' de ' + MES_L[hoy.getMonth()] + (mic ? ' · Semana ' + mic.num_semana + ' (' + (mic.tipo || '').toLowerCase() + ')' : '')) +
    `<div class="grid">
    ${next ? `<div class="card hero"><div class="eyebrow">Próxima sesión</div>
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px"><div class="big" style="white-space:nowrap">${DIAS[dObj(next.fecha).getDay()]} ${dObj(next.fecha).getDate()}</div><div><b>${esc(next.tipo)}</b><br><span class="muted">${hhmm(next.hora)} · ${esc(next.duracion_min)} min · ${esc(next.lugar)}</span></div></div>
      <p style="margin:0 0 10px">${esc(next.objetivo)}</p>
      ${tareas.length ? `<ul class="list">${tareas.map(t => { const e = ej(t.cod_ejercicio); return `<li class="row" style="background:rgba(255,255,255,.1)"><span class="grow"><span class="t">${esc(e.nombre)}</span><br><span class="s" style="color:inherit;opacity:.75">${t.series} × ${t.repeticiones} · ${fmt(t.duracion_serie_min)} min · descanso ${fmt(t.descanso_min)} min</span></span><span class="pill p-acc">RPE ${fmt(t.rpe_previsto)}</span></li>`; }).join('')}</ul>` : ''}
      <p style="margin:12px 0 0"><a href="#sesiones" data-act="ses:${next.cod_sesion}" style="color:#ffd2b3;font-weight:700">Ver la sesión completa</a></p></div>`
      : `<div class="card hero"><div class="eyebrow">Próxima sesión</div><h3>Sin sesiones planificadas</h3><p class="muted" style="margin:0">${isCT() ? 'Crea la próxima sesión en la pestaña Sesiones para que los jugadores puedan rellenar el wellness.' : 'El cuerpo técnico aún no ha publicado la próxima sesión.'}</p>${isCT() ? '<p style="margin:12px 0 0"><a class="btn" href="#sesiones">Planificar sesión</a></p>' : ''}</div>`}
    ${side}
    ${mic ? `<div class="card"><div class="eyebrow">Esta semana · ${isCT() ? 'toda la plantilla' : 'tú'}</div><h3>Carga acumulada</h3>
      <div class="stats"><div class="stat"><div class="v">${fmt(carga)}</div><div class="l">UA (RPE × min)</div></div><div class="stat"><div class="v">${fmt(mic.carga_planificada_ua)}</div><div class="l">UA planificadas${isCT() ? ' por jugador' : ''}</div></div><div class="stat"><div class="v">${weekSes.filter(s => s.estado === 'Realizada').length}/${weekSes.length}</div><div class="l">sesiones hechas</div></div></div>
      <p class="note">${esc(mic.objetivo)}</p></div>` : ''}
    ${lastM ? `<div class="card"><div class="eyebrow">Último partido · ${esc(lastM.competicion)} ${esc(lastM.jornada)}</div><h3>${esc(lastM.condicion === 'Local' ? 'Atlántico FS – ' + lastM.rival : lastM.rival + ' – Atlántico FS')}</h3>
      <div class="big">${lastM.condicion === 'Local' ? lastM.goles_favor + ' – ' + lastM.goles_contra : lastM.goles_contra + ' – ' + lastM.goles_favor}</div>
      <p class="muted">${dShort(lastM.fecha)} · ${esc(lastM.pabellon)}</p>
      ${(() => { const m = DB.juega.find(j => j.cod_partido === lastM.cod_partido && j.dni_jugador === ME.dni); return m ? `<div class="stats"><div class="stat"><div class="v">${m.goles}</div><div class="l">goles</div></div><div class="stat"><div class="v">${fmt(m.minutos_jugados)}</div><div class="l">minutos</div></div><div class="stat"><div class="v">${fmt(m.valoracion)}</div><div class="l">valoración</div></div></div>` : ''; })()}
      <p style="margin:10px 0 0"><a href="#partidos" data-act="par:${lastM.cod_partido}" style="color:var(--accent);font-weight:700">Ver estadísticas</a></p></div>` : ''}
  </div>`;
};

/* ----- Wellness ----- */
R.wellness = () => isCT() ? wellnessCT() : wellnessJugador();

function wellnessJugador() {
  const prox = proximas();
  const cod = S.sel.wses && prox.some(s => s.cod_sesion === S.sel.wses) ? S.sel.wses : prox[0]?.cod_sesion;
  const s = cod && ses(cod);
  const mine = s && miWell(s.cod_sesion);
  const val = k => mine && mine[k] !== null && mine[k] !== undefined ? num(mine[k]) : null;
  const hist = DB.asiste.filter(a => a.dni_jugador === ME.dni && tieneWell(a)).map(a => ({ ...a, _f: ses(a.cod_sesion)?.fecha || '' })).sort(byDate('_f')).reverse();

  const form = s ? `<div class="card"><div class="eyebrow">Antes de la sesión del ${DIAS_L[dObj(s.fecha).getDay()]} ${dShort(s.fecha)} · ${hhmm(s.hora)}</div>
    <h3>Cuestionario de bienestar ${mine && tieneWell(mine) ? '<span class="pill p-ok">Enviado</span>' : '<span class="pill p-warn">Pendiente</span>'}</h3>
    ${prox.length > 1 ? `<label class="field" style="margin-bottom:10px">Sesión<select class="inp" id="w-ses">${prox.map(x => `<option value="${x.cod_sesion}" ${x.cod_sesion === s.cod_sesion ? 'selected' : ''}>${DIAS[dObj(x.fecha).getDay()]} ${dShort(x.fecha)} · ${esc(x.tipo)}</option>`).join('')}</select></label>` : ''}
    <form class="well" id="wellform"><p class="muted" style="margin:0">1 = muy mal · 5 = muy bien. En fatiga, dolor y estrés, 5 significa que no tienes nada.</p>
    <div class="scale"><label for="w-h">Horas de sueño</label><input id="w-h" name="horas_sueno" type="number" min="0" max="14" step="0.5" inputmode="decimal" required value="${val('horas_sueno') ?? 8}" style="width:100px"></div>
    ${WELL.map(([k, l]) => `<div class="scale"><span>${l}</span><div class="opts">${[1, 2, 3, 4, 5].map(v => `<input type="radio" name="${k}" id="w-${k}-${v}" value="${v}" required ${val(k) === v ? 'checked' : ''}><label class="o" for="w-${k}-${v}">${v}</label>`).join('')}</div></div>`).join('')}
    <button class="btn" type="submit">${mine && tieneWell(mine) ? 'Actualizar respuestas' : 'Enviar al cuerpo técnico'}</button></form></div>`
    : `<div class="card"><h3>Cuestionario de bienestar</h3>${empty('No hay ninguna sesión planificada. Cuando el cuerpo técnico publique la próxima, podrás rellenar aquí tu wellness.')}</div>`;

  return head('Wellness', 'Tu estado antes de cada entrenamiento') + `<div class="grid">${form}
    <div class="card"><h3>Mis respuestas</h3>
    ${hist.length ? table(hist, [{ h: 'Sesión', f: a => dShort(a._f) }, { h: 'Sueño (h)', f: a => fmt(a.horas_sueno), n: 1 }, ...WELL.map(([k, l]) => ({ h: l, f: a => dots(a[k]) }))]) : empty('Aún no has enviado ningún cuestionario.')}</div></div>`;
}
AFTER.wellness = () => {
  const sel = $('#w-ses'); if (sel) sel.onchange = () => { S.sel.wses = sel.value; go('wellness'); };
  const f = $('#wellform'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const cod = $('#w-ses')?.value || proximas()[0]?.cod_sesion; if (!cod) return;
    const fd = new FormData(f), row = { horas_sueno: Number(String(fd.get('horas_sueno')).replace(',', '.')) };
    WELL.forEach(([k]) => row[k] = Number(fd.get(k)));
    const b = f.querySelector('button[type=submit]'); b.disabled = true;
    const exists = miWell(cod);
    const q = exists
      ? sb.from('asiste').update(row).eq('cod_sesion', cod).eq('dni_jugador', ME.dni)
      : sb.from('asiste').insert({ cod_sesion: cod, dni_jugador: ME.dni, ...row });
    const { error } = await q;
    b.disabled = false;
    if (error) return toast('No se ha podido guardar: ' + error.message);
    await cargarDatos(['asiste']);
    toast('Wellness guardado. ¡Gracias!'); go('wellness');
  };
};

function wellnessCT() {
  const prox = proximas();
  const realizadas = DB.sesion.filter(s => s.fecha <= TODAY()).sort(byDate('fecha')).reverse();
  const opciones = [...prox, ...realizadas.filter(s => !prox.includes(s))];
  const cod = S.sel.wses && opciones.some(s => s.cod_sesion === S.sel.wses) ? S.sel.wses : opciones[0]?.cod_sesion;
  const s = cod && ses(cod);
  const pl = plantilla();
  const filas = pl.map(j => ({ j, a: s ? DB.asiste.find(a => a.cod_sesion === s.cod_sesion && a.dni_jugador === j.dni) : null }));
  const env = filas.filter(f => f.a && tieneWell(f.a));
  const alerta = f => { const m = f.a ? wellMedia(f.a) : null; return m === null ? null : m < 3 ? 'bad' : m < 3.5 ? 'warn' : 'ok'; };

  return head('Wellness de la plantilla', 'Cómo llegan los jugadores a cada sesión') +
    (s ? `<div class="card" style="margin-bottom:14px"><label class="field">Sesión<select class="inp" id="w-ses">${opciones.map(x => `<option value="${x.cod_sesion}" ${x.cod_sesion === s.cod_sesion ? 'selected' : ''}>${DIAS[dObj(x.fecha).getDay()]} ${dShort(x.fecha)} · ${esc(x.tipo)} · ${esc(x.estado)}</option>`).join('')}</select></label>
    <div class="stats" style="margin-top:12px"><div class="stat"><div class="v">${env.length}/${pl.length}</div><div class="l">han respondido</div></div>
    <div class="stat"><div class="v">${filas.filter(f => alerta(f) === 'bad').length}</div><div class="l">en alerta (media &lt; 3)</div></div></div></div>
    <div class="card"><h3>Respuestas</h3>${table(filas, [
      { h: 'Jugador', f: f => '#' + esc(f.j.dorsal) + ' ' + esc(f.j.nombre + ' ' + (f.j.apellidos || '').split(' ')[0]) },
      { h: 'Estado', f: f => { const a = alerta(f); return a === null ? '<span class="pill p-mut">Sin enviar</span>' : `<span class="pill p-${a}">${a === 'bad' ? 'Alerta' : a === 'warn' ? 'Vigilar' : 'Bien'}</span>`; } },
      { h: 'Media', f: f => f.a && tieneWell(f.a) ? fmt(wellMedia(f.a), 1) : '–', n: 1 },
      { h: 'Sueño (h)', f: f => f.a ? fmt(f.a.horas_sueno) : '–', n: 1 },
      ...WELL.map(([k, l]) => ({ h: l, f: f => f.a ? dots(f.a[k]) : '<span class="muted">–</span>' }))])}
      <p class="note">Escalas de 1 (muy mal) a 5 (muy bien). Alerta si la media es menor que 3; vigilar si es menor que 3,5.</p>
      <p><button class="btn ghost" id="w-refresh" type="button">Actualizar</button></p></div>`
      : `<div class="card">${empty('No hay sesiones. Crea una en la pestaña Sesiones.')}</div>`);
}
const afterWellJugador = AFTER.wellness;
AFTER.wellness = () => {
  if (!isCT()) return afterWellJugador();
  const sel = $('#w-ses'); if (sel) sel.onchange = () => { S.sel.wses = sel.value; go('wellness'); };
  const r = $('#w-refresh'); if (r) r.onclick = async () => { r.disabled = true; await cargarDatos(['asiste']); go('wellness'); toast('Datos actualizados'); };
};

/* ----- Planificación ----- */
R.plan = () => {
  const eq = equipoActual();
  const mac = DB.macrociclo.find(m => m.cod_equipo === eq?.cod_equipo) || DB.macrociclo[0];
  if (!mac) return head('Planificación') + empty('No hay macrociclo creado para este equipo.');
  const t0 = +dObj(mac.fecha_inicio), t1 = +dObj(mac.fecha_fin), pct = d => Math.max(0, Math.min(100, (+dObj(d) - t0) / (t1 - t0) * 100));
  const mesos = DB.mesociclo.filter(m => m.cod_macrociclo === mac.cod_macrociclo).sort(byDate('fecha_inicio'));
  const actual = mesos.find(m => m.fecha_inicio <= TODAY() && m.fecha_fin >= TODAY());
  const me = mesos.find(m => m.cod_mesociclo === S.sel.meso) || actual || mesos[0];
  const mics = me ? DB.microciclo.filter(m => m.cod_mesociclo === me.cod_mesociclo).sort(byDate('fecha_inicio')) : [];
  const meses = []; for (let d = dObj(mac.fecha_inicio); d <= dObj(mac.fecha_fin); d.setMonth(d.getMonth() + 2)) meses.push(MES[d.getMonth()]);
  return head('Planificación', esc(mac.nombre) + ' · ' + esc(mac.modelo_periodizacion)) +
    `<div class="card"><div class="eyebrow">Macrociclo · ${dShort(mac.fecha_inicio)} – ${dShort(mac.fecha_fin)}</div><h3>${esc(mac.objetivo_general)}</h3>
    <div class="timeline">${mesos.map(m => { const a = pct(m.fecha_inicio), b = pct(m.fecha_fin); return `<button class="seg ${esc(m.tipo)}" style="left:${a}%;width:${b - a}%" data-act="meso:${m.cod_mesociclo}" title="${esc(m.nombre)}">${esc(m.nombre)}</button>`; }).join('')}<div class="today" style="left:${pct(TODAY())}%" title="Hoy"></div></div>
    <div class="axis">${meses.map(m => `<span>${m}</span>`).join('')}</div>
    <p class="note">La línea naranja marca hoy. Toca un mesociclo para ver sus semanas.</p></div>
  ${me ? `<div class="grid" style="margin-top:14px">
    <div class="card"><div class="eyebrow">Mesociclo · ${esc(me.tipo)}</div><h3>${esc(me.nombre)}</h3>
      <dl class="kv"><dt>Fechas</dt><dd>${dShort(me.fecha_inicio)} – ${dShort(me.fecha_fin)}</dd><dt>Objetivo</dt><dd>${esc(me.objetivo)}</dd></dl></div>
    <div class="card wide"><div class="eyebrow">Microciclos (semanas)</div><h3>Semanas de ${esc(me.nombre)}</h3>
      ${mics.length ? `<ul class="list">${mics.map(mc => {
      const ss = DB.sesion.filter(s => s.cod_microciclo === mc.cod_microciclo).sort(byDate('fecha')), pp = DB.partido.filter(p => p.cod_microciclo === mc.cod_microciclo);
      const real = DB.asiste.filter(a => ss.some(s => s.cod_sesion === a.cod_sesion) && conCarga(a)); const nj = new Set(real.map(a => a.dni_jugador)).size;
      const media = nj ? Math.round(real.reduce((t, a) => t + srpe(a), 0) / nj) : 0;
      return `<li class="row" style="flex-wrap:wrap"><div class="date"><b>S${mc.num_semana}</b><span>${MES[dObj(mc.fecha_inicio).getMonth()]}</span></div><div class="grow"><span class="t">${dShort(mc.fecha_inicio)} – ${dShort(mc.fecha_fin)} <span class="pill ${mc.tipo === 'Carga' ? 'p-warn' : 'p-mut'}">${esc(mc.tipo)}</span></span><br><span class="s">${esc(mc.objetivo)}</span><br><span class="s">${ss.length} sesiones · ${pp.length} partidos${pp.length ? ' (' + pp.map(p => esc(p.rival)).join(', ') + ')' : ''} · plan ${fmt(mc.carga_planificada_ua)} UA${media ? ' · real ' + media + ' UA/jugador' : ''}</span></div>${ss.map(s => `<a class="pill ${s.estado === 'Realizada' ? 'p-ok' : 'p-acc'}" href="#sesiones" data-act="ses:${s.cod_sesion}" style="text-decoration:none">${DIAS[dObj(s.fecha).getDay()]} ${dObj(s.fecha).getDate()}</a>`).join(' ')}</li>`;
    }).join('')}</ul>` : empty('Este mesociclo todavía no tiene semanas creadas.')}
    </div></div>` : ''}`;
};

/* ----- Sesiones ----- */
R.sesiones = () => {
  const list = DB.sesion.slice().sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')));
  const nueva = isCT() ? `<div class="card wide" id="nueva-card" ${S.sel.nueva === '1' ? '' : 'hidden'}><h3>Nueva sesión</h3>
    <form class="f" id="f-ses"><div class="fgrid">
      <label class="field">Fecha<input type="date" name="fecha" required value="${TODAY()}"></label>
      <label class="field">Hora<input type="time" name="hora" required value="19:30"></label>
      <label class="field">Duración (min)<input type="number" name="duracion_min" min="10" max="240" required value="90"></label>
      <label class="field">Tipo<select name="tipo">${['Física-táctica', 'Táctica', 'Técnica', 'Física', 'Recuperación', 'Activación'].map(t => `<option>${t}</option>`).join('')}</select></label>
      <label class="field">RPE previsto<input type="number" name="rpe_previsto" min="1" max="10" value="6"></label>
      <label class="field">Lugar<input name="lugar" value="Pabellón municipal"></label></div>
      <label class="field">Objetivo<input name="objetivo" required placeholder="Ej.: Salida de presión y finalizaciones"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Publicar sesión</button><button class="btn ghost" type="button" data-act="nueva:0">Cancelar</button></div>
      <p class="note" style="margin:0">Al publicarla, los jugadores podrán rellenar su wellness para esta sesión.</p></form></div>` : '';
  if (!list.length) return head('Sesiones', '', isCT() && S.sel.nueva !== '1' ? `<button class="btn" data-act="nueva:1">+ Nueva sesión</button>` : '') + `<div class="grid">${nueva}<div class="card">${empty('Aún no hay sesiones.')}</div></div>`;
  const s = ses(S.sel.ses) || proximas()[0] || list[0];
  const tareas = DB.compone.filter(c => c.cod_sesion === s.cod_sesion).sort((a, b) => a.orden - b.orden);
  const asis = DB.asiste.filter(a => a.cod_sesion === s.cod_sesion && conCarga(a));
  const exe = DB.ejecuta.filter(x => x.fecha === s.fecha && tareas.some(t => t.cod_ejercicio === x.cod_ejercicio));
  const resp = ct(s.dni_ct);
  return head('Sesiones', 'Las que vienen y las que ya se hicieron', isCT() && S.sel.nueva !== '1' ? `<button class="btn" data-act="nueva:1">+ Nueva sesión</button>` : '') +
    `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">${nueva}
    <div class="card"><h3>Calendario</h3><ul class="list">${list.map(x => `<li><button class="row btnrow ${x.cod_sesion === s.cod_sesion ? 'sel' : ''}" data-act="ses:${x.cod_sesion}">${dateBox(x.fecha)}<span class="grow"><span class="t">${esc(x.tipo)}</span><br><span class="s">${esc(x.objetivo)}</span></span>${estadoPill(x.estado)}</button></li>`).join('')}</ul></div>
    <div class="card"><div class="eyebrow">${esc(s.cod_sesion)} · ${DIAS[dObj(s.fecha).getDay()]} ${dShort(s.fecha)} · ${hhmm(s.hora)}</div><h3>${esc(s.tipo)} ${estadoPill(s.estado)}</h3>
      <dl class="kv"><dt>Objetivo</dt><dd>${esc(s.objetivo)}</dd><dt>Duración</dt><dd>${esc(s.duracion_min)} min · ${esc(s.lugar)}</dd><dt>RPE previsto</dt><dd>${fmt(s.rpe_previsto)} / 10</dd>${resp ? `<dt>Planifica</dt><dd>${esc(resp.nombre + ' ' + resp.apellidos)} (${esc(resp.cargo)})</dd>` : ''}</dl>
      ${isCT() ? `<p style="margin:12px 0 0">${s.estado === 'Planificada' ? `<button class="btn ghost" id="marcar" data-cod="${s.cod_sesion}" data-estado="Realizada">Marcar como realizada</button>` : `<button class="btn ghost" id="marcar" data-cod="${s.cod_sesion}" data-estado="Planificada">Volver a planificada</button>`}</p>` : ''}
      ${tareas.length ? `<h3 style="margin-top:16px;font-size:1.05rem">Tareas</h3>
      <ul class="list">${tareas.map(t => { const e = ej(t.cod_ejercicio); return `<li class="row"><span class="dorsal" style="width:30px;height:30px;font-size:1rem">${t.orden}</span><span class="grow"><span class="t">${esc(e.nombre)}</span> <span class="pill p-mut">${esc(e.contenido)}</span><br><span class="s">${esc(t.parte)} · ${t.series} series × ${t.repeticiones} · ${fmt(t.duracion_serie_min)} min · descanso ${fmt(t.descanso_min)} min · ${esc(t.velocidad_ejecucion)}</span><br><span class="s">${esc(e.descripcion)} · Material: ${esc(e.material)}</span></span><span class="pill p-acc">RPE ${fmt(t.rpe_previsto)}</span></li>`; }).join('')}</ul>` : ''}
      ${s.estado === 'Realizada' ? `<h3 style="margin-top:16px;font-size:1.05rem">${isCT() ? 'Carga de cada jugador' : 'Tu carga'}</h3>
        ${asis.length ? table(asis, [{ h: 'Jugador', f: a => esc(jname(a.dni_jugador)) }, { h: 'Min', f: a => fmt(a.minutos), n: 1 }, { h: 'RPE', f: a => fmt(a.rpe), n: 1 }, { h: 'sRPE (UA)', f: a => fmt(srpe(a)), n: 1 }, { h: 'FC media', k: 'fc_media_ppm', n: 1 }, { h: 'FC máx', k: 'fc_max_ppm', n: 1 }, { h: 'Dist. (m)', f: a => fmt(a.distancia_total_m), n: 1 }, { h: 'Alta int. (m)', f: a => fmt(a.distancia_alta_intensidad_m), n: 1 }, { h: 'Sprints', k: 'sprints', n: 1 }, { h: 'Acel.', k: 'aceleraciones', n: 1 }, { h: 'Decel.', k: 'deceleraciones', n: 1 }, { h: 'Notas', k: 'observaciones' }]) : empty('Todavía no hay datos de carga para esta sesión.')}
        ${exe.length ? `<h3 style="margin-top:16px;font-size:1.05rem">Fuerza ejecutada</h3>` + table(exe, [{ h: 'Jugador', f: x => esc(jname(x.dni_jugador)) }, { h: 'Ejercicio', f: x => esc(ej(x.cod_ejercicio).nombre) }, { h: 'Series', k: 'series_realizadas', n: 1 }, { h: 'Reps', k: 'repeticiones_realizadas', n: 1 }, { h: 'Kg', f: x => fmt(x.carga_kg), n: 1 }, { h: '%1RM', f: x => fmt(x.porcentaje_1rm), n: 1 }, { h: 'm/s', f: x => fmt(x.velocidad_media_ms), n: 1 }, { h: 'RPE', f: x => fmt(x.rpe), n: 1 }]) : ''}` :
      `<p class="note">Cuando se haga la sesión aparecerán aquí la carga y la fuerza ejecutada.</p>`}
    </div></div>`;
};
AFTER.sesiones = () => {
  const f = $('#f-ses');
  if (f) f.onsubmit = async e => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(f));
    const cod = 'S' + fd.fecha.replace(/-/g, '').slice(2) + fd.hora.replace(':', '');
    if (ses(cod)) return toast('Ya hay una sesión ese día a esa hora.');
    const mic = microDe(fd.fecha);
    const row = { cod_sesion: cod, fecha: fd.fecha, hora: fd.hora, duracion_min: Number(fd.duracion_min), lugar: fd.lugar, tipo: fd.tipo, objetivo: fd.objetivo, rpe_previsto: Number(fd.rpe_previsto) || null, estado: 'Planificada', cod_microciclo: mic?.cod_microciclo || null, dni_ct: ME.dni };
    const b = f.querySelector('button[type=submit]'); b.disabled = true;
    const { error } = await sb.from('sesion').insert(row);
    b.disabled = false;
    if (error) return toast('No se ha podido crear: ' + error.message);
    await cargarDatos(['sesion']); S.sel.nueva = '0'; S.sel.ses = cod; toast('Sesión publicada'); go('sesiones');
  };
  const m = $('#marcar');
  if (m) m.onclick = async () => {
    m.disabled = true;
    const { error } = await sb.from('sesion').update({ estado: m.dataset.estado }).eq('cod_sesion', m.dataset.cod);
    if (error) { m.disabled = false; return toast('No se ha podido cambiar: ' + error.message); }
    await cargarDatos(['sesion']); toast('Sesión actualizada'); go('sesiones');
  };
};

/* ----- Cargas ----- */
R.cargas = () => {
  const pl = plantilla();
  const who = isCT() ? (S.sel.jug || pl[0]?.dni) : ME.dni;
  const rows = DB.asiste.filter(a => a.dni_jugador === who && conCarga(a)).map(a => ({ ...a, _f: ses(a.cod_sesion)?.fecha || '' })).sort(byDate('_f'));
  const exe = DB.ejecuta.filter(x => x.dni_jugador === who).sort(byDate('fecha'));
  const team = pl.map(j => ({ l: '#' + j.dorsal, v: DB.asiste.filter(a => a.dni_jugador === j.dni && conCarga(a)).reduce((t, a) => t + srpe(a), 0), hl: j.dni === who }));
  return head('Cargas', isCT() ? 'Elige un jugador para ver su detalle' : 'Lo que te ha costado cada entrenamiento') +
    (isCT() ? `<div class="seltool">${pl.map(j => `<button data-act="jug:${j.dni}" aria-pressed="${j.dni === who}">#${j.dorsal} ${esc(j.nombre)}</button>`).join('')}</div>` : '') +
    `<div class="grid">
    <div class="card"><div class="eyebrow">Carga interna por sesión · ${esc(jname(who))}</div><h3>sRPE = RPE × minutos</h3>
      ${bars(rows.map(a => ({ l: dShort(a._f), v: srpe(a) })))}<p class="note">En unidades arbitrarias (UA).</p></div>
    ${isCT() ? `<div class="card"><div class="eyebrow">Temporada · plantilla</div><h3>Comparativa de carga</h3>${bars(team)}<p class="note">En naranja, el jugador seleccionado.</p></div>` : ''}
    <div class="card wide"><h3>Carga externa y fisiológica</h3>
      ${rows.length ? table(rows, [{ h: 'Fecha', f: a => dShort(a._f) }, { h: 'Sesión', f: a => esc(ses(a.cod_sesion)?.tipo) }, { h: 'Min', f: a => fmt(a.minutos), n: 1 }, { h: 'RPE', f: a => fmt(a.rpe), n: 1 }, { h: 'sRPE', f: a => fmt(srpe(a)), n: 1 }, { h: 'FC media', k: 'fc_media_ppm', n: 1 }, { h: 'FC máx', k: 'fc_max_ppm', n: 1 }, { h: 'Distancia (m)', f: a => fmt(a.distancia_total_m), n: 1 }, { h: '>18 km/h (m)', f: a => fmt(a.distancia_alta_intensidad_m), n: 1 }, { h: 'Sprints', k: 'sprints', n: 1 }, { h: 'Acel.', k: 'aceleraciones', n: 1 }, { h: 'Decel.', k: 'deceleraciones', n: 1 }]) : empty('Sin sesiones registradas.')}</div>
    <div class="card wide"><h3>Fuerza individualizada</h3>
      ${exe.length ? table(exe, [{ h: 'Fecha', f: x => dShort(x.fecha) }, { h: 'Ejercicio', f: x => esc(ej(x.cod_ejercicio).nombre) }, { h: 'Series', k: 'series_realizadas', n: 1 }, { h: 'Reps', k: 'repeticiones_realizadas', n: 1 }, { h: 'Kg', f: x => fmt(x.carga_kg), n: 1 }, { h: '%1RM', f: x => fmt(x.porcentaje_1rm), n: 1 }, { h: 'Vel. media (m/s)', f: x => fmt(x.velocidad_media_ms), n: 1 }, { h: 'RPE', f: x => fmt(x.rpe), n: 1 }]) : empty('Sin ejercicios de fuerza registrados.')}</div>
  </div>`;
};

/* ----- Partidos ----- */
R.partidos = () => {
  const list = DB.partido.slice().sort(byDate('fecha')).reverse();
  if (!list.length) return head('Partidos') + empty('Aún no hay partidos.');
  const p = find('partido', 'cod_partido', S.sel.par) || list[0];
  const st = DB.juega.filter(j => j.cod_partido === p.cod_partido);
  const res = num(p.goles_favor) > num(p.goles_contra) ? ['Victoria', 'p-ok'] : num(p.goles_favor) < num(p.goles_contra) ? ['Derrota', 'p-bad'] : ['Empate', 'p-warn'];
  const quien = isCT() ? plantilla() : DB.jugador.filter(j => j.dni === ME.dni);
  const tot = quien.map(j => { const r = DB.juega.filter(x => x.dni_jugador === j.dni); return { j, pj: r.length, min: r.reduce((t, x) => t + num(x.minutos_jugados), 0), g: r.reduce((t, x) => t + num(x.goles), 0), a: r.reduce((t, x) => t + num(x.asistencias), 0), par: r.reduce((t, x) => t + num(x.paradas), 0), val: r.length ? r.reduce((t, x) => t + num(x.valoracion), 0) / r.length : null }; });
  const sn = v => v ? 'Sí' : 'No';
  return head('Partidos', 'Resultados y estadísticas de fútbol sala') +
    `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
    <div class="card"><h3>Resultados</h3><ul class="list">${list.map(x => `<li><button class="row btnrow ${x.cod_partido === p.cod_partido ? 'sel' : ''}" data-act="par:${x.cod_partido}">${dateBox(x.fecha)}<span class="grow"><span class="t">${x.condicion === 'Local' ? 'vs' : 'en'} ${esc(x.rival)}</span><br><span class="s">${esc(x.competicion)} · ${esc(x.jornada)}</span></span><span class="big" style="font-size:1.5rem">${x.goles_favor ?? '–'}–${x.goles_contra ?? '–'}</span></button></li>`).join('')}</ul></div>
    <div class="card hero"><div class="eyebrow">${esc(p.competicion)} · ${esc(p.jornada)} · ${dShort(p.fecha)} ${hhmm(p.hora)}</div><h3>${esc(p.condicion === 'Local' ? 'Atlántico FS vs ' + p.rival : p.rival + ' vs Atlántico FS')}</h3>
      <div style="display:flex;align-items:center;gap:14px"><div class="big">${p.goles_favor ?? '–'} – ${p.goles_contra ?? '–'}</div><span class="pill ${res[1]}">${res[0]}</span></div>
      <dl class="kv" style="margin-top:10px"><dt>Pabellón</dt><dd>${esc(p.pabellon)}</dd><dt>Faltas del equipo</dt><dd>${fmt(p.faltas_cometidas)}</dd></dl></div>
    <div class="card wide"><h3>${isCT() ? 'Estadísticas por jugador' : 'Tus estadísticas'}</h3>
      ${st.length ? table(st, [{ h: 'Jugador', f: x => esc(jname(x.dni_jugador)) }, { h: 'Titular', f: x => sn(x.titular) }, { h: 'Min', f: x => fmt(x.minutos_jugados), n: 1 }, { h: 'Rot.', k: 'rotaciones', n: 1 }, { h: 'Goles', k: 'goles', n: 1 }, { h: 'Asist.', k: 'asistencias', n: 1 }, { h: 'Tiros puerta', k: 'tiros_a_puerta', n: 1 }, { h: 'Tiros fuera', k: 'tiros_fuera', n: 1 }, { h: 'Pérd.', k: 'perdidas', n: 1 }, { h: 'Recup.', k: 'recuperaciones', n: 1 }, { h: 'Faltas', k: 'faltas_cometidas', n: 1 }, { h: 'TA', k: 'tarjetas_amarillas', n: 1 }, { h: 'TR', f: x => sn(x.tarjeta_roja) }, { h: 'Paradas', k: 'paradas', n: 1 }, { h: 'GE', k: 'goles_encajados', n: 1 }, { h: 'RPE', f: x => fmt(x.rpe), n: 1 }, { h: 'Dist. (m)', f: x => fmt(x.distancia_total_m), n: 1 }, { h: 'Sprints', k: 'sprints', n: 1 }, { h: 'Val.', f: x => fmt(x.valoracion), n: 1 }]) : empty(isCT() ? 'No hay estadísticas de este partido.' : 'No tienes estadísticas en este partido.')}</div>
    <div class="card wide"><h3>Acumulado de temporada</h3>
      ${table(tot, [{ h: 'Jugador', f: x => '#' + x.j.dorsal + ' ' + esc(x.j.nombre + ' ' + x.j.apellidos) }, { h: 'Posición', f: x => esc(x.j.posicion) }, { h: 'PJ', k: 'pj', n: 1 }, { h: 'Minutos', f: x => fmt(x.min, 1), n: 1 }, { h: 'Goles', k: 'g', n: 1 }, { h: 'Asist.', k: 'a', n: 1 }, { h: 'Paradas', k: 'par', n: 1 }, { h: 'Valoración media', f: x => x.val === null ? '–' : fmt(x.val, 1), n: 1 }])}</div>
  </div>`;
};

/* ----- Tests ----- */
R.tests = () => {
  const who = isCT() ? (S.sel.tj || 'ALL') : ME.dni;
  const tst = c => find('test', 'cod_test', c) || {};
  const ev = DB.evalua.filter(e => who === 'ALL' || e.dni_jugador === who).sort(byDate('fecha'));
  const rm = ev.filter(e => (tst(e.cod_test).nombre || '').toLowerCase().includes('1rm'));
  return head('Tests físicos', 'Valoraciones y su evolución') +
    (isCT() ? `<div class="seltool"><button data-act="tj:ALL" aria-pressed="${who === 'ALL'}">Todos</button>${plantilla().map(j => `<button data-act="tj:${j.dni}" aria-pressed="${j.dni === who}">#${j.dorsal} ${esc(j.nombre)}</button>`).join('')}</div>` : '') +
    `<div class="grid">
    <div class="card"><h3>Batería de tests</h3><ul class="list">${DB.test.map(t => `<li class="row"><span class="grow"><span class="t">${esc(t.nombre)}</span> <span class="pill p-mut">${esc(t.tipo)}</span><br><span class="s">${esc(t.protocolo)}</span></span><span class="mono">${esc(t.unidad)}</span></li>`).join('')}</ul></div>
    <div class="card"><div class="eyebrow">1RM sentadilla</div><h3>Fuerza máxima</h3>${bars(rm.map(e => ({ l: jname(e.dni_jugador).split(' ')[0], v: num(e.resultado) })), { unit: ' kg' })}</div>
    <div class="card wide"><h3>Resultados</h3>
      ${ev.length ? table(ev, [{ h: 'Fecha', f: e => dShort(e.fecha) }, { h: 'Jugador', f: e => esc(jname(e.dni_jugador)) }, { h: 'Test', f: e => esc(tst(e.cod_test).nombre) }, { h: 'Resultado', f: e => fmt(e.resultado) + ' ' + esc(tst(e.cod_test).unidad), n: 1 },
      { h: 'Evolución', f: e => { const prev = DB.evalua.filter(x => x.dni_jugador === e.dni_jugador && x.cod_test === e.cod_test && x.fecha < e.fecha).sort(byDate('fecha')).pop(); if (!prev) return '<span class="muted">primera</span>'; const d = num(e.resultado) - num(prev.resultado); return `<span class="pill ${d >= 0 ? 'p-ok' : 'p-bad'}">${d >= 0 ? '+' : ''}${fmt(d, 1)}</span>`; } }, { h: 'Observaciones', k: 'observaciones' }]) : empty('Sin tests registrados.')}</div>
  </div>`;
};

/* ----- Lesiones ----- */
R.salud = () => {
  const les = DB.diagnostica.slice().sort(byDate('fecha_lesion')).reverse();
  const days = d => d.fecha_alta ? Math.round((dObj(d.fecha_alta) - dObj(d.fecha_lesion)) / 864e5) : null;
  return head('Lesiones', isCT() ? 'Historial de la plantilla' : 'Tu historial') +
    `<div class="card"><h3>Historial de lesiones</h3>
      ${les.length ? `<ul class="list">${les.map(d => { const act = !d.fecha_alta || d.fecha_alta > TODAY(), c = ct(d.dni_ct); return `<li class="row" style="flex-wrap:wrap">${dateBox(d.fecha_lesion)}<span class="grow"><span class="t">${esc(d.tipo)} · ${esc(d.zona_corporal)}</span> <span class="pill ${d.gravedad === 'Leve' ? 'p-warn' : 'p-bad'}">${esc(d.gravedad)}</span> <span class="pill ${act ? 'p-bad' : 'p-ok'}">${act ? 'De baja' : 'Alta'}</span><br><span class="s">${esc(jname(d.dni_jugador))} · ${esc(d.mecanismo)}${days(d) !== null ? ' · ' + days(d) + ' días de baja' : ''} (prevista ${dShort(d.fecha_alta_prevista)}${d.fecha_alta ? ', alta ' + dShort(d.fecha_alta) : ''})</span><br><span class="s">Tratamiento: ${esc(d.tratamiento)}${c ? ' · Diagnostica: ' + esc(c.nombre + ' ' + c.apellidos) : ''}</span></span></li>`; }).join('')}</ul>` : empty(isCT() ? 'No hay lesiones registradas.' : 'No tienes lesiones registradas esta temporada.')}</div>`;
};

/* ----- Equipo ----- */
R.equipo = () => {
  const pl = plantilla(), eq = equipoActual();
  const edad = f => f ? Math.floor((new Date() - dObj(f)) / 31557600000) : '–';
  const staff = DB.cuerpo_tecnico.filter(c => !eq || DB.dirige.some(d => d.dni_ct === c.dni && d.cod_equipo === eq.cod_equipo));
  return head('Equipo', 'Plantilla y staff') +
    `<div class="grid">
    ${eq ? `<div class="card hero"><div class="eyebrow">${esc(eq.club)}</div><h3>${esc(eq.nombre)}</h3><dl class="kv"><dt>Categoría</dt><dd>${esc(eq.categoria)} ${esc((eq.genero || '').toLowerCase())}</dd><dt>División</dt><dd>${esc(eq.division)}</dd><dt>Jugadores</dt><dd>${pl.length}</dd><dt>Staff</dt><dd>${staff.map(c => esc(c.nombre)).join(', ')}</dd></dl></div>` : ''}
    <div class="card wide"><h3>Plantilla</h3>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">${pl.map(j => `<div class="row" style="align-items:flex-start"><span class="dorsal">${esc(j.dorsal)}</span><span class="grow"><span class="t">${esc(j.nombre + ' ' + j.apellidos)}</span><br><span class="s">${esc(j.posicion)} · ${edad(j.fecha_nacimiento)} años · ${fmt(j.altura_cm)} cm · ${fmt(j.peso_kg)} kg · ${esc(j.pierna_dominante)}</span><br><span class="s">${esc(j.anos_federado)} años federado${isCT() && TEL[j.dni] ? ' · ' + esc(TEL[j.dni]) : ''}</span></span></div>`).join('')}</div></div>
    <div class="card wide"><h3>Cuerpo técnico</h3>
      ${table(staff, [{ h: 'Nombre', f: c => esc(c.nombre + ' ' + c.apellidos) }, { h: 'Cargo', k: 'cargo' }, { h: 'Titulación', k: 'titulacion' }, { h: 'Teléfono', k: 'telefono' }, { h: 'Email', k: 'email' }])}</div>
  </div>`;
};

/* ----- Tablas (cuerpo técnico) ----- */
R.tablas = () => {
  const names = Object.keys(TABLES); const sel = S.sel.table || names[0];
  const rows = DB[sel] || []; const cols = rows.length ? Object.keys(rows[0]) : [];
  return head('Tablas', 'Datos en bruto de la base de datos') +
    `<div class="seltool">${names.map(n => `<button data-act="table:${n}" aria-pressed="${n === sel}">${n.toUpperCase()}</button>`).join('')}</div>
    <div class="card"><h3>${sel.toUpperCase()} <span class="pill p-mut">${rows.length} filas</span></h3>
    ${rows.length ? table(rows, cols.map(c => ({ h: c, f: r => esc(r[c] === null ? '' : typeof r[c] === 'boolean' ? (r[c] ? 'Sí' : 'No') : r[c]) }))) : empty('Tabla vacía.')}</div>`;
};
