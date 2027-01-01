import * as C from '../calc';
import * as M from '../modelo';
import * as N from '../nube';
import { icono } from '../iconos';
import { vista, esc, serviciosDeAno, mensajeAviso, fechaCorta } from '../ui';

export function html(): string {
  const y = vista.ano;
  const brigada = `
    <section class="tarjeta-sec">
      <h2>Tu brigada</h2>
      <p class="sub">Es el texto de la cabecera. Cámbialo cuando cambies de destino.</p>
      <label class="campo">Texto<input id="base-in" maxlength="60" value="${esc(M.textoBase())}"></label>
      <button class="btn-pri" data-a="base-guardar">Guardar</button>
    </section>`;
  const servs = serviciosDeAno(y);
  const lista = servs.length
    ? `<ul class="lista">${servs.map(s => `<li class="fila">
        <div class="f-fecha">${fechaCorta(C.desdeIso(s.fecha)!)}</div>
        <div class="f-nombre"><strong>${esc(s.nombre)}</strong></div>
        <div class="f-der"><button class="btn-sec" data-a="quitar-serv" data-v="${s.id}" aria-label="Quitar ${esc(s.nombre)}">Quitar</button></div>
      </li>`).join('')}</ul>`
    : `<p class="sub">Ninguno en ${y}.</p>`;

  // Días de trabajo por mes
  const meses = Array.from({ length: 12 }, (_, i) => {
    const a = C.num(y, i + 1, 1), b = C.num(y, i + 2, 1);
    let t = 0;
    for (let n = a; n < b; n++) if (M.codigo(n) === 1) t++;
    return t;
  });
  const max = Math.max(1, ...meses);
  const barras = meses.map((t, i) => `<div class="barra">
      <span>${C.MESES[i].slice(0, 3).replace(/^./, c => c.toUpperCase())}</span>
      <i><u style="width:${(t / max) * 100}%"></u></i>
      <b>${t}</b></div>`).join('');
  const totalTrabajo = meses.reduce((s, x) => s + x, 0);

  const codigo = C.codificar(y, diasDe(y));
  const hayDatos = /[1-4]/.test(diasDe(y));

  const sit = N.situacionActual();
  const estadoTxt = sit.tipo === 'local' ? 'Modo sin cuenta: los datos solo están en este teléfono.'
    : sit.tipo === 'sin-sesion' ? 'No has entrado. Entra con tu correo para guardar en la nube.'
    : sit.tipo === 'sincronizado' ? 'Todo guardado en la nube.'
    : sit.tipo === 'pendiente' ? `Pendiente de enviar: ${sit.n}.`
    : sit.tipo === 'sin-conexion' ? `Sin conexión. ${sit.n ? sit.n + ' cambio' + (sit.n === 1 ? '' : 's') + ' guardado' + (sit.n === 1 ? '' : 's') + ' en el teléfono; se envía' + (sit.n === 1 ? '' : 'n') + ' al volver.' : 'Lo que cambies se guardará aquí.'}`
    : `Error al sincronizar: ${sit.texto}`;

  return `
  <section class="pantalla">
    <h1>Más</h1>
    ${mensajeAviso(vista.aviso)}

    <section class="tarjeta-sec">
      <div class="cab-sec"><h2>Servicios fuera de la base</h2>
        <div class="nav-mes"><button class="ico-btn" data-a="ano" data-v="-1" aria-label="Año anterior">${icono('izq', 22)}</button><span class="anio">${y}</span><button class="ico-btn" data-a="ano" data-v="1" aria-label="Año siguiente">${icono('der', 22)}</button></div>
      </div>
      ${lista}
      <details id="det-serv">
        <summary>Añadir servicio</summary>
        <div class="form-f">
          <div class="dos-col">
            <label class="campo">Fecha<input id="ns-fecha" type="date" value="${y}-01-01"></label>
            <label class="campo">Qué es<input id="ns-nombre" maxlength="60" autocomplete="off" placeholder="Ej. Cobertura en Jumilla"></label>
          </div>
          <button class="btn-pri" data-a="anadir-serv">Añadir servicio</button>
        </div>
      </details>
    </section>

    <section class="tarjeta-sec">
      <h2>Días de trabajo por mes, ${y}</h2>
      <div class="barras">${barras}</div>
      <p class="sub">${totalTrabajo} días de trabajo en el año.</p>
    </section>

    <section class="tarjeta-sec">
      <h2>Pasarlo al widget</h2>
      <p class="sub">Copia este código y pégalo en el widget: mantenlo pulsado, Editar widget, «Texto». Hazlo otra vez si cambias el cuadrante aquí.</p>
      <div class="codigo" id="cod">${hayDatos ? esc(codigo) : `Saldrá cuando marques algún día de ${y}.`}</div>
      <button class="btn-pri" data-a="copiar" ${hayDatos ? '' : 'disabled'}>Copiar código</button>
      <p class="sub" id="cop" role="status"></p>
    </section>

    <section class="tarjeta-sec">
      <h2>Copia de seguridad</h2>
      <p class="sub">Guarda todo en un archivo: días, festivos, servicios, compensaciones y brigada. Así no lo pierdes si cambias de móvil.</p>
      <div class="fila-btns">
        <button class="btn-sec" data-a="exportar-copia">${icono('subir', 18)} Exportar copia</button>
        <label class="btn-sec archivo">Restaurar copia<input type="file" accept="application/json,.json" data-c="restaurar"></label>
      </div>
    </section>

    <section class="tarjeta-sec">
      <h2>Importar datos-2027.json</h2>
      <p class="sub">Elige el archivo de tu cuadrante. Sustituye los días, festivos y servicios de ese año.</p>
      <label class="btn-sec archivo">${icono('subir', 18)} Elegir archivo<input type="file" accept="application/json,.json" data-c="importar"></label>
    </section>

    <section class="tarjeta-sec">
      <h2>Datos y cuenta</h2>
      <p class="sub estado-sync">${esc(estadoTxt)}</p>
      ${N.nubeActiva ? `<div class="fila-btns">
        <button class="btn-sec" data-a="sincronizar">${icono('sync', 18)} Sincronizar ahora</button>
        ${sit.tipo === 'sin-sesion' ? '' : `<button class="btn-sec peligro" data-a="salir">${icono('salir', 18)} Cerrar sesión</button>`}
      </div>` : ''}
    </section>
    ${brigada}
  </section>`;
}

