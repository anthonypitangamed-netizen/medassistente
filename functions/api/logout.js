import { cookieApagado, lerSessao } from '../_lib/sessao.js';
import { liberar } from '../_lib/aparelhos.js';

export async function onRequestPost({ request, env } = {}) {
  if (request && env) {
    const s = await lerSessao(request.headers.get('Cookie'), env.SEGREDO_COOKIE);
    if (s) await liberar(env.TONYMED_KV || null, s.e, s.t, s.sid);
  }
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieApagado() } });
}
