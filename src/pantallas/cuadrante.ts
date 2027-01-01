import * as C from '../calc';
import * as M from '../modelo';
import { icono } from '../iconos';
import { vista, esc, hoy, mapaFestivos, mapaServicios, celdaDia, aperturasDe, marcadosAp, mensajeAviso, sinDisfrutar } from '../ui';

const HERRAMIENTAS: { c: C.Codigo; txt: string; ico: string }[] = [
  { c: 1, txt: 'Trabajo', ico: 'trabajo' }, { c: 2, txt: 'Libre', ico: 'libre' }, { c: 3, txt: 'Asunto propio', ico: 'ap' },
  { c: 4, txt: 'Vacaciones', ico: 'vac' }, { c: 5, txt: 'Festivo comp.', ico: 'estrella' }, { c: 0, txt: 'Borrar', ico: 'borrar' },
];
const EJEMPLOS = [
  { p: 'TTTTTLLL', txt: '5 trabajo y 3 libres' },
  { p: 'TTTTTLL', txt: '5 trabajo y 2 libres' },
  { p: 'V', txt: 'Todo vacaciones' },
  { p: 'L', txt: 'Todo libre' },
];

/** Formulario de relleno (se conserva entre pintados). */
export const form = { patron: '', desde: '', hasta: '' };

const mesTitulo = (a: number, m: number) => `${C.MESES[m - 1].charAt(0).toUpperCase() + C.MESES[m - 1].slice(1)} ${a}`;
const nombreDe = (f: string): string => M.datos().festivos.find(x => x.fecha === f)?.nombre ?? 'Festivo';

export function html(): string {
  const h = hoy();
  const { ano, mes } = vista;
  const primero = C.num(ano, mes, 1);
  const dim = C.num(ano, mes + 1, 1) - primero;
  const off = C.fecha(primero).w;
  const mf = mapaFestivos(), ms = mapaServicios();

  let celdas = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(l => `<span class="dnh" aria-hidden="true">${l}</span>`).join('');
  for (let i = 0; i < off; i++) celdas += '<span class="vacia" aria-hidden="true"></span>';
  const cuenta = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < dim; i++) {
    const n = primero + i;
    cuenta[M.codigo(n)]++;
    celdas += celdaDia(n, mf, ms, h);
  }

  const partes: string[] = [];
  if (cuenta[1]) partes.push(`${cuenta[1]} ${cuenta[1] === 1 ? 'día de trabajo' : 'días de trabajo'}`);
  if (cuenta[2]) partes.push(`${cuenta[2]} ${cuenta[2] === 1 ? 'libre' : 'libres'}`);
  if (cuenta[3]) partes.push(`${cuenta[3]} AP`);
  if (cuenta[4]) partes.push(`${cuenta[4]} de vacaciones`);
  if (cuenta[5]) partes.push(`${cuenta[5]} ${cuenta[5] === 1 ? 'festivo compensado' : 'festivos compensados'}`);
  if (cuenta[0]) partes.push(`${cuenta[0]} sin marcar`);
  const resumen = cuenta[0] === dim ? 'Mes sin marcar' : partes.join(' · ');

  // Festivo que se gasta al marcar F: el elegido, o el más antiguo sin gastar
  const opciones = sinDisfrutar();
  const elegido = opciones.some(o => o.fecha === vista.festSel) ? vista.festSel : opciones[0]?.fecha;
  const selFest = vista.pincel !== 5 ? '' : opciones.length
    ? `<label class="campo">¿Qué festivo gastas?<select data-c="festSel">${opciones.map(o => {
        const n = C.desdeIso(o.fecha)!;
        return `<option value="${esc(o.fecha)}"${o.fecha === elegido ? ' selected' : ''}>${C.corto(n)} ${C.anoDe(n)} · ${esc(nombreDe(o.fecha))}</option>`;
      }).join('')}</select></label>`
    : '<p class="aviso" role="status">No te queda ningún festivo trabajado sin gastar. Puedes marcarlos en Festivos.</p>';

  const herramientas = HERRAMIENTAS.map(t => `<button class="herr k${t.c}" data-a="pincel" data-v="${t.c}" aria-pressed="${vista.pincel === t.c}">${icono(t.ico, 22)}<span>${t.txt}</span></button>`).join('');
  const ejemplos = EJEMPLOS.map(e => `<button class="chip-ej" data-a="ejemplo" data-v="${e.p}">${esc(e.txt)}</button>`).join('');

  return `
  <section class="pantalla ${vista.editando ? 'editando' : 'solo-lectura'}">
    <div class="cab-mes">
      <h1>${esc(mesTitulo(ano, mes))}</h1>
      <div class="nav-mes">
        <button class="ico-btn" data-a="mes" data-v="-1" aria-label="Mes anterior">${icono('izq', 22)}</button>
        <button class="ico-btn" data-a="mes" data-v="1" aria-label="Mes siguiente">${icono('der', 22)}</button>
        <button class="btn-sec" data-a="hoy-mes">Hoy</button>
        <button class="btn-sec" data-a="editar">${vista.editando ? 'Listo' : 'Editar'}</button>
      </div>
    </div>

    <div class="herrs edita" role="group" aria-label="Qué pintas al tocar un día">${herramientas}</div>
    <p class="ayuda edita">Elige una herramienta y toca los días. Si tocas un día que ya tiene esa marca, la quitas.</p>
    <div class="edita">${selFest}</div>

    <div class="cal" role="grid" aria-label="Calendario">${celdas}</div>
    <p class="leyenda"><span class="etq k1">Trabajo</span> <span class="etq k2">Libre</span> <span class="etq k3">AP</span> <span class="etq k4">Vacaciones</span> <span class="etq k5">Festivo comp.</span> <span class="star-l">★</span> festivo · <span class="dot-l"></span> servicio</p>

    <div class="resumen-row">
      <p class="resumen" aria-live="polite">${esc(resumen)}</p>
      <button class="btn-sec edita" data-a="deshacer" ${vista.pila.length ? '' : 'disabled'}>${icono('deshacer', 18)} Deshacer</button>
    </div>
    ${mensajeAviso(vista.aviso)}

    <section class="tarjeta-sec edita" aria-labelledby="t-rell">
      <h2 id="t-rell">Rellenar varios días</h2>
      <p class="ayuda">Escribe el patrón y se repite entre las dos fechas. T trabajo, L libre, A asunto propio, V vacaciones, F festivo compensado.</p>
      <div class="chips">${ejemplos}</div>
      <label class="campo">Patrón
        <input id="patron" data-c="patron" value="${esc(form.patron)}" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="60" placeholder="TTTTTLLL">
      </label>
      <div class="dos-col">
        <label class="campo">Desde<input id="desde" data-c="desde" type="date" value="${esc(form.desde)}"></label>
        <label class="campo">Hasta<input id="hasta" data-c="hasta" type="date" value="${esc(form.hasta)}"></label>
      </div>
      <button class="btn-pri" data-a="rellenar">Rellenar</button>
    </section>
  </section>`;
}

