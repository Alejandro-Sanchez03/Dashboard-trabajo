import './estilo.css';
import * as C from './calc';
import * as M from './modelo';
import * as N from './nube';
import { vista, esc } from './ui';
import { icono } from './iconos';
import * as PI from './pantallas/inicio';
import * as PC from './pantallas/cuadrante';
import * as PF from './pantallas/festivos';
import * as PP from './pantallas/permisos';
import * as PM from './pantallas/mas';
import type { Session } from '@supabase/supabase-js';

type Ruta = 'inicio' | 'cuadrante' | 'festivos' | 'permisos' | 'mas';
const RUTAS: { id: Ruta; txt: string; ico: string }[] = [
  { id: 'inicio', txt: 'Inicio', ico: 'inicio' },
  { id: 'cuadrante', txt: 'Cuadrante', ico: 'cuadrante' },
  { id: 'festivos', txt: 'Festivos', ico: 'festivos' },
  { id: 'permisos', txt: 'Permisos', ico: 'permisos' },
  { id: 'mas', txt: 'Más', ico: 'mas' },
];
const PANTALLAS: Record<Ruta, () => string> = {
  inicio: PI.html, cuadrante: PC.html, festivos: PF.html, permisos: PP.html, mas: PM.html,
};

const app = document.getElementById('app')!;
let sesion: Session | null = null;
let cargando = N.nubeActiva;
let pasoLogin: 'correo' | 'codigo' = 'correo';
let correo = '';
let msgLogin = '';
let diaVisto = C.hoyMadrid();

function ruta(): Ruta {
  const h = location.hash.replace(/^#\/?/, '');
  return RUTAS.some(r => r.id === h) ? (h as Ruta) : 'inicio';
}

function textoSituacion(): string {
  const s = N.situacionActual();
  switch (s.tipo) {
    case 'local': return '';
    case 'sin-sesion': return 'Sin cuenta conectada';
    case 'sincronizado': return 'Guardado';
    case 'pendiente': return `Pendiente de enviar (${s.n})`;
    case 'sin-conexion': return `Sin conexión · ${s.n} ${s.n === 1 ? 'cambio pendiente' : 'cambios pendientes'}`;
    case 'error': return s.texto;
  }
}

function htmlLogin(): string {
  return `<section class="login"><div class="login-in">
    <p class="marca"><img class="escudo" src="${import.meta.env.BASE_URL}escudo.png" alt="" width="22" height="22"> ${esc(M.textoBase())}</p>
    <h1>Mi cuadrante</h1>
    ${pasoLogin === 'correo' ? `
      <p class="sub">Entra con tu correo. Te llega un código de 6 cifras.</p>
      <label class="campo">Correo<input id="l-correo" type="email" inputmode="email" autocomplete="email" value="${esc(correo)}"></label>
      <button class="btn-pri" data-a="l-enviar">Enviar código</button>`
    : `
      <p class="sub">Escribe el código que te ha llegado a ${esc(correo)}.</p>
      <label class="campo">Código<input id="l-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></label>
      <button class="btn-pri" data-a="l-entrar">Entrar</button>
      <button class="btn-sec" data-a="l-volver">Cambiar correo</button>`}
    ${msgLogin ? `<p class="aviso" role="status">${esc(msgLogin)}</p>` : ''}
  </div></section>`;
}

function nav(r: Ruta): string {
  return `<nav class="tabbar" aria-label="Principal">${RUTAS.map(x => `
    <a href="#/${x.id}" class="${x.id === r ? 'on' : ''}" ${x.id === r ? 'aria-current="page"' : ''}>
      ${icono(x.ico, 24)}<span>${x.txt}</span></a>`).join('')}</nav>`;
}

function pinta(): void {
  if (cargando) { app.innerHTML = '<p class="cargando">Cargando…</p>'; return; }
  if (N.nubeActiva && !sesion) { app.innerHTML = htmlLogin(); return; }
  const r = ruta();
  const txt = textoSituacion();
  const cabecera = r === 'inicio' ? '' : `<header class="top2">
      <span class="estado-mini ${N.situacionActual().tipo === 'error' ? 'mal' : ''}">${esc(txt)}</span></header>`;
  const estadoInicio = r === 'inicio' && txt ? `<p class="estado-inicio">${esc(txt)}</p>` : '';
  const abiertos = new Set([...app.querySelectorAll<HTMLDetailsElement>('details[open][id]')].map(d => d.id));
  // Lo que se escribe en los formularios sobrevive al repintado (sincronización, cambios de la nube)
  const valores = new Map<string, string>();
  app.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[id], select[id]').forEach(el => valores.set(el.id, el.value));
  const foco = document.activeElement instanceof HTMLElement ? document.activeElement.id : '';
  app.innerHTML = `${cabecera}${estadoInicio}
    <div class="contenido" id="contenido">${PANTALLAS[r]()}</div>
    ${nav(r)}`;
  app.querySelectorAll<HTMLDetailsElement>('details[id]').forEach(d => { if (abiertos.has(d.id)) d.open = true; });
  valores.forEach((v, id) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el && el.value !== v) el.value = v; });
  if (foco) document.getElementById(foco)?.focus();
}

