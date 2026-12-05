const enc = new TextEncoder();
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const NOME_COOKIE = 'tm_sessao';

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

export async function assinar(email, segredo, agora = Date.now()) {
  const corpo = b64url(enc.encode(JSON.stringify({ e: email, x: agora + VALIDADE_MS })));
  return corpo + '.' + await hmac(corpo, segredo);
}

export async function verificar(cabecalhoCookie, segredo, agora = Date.now()) {
  if (!segredo) return null;
  const m = String(cabecalhoCookie || '').match(new RegExp('(?:^|;\\s*)' + NOME_COOKIE + '=([^;]+)'));
  if (!m) return null;
  const [corpo, assinatura] = m[1].split('.');
  if (!corpo || !assinatura || !iguais(assinatura, await hmac(corpo, segredo))) return null;
  try {
    const dados = JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/')));
    return dados.x > agora ? dados.e : null;
  } catch {
    return null;
  }
}

export function cookieSessao(valor) {
  return `${NOME_COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${VALIDADE_MS / 1000}`;
}

export function cookieApagado() {
  return `${NOME_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
