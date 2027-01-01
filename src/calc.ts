// Lógica pura: fechas en hora de España, asuntos propios, patrón, código del widget.
import { AP_CADA_MESES, AP_MAX_ANO, AP_INICIO_DEFECTO, PATRON_MAX_DIAS, HASTA_MAX_DIAS } from './reglas';

export const DIA_MS = 864e5;
/** 0 sin marcar · 1 trabajo · 2 libre · 3 asunto propio · 4 vacaciones · 5 festivo compensado */
export type Codigo = 0 | 1 | 2 | 3 | 4 | 5;
export type DiaDe = (n: number) => Codigo;

export const NOMBRE: Record<Codigo, string> = {
  0: 'Sin marcar', 1: 'Trabajo', 2: 'Libre', 3: 'Asunto propio', 4: 'Vacaciones', 5: 'Festivo compensado',
};
export const LETRA: Record<number, string> = { 1: 'T', 2: 'L', 3: 'A', 4: 'V', 5: 'F' };
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Semana desde el lunes. */
export const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Número de día desde 1970-01-01 (UTC). Fechas civiles, sin hora. */
export const num = (y: number, m: number, d: number): number => Math.round(Date.UTC(y, m - 1, d) / DIA_MS);

export interface Fecha { y: number; m: number; d: number; w: number }
/** w: 0 = lunes ... 6 = domingo */
export function fecha(n: number): Fecha {
  const x = new Date(n * DIA_MS);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: (x.getUTCDay() + 6) % 7 };
}
export const iso = (n: number): string => { const f = fecha(n); return `${f.y}-${pad(f.m)}-${pad(f.d)}`; };

export function desdeIso(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const n = num(y, mo, d);
  const f = fecha(n);
  return f.y === y && f.m === mo && f.d === d ? n : null;
}

export const diasDeAno = (y: number): number => num(y + 1, 1, 1) - num(y, 1, 1);
export const esBisiesto = (y: number): boolean => diasDeAno(y) === 366;
export const anoDe = (n: number): number => fecha(n).y;

/** "Hoy" en hora de España, sea cual sea la zona del teléfono. */
export function hoyMadrid(): number {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const g = (t: string) => +(p.find(x => x.type === t)?.value ?? '0');
  return num(g('year'), g('month'), g('day'));
}

export const corto = (n: number): string => { const f = fecha(n); return `${DIAS_CORTOS[f.w]} ${f.d} ${MESES[f.m - 1].slice(0, 3)}`; };
export const largo = (n: number): string => { const f = fecha(n); return `${DIAS_SEMANA[f.w]} ${f.d} de ${MESES[f.m - 1]}`; };

/** Suma k meses a (y, m, d); si el día no existe en el mes destino, usa el último día. */
export function sumaMeses(y: number, m: number, d: number, k: number): number {
  const t = y * 12 + (m - 1) + k;
  const yy = Math.floor(t / 12), mm = (t % 12) + 1;
  const dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return num(yy, mm, Math.min(d, dim));
}

/** Fechas en que se abre cada asunto propio del año y (índice 0 = primero). */
export function aperturas(y: number, apInicio: number | null): number[] {
  const base = apInicio != null ? fecha(apInicio) : { m: AP_INICIO_DEFECTO.m, d: AP_INICIO_DEFECTO.d };
  return Array.from({ length: AP_MAX_ANO }, (_, k) => sumaMeses(y, base.m, base.d, k * AP_CADA_MESES));
}

/** Cuántos asuntos propios se pueden tener, como mucho, a fecha n. */
export function permitidosHasta(n: number, ap: number[]): number {
  return ap.filter(x => x <= n).length;
}

/** Días de un año con un código dado. */
export function diasCon(y: number, dias: DiaDe, c: Codigo): number[] {
  const out: number[] = [];
  const ini = num(y, 1, 1);
  for (let i = 0; i < diasDeAno(y); i++) if (dias(ini + i) === c) out.push(ini + i);
  return out;
}

/**
 * ¿Puedo marcar un asunto propio el día n? `otros` son los asuntos ya marcados ese año.
 * Regla: como mucho AP_MAX_ANO; el k-ésimo (en orden) no puede ser anterior a su apertura.
 */
export function apValido(n: number, otros: number[], ap: number[]): { ok: boolean; motivo?: string } {
  const u = [...otros, n].sort((a, b) => a - b);
  if (u.length > AP_MAX_ANO) return { ok: false, motivo: `Ya tienes los ${AP_MAX_ANO} asuntos propios del año.` };
  for (let k = 0; k < u.length; k++) {
    if (ap[k] > u[k]) {
      return { ok: false, motivo: `Aún no te toca: hasta ese día solo puedes tener ${permitidosHasta(n, ap)} en total.` };
    }
  }
  return { ok: true };
}

