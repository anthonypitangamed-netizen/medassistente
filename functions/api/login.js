import { assinar, cookieSessao, cookieApagado, cookieAparelho, iguais, lerCookie, NOME_APARELHO, idAparelhoValido } from '../_lib/sessao.js';
import { chaveIp, bloqueado, registrarErro, limparErros, MSG_TENTATIVAS } from '../_lib/tentativas.js';
import { registrar, normalizarTipo, msgConflito } from '../_lib/aparelhos.js';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));
function responder(corpo, status, cookies = []) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(corpo), { status, headers });
}

export async function onRequestPost({ request, env }) {
  const kv = env.TONYMED_KV || null;
  const chave = await chaveIp(request.headers.get('CF-Connecting-IP') || request.headers.get('x-real-ip') || 'local', env.SEGREDO_COOKIE);
  if (await bloqueado(kv, chave)) return responder({ erro: MSG_TENTATIVAS }, 429);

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
    return responder({ erro: 'E-mail ou senha incorretos.' }, 401);
  }
  await limparErros(kv, chave);

  const tipo = normalizarTipo(dados.aparelho);
  const doCookie = lerCookie(request.headers.get('Cookie'), NOME_APARELHO);
  const aparelhoId = idAparelhoValido(doCookie) ? doCookie : crypto.randomUUID();
  const sid = crypto.randomUUID();
  const vaga = await registrar(kv, email, tipo, aparelhoId, sid);
  if (vaga.conflito) return responder({ erro: msgConflito(tipo) }, 409, [cookieApagado(), cookieAparelho(aparelhoId)]);

  const valor = await assinar(email, env.SEGREDO_COOKIE, Date.now(), { sid, t: tipo });
  return responder({ ok: true }, 200, [cookieSessao(valor), cookieAparelho(aparelhoId)]);
}
