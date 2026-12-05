import { cookieApagado } from '../_lib/sessao.js';

export async function onRequestPost() {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieApagado() } });
}
