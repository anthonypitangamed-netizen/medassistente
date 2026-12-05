import { assinar, cookieSessao, iguais } from '../_lib/sessao.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export async function onRequestPost({ request, env }) {
  let dados = null;
  try { dados = await request.json(); } catch { dados = null; }
  dados = dados || {};
  const email = String(dados.email || '').trim().toLowerCase();
  const senha = String(dados.senha || '');
  const configurado = Boolean(env.EMAIL_ACESSO && env.SENHA_ACESSO && env.SEGREDO_COOKIE);
  const emailOk = configurado && iguais(email, String(env.EMAIL_ACESSO).trim().toLowerCase());
  const senhaOk = configurado && iguais(senha, String(env.SENHA_ACESSO));
  if (!emailOk || !senhaOk) {
    await esperar(Number(env.ESPERA_ERRO_MS ?? 1000));
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  }
  const valor = await assinar(email, env.SEGREDO_COOKIE);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieSessao(valor) } });
}
