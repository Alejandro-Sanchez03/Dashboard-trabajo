import { describe, it, expect } from 'vitest';
import * as C from './calc';
import { AP_MAX_ANO } from './reglas';

const n = (y: number, m: number, d: number) => C.num(y, m, d);
const dias27 = (marks: Record<number, C.Codigo>, y = 2027) => (day: number): C.Codigo => {
  if (C.anoDe(day) !== y) return 0;
  return marks[day] ?? 0;
};

describe('fechas', () => {
  it('2027 tiene 365 días y 2028 tiene 366 (bisiesto)', () => {
    expect(C.diasDeAno(2027)).toBe(365);
    expect(C.diasDeAno(2028)).toBe(366);
    expect(C.esBisiesto(2024)).toBe(true);
    expect(C.esBisiesto(2100)).toBe(false);
    expect(C.esBisiesto(2000)).toBe(true);
  });
  it('semana desde el lunes: 1 de enero de 2027 es viernes', () => {
    expect(C.fecha(n(2027, 1, 1)).w).toBe(4);
    expect(C.fecha(n(2027, 1, 4)).w).toBe(0);
  });
  it('ISO ida y vuelta y rechazo de fechas inexistentes', () => {
    expect(C.desdeIso('2028-02-29')).toBe(n(2028, 2, 29));
    expect(C.desdeIso('2027-02-29')).toBeNull();
    expect(C.iso(n(2027, 12, 31))).toBe('2027-12-31');
  });
  it('sumar meses recorta al último día del mes destino', () => {
    expect(C.iso(C.sumaMeses(2027, 1, 31, 1))).toBe('2027-02-28');
    expect(C.iso(C.sumaMeses(2028, 1, 31, 1))).toBe('2028-02-29');
  });
});

describe('asuntos propios', () => {
  it('aperturas por defecto: 1 ene, 1 abr, 1 jul, 1 oct', () => {
    const ap = C.aperturas(2027, null);
    expect(ap.map(x => C.iso(x))).toEqual(['2027-01-01', '2027-04-01', '2027-07-01', '2027-10-01']);
  });
  it('el cómputo se puede mover con la fecha de inicio', () => {
    const ap = C.aperturas(2027, n(2027, 3, 15));
    expect(C.iso(ap[0])).toBe('2027-03-15');
    expect(C.iso(ap[1])).toBe('2027-06-15');
  });
  it('se acumulan: 1 desde enero, 2 desde el 1 de abril, 3 desde julio, 4 desde octubre', () => {
    const ap = C.aperturas(2027, null);
    expect(C.permitidosHasta(n(2027, 3, 31), ap)).toBe(1);
    expect(C.permitidosHasta(n(2027, 4, 1), ap)).toBe(2);
    expect(C.permitidosHasta(n(2027, 6, 30), ap)).toBe(2);
    expect(C.permitidosHasta(n(2027, 7, 1), ap)).toBe(3);
    expect(C.permitidosHasta(n(2027, 12, 31), ap)).toBe(4);
  });
  it('los no gastados se acumulan', () => {
    const ap = C.aperturas(2027, null);
    expect(C.apDisponibles(n(2027, 7, 15), [], ap)).toBe(3);
    expect(C.apDisponibles(n(2027, 7, 15), [n(2027, 2, 2)], ap)).toBe(2);
  });
  it('avisa si se pide uno antes de que toque, pero la regla no lo impide en la app', () => {
    const ap = C.aperturas(2027, null);
    const r = C.apValido(n(2027, 2, 10), [n(2027, 1, 5)], ap);
    expect(r.ok).toBe(false);
    expect(r.motivo).toMatch(/Aún no te toca/);
    expect(C.apValido(n(2027, 4, 2), [n(2027, 1, 5)], ap).ok).toBe(true);
  });
  it(`no deja pasar de ${AP_MAX_ANO} al año`, () => {
    const ap = C.aperturas(2027, null);
    const otros = [n(2027, 1, 5), n(2027, 4, 5), n(2027, 7, 5), n(2027, 10, 5)];
    expect(C.apValido(n(2027, 11, 1), otros, ap).ok).toBe(false);
  });
});

