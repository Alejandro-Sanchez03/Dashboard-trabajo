import * as C from '../calc';
import * as M from '../modelo';
import { iconoCodigo } from '../iconos';
import { festivosPorCompensar, esc, hoy, proximoFestivo, proximoServicio, tono, aperturasDe, marcadosAp, mapaFestivos, mapaServicios } from '../ui';

/** Sierra con pinos y banda reflectante (solo en la cabecera de Inicio). */
function sierra(): string {
  let pinos = '';
  for (let x = 4; x < 1200; x += 34) {
    const alto = 22 + ((x * 7) % 11);
    const y = 74 + ((x * 3) % 9);
    pinos += `<path d="M${x} ${y - alto}l11 ${alto}h-22z"/><path d="M${x} ${y - alto + 10}l15 ${alto - 8}h-30z" opacity=".6"/>`;
  }
  return `<svg class="sierra" viewBox="0 0 1200 112" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <path fill="#153a2b" d="M0 112V62L120 30l90 26L350 8l130 52 110-30 140 40L880 14l130 46 90-24 100 34v42z"/>
  <path fill="#1f5340" d="M0 112V84l160-30 170 34 190-38 180 36 200-34 160 30 140-22v52z"/>
  <g fill="#0f2c20">${pinos}</g>
  <path fill="#0f2c20" d="M0 96h1200v16H0z"/></svg>`;
}

function saludo(): string {
  const h = Number(new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', hour12: false }).format(new Date()));
  return h < 7 || h >= 21 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

const TITULOS = ['Sin marcar', 'Trabajo', 'Libre', 'Asunto propio', 'Vacaciones'];

export function html(): string {
  const h = hoy();
  const c = M.codigo(h);
  const f = C.fecha(h);
  const tx = C.DIAS_SEMANA[f.w];

  // Hasta cuándo, y qué toca después
  const fin = C.hastaCuando(h, M.codigo);
  let despues = '';
  let k = h + 1;
  while (k <= h + 400 && M.codigo(k) === c) k++;
  if (k <= h + 400) {
    const sig = M.codigo(k);
    despues = `Desde el ${C.corto(k)}: ${sig ? TITULOS[sig].toLowerCase() : 'sin marcar'}`;
  }
  const hasta = fin === h ? 'Solo hoy' : `Hasta el ${C.corto(fin)}`;

  // Próximos 7 días
  const mf = mapaFestivos(), ms = mapaServicios();
  const siete = Array.from({ length: 7 }, (_, i) => h + i);
  const tira = siete.map(n => {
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

  // Próximo festivo
  const pf = proximoFestivo(h);
  let bloqueFest = '';
  if (pf) {
    const cf = M.codigo(pf.n);
    const lo = cf === 1 ? 'Te toca trabajar' : cf === 0 ? 'Sin marcar' : 'Lo libras';
    bloqueFest = `<button class="tarjeta" data-a="ir" data-v="festivos">
      <span class="rot">Próximo festivo</span>
      <strong>${esc(pf.f.nombre)}</strong>
      <span class="sub">${C.corto(pf.n)}, ${pf.n - h === 0 ? 'hoy' : `en ${pf.n - h} días`}</span>
      <span class="chip ${cf === 1 ? 'k1' : cf === 0 ? 'k0' : 'k2'}">${lo}</span></button>`;
  } else {
    const guardados = M.datos().festivos
      .map(x => ({ x, n: C.desdeIso(x.fecha)! }))
      .filter(v => v.n != null)
      .sort((p, q) => q.n - p.n);
    const resumen = guardados.slice(0, 2).map(v => C.corto(v.n)).join(' · ');
    bloqueFest = `<button class="tarjeta" data-a="ir" data-v="festivos"><span class="rot">Festivos guardados</span><strong>${guardados.length ? guardados.length + (guardados.length === 1 ? ' festivo' : ' festivos') : 'Ninguno'}</strong><span class="sub">${guardados.length ? esc(resumen) : 'Añádelos en Festivos'}</span></button>`;
  }

  // Próximo servicio fuera de la base
  const ps = proximoServicio(h);
  const bloqueServ = ps
    ? `<button class="tarjeta" data-a="ir" data-v="mas"><span class="rot">Próximo servicio fuera</span><strong>${esc(ps.s.nombre)}</strong><span class="sub">${ps.n === h ? 'Hoy' : C.corto(ps.n) + ', en ' + (ps.n - h) + ' días'}</span></button>`
    : `<button class="tarjeta" data-a="ir" data-v="mas"><span class="rot">Próximo servicio fuera</span><strong>Ninguno apuntado</strong><span class="sub">Añádelo en Más</span></button>`;

  // Asuntos propios ahora
  const y = C.anoDe(h);
  const ap = aperturasDe(y);
  const marcados = marcadosAp(y);
  const puedo = Math.max(0, C.permitidosHasta(h, ap) - marcados.length);
  const fAp = ap.filter(x => x > h)[0];
  const finTramo = fAp != null ? C.iso(fAp - 1) : null;

  return `
  <section class="hero" aria-labelledby="t-hoy">
    ${sierra()}
    <div class="banda" aria-hidden="true"></div>
    <div class="hero-in">
      <p class="saludo">${saludo()}</p>
      <p class="marca"><img class="escudo" src="${import.meta.env.BASE_URL}escudo.png" alt="" width="22" height="22"> ${esc(M.textoBase())}</p>
      <h1 id="t-hoy">Mi cuadrante</h1>
      <p class="fecha">${esc(tx)} ${f.d} de ${C.MESES[f.m - 1]} de ${f.y}</p>
    </div>
  </section>

  <section class="hoy-card ${tono(c)}" aria-label="Hoy">
    <button class="hoy-btn" data-a="ir-dia" data-n="${h}" aria-label="Hoy: ${TITULOS[c].toLowerCase()}. Toca para cambiarlo">
      <span class="hoy-ico">${iconoCodigo(c, 56)}</span>
      <span class="hoy-txt">
        <span class="hoy-rot">Hoy</span>
        <span class="hoy-big">${c ? TITULOS[c] : 'Sin marcar'}</span>
        <span class="hoy-sub">${hasta}</span>
      </span>
    </button>
    ${despues ? `<p class="despues">${esc(despues)}</p>` : ''}
    ${c === 0 ? '<p class="despues">Toca el día para marcarlo, o pásame el cuadrante.</p>' : ''}
  </section>

  <section class="bloque" aria-label="Próximos 7 días">
    <h2>Próximos 7 días</h2>
    <div class="tira">${tira}</div>
  </section>

  <section class="bloque grid2" aria-label="Próximos">
    ${bloqueFest}
    ${bloqueServ}
  </section>

  <section class="bloque" aria-label="Asuntos propios">
    <button class="tarjeta ancha" data-a="ir" data-v="permisos">
      <span class="rot">Asuntos propios que puedes gastar ahora</span>
      <span class="ap-num">${puedo}</span>
      <span class="sub">${finTramo ? `Se suma uno más el ${C.corto(fAp!)}. No caducan` : 'Ya tienes los del año'}</span>
    </button>
    <button class="tarjeta ancha" data-a="ir" data-v="festivos">
      <span class="rot">Festivos trabajados por compensar</span>
      <span class="ap-num">${festivosPorCompensar().length}</span>
      <span class="sub">${festivosPorCompensar().length ? festivosPorCompensar().map(f => C.corto(C.desdeIso(f.fecha)!)).join(' · ') + ' · los puedes pedir como AP' : 'No tienes ninguno pendiente'}</span>
    </button>
  </section>`;
}

export function click(): void { /* Inicio solo navega */ }
