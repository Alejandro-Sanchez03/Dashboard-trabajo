// Ayudantes compartidos por las pantallas.
import * as C from './calc';
import * as M from './modelo';
import { icono } from './iconos';

export const hoy = (): number => C.hoyMadrid();

/** Estado de vista compartido: año y mes que se ven, herramienta del cuadrante, festivo elegido y avisos. */
export const vista = {
  ano: C.anoDe(C.hoyMadrid()),
  mes: C.fecha(C.hoyMadrid()).m,
  pincel: 1 as C.Codigo,
  /** Festivo que se gasta al marcar F. Vacío = el más antiguo sin gastar. */
  festSel: '',
  /** Cuadrante: solo lectura hasta pulsar Editar. */
  editando: false,
  aviso: '',
  pila: [] as C.Cambio[][],
};

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export const apInicio = (): number | null => C.desdeIso(M.datos().ajustes.ap_inicio);
export const aperturasDe = (y: number): number[] => C.aperturas(y, apInicio());
export const marcadosAp = (y: number): number[] => C.diasCon(y, M.codigo, 3);

/** Festivos trabajados y aún sin gastar, de cualquier año, del más antiguo al más nuevo. */
export const sinDisfrutar = (): { fecha: string; estado: C.EstadoComp }[] =>
  C.festivosSinDisfrutar(M.datos().festivos, hoy(), M.codigo, M.datos().comp);

export function mapaFestivos(): Map<number, M.Festivo> {
  const m = new Map<number, M.Festivo>();
  for (const f of M.datos().festivos) {
    const n = C.desdeIso(f.fecha);
    if (n != null) m.set(n, f);
  }
  return m;
}

export function mapaServicios(): Map<number, M.Servicio[]> {
  const m = new Map<number, M.Servicio[]>();
  for (const s of M.datos().servicios) {
    const n = C.desdeIso(s.fecha);
    if (n != null) m.set(n, [...(m.get(n) ?? []), s]);
  }
  return m;
}

export function festivosDeAno(y: number): M.Festivo[] {
  return M.datos().festivos
    .filter(f => +f.fecha.slice(0, 4) === y)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function serviciosDeAno(y: number): M.Servicio[] {
  return M.datos().servicios
    .filter(s => +s.fecha.slice(0, 4) === y)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Próximos festivos y servicios a partir de hoy (mira el año actual y el siguiente). */
export function proximoFestivo(h: number): { f: M.Festivo; n: number } | null {
  const y = C.anoDe(h);
  const lista = [...festivosDeAno(y), ...festivosDeAno(y + 1)]
    .map(f => ({ f, n: C.desdeIso(f.fecha)! }))
    .filter(x => x.n != null && x.n > h)
    .sort((a, b) => a.n - b.n);
  return lista[0] ?? null;
}

export function proximoServicio(h: number): { s: M.Servicio; n: number } | null {
  const y = C.anoDe(h);
  const lista = [...serviciosDeAno(y), ...serviciosDeAno(y + 1)]
    .map(s => ({ s, n: C.desdeIso(s.fecha)! }))
    .filter(x => x.n != null && x.n >= h)
    .sort((a, b) => a.n - b.n);
  return lista[0] ?? null;
}

export const etiqueta = (c: number): string => (c === 0 ? 'Sin marcar' : C.NOMBRE[c as C.Codigo]);

export function tono(c: number): string {
  return ['k0', 'k1', 'k2', 'k3', 'k4', 'k5'][c] ?? 'k0';
}

/** Un día del mes como botón. Los días fuera del mes no se muestran. */
export function celdaDia(n: number, mapaF: Map<number, M.Festivo>, mapaS: Map<number, M.Servicio[]>, h: number, extra = ''): string {
  const c = M.codigo(n);
  const f = C.fecha(n);
  const clases = [tono(c), n === h ? 'hoy' : '', mapaF.has(n) ? 'f' : '', mapaS.has(n) ? 's' : ''].filter(Boolean).join(' ');
  const txt = `${C.DIAS_SEMANA[f.w]} ${f.d}, ${etiqueta(c).toLowerCase()}${mapaF.has(n) ? ', festivo ' + esc(mapaF.get(n)!.nombre) : ''}${mapaS.has(n) ? ', servicio' : ''}`;
  return `<button class="dia ${clases}" data-a="dia" data-n="${n}" aria-label="${txt}" ${extra}>`
    + `<span class="num">${f.d}</span>`
    + `<span class="letra">${C.LETRA[c] ?? ''}</span></button>`;
}

export const etiquetaCodigo = (c: number): string =>
  `<span class="etq ${tono(c)}">${icono(['sin', 'trabajo', 'libre', 'ap', 'vac', 'libre'][c] ?? 'sin', 16)}${esc(etiqueta(c))}</span>`;

export function mensajeAviso(texto: string): string {
  return texto ? `<p class="aviso" role="status">${esc(texto)}</p>` : '';
}

/** Fecha corta; lleva el año solo si no es el año en curso. */
export const fechaCorta = (n: number): string => C.corto(n) + (C.anoDe(n) !== C.anoDe(hoy()) ? ' ' + C.anoDe(n) : '');