describe('días libres seguidos y festivos', () => {
  it('racha: festivo entre libres cuenta el bloque completo', () => {
    // viernes 5 de mayo de 2027 festivo (trabajo), sábado, domingo y lunes libres
    const f = n(2027, 5, 1); // sábado
    const marks: Record<number, C.Codigo> = { [n(2027, 4, 30)]: 2, [f]: 1, [n(2027, 5, 2)]: 2, [n(2027, 5, 3)]: 2 };
    const r = C.racha(f, dias27(marks));
    expect(r.d).toBe(4); // viernes 30 abr (libre) + sábado 1 mayo + domingo 2 + lunes 3 = 4 días (30 abr a 3 mayo)
    expect(C.iso(r.a)).toBe('2027-04-30');
    expect(C.iso(r.b)).toBe('2027-05-03');
  });
  it('racha de un festivo suelto vale 1 día', () => {
    const f = n(2027, 3, 19);
    expect(C.racha(f, dias27({ [f]: 1 })).d).toBe(1);
  });
  it('días que no son del año ni están marcados no cuentan', () => {
    expect(C.racha(n(2027, 12, 31), dias27({ [n(2027, 12, 31)]: 2 })).d).toBe(1);
  });
});

describe('patrón de relleno', () => {
  it('TTTTTLLL desde el lunes 4 de enero da 5 de trabajo y 3 libres', () => {
    const r = C.interpretaPatron('TTTTTLLL', n(2027, 1, 4), n(2027, 1, 17));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const c = r.celdas.map(x => x.c);
    expect(c).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 2]);
    expect(r.celdas[0].n).toBe(n(2027, 1, 4));
    expect(r.celdas.length).toBe(14);
  });
  it('acepta minúsculas y separadores, rechaza letras raras y fechas al revés', () => {
    expect(C.interpretaPatron('t l-a v', n(2027, 1, 1), n(2027, 1, 4)).ok).toBe(true);
    expect(C.interpretaPatron('TXL', n(2027, 1, 1), n(2027, 1, 4)).ok).toBe(false);
    expect(C.interpretaPatron('TL', n(2027, 2, 1), n(2027, 1, 4)).ok).toBe(false);
    expect(C.interpretaPatron('', n(2027, 1, 1), n(2027, 1, 4)).ok).toBe(false);
  });
});

describe('código del widget', () => {
  it('son 93 caracteres y al descodificar sale lo mismo', () => {
    const base = '2102221111222111112221111122211111222111112221111122211111222111112221111122211111222111110';
    for (const y of [2027, 2028]) {
      const dias = y === 2027 ? base.padEnd(365, '0') : '1'.repeat(66).padEnd(366, '4');
      const code = C.codificar(y, dias);
      expect([...code].length).toBe(93);
      const back = C.descodificar(code);
      expect(back?.y).toBe(y);
      expect(back?.dias).toBe(dias.slice(0, C.diasDeAno(y)));
    }
  });
  it('cubre todos los códigos 0-4 en cualquier posición', () => {
    let s = '';
    for (let i = 0; i < 365; i++) s += String(i % 5);
    expect(C.descodificar(C.codificar(2027, s))?.dias).toBe(s);
  });
  it('rechaza textos que no son el código', () => {
    expect(C.descodificar('hola')).toBeNull();
    expect(C.descodificar('a'.repeat(93))).toBeNull();
  });
});

describe('importar datos-2027.json', () => {
  it('acepta el archivo bueno y rechaza dias de longitud incorrecta', async () => {
    const fs = await import('node:fs');
    const ruta = new URL('../datos-2027.json', import.meta.url);
    // El archivo de datos es personal y está en .gitignore: en CI no existe y el test se omite.
    if (!fs.existsSync(ruta)) return;
    const bueno = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const r = C.validarImportado(bueno);
    expect(r.ok).toBe(true);
    expect(C.validarImportado({ ...bueno, dias: bueno.dias.slice(0, 360) }).ok).toBe(false);
    expect(C.validarImportado({ ...bueno, dias: bueno.dias.replace(/^2/, '9') }).ok).toBe(false);
  });
});

describe('copia de seguridad', () => {
  const datos = {
    dias: { 2027: '0'.repeat(365) },
    festivos: [{ fecha: '2027-05-03', nombre: 'Local', ambito: '' }],
    servicios: [{ id: 'a1', fecha: '2027-03-29', nombre: 'Jumilla' }],
    ajustes: { ap_inicio: null, vacaciones: {} },
  };
  it('una copia exportada se valida y vuelve con los mismos datos', () => {
    const texto = JSON.stringify({ version: 1, exportada: '2027-01-01T00:00:00Z', datos, compensados: ['2026-06-09'], base: 'BIR Cieza' });
    const r = C.validarCopia(JSON.parse(texto));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.copia.datos).toEqual({ ...datos, comp: {} });
      expect(r.copia.compensados).toEqual(['2026-06-09']);
      expect(r.copia.base).toBe('BIR Cieza');
    }
  });
  it('rechaza una copia de otra versión o con días mal formados', () => {
    expect(C.validarCopia({ version: 2, datos, compensados: [] }).ok).toBe(false);
    const malo = { version: 1, datos: { ...datos, dias: { 2027: '9'.repeat(365) } }, compensados: [] };
    expect(C.validarCopia(malo).ok).toBe(false);
  });
  it('una copia sin brigada se carga con el valor por defecto', () => {
    const r = C.validarCopia({ version: 1, datos, compensados: [] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.copia.base).toBe('Bombero forestal, BIR Cieza');
  });
});

