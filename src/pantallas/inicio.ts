import * as C from '../calc';
import * as M from '../modelo';
import { iconoCodigo } from '../iconos';
import { fechaCorta, esc, hoy, proximoFestivo, proximoServicio, tono, aperturasDe, marcadosAp, mapaFestivos, mapaServicios, sinDisfrutar } from '../ui';

const TITULOS = ['Sin marcar', 'Trabajo', 'Libre', 'Asunto propio', 'Vacaciones', 'Festivo compensado'];

/** Días de trabajo seguidos desde n, contando n. */
function diasDeTrabajo(n: number): number {
  let k = n, i = 0;
  while (i++ < 400 && M.codigo(k) === 1) k++;
  return k - n;
}

/** Próximo día de trabajo después de n. */
function proximoTrabajo(n: number): number | null {
  for (let k = n + 1; k <= n + 400; k++) if (M.codigo(k) === 1) return k;
  return null;
}

export function html(): string {
  const h = hoy();
  const c = M.codigo(h);
  const f = C.fecha(h);
  const y = C.anoDe(h);
  const sinCuadrante = !M.datos().dias[y];

  // Texto de Hoy según el día
  let sub = '';
  if (c === 1) {
    const x = diasDeTrabajo(h);
    sub = `Te quedan ${x} ${x === 1 ? 'día' : 'días'} para librar`;
  } else if (c === 2) {
    const p = proximoTrabajo(h);
    sub = p != null ? `Vuelves el ${C.DIAS_SEMANA[C.fecha(p).w]} ${C.fecha(p).d}` : 'Libre';
  } else if (c >= 3) {
    const fin = C.hastaCuando(h, M.codigo);
    sub = fin === h ? 'Solo hoy' : `Hasta el ${fechaCorta(fin)}`;
  }

  // Qué toca después del bloque de hoy
  const fin = C.hastaCuando(h, M.codigo);
  let despues = '';
  let k = h + 1;
  while (k <= h + 400 && M.codigo(k) === c) k++;
  if (k <= h + 400) {
    const sig = M.codigo(k);
    despues = `Desde el ${fechaCorta(k)}: ${TITULOS[sig].toLowerCase()}`;
  }
  void fin;

  // Próximos 7 días
  const mf = mapaFestivos(), ms = mapaServicios();
  const tira = Array.from({ length: 7 }, (_, i) => h + i).map(n => {
    const cf = C.fecha(n);
    const cc = M.codigo(n);
    return `<button class="dia7 ${tono(cc)}${mf.has(n) ? ' f' : ''}" data-a="ir-dia" data-n="${n}" aria-label="${C.DIAS_SEMANA[cf.w]} ${cf.d}, ${TITULOS[cc].toLowerCase()}">
      <span class="dn">${n === h ? 'Hoy' : C.DIAS_SEMANA[cf.w].slice(0, 2)}</span>
      <span class="dd">${cf.d}</span>
      <span class="di">${iconoCodigo(cc, 20)}</span>
      <span class="dl">${TITULOS[cc].split(' ')[0]}</span>
      ${ms.has(n) ? '<span class="pt" aria-hidden="true"></span>' : ''}
    </button>`;
  }).join('');

  // Asuntos propios
  const ap = aperturasDe(y);
  const marcados = marcadosAp(y);
  const puedo = C.apDisponibles(h, marcados, ap);
  const fAp = ap.filter(x => x > h)[0];
  const apSub = fAp != null ? `Se suma uno el ${fechaCorta(fAp)}` : 'Ya tienes los del año';

  // Festivos por pedir (trabajados, sin pedir todavía)
  const sin = sinDisfrutar();
  const porPedir = sin.filter(x => x.estado === 'pendiente');
  const pedidos = sin.filter(x => x.estado === 'solicitado').length;
  const concedidos = sin.filter(x => x.estado === 'concedido').length;
  const festSub = sin.length
    ? `${porPedir.length} por pedir${pedidos ? ` · ${pedidos} pedidos` : ''}${concedidos ? ` · ${concedidos} concedidos` : ''}`
    : 'Ninguno sin gastar';

  // Próximo festivo y próximo servicio (el servicio solo si queda menos de 30 días)
  const pf = proximoFestivo(h);
  const bloqueFest = pf
    ? `<button class="tarjeta" data-a="ir" data-v="festivos">
        <span class="rot">Próximo festivo</span>
        <strong>${esc(pf.f.nombre)}</strong>
        <span class="sub">${fechaCorta(pf.n)}, ${pf.n - h === 0 ? 'hoy' : `en ${pf.n - h} días`}</span>
      </button>`
    : '<button class="tarjeta" data-a="ir" data-v="festivos"><span class="rot">Próximo festivo</span><strong>Ninguno a la vista</strong></button>';
  const ps = proximoServicio(h);
  const bloqueServ = ps && ps.n - h <= 30
    ? `<button class="tarjeta" data-a="ir" data-v="mas"><span class="rot">Servicio fuera</span><strong>${esc(ps.s.nombre)}</strong><span class="sub">${ps.n === h ? 'Hoy' : fechaCorta(ps.n) + ', en ' + (ps.n - h) + ' días'}</span></button>`
    : '';

  const mesHoy = C.MESES[f.m - 1];
  return `
  <section class="hero" aria-label="Cabecera">
    <div class="hero-in">
      <p class="marca"><img class="escudo" src="${import.meta.env.BASE_URL}escudo.png" alt="" width="22" height="22"> ${esc(M.textoBase())}</p>
      <p class="fecha">${esc(C.DIAS_SEMANA[f.w])} ${f.d} de ${mesHoy} de ${f.y}</p>
    </div>
  </section>

  <section class="hoy-card ${tono(c)}" aria-label="Hoy">
    <button class="hoy-btn" data-a="ir-dia" data-n="${h}" aria-label="Hoy: ${TITULOS[c].toLowerCase()}. Toca para cambiarlo">
      <span class="hoy-ico">${iconoCodigo(c, 56)}</span>
      <span class="hoy-txt">
        <span class="hoy-rot">Hoy</span>
        <span class="hoy-big">${TITULOS[c]}</span>
        <span class="hoy-sub">${esc(sub)}</span>
      </span>
    </button>
    ${despues ? `<p class="despues">${esc(despues)}</p>` : ''}
  </section>

  ${sinCuadrante ? `<button class="tarjeta ancha" data-a="ir" data-v="mas">
    <span class="rot">Aún no tienes el cuadrante de ${y}</span>
    <strong>Importa tu cuadrante</strong>
    <span class="sub">Lo tienes en Más, en «Importar datos»</span>
  </button>` : ''}

  <section class="bloque" aria-label="Próximos 7 días">
    <h2>Próximos 7 días</h2>
    <div class="tira">${tira}</div>
  </section>

  <section class="bloque grid2" aria-label="Asuntos propios y festivos">
    <button class="tarjeta mini-ap" data-a="ir" data-v="permisos">
      <span class="rot">Asuntos propios que te sobran</span>
      <span class="ap-num">${puedo}</span>
      <span class="sub">${esc(apSub)}</span>
    </button>
    <button class="tarjeta mini-fest" data-a="ir" data-v="festivos">
      <span class="rot">Festivos que te sobran</span>
      <span class="ap-num">${sin.length}</span>
      <span class="sub">${esc(festSub)}</span>
    </button>
  </section>

  <section class="bloque grid2" aria-label="Próximos">
    ${bloqueFest}
    ${bloqueServ}
  </section>`;
}

export function click(): void { /* Inicio solo navega */ }