/**
 * Asuntos propios que puedes gastar hoy. Un AP marcado para más adelante solo resta hoy
 * si en esa fecha no llega: se miran las fechas clave (aperturas y marcas futuras).
 */
export function apDisponibles(hoy: number, marcados: number[], ap: number[]): number {
  const puntos = [hoy, ...ap.filter(x => x > hoy), ...marcados.filter(x => x > hoy)];
  let libre = Infinity;
  for (const t of puntos) {
    const marcadosHasta = marcados.filter(m => m <= t).length;
    libre = Math.min(libre, permitidosHasta(t, ap) - marcadosHasta);
  }
  return libre === Infinity ? 0 : Math.max(0, libre);
}

/** Bloque de días no-trabajo (libre, AP o vacaciones) alrededor de n, contando n. */
export function racha(n: number, dias: DiaDe): { a: number; b: number; d: number } {
  let a = n, b = n, i = 0;
  while (i++ < HASTA_MAX_DIAS && dias(a - 1) > 1) a--;
  i = 0;
  while (i++ < HASTA_MAX_DIAS && dias(b + 1) > 1) b++;
  return { a, b, d: b - a + 1 };
}

/** Hasta qué día dura el mismo código empezando en n. */
export function hastaCuando(n: number, dias: DiaDe): number {
  const c = dias(n);
  let e = n, i = 0;
  while (i++ < HASTA_MAX_DIAS && dias(e + 1) === c) e++;
  return e;
}

export type Patron = { ok: true; celdas: { n: number; c: Codigo }[] } | { ok: false; error: string };

/** Rellena desde..hasta repitiendo el patrón (T, L, A, V). */
export function interpretaPatron(texto: string, desde: number | null, hasta: number | null): Patron {
  const s = texto.toUpperCase().replace(/[\s,.\-]/g, '');
  if (!s) return { ok: false, error: 'Escribe un patrón, por ejemplo TTTTTLLL.' };
  if (!/^[TLAVF]+$/.test(s)) return { ok: false, error: 'Usa solo las letras T, L, A, V y F.' };
  if (desde == null || hasta == null) return { ok: false, error: 'Elige las dos fechas.' };
  if (hasta < desde) return { ok: false, error: 'La segunda fecha va después de la primera.' };
  if (hasta - desde > PATRON_MAX_DIAS) return { ok: false, error: `Como mucho ${PATRON_MAX_DIAS} días de una vez.` };
  const mapa: Record<string, Codigo> = { T: 1, L: 2, A: 3, V: 4, F: 5 };
  const celdas: { n: number; c: Codigo }[] = [];
  for (let n = desde, i = 0; n <= hasta; n++, i++) celdas.push({ n, c: mapa[s[i % s.length]] });
  return { ok: true, celdas };
}

// ---- Código para el widget: 1 carácter de año + 92 caracteres (4 días cada uno) = 93 ----
const BASE = 0x4e00;
const TOTAL_DIAS_CODIGO = 368;

export function codificar(y: number, dias: string): string {
  const s = (dias ?? '').replace(/5/g, '2').replace(/[^0-4]/g, '0').padEnd(TOTAL_DIAS_CODIGO, '0').slice(0, TOTAL_DIAS_CODIGO);
  let out = String.fromCodePoint(BASE + (y - 2020));
  for (let i = 0; i < TOTAL_DIAS_CODIGO; i += 4) {
    const v = (+s[i]) * 125 + (+s[i + 1]) * 25 + (+s[i + 2]) * 5 + (+s[i + 3]);
    out += String.fromCodePoint(BASE + v);
  }
  return out;
}

export function descodificar(code: string): { y: number; dias: string } | null {
  const cps = [...code.trim()];
  if (cps.length !== 93) return null;
  const y = cps[0].codePointAt(0)! - BASE + 2020;
  if (y < 2020 || y > 2099) return null;
  let s = '';
  for (const ch of cps.slice(1)) {
    const v = ch.codePointAt(0)! - BASE;
    if (v < 0 || v > 624) return null;
    s += Math.floor(v / 125) + '' + (Math.floor(v / 25) % 5) + (Math.floor(v / 5) % 5) + (v % 5);
  }
  return { y, dias: s.slice(0, diasDeAno(y)) };
}

// ---- Importar datos-2027.json ----
export interface ImportFestivo { fecha: string; nombre: string; ambito?: string }
export interface ImportServicio { fecha: string; nombre: string }
export interface Importado {
  ano: number;
  dias: string;
  festivos: ImportFestivo[];
  servicios: ImportServicio[];
  ajustes?: { ap_inicio?: string | null; vacaciones?: Record<string, number> };
}

