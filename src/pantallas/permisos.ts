import * as C from '../calc';
import * as M from '../modelo';
import { vista, esc, hoy, aperturasDe, marcadosAp, mensajeAviso } from '../ui';
import { AP_MAX_ANO, AP_CADA_MESES } from '../reglas';

export function html(): string {
  const h = hoy();
  const y = C.anoDe(h);
  const ap = aperturasDe(y);
  const marcados = marcadosAp(y);
  const gastados = marcados.filter(n => n < h);
  const pedidos = marcados.filter(n => n >= h);
  const abiertos = C.permitidosHasta(h, ap);
  const disponibles = Math.max(0, abiertos - marcados.length);
  const inicio = C.desdeIso(M.datos().ajustes.ap_inicio);

  const tramos = Array.from({ length: AP_MAX_ANO }, (_, i) => {
    const apertura = ap[i];
    const usado = marcados[i];
    let estado: string;
    let cls = '';
    if (usado != null) {
      estado = `${usado < h ? 'Gastado' : 'Pedido'} el ${C.corto(usado)}`;
      cls = 'usado';
    } else if (apertura <= h) {
      estado = 'Disponible';
      cls = 'libre';
    } else {
      estado = `Se abre el ${C.corto(apertura)}`;
    }
    const finTxt = i + 1 < ap.length ? `hasta el ${C.corto(ap[i + 1] - 1)}` : 'hasta el 31 de diciembre';
    return `<li class="tramo ${cls}"><b>${i + 1}</b><div><strong>${estado}</strong><span class="sub">Lo puedes tener ${finTxt}</span></div></li>`;
  }).join('');

  const resumenAp = abiertos === 0
    ? 'Aún no se abre el primero. Se abre el ' + C.corto(ap[0]) + '.'
    : `Hasta el ${abiertos < AP_MAX_ANO ? C.corto(ap[abiertos] - 1) : '31 de diciembre'} puedes tener ${abiertos === AP_MAX_ANO ? 'los 4' : abiertos + ' en total'}. Llevas ${gastados.length} gastados y ${pedidos.length} pedidos.`;

  const vac = M.datos().ajustes.vacaciones[y];
  const diasVac = C.diasCon(y, M.codigo, 4).length;
  const falta = vac != null ? vac - diasVac : 0;

  return `
  <section class="pantalla">
    <h1>Permisos ${y}</h1>
    ${mensajeAviso(vista.aviso)}

    <section class="tarjeta-sec">
      <h2>Asuntos propios</h2>
      <div class="ap-num-box"><span class="ap-big">${disponibles}</span><span>para gastar ahora</span></div>
      <p class="sub">${esc(resumenAp)}</p>
      <ol class="tramos">${tramos}</ol>
      <label class="campo">Cuento los trimestres desde el
        <input type="date" data-c="apInicio" value="${inicio ? M.datos().ajustes.ap_inicio : `${y}-01-01`}">
      </label>
      <p class="ayuda">Regla: se abre uno cada ${AP_CADA_MESES} meses, hasta ${AP_MAX_ANO} al año, contados desde esa fecha. Lo que no gastes se acumula. Para cambiarla, toca src/reglas.ts.</p>
      ${inicio ? '<button class="btn-sec" data-a="ap-reset">Volver a contar desde el 1 de enero</button>' : ''}
    </section>

    <section class="tarjeta-sec">
      <h2>Vacaciones</h2>
      <p class="grande">${diasVac}${vac != null ? ` <span class="de">de ${vac}</span>` : ''}</p>
      <p class="sub">${vac == null
        ? `días marcados en ${y}. Pon cuántos te corresponden.`
        : falta >= 0
          ? (falta === 0 ? 'Ya tienes todos los que te corresponden.' : `Te faltan ${falta} ${falta === 1 ? 'día' : 'días'} por marcar.`)
          : `Te pasas en ${-falta} ${-falta === 1 ? 'día' : 'días'}.`}</p>
      <label class="campo">Días que me corresponden
        <input type="number" inputmode="numeric" min="0" max="60" data-c="vacDias" value="${vac ?? ''}">
      </label>
    </section>
  </section>`;
}

export function cambio(t: HTMLInputElement): boolean {
  const c = t.dataset.c;
  if (c === 'apInicio') {
    const n = C.desdeIso(t.value);
    if (n == null) { vista.aviso = 'Fecha no válida.'; return true; }
    M.fijarApInicio(t.value);
    vista.aviso = `Trimestres contados desde el ${C.corto(n)}.`;
    return true;
  }
  if (c === 'vacDias') {
    const v = parseInt(t.value, 10);
    M.fijarVacaciones(C.anoDe(hoy()), Number.isFinite(v) && v > 0 ? v : null);
    vista.aviso = '';
    return true;
  }
  return false;
}

export function click(t: HTMLElement): boolean {
  if (t.dataset.a === 'ap-reset') { M.fijarApInicio(null); vista.aviso = 'Contando desde el 1 de enero.'; return true; }
  return false;
}