describe('festivos compensados (código 5)', () => {
  const n = (m: number, d: number) => C.num(2027, m, d);
  it('un festivo futuro no cuenta aunque el día esté marcado', () => {
    const dias = () => 1 as C.Codigo;
    expect(C.festivosSinDisfrutar([{ fecha: '2027-06-09' }], n(1, 1), dias, {})).toEqual([]);
  });
  it('cuenta un festivo pasado trabajado, y no uno libre sin confirmar', () => {
    const dias = (x: number) => (x === n(1, 6) ? 1 : 2) as C.Codigo;
    const r = C.festivosSinDisfrutar([{ fecha: '2027-01-06' }, { fecha: '2027-03-19' }], n(6, 1), dias, {});
    expect(r.map(x => x.fecha)).toEqual(['2027-01-06']);
  });
  it('cuenta un festivo que confirmaste a mano aunque el día sea libre', () => {
    const dias = () => 2 as C.Codigo;
    const comp = { '2027-03-19': { estado: 'pendiente' as const, dia: null } };
    expect(C.festivosSinDisfrutar([{ fecha: '2027-03-19' }], n(6, 1), dias, comp).map(x => x.estado)).toEqual(['pendiente']);
  });
  it('un festivo ya gastado no cuenta; al quitar su día vuelve a contar', () => {
    const dias = () => 1 as C.Codigo;
    const gastado = { '2027-01-06': { estado: 'disfrutado' as const, dia: '2027-05-03' } };
    expect(C.festivosSinDisfrutar([{ fecha: '2027-01-06' }], n(6, 1), dias, gastado)).toEqual([]);
    const libre = { '2027-01-06': { estado: 'pendiente' as const, dia: null } };
    expect(C.festivosSinDisfrutar([{ fecha: '2027-01-06' }], n(6, 1), dias, libre)).toHaveLength(1);
  });
  it('el festivo compensado no cuenta como asunto propio y no corta la racha', () => {
    const dias = (x: number) => (x === n(3, 10) ? 5 : x === n(3, 9) || x === n(3, 11) ? 2 : 1) as C.Codigo;
    expect(C.diasCon(2027, dias, 3)).toEqual([]);
    expect(C.racha(n(3, 10), dias).d).toBe(3);
  });
  it('el patrón F marca festivos compensados', () => {
    const r = C.interpretaPatron('TF', n(1, 1), n(1, 2));
    expect(r.ok && r.celdas.map(x => x.c)).toEqual([1, 5]);
  });
  it('en el widget el código 5 se dibuja como libre', () => {
    const s = '5' + '0'.repeat(364);
    expect(C.descodificar(C.codificar(2027, s))!.dias[0]).toBe('2');
  });
  it('la copia acepta el código 5', () => {
    const dias = '5' + '0'.repeat(364);
    expect(C.validarCopia({ version: 1, datos: { dias: { 2027: dias }, festivos: [], servicios: [] }, compensados: [] }).ok).toBe(true);
  });
  it('las compensaciones antiguas pasan a disfrutadas sin pisar las nuevas', () => {
    const r = C.fusionarLegacy({ '2026-06-09': { estado: 'pendiente', dia: null } }, ['2026-06-09', '2026-08-15']);
    expect(r['2026-06-09'].estado).toBe('pendiente');
    expect(r['2026-08-15']).toEqual({ estado: 'disfrutado', dia: null });
  });
  it('un AP de diciembre no quita el disponible del 1 de enero', () => {
    expect(C.apDisponibles(n(1, 1), [n(12, 20)], C.aperturas(2027, null))).toBe(1);
  });
  it('un AP futuro no resta hoy si otro se abre antes', () => {
    expect(C.apDisponibles(n(1, 15), [n(4, 10)], C.aperturas(2027, null))).toBe(1);
  });
});
