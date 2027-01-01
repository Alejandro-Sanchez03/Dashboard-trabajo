import * as C from '../calc';
import * as M from '../modelo';
import { icono } from '../iconos';
import { vista, esc, hoy, festivosDeAno, sinDisfrutar, mensajeAviso } from '../ui';

const ETIQ_ESTADO: Record<C.EstadoComp, string> = { pendiente: 'Por pedir', solicitado: 'Pedido', concedido: 'Concedido', disfrutado: 'Disfrutado' };
const SIGUIENTE: Partial<Record<C.EstadoComp, C.EstadoComp>> = { pendiente: 'solicitado', solicitado: 'concedido' };
const QUE_ES = ['Sin marcar', 'Trabajas', 'Libras', 'Libras con AP', 'Vacaciones', 'Compensado'];
const nombreDe = (f: string): string => M.datos().festivos.find(x => x.fecha === f)?.nombre ?? 'Festivo';

export function html(): string {
  const h = hoy();
  const y = vista.ano;
  const lista = festivosDeAno(y);
  const comp = M.datos().comp;
  const cod = (f: M.Festivo) => M.codigo(C.desdeIso(f.fecha)!);
  const trabajo = lista.filter(f => cod(f) === 1).length;
  const libro = lista.filter(f => cod(f) > 1).length;
  const sin = lista.length - trabajo - libro;
  const pend = sinDisfrutar();

  const filas = lista.map(f => {
    const n = C.desdeIso(f.fecha)!;
    const r = comp[f.fecha];
    const marca = r?.dia ? `Compensado el ${C.corto(C.desdeIso(r.dia)!)}` : r ? `Trabajado · ${ETIQ_ESTADO[r.estado]}` : QUE_ES[cod(f)];
    const lo = n <= h && cod(f) !== 1 && !r
      ? `<button class="btn-sec" data-a="lo-trabaje" data-v="${esc(f.fecha)}">Lo trabajé</button>` : '';
    return `<li class="fila">
      <div class="f-fecha">${C.corto(n)}<span class="sub">${C.anoDe(n)}</span></div>
      <div class="f-nombre"><strong>${esc(f.nombre)}</strong><span class="sub">${esc(marca)}</span></div>
      <div class="f-der">${lo}</div></li>`;
  }).join('');

  const bloquePend = `<section class="tarjeta-sec"><h2>Festivos por disfrutar</h2>
    <p class="sub">Festivos que trabajaste y aún no has gastado. Para gastarlo, márcalo como «Festivo comp.» en el cuadrante.</p>
    ${pend.length ? `<ul class="lista">${pend.map(p => {
      const n = C.desdeIso(p.fecha)!;
      const sig = SIGUIENTE[p.estado];
      const r = comp[p.fecha];
      return `<li class="fila">
        <div class="f-fecha">${C.corto(n)}<span class="sub">${C.anoDe(n)}</span></div>
        <div class="f-nombre"><strong>${esc(nombreDe(p.fecha))}</strong><span class="sub">${ETIQ_ESTADO[p.estado]}</span></div>
        <div class="f-der">${sig ? `<button class="btn-sec" data-a="comp-estado" data-v="${esc(p.fecha)}" data-e="${sig}">Marcar ${ETIQ_ESTADO[sig].toLowerCase()}</button>` : ''}${r ? `<button class="btn-sec" data-a="comp-quitar" data-v="${esc(p.fecha)}">Quitar</button>` : ''}</div>
      </li>`;
    }).join('')}</ul>`
    : '<p class="sub">No tienes festivos por disfrutar.</p>'}
  </section>`;

  const quitar = lista.map(f => `<li class="fila">
    <div class="f-nombre"><strong>${esc(f.nombre)}</strong><span class="sub">${C.corto(C.desdeIso(f.fecha)!)} ${C.anoDe(C.desdeIso(f.fecha)!)}</span></div>
    <div class="f-der"><button class="btn-sec" data-a="quitar-fest" data-v="${esc(f.fecha)}" aria-label="Quitar ${esc(f.nombre)}">Quitar</button></div></li>`).join('');

  return `
  <section class="pantalla">
    <div class="cab-mes">
      <h1>Festivos ${y}</h1>
      <div class="nav-mes">
        <button class="ico-btn" data-a="ano" data-v="-1" aria-label="Año anterior">${icono('izq', 22)}</button>
        <button class="ico-btn" data-a="ano" data-v="1" aria-label="Año siguiente">${icono('der', 22)}</button>
      </div>
    </div>
    ${mensajeAviso(vista.aviso)}

    <div class="cifras">
      <div class="cif k1"><b>${trabajo}</b>te toca trabajar</div>
      <div class="cif k2"><b>${libro}</b>${libro === 1 ? 'lo libras' : 'los libras'}</div>
      <div class="cif k0"><b>${sin}</b>sin marcar</div>
    </div>

    ${bloquePend}

    <section class="tarjeta-sec">
      <h2>Lista del año</h2>
      ${lista.length ? `<ul class="lista">${filas}</ul>` : `<p class="sub">Aún no hay festivos de ${y}. Añádelos abajo.</p>`}
    </section>

    <details class="tarjeta-sec" id="det-fest">
      <summary>Añadir o quitar festivos</summary>
      <div class="form-f">
        <div class="dos-col">
          <label class="campo">Fecha<input id="nf-fecha" type="date" value="${y}-01-01"></label>
          <label class="campo">Nombre<input id="nf-nombre" maxlength="60" autocomplete="off" placeholder="Ej. Local"></label>
        </div>
        <button class="btn-pri" data-a="anadir-fest">Añadir festivo</button>
      </div>
      ${lista.length ? `<ul class="lista quitas">${quitar}</ul>` : ''}
    </details>
  </section>`;
}

export function click(t: HTMLElement): boolean {
  const a = t.dataset.a;
  const v = t.dataset.v ?? '';
  if (a === 'lo-trabaje') { M.fijarComp(v, { estado: 'pendiente', dia: null }); return true; }
  if (a === 'comp-quitar') { M.fijarComp(v, null); return true; }
  if (a === 'comp-estado') { M.fijarComp(v, { estado: t.dataset.e as C.EstadoComp, dia: null }); return true; }
  if (a === 'quitar-fest') { M.quitarFestivo(v); return true; }
  if (a === 'anadir-fest') {
    const fe = (document.getElementById('nf-fecha') as HTMLInputElement).value;
    const nm = (document.getElementById('nf-nombre') as HTMLInputElement).value.trim();
    const n = C.desdeIso(fe);
    if (n == null) { vista.aviso = 'Elige una fecha válida.'; return true; }
    if (!nm) { vista.aviso = 'Escribe el nombre del festivo.'; return true; }
    M.fijarFestivo({ fecha: fe, nombre: nm, ambito: '' });
    vista.ano = C.anoDe(n);
    vista.aviso = `Añadido ${nm}.`;
    return true;
  }
  if (a === 'ano') {
    vista.ano += Number(t.dataset.v);
    vista.aviso = '';
    return true;
  }
  return false;
}
