// Supabase: entrar con correo (código), enviar lo pendiente y recibir lo de la nube.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as M from './modelo';
import type { CompRegistro } from './calc';

const URL_SUPA = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const CLAVE_SUPA = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const nubeActiva = Boolean(URL_SUPA && CLAVE_SUPA);
export const supa: SupabaseClient | null = nubeActiva
  ? createClient(URL_SUPA!, CLAVE_SUPA!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null;

export type Situacion =
  | { tipo: 'local' }
  | { tipo: 'sin-sesion' }
  | { tipo: 'sincronizado' }
  | { tipo: 'pendiente'; n: number }
  | { tipo: 'sin-conexion'; n: number }
  | { tipo: 'error'; texto: string };

let situacion: Situacion = nubeActiva ? { tipo: 'sin-sesion' } : { tipo: 'local' };
const oyentes = new Set<(s: Situacion) => void>();
export const situacionActual = (): Situacion => situacion;
export function suscribirSituacion(f: (s: Situacion) => void): void { oyentes.add(f); }
function fijar(s: Situacion): void { situacion = s; oyentes.forEach(f => f(s)); }

export async function sesionActual(): Promise<Session | null> {
  if (!supa) return null;
  const { data } = await supa.auth.getSession();
  return data.session;
}

export async function enviarCodigo(email: string): Promise<string | null> {
  if (!supa) return 'Falta configurar Supabase.';
  const { error } = await supa.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  return error ? error.message : null;
}

export async function verificarCodigo(email: string, codigo: string): Promise<string | null> {
  if (!supa) return 'Falta configurar Supabase.';
  const { error } = await supa.auth.verifyOtp({ email, token: codigo, type: 'email' });
  return error ? error.message : null;
}

export async function cerrarSesion(): Promise<void> {
  if (supa) await supa.auth.signOut();
  M.borrarLocal();
  fijar({ tipo: 'sin-sesion' });
}

let enMarcha = false;
let otraVez = false;

/** Envía la cola y luego baja los datos. Si ya hay una sincronización en curso, repite al acabar. */
export async function sincronizar(): Promise<void> {
  if (!supa) return;
  if (enMarcha) { otraVez = true; return; }
  enMarcha = true;
  try {
    const s = await sesionActual();
    if (!s) { fijar({ tipo: 'sin-sesion' }); return; }
    if (!navigator.onLine) { fijar({ tipo: 'sin-conexion', n: M.cola().length }); return; }
    const uid = s.user.id;
    for (const op of [...M.cola()]) {
      const err = await enviarOp(op, uid);
      if (err) {
        const n = M.cola().length;
        fijar(navigator.onLine ? { tipo: 'error', texto: err } : { tipo: 'sin-conexion', n });
        return;
      }
      M.quitarOp(op);
    }
    await bajar(uid);
    M.marcarSync();
    fijar({ tipo: 'sincronizado' });
  } catch {
    fijar(navigator.onLine ? { tipo: 'error', texto: 'No se ha podido sincronizar. Se reintentará.' } : { tipo: 'sin-conexion', n: M.cola().length });
  } finally {
    enMarcha = false;
    if (otraVez) { otraVez = false; void sincronizar(); }
  }
}

async function enviarOp(op: M.Op, uid: string): Promise<string | null> {
  if (!supa) return 'Sin Supabase';
  const i = op.k.indexOf(':');
  const tipo = i < 0 ? op.k : op.k.slice(0, i);
  const id = i < 0 ? '' : op.k.slice(i + 1);
  const ahora = new Date().toISOString();
  let res: { error: { message: string } | null };
  if (tipo === 'dias') {
    const v = op.v as { ano: number; dias: string };
    res = await supa.from('cuadrante').upsert({ user_id: uid, ano: v.ano, dias: v.dias, updated_at: ahora }, { onConflict: 'user_id,ano' });
  } else if (tipo === 'fest') {
    res = op.t === 'del'
      ? await supa.from('festivos').delete().eq('user_id', uid).eq('fecha', id)
      : await supa.from('festivos').upsert({ user_id: uid, ...(op.v as M.Festivo), updated_at: ahora }, { onConflict: 'user_id,fecha' });
  } else if (tipo === 'serv') {
    res = op.t === 'del'
      ? await supa.from('servicios').delete().eq('user_id', uid).eq('id', id)
      : await supa.from('servicios').upsert({ user_id: uid, ...(op.v as M.Servicio), updated_at: ahora }, { onConflict: 'id' });
  } else if (tipo === 'ajustes') {
    const a = op.v as M.Ajustes;
    res = await supa.from('ajustes').upsert({ user_id: uid, ap_inicio: a.ap_inicio, vacaciones: a.vacaciones, updated_at: ahora }, { onConflict: 'user_id' });
  } else if (tipo === 'comp') {
    const v = op.v as { fecha: string; estado: string; dia: string | null };
    res = op.t === 'del'
      ? await supa.from('compensaciones').delete().eq('user_id', uid).eq('festivo', id)
      : await supa.from('compensaciones').upsert({ user_id: uid, festivo: v.fecha, estado: v.estado, dia: v.dia, updated_at: ahora }, { onConflict: 'user_id,festivo' });
  } else {
    return null;
  }
  return res.error ? res.error.message : null;
}

async function bajar(uid: string): Promise<void> {
  if (!supa) return;
  const [c, f, s, a, k] = await Promise.all([
    supa.from('cuadrante').select('ano,dias').eq('user_id', uid),
    supa.from('festivos').select('fecha,nombre,ambito').eq('user_id', uid),
    supa.from('servicios').select('id,fecha,nombre').eq('user_id', uid),
    supa.from('ajustes').select('ap_inicio,vacaciones').eq('user_id', uid).maybeSingle(),
    supa.from('compensaciones').select('festivo,estado,dia').eq('user_id', uid),
  ]);
  for (const r of [c, f, s, a, k]) if (r.error) throw new Error(r.error.message);
  const dias: Record<string, string> = {};
  for (const fila of (c.data ?? []) as { ano: number; dias: string }[]) dias[fila.ano] = fila.dias;
  const aj = a.data as { ap_inicio: string | null; vacaciones: Record<string, number> } | null;
  const comp: Record<string, CompRegistro> = {};
  for (const fila of (k.data ?? []) as { festivo: string; estado: CompRegistro['estado']; dia: string | null }[]) comp[fila.festivo] = { estado: fila.estado, dia: fila.dia };
  M.aplicarNube({
    comp,
    dias,
    festivos: (f.data ?? []) as M.Festivo[],
    servicios: (s.data ?? []) as M.Servicio[],
    ajustes: aj ? { ap_inicio: aj.ap_inicio, vacaciones: aj.vacaciones ?? {} } : { ap_inicio: null, vacaciones: {} },
  });
}