/** Acciones de botones: navegación y edición del cuadrante. Las de cada pantalla van en su click(). */
function despachar(t: HTMLElement): void {
  const a = t.dataset.a!;
  const r = ruta();
  switch (a) {
    case 'ir': location.hash = `#/${t.dataset.v}`; return;
    case 'ir-dia': PC.irADia(Number(t.dataset.n)); location.hash = '#/cuadrante'; break;
    case 'editar': PC.toggleEditar(); break;
    case 'mes': PC.mover(Number(t.dataset.v)); break;
    case 'hoy-mes': PC.irHoy(); break;
    case 'pincel': PC.setPincel(Number(t.dataset.v) as C.Codigo); break;
    case 'dia': PC.pulsarDia(Number(t.dataset.n)); break;
    case 'deshacer': PC.deshacer(); break;
    case 'ejemplo': PC.form.patron = t.dataset.v!; break;
    case 'rellenar': PC.rellenar(); break;
    case 'l-enviar': void enviarCodigo(); return;
    case 'l-entrar': void entrarCodigo(); return;
    case 'l-volver': pasoLogin = 'correo'; msgLogin = ''; break;
    case 'base-guardar': M.fijarBase((document.getElementById('base-in') as HTMLInputElement | null)?.value ?? ''); break;
    default: {
      const ok = ({ inicio: () => PI.click(), cuadrante: () => false, festivos: () => PF.click(t), permisos: () => PP.click(t), mas: () => PM.click(t) } as Record<Ruta, () => unknown>)[r]();
      if (ok === false) return;
    }
  }
  pinta();
}

async function enviarCodigo(): Promise<void> {
  const v = (document.getElementById('l-correo') as HTMLInputElement | null)?.value.trim() ?? '';
  correo = v.toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(v)) { msgLogin = 'Escribe un correo válido.'; pinta(); return; }
  msgLogin = 'Enviando…';
  pinta();
  const err = await N.enviarCodigo(correo);
  msgLogin = '';
  if (err) msgLogin = err;
  else pasoLogin = 'codigo';
  pinta();
}

async function entrarCodigo(): Promise<void> {
  const c = (document.getElementById('l-codigo') as HTMLInputElement | null)?.value.trim() ?? '';
  if (!/^\d{6,8}$/.test(c)) { msgLogin = 'Escribe el código de 6 cifras.'; pinta(); return; }
  msgLogin = 'Entrando…';
  pinta();
  const err = await N.verificarCodigo(correo, c);
  msgLogin = err ?? '';
  pinta();
}

// ---- Eventos ----
document.addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
  if (!t || (t as HTMLButtonElement).disabled) return;
  e.preventDefault();
  despachar(t);
});

document.addEventListener('input', e => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.c === 'patron') PC.form.patron = t.value;
  else if (t.dataset.c === 'desde') PC.form.desde = t.value;
  else if (t.dataset.c === 'hasta') PC.form.hasta = t.value;
});

document.addEventListener('change', async e => {
  const t = e.target as HTMLInputElement;
  if (!t.dataset?.c) return;
  if (t.dataset.c === 'importar') { await PM.cambio(t); pinta(); return; }
  if (t.dataset.c === 'restaurar') { await PM.cambioRestaurar(t); pinta(); return; }
  if (t.dataset.c === 'festSel') { PC.elegirFest(t.value); pinta(); return; }
  if (PP.cambio(t)) pinta();
});

addEventListener('hashchange', () => { vista.aviso = ''; pinta(); });

let tSync: number | undefined;
M.suscribir(() => {
  pinta();
  if (M.cola().length) {
    clearTimeout(tSync);
    tSync = window.setTimeout(() => void N.sincronizar(), 900);
  }
});
N.suscribirSituacion(() => pinta());

addEventListener('online', () => void N.sincronizar());
addEventListener('offline', () => pinta());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    const h = C.hoyMadrid();
    if (h !== diaVisto) { diaVisto = h; }
    pinta();
    void N.sincronizar();
  }
});
// Si la app queda abierta de madrugada, "hoy" cambia solo.
setInterval(() => {
  const h = C.hoyMadrid();
  if (h !== diaVisto) { diaVisto = h; pinta(); }
}, 60_000);

// ---- Arranque ----
async function arrancar(): Promise<void> {
  pinta();
  if (!N.supa) { cargando = false; pinta(); return; }
  N.supa.auth.onAuthStateChange((_ev, s) => {
    sesion = s;
    cargando = false;
    pinta();
    if (s) void N.sincronizar();
  });
  const s = await N.sesionActual();
  sesion = s;
  cargando = false;
  pinta();
  if (s) void N.sincronizar();
}

void arrancar();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js'); });
}
