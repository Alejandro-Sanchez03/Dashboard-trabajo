// Datos del cuadrante. Todo se guarda en el teléfono (localStorage) y, si hay conexión,
// se envía a Supabase. Lo pendiente queda en "cola" hasta que se pueda enviar.
import { num, anoDe, diasDeAno, type Codigo } from './calc';

export interface Festivo { fecha: string; nombre: string; ambito: string }
export interface Servicio { id: string; fecha: string; nombre: string }
export interface Ajustes { ap_inicio: string | null; vacaciones: Record<string, number> }
export interface Datos {
  dias: Record<string, string>;
  festivos: Festivo[];
  servicios: Servicio[];
  ajustes: Ajustes;
}
/** k: 'dias:2027' | 'fest:2027-05-03' | 'serv:<uuid>' | 'ajustes'. Un solo envío pendiente por clave. */
export interface Op { k: string; t: 'up' | 'del'; v?: unknown }
interface Guardado { datos: Datos; cola: Op[]; ultima: string | null }

const CLAVE = 'cuadrante-bir-cieza:v1';
const vacio = (): Datos => ({ dias: {}, festivos: [], servicios: [], ajustes: { ap_inicio: null, vacaciones: {} } });

function cargar(): Guardado {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (raw) {
      const g = JSON.parse(raw) as Partial<Guardado>;
      return { datos: { ...vacio(), ...g.datos }, cola: g.cola ?? [], ultima: g.ultima ?? null };
    }
  } catch { /* dato dañado: empezamos limpio y la nube lo repone */ }
  return { datos: vacio(), cola: [], ultima: null };
}

let estado: Guardado = cargar();
const oyentes = new Set<() => void>();

function persistir(): void {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sin espacio: seguimos en memoria */ }
  oyentes.forEach(f => f());
}

