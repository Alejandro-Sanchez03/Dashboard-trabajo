import * as C from '../calc';
import * as M from '../modelo';
import { icono } from '../iconos';
import { vista, esc, hoy, festivosDeAno, festivosPorCompensar, aperturasDe, marcadosAp, mensajeAviso } from '../ui';
import { aplicar } from './cuadrante';

const ESTADO = ['Sin marcar', 'Trabajas', 'Libras', 'Libras con AP', 'Vacaciones'];

export function html(): string {
  const h = hoy();
  const y = vista.ano;
  const lista = festivosDeAno(y);
  const cod = (f: M.Festivo) => M.codigo(C.desdeIso(f.fecha)!);
  const trabajo = lista.filter(f => cod(f) === 1).length;
  const libro = lista.filter(f => cod(f) > 1).length;
  const sin = lista.length - trabajo - libro;

  // Cuál compensa pedir: festivos que trabajas, del futuro, ordenados por días libres seguidos
  const ap = aperturasDe(y);
  const marcados = marcadosAp(y);
  const candidatos = lista
    .map(f => ({ f, n: C.desdeIso(f.fecha)! }))
    .filter(x => x.n >= h && M.codigo(x.n) === 1)
    .map(x => {
      const r = C.racha(x.n, M.codigo);
      const v = C.apValido(x.n, marcados, ap);
      return { ...x, r, v };
    })
    .sort((a, b) => b.r.d - a.r.d || a.n - b.n)
    .slice(0, 3);

  const recomend = candidatos.length
    ? `<ol class="recom">${candidatos.map(c => `
        <li>
          <div><strong>${esc(c.f.nombre)}</strong>, ${C.corto(c.n)}</div>
          <div class="sub">${c.r.d > 1 ? `${c.r.d} días libres seguidos, del ${C.corto(c.r.a)} al ${C.corto(c.r.b)}` : 'Un día suelto'}</div>
          <div class="sub ${c.v.ok ? 'ok' : 'mal'}">${c.v.ok ? 'Te llega el asunto propio para esa fecha' : 'No te llega el asunto propio para esa fecha'}</div>
          ${c.v.ok ? `<button class="btn-sec" data-a="pedir-ap" data-n="${c.n}">Pedir AP</button>` : ''}
        </li>`).join('')}</ol>`
    : `<p class="sub">${sin ? 'Cuando marques el cuadrante, aquí verás qué festivo te compensa más pedir.' : 'No te queda ningún festivo por trabajar este año.'}</p>`;

  const filas = lista.map(f => {
    const n = C.desdeIso(f.fecha)!;
    const c = M.codigo(n);
    const pasado = n < h;
    const accion = c === 1 && !pasado ? `<button class="btn-sec" data-a="pedir-ap" data-n="${n}">Pedir AP</button>` : '';
    const estado = `<span class="estado ${c === 1 ? 'k1' : c > 1 ? 'k2' : 'k0'}">${ESTADO[c]}</span>`;
    return `<li class="fila${pasado ? ' pasado' : ''}">
      <div class="f-fecha">${C.corto(n)}</div>
      <div class="f-nombre"><strong>${esc(f.nombre)}</strong>${f.ambito ? `<span class="sub">${esc(f.ambito)}</span>` : ''}</div>
      <div class="f-der">${estado}${accion}</div>
    </li>`;
  }).join('');

  const quitar = lista.map(f => `<li class="quita"><span>${C.corto(C.desdeIso(f.fecha)!)}, ${esc(f.nombre)}</span>
      <button class="btn-sec" data-a="quitar-fest" data-v="${esc(f.fecha)}" aria-label="Quitar ${esc(f.nombre)}">Quitar</button></li>`).join('');

  const pend = festivosPorCompensar();
  const bloquePorComp = `<section class="tarjeta-sec"><h2>Festivos trabajados por compensar</h2>
    ${pend.length ? `<ul class="lista">${pend.map(f => `<li class="fila"><div class="f-fecha">${C.corto(C.desdeIso(f.fecha)!)}</div>
      <div class="f-nombre"><strong>${esc(f.nombre)}</strong><span class="sub">Márcalo como AP en el cuadrante del día que elijas</span></div>
      <div class="f-der"><button class="btn-sec" data-a="comp-hecho" data-v="${esc(f.fecha)}">Ya lo he usado</button></div></li>`).join('')}</ul>`
      : '<p class="sub">No tienes festivos trabajados pendientes.</p>'}
  </section>`;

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
    ${bloquePorComp}

    <div class="cifras">
      <div class="cif k1"><b>${trabajo}</b>te toca trabajar</div>
      <div class="cif k2"><b>${libro}</b>${libro === 1 ? 'lo libras' : 'los libras'}</div>
      <div class="cif k0"><b>${sin}</b>sin marcar</div>
    </div>

    <section class="tarjeta-sec">
      <h2>Cuál te compensa pedir</h2>
      ${recomend}
    </section>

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
  if (a === 'pedir-ap') {
    const n = Number(t.dataset.n);
    aplicar([[n, 3]]);
    return true;
  }
  if (a === 'comp-hecho') {
    M.marcarCompensado(t.dataset.v!, true);
    return true;
  }
  if (a === 'quitar-fest') {
    M.quitarFestivo(t.dataset.v!);
    return true;
  }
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