/**
 * Aplica cambios y guarda la vuelta atrás. Avisa si un asunto propio se adelanta, pero lo deja hacer.
 * Un festivo compensado (F) gasta el festivo elegido; si hay varios días, usa los siguientes por antigüedad.
 */
export function aplicar(pedidos: [number, C.Codigo][]): void {
  const aviso: string[] = [];
  const pendientes = sinDisfrutar().map(o => o.fecha);
  const usados = new Set<string>();
  const cambios: C.Cambio[] = [];
  for (const [n, c] of pedidos) {
    if (M.codigo(n) === c) continue;
    if (c === 5) {
      const libre = [vista.festSel, ...pendientes].find(f => !!f && pendientes.includes(f) && !usados.has(f));
      if (!libre) { aviso.push(`${C.corto(n)}: no te queda festivo sin gastar.`); continue; }
      usados.add(libre);
      cambios.push([n, 5, libre]);
      continue;
    }
    if (c === 3) {
      const y = C.anoDe(n);
      const otros = marcadosAp(y).filter(x => x !== n);
      const r = C.apValido(n, otros, aperturasDe(y));
      if (!r.ok) aviso.push(`${C.corto(n)}: ${r.motivo}`);
    }
    cambios.push([n, c]);
  }
  if (!cambios.length) { vista.aviso = aviso.join(' '); return; }
  const previos = M.fijarDias(cambios);
  vista.pila.push(previos);
  if (vista.pila.length > 50) vista.pila.shift();
  vista.aviso = aviso.length ? aviso.join(' ') + ' Lo he marcado igualmente; puedes deshacerlo.' : '';
}

export function pulsarDia(n: number): void {
  if (!vista.editando) return;
  const c = M.codigo(n);
  const nuevo: C.Codigo = c === vista.pincel ? 0 : vista.pincel;
  aplicar([[n, nuevo]]);
}

export function elegirFest(fecha: string): void { vista.festSel = fecha; }

export function deshacer(): void {
  const u = vista.pila.pop();
  if (!u) return;
  M.fijarDias(u);
  vista.aviso = '';
}

export function rellenar(): void {
  const r = C.interpretaPatron(form.patron, C.desdeIso(form.desde), C.desdeIso(form.hasta));
  if (!r.ok) { vista.aviso = r.error; return; }
  const d = C.desdeIso(form.desde)!;
  vista.ano = C.anoDe(d);
  vista.mes = C.fecha(d).m;
  aplicar(r.celdas.map(x => [x.n, x.c] as [number, C.Codigo]));
  if (!vista.aviso) {
    const n = r.celdas.length;
    vista.aviso = `Rellenados ${n} ${n === 1 ? 'día' : 'días'}. Puedes deshacerlo.`;
  }
}

export function mover(d: number): void {
  const t = vista.ano * 12 + (vista.mes - 1) + d;
  vista.ano = Math.floor(t / 12);
  vista.mes = (t % 12) + 1;
}

export function irHoy(): void {
  const h = hoy();
  vista.ano = C.anoDe(h);
  vista.mes = C.fecha(h).m;
}

export function irADia(n: number): void {
  vista.ano = C.anoDe(n);
  vista.mes = C.fecha(n).m;
}

export function setPincel(c: C.Codigo): void { vista.pincel = c; }

export function toggleEditar(): void {
  vista.editando = !vista.editando;
  vista.aviso = '';
}