export const suscribir = (f: () => void): (() => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const datos = (): Datos => estado.datos;
export const cola = (): Op[] => estado.cola;
export const ultimaSync = (): string | null => estado.ultima;

// Texto de la base que aparece en la cabecera. Es un ajuste de este teléfono (no se sincroniza).
const CLAVE_BASE = 'cuadrante-bir-cieza:base';
const BASE_DEFECTO = 'Bombero forestal, BIR Cieza';
export const textoBase = (): string => {
  try { return localStorage.getItem(CLAVE_BASE) || BASE_DEFECTO; } catch { return BASE_DEFECTO; }
};
// Festivos trabajados cuya compensación ya se ha usado (se guarda solo en este teléfono).
const CLAVE_COMP = "cuadrante-bir-cieza:compensados";
export function compensados(): string[] {
  try { return JSON.parse(localStorage.getItem(CLAVE_COMP) || "[]"); } catch { return []; }
}
export function marcarCompensado(fecha: string, usado: boolean): void {
  const s = new Set(compensados());
  if (usado) s.add(fecha); else s.delete(fecha);
  try { localStorage.setItem(CLAVE_COMP, JSON.stringify([...s])); } catch { /* sin espacio */ }
  oyentes.forEach(f => f());
}

export function fijarBase(texto: string): void {
  const v = texto.trim().slice(0, 60) || BASE_DEFECTO;
  try { localStorage.setItem(CLAVE_BASE, v); } catch { /* sin espacio: se queda en memoria */ }
  oyentes.forEach(f => f());
}

function encolar(op: Op): void {
  estado.cola = estado.cola.filter(o => o.k !== op.k).concat(op);
}

/** Quita un envío ya hecho (solo si sigue siendo el mismo objeto). */
export function quitarOp(op: Op): void {
  estado.cola = estado.cola.filter(o => o !== op);
  persistir();
}

export function marcarSync(): void {
  estado.ultima = new Date().toISOString();
  persistir();
}

// ---- Días ----
const inicioAno = (y: number): number => num(y, 1, 1);

export function codigo(n: number): Codigo {
  const y = anoDe(n);
  const s = estado.datos.dias[y];
  if (!s) return 0;
  const c = s[n - inicioAno(y)];
  return c && c !== '0' ? (+c as Codigo) : 0;
}

/** Cambia días. Devuelve los valores anteriores para poder deshacer. */
export function fijarDias(cambios: [number, Codigo][]): [number, Codigo][] {
  const previos: [number, Codigo][] = [];
  const tocados = new Set<number>();
  for (const [n, c] of cambios) {
    const y = anoDe(n);
    const len = diasDeAno(y);
    const s = (estado.datos.dias[y] ?? '').padEnd(len, '0');
    const i = n - inicioAno(y);
    previos.push([n, codigo(n)]);
    estado.datos.dias[y] = s.slice(0, i) + String(c) + s.slice(i + 1);
    tocados.add(y);
  }
  for (const y of tocados) encolar({ k: `dias:${y}`, t: 'up', v: { ano: y, dias: estado.datos.dias[y] } });
  persistir();
  return previos;
}

// ---- Festivos ----
export function fijarFestivo(f: Festivo): void {
  estado.datos.festivos = estado.datos.festivos.filter(x => x.fecha !== f.fecha).concat(f);
  encolar({ k: `fest:${f.fecha}`, t: 'up', v: f });
  persistir();
}

export function quitarFestivo(fecha: string): void {
  estado.datos.festivos = estado.datos.festivos.filter(x => x.fecha !== fecha);
  encolar({ k: `fest:${fecha}`, t: 'del' });
  persistir();
}

// ---- Servicios fuera de la base ----
export function anadirServicio(fecha: string, nombre: string): void {
  const s: Servicio = { id: crypto.randomUUID(), fecha, nombre };
  estado.datos.servicios = [...estado.datos.servicios, s];
  encolar({ k: `serv:${s.id}`, t: 'up', v: s });
  persistir();
}

export function quitarServicio(id: string): void {
  estado.datos.servicios = estado.datos.servicios.filter(s => s.id !== id);
  encolar({ k: `serv:${id}`, t: 'del' });
  persistir();
}

// ---- Ajustes (inicio de trimestres de AP, vacaciones por año) ----
function encolarAjustes(): void {
  encolar({ k: 'ajustes', t: 'up', v: estado.datos.ajustes });
  persistir();
}

export function fijarApInicio(fecha: string | null): void {
  estado.datos.ajustes = { ...estado.datos.ajustes, ap_inicio: fecha };
  encolarAjustes();
}

export function fijarVacaciones(ano: number, dias: number | null): void {
  const v = { ...estado.datos.ajustes.vacaciones };
  if (dias == null) delete v[ano]; else v[ano] = dias;
  estado.datos.ajustes = { ...estado.datos.ajustes, vacaciones: v };
  encolarAjustes();
}

// ---- Importar datos-2027.json ----
export function importar(d: {
  ano: number; dias: string;
  festivos: { fecha: string; nombre: string; ambito?: string }[];
  servicios: { fecha: string; nombre: string }[];
  ajustes?: { ap_inicio?: string | null; vacaciones?: Record<string, number> };
}): void {
  const y = d.ano;
  estado.datos.dias[y] = d.dias;
  encolar({ k: `dias:${y}`, t: 'up', v: { ano: y, dias: d.dias } });

  const antiguos = estado.datos.festivos.filter(f => +f.fecha.slice(0, 4) === y);
  const nuevos: Festivo[] = d.festivos.map(f => ({ fecha: f.fecha, nombre: f.nombre, ambito: f.ambito ?? '' }));
  for (const f of antiguos) if (!nuevos.some(n => n.fecha === f.fecha)) encolar({ k: `fest:${f.fecha}`, t: 'del' });
  estado.datos.festivos = estado.datos.festivos.filter(f => +f.fecha.slice(0, 4) !== y).concat(nuevos);
  for (const f of nuevos) encolar({ k: `fest:${f.fecha}`, t: 'up', v: f });

  for (const s of estado.datos.servicios.filter(s => +s.fecha.slice(0, 4) === y)) encolar({ k: `serv:${s.id}`, t: 'del' });
  const serv: Servicio[] = d.servicios.map(s => ({ id: crypto.randomUUID(), fecha: s.fecha, nombre: s.nombre }));
  estado.datos.servicios = estado.datos.servicios.filter(s => +s.fecha.slice(0, 4) !== y).concat(serv);
  for (const s of serv) encolar({ k: `serv:${s.id}`, t: 'up', v: s });

  if (d.ajustes) {
    estado.datos.ajustes = {
      ap_inicio: d.ajustes.ap_inicio ?? estado.datos.ajustes.ap_inicio,
      vacaciones: { ...estado.datos.ajustes.vacaciones, ...(d.ajustes.vacaciones ?? {}) },
    };
    encolarAjustes();
  }
  persistir();
}

// ---- Llegada desde la nube: lo pendiente en el teléfono gana ----
export function aplicarNube(n: Datos): void {
  const pend = new Set(estado.cola.map(o => o.k));
  const d = estado.datos;
  const dias: Record<string, string> = { ...n.dias };
  for (const y of Object.keys(d.dias)) if (pend.has(`dias:${y}`)) dias[y] = d.dias[y];
  const festivos = [
    ...n.festivos.filter(f => !pend.has(`fest:${f.fecha}`)),
    ...d.festivos.filter(f => pend.has(`fest:${f.fecha}`)),
  ];
  const servicios = [
    ...n.servicios.filter(s => !pend.has(`serv:${s.id}`)),
    ...d.servicios.filter(s => pend.has(`serv:${s.id}`)),
  ];
  const ajustes = pend.has('ajustes') ? d.ajustes : n.ajustes;
  estado.datos = { dias, festivos, servicios, ajustes };
  persistir();
}

export function borrarLocal(): void {
  estado = { datos: vacio(), cola: [], ultima: null };
  localStorage.removeItem(CLAVE);
  oyentes.forEach(f => f());
}

// ---- Copia de seguridad ----
export function crearCopia(): string {
  return JSON.stringify({ version: 1, exportada: new Date().toISOString(), datos: estado.datos, compensados: compensados(), base: textoBase() }, null, 2);
}
/** Sustituye todos los datos de este teléfono por la copia y los encola para subirlos a la nube. */
export function restaurarCopia(c: { datos: Datos; compensados: string[]; base: string }): void {
  estado = { datos: c.datos, cola: [], ultima: null };
  for (const y of Object.keys(c.datos.dias)) encolar({ k: `dias:${y}`, t: 'up', v: { ano: Number(y), dias: c.datos.dias[y] } });
  for (const f of c.datos.festivos) encolar({ k: `fest:${f.fecha}`, t: 'up', v: f });
  for (const s of c.datos.servicios) encolar({ k: `serv:${s.id}`, t: 'up', v: s });
  encolar({ k: 'ajustes', t: 'up', v: c.datos.ajustes });
  try {
    localStorage.setItem(CLAVE_BASE, c.base);
    localStorage.setItem(CLAVE_COMP, JSON.stringify(c.compensados));
  } catch { /* sin espacio */ }
  persistir();
}
