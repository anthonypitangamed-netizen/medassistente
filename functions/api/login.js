import { assinar, cookieSessao, iguais } from '../_lib/sessao.js';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../_lib/tentativas.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export async function onRequestPost({ request, env }) {
  const kv = env.TONYMED_KV || null;
  const chave = await chaveIp(request.headers.get('CF-Connecting-IP') || 'local', env.SEGREDO_COOKIE);
  if (await bloqueado(kv, chave)) return Response.json({ erro: MSG_TENTATIVAS }, { status: 429 });

  let dados = null;
  try { dados = await request.json(); } catch { dados = null; }
  dados = dados || {};
  const email = String(dados.email || '').trim().toLowerCase();
  const senha = String(dados.senha || '');
  const configurado = Boolean(env.EMAIL_ACESSO && env.SENHA_ACESSO && env.SEGREDO_COOKIE);
  const emailOk = configurado && iguais(email, String(env.EMAIL_ACESSO).trim().toLowerCase());
  const senhaOk = configurado && iguais(senha, String(env.SENHA_ACESSO));
  if (!emailOk || !senhaOk) {
    await registrarErro(kv, chave);
    await esperar(Number(env.ESPERA_ERRO_MS ?? 1000));
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  }
  await limparErros(kv, chave);
  const valor = await assinar(email, env.SEGREDO_COOKIE);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookieSessao(valor) } });
}