function diasDe(y: number): string {
  let s = '';
  const ini = C.num(y, 1, 1);
  for (let i = 0; i < C.diasDeAno(y); i++) s += M.codigo(ini + i);
  return s;
}

export async function cambio(t: HTMLInputElement): Promise<boolean> {
  if (t.dataset.c !== 'importar') return false;
  const f = t.files?.[0];
  if (!f) return true;
  try {
    const obj = JSON.parse(await f.text());
    const r = C.validarImportado(obj);
    if (!r.ok) { vista.aviso = `No se ha importado: ${r.error}`; return true; }
    M.importar(r.datos);
    vista.ano = r.datos.ano;
    vista.aviso = `Importado el cuadrante de ${r.datos.ano}: ${r.datos.festivos.length} festivos y ${r.datos.servicios.length} servicios.`;
  } catch {
    vista.aviso = 'No se ha podido leer ese archivo. ¿Es el datos-2027.json?';
  }
  t.value = '';
  return true;
}

export async function cambioRestaurar(t: HTMLInputElement): Promise<boolean> {
  if (t.dataset.c !== 'restaurar') return false;
  const f = t.files?.[0];
  if (!f) return true;
  try {
    const r = C.validarCopia(JSON.parse(await f.text()));
    if (!r.ok) {
      vista.aviso = 'No se ha restaurado: ' + r.error;
    } else if (window.confirm('Esto sustituye todos los datos de este teléfono por la copia. ¿Continuar?')) {
      M.restaurarCopia(r.copia);
      vista.aviso = 'Copia restaurada.';
    }
  } catch {
    vista.aviso = 'No se ha podido leer ese archivo.';
  }
  t.value = '';
  return true;
}

export function exportarCopia(): void {
  const url = URL.createObjectURL(new Blob([M.crearCopia()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cuadrante-copia.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  vista.aviso = 'Copia exportada. Guárdala en Archivos o en tu nube.';
}

export function click(t: HTMLElement): boolean {
  const a = t.dataset.a;
  if (a === 'exportar-copia') { exportarCopia(); return true; }
  if (a === 'quitar-serv') { M.quitarServicio(t.dataset.v!); return true; }
  if (a === 'anadir-serv') {
    const fe = (document.getElementById('ns-fecha') as HTMLInputElement).value;
    const nm = (document.getElementById('ns-nombre') as HTMLInputElement).value.trim();
    const n = C.desdeIso(fe);
    if (n == null) { vista.aviso = 'Elige una fecha válida.'; return true; }
    if (!nm) { vista.aviso = 'Escribe qué servicio es.'; return true; }
    M.anadirServicio(fe, nm);
    vista.ano = C.anoDe(n);
    vista.aviso = `Añadido: ${nm}.`;
    return true;
  }
  if (a === 'ano') { vista.ano += Number(t.dataset.v); vista.aviso = ''; return true; }
  if (a === 'copiar') {
    const texto = document.getElementById('cod')?.textContent ?? '';
    const msg = document.getElementById('cop');
    const ok = (t2: string) => { if (msg) msg.textContent = t2; };
    navigator.clipboard?.writeText(texto).then(() => ok('Copiado.'), () => ok('No se ha podido copiar. Mantén pulsado el código y cópialo.'))
      ?? ok('No se ha podido copiar. Mantén pulsado el código y cópialo.');
    return true;
  }
  if (a === 'sincronizar') { void N.sincronizar(); return true; }
  if (a === 'salir') { void N.cerrarSesion(); return true; }
  return false;
}
