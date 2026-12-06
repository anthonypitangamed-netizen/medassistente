import { conferirAcesso } from '../_lib/acesso.js';

export async function onRequestGet({ request, env }) {
  const a = await conferirAcesso(request, env);
  const headers = { 'Cache-Control': 'no-store' };
  if (a.erro) return Response.json({ erro: a.erro }, { status: a.status, headers });
  return Response.json({ ok: true }, { headers });
}
