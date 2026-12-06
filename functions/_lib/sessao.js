const enc = new TextEncoder();
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const NOME_COOKIE = 'tm_sessao';
export const NOME_APARELHO = 'tm_aparelho';

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(texto, segredo) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(texto))));
}

export function iguais(a, b) {
  a = String(a); b = String(b);
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

export function lerCookie(cabecalho, nome) {
  const m = String(cabecalho || '').match(new RegExp('(?:^|;\\s*)' + nome + '=([^;]+)'));
  return m ? m[1] : null;
}

export async function assinar(email, segredo, agora = Date.now(), extra = {}) {
  const corpo = b64url(enc.encode(JSON.stringify({ ...extra, e: email, x: agora + VALIDADE_MS })));
  return corpo + '.' + await hmac(corpo, segredo);
}

export async function lerSessao(cabecalhoCookie, segredo, agora = Date.now()) {
  if (!segredo) return null;
  const valor = lerCookie(cabecalhoCookie, NOME_COOKIE);
  if (!valor) return null;
  const [corpo, assinatura] = valor.split('.');
  if (!corpo || !assinatura || !iguais(assinatura, await hmac(corpo, segredo))) return null;
  try {
    const dados = JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/')));
    return dados && dados.x > agora && dados.e ? dados : null;
  } catch {
    return null;
  }
}

export async function verificar(cabecalhoCookie, segredo, agora = Date.now()) {
  const dados = await lerSessao(cabecalhoCookie, segredo, agora);
  return dados ? dados.e : null;
}

export function cookieSessao(valor) {
  return `${NOME_COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${VALIDADE_MS / 1000}`;
}

export function cookieApagado() {
  return `${NOME_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export const idAparelhoValido = id => /^[A-Za-z0-9-]{16,64}$/.test(String(id || ''));

export function cookieAparelho(id) {
  return `${NOME_APARELHO}=${id}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000`;
}