export function validarImportado(obj: unknown): { ok: true; datos: Importado } | { ok: false; error: string } {
  const o = obj as Partial<Importado>;
  if (!o || typeof o !== 'object') return { ok: false, error: 'El archivo no es un objeto JSON.' };
  if (!Number.isInteger(o.ano) || o.ano! < 2020 || o.ano! > 2099) return { ok: false, error: 'Falta "ano" (entre 2020 y 2099).' };
  const y = o.ano!;
  const n = diasDeAno(y);
  if (typeof o.dias !== 'string' || o.dias.length !== n || !/^[0-5]+$/.test(o.dias)) {
    return { ok: false, error: `"dias" debe tener ${n} cifras de 0 a 5.` };
  }
  const fest = o.festivos ?? [];
  const serv = o.servicios ?? [];
  if (!Array.isArray(fest) || !Array.isArray(serv)) return { ok: false, error: '"festivos" y "servicios" deben ser listas.' };
  for (const f of fest) {
    const k = desdeIso(f?.fecha);
    if (k == null || anoDe(k) !== y || !f.nombre) return { ok: false, error: `Festivo no válido: ${JSON.stringify(f)}` };
  }
  for (const s of serv) {
    const k = desdeIso(s?.fecha);
    if (k == null || anoDe(k) !== y || !s.nombre) return { ok: false, error: `Servicio no válido: ${JSON.stringify(s)}` };
  }
  return { ok: true, datos: { ano: y, dias: o.dias, festivos: fest, servicios: serv, ajustes: o.ajustes } };
}

// ---- Copia de seguridad (validación pura; la restauración está en modelo.ts) ----
import type { Datos as DatosCopia } from './modelo';
export interface Copia { version: 1; exportada: string; datos: DatosCopia; compensados: string[]; base: string }

export function validarCopia(obj: unknown): { ok: true; copia: Copia } | { ok: false; error: string } {
  const o = obj as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || o.version !== 1) return { ok: false, error: 'No es una copia de esta app.' };
  const d = o.datos as Partial<DatosCopia> | undefined;
  if (!d || typeof d !== 'object') return { ok: false, error: 'Falta "datos".' };
  if (!d.dias || typeof d.dias !== 'object') return { ok: false, error: 'Faltan los días.' };
  for (const [y, s] of Object.entries(d.dias)) {
    const ano = Number(y);
    if (!Number.isInteger(ano) || typeof s !== 'string' || s.length !== diasDeAno(ano) || !/^[0-5]+$/.test(s)) {
      return { ok: false, error: 'Los días del año ' + y + ' no son válidos.' };
    }
  }
  if (!Array.isArray(d.festivos) || !Array.isArray(d.servicios)) return { ok: false, error: 'Festivos o servicios no son listas.' };
  if (!Array.isArray(o.compensados) || o.compensados.some(x => typeof x !== 'string')) return { ok: false, error: 'Las compensaciones no son válidas.' };
  const aj = d.ajustes ?? { ap_inicio: null, vacaciones: {} };
  return {
    ok: true,
    copia: {
      version: 1,
      exportada: typeof o.exportada === 'string' ? o.exportada : '',
      datos: { dias: d.dias as Record<string, string>, festivos: d.festivos, servicios: d.servicios, comp: d.comp ?? {},
        ajustes: { ap_inicio: aj.ap_inicio ?? null, vacaciones: aj.vacaciones ?? {} } },
      compensados: o.compensados as string[],
      base: typeof o.base === 'string' ? o.base : 'Bombero forestal, BIR Cieza',
    },
  };
}

// ---- Festivos trabajados y su compensación ----
export type EstadoComp = 'pendiente' | 'solicitado' | 'concedido' | 'disfrutado';
export interface CompRegistro { estado: EstadoComp; dia: string | null }
/** Un cambio en un día: [día, código, festivo que se gasta (solo con código 5)]. */
export type Cambio = [number, Codigo, string?];

/**
 * Festivos trabajados, hasta hoy inclusive, que aún no se han gastado. Cuentan los que
 * tienen el día marcado como trabajo o que confirmaste a mano. Del más antiguo al más nuevo.
 */
export function festivosSinDisfrutar(festivos: { fecha: string }[], h: number, dias: DiaDe, comp: Record<string, CompRegistro>): { fecha: string; estado: EstadoComp }[] {
  const out: { fecha: string; estado: EstadoComp }[] = [];
  for (const f of festivos) {
    const n = desdeIso(f.fecha);
    if (n == null || n > h) continue;
    const r = comp[f.fecha];
    if (r?.dia || r?.estado === 'disfrutado') continue;
    if (!r && dias(n) !== 1) continue;
    out.push({ fecha: f.fecha, estado: r?.estado ?? 'pendiente' });
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Pasa la lista antigua de festivos usados al formato nuevo. No pisa lo que ya existe. */
export function fusionarLegacy(comp: Record<string, CompRegistro>, legacy: string[]): Record<string, CompRegistro> {
  const out = { ...comp };
  for (const f of legacy) if (!(f in out)) out[f] = { estado: 'disfrutado', dia: null };
  return out;
}
