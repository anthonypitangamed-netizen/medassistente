// Limite de senhas erradas por endereço de internet (guardado só como hash). Sem KV, nunca bloqueia.
const LIMITE = 5;
const JANELA_S = 15 * 60;
export const MSG_TENTATIVAS = 'Muitas tentativas. Aguarde 15 minutos e tente de novo.';

export async function chaveIp(ip, segredo) {
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(ip) + '|' + String(segredo || '')));
  return 'tent:' + Array.from(new Uint8Array(dig), b => b.toString(16).padStart(2, '0')).join('');
}

export async function bloqueado(kv, chave) {
  if (!kv) return false;
  try { return Number((await kv.get(chave)) || 0) >= LIMITE; } catch { console.log('kv: falha'); return false; }
}

export async function registrarErro(kv, chave) {
  if (!kv) return;
  try {
    const n = Number((await kv.get(chave)) || 0) + 1;
    await kv.put(chave, String(n), { expirationTtl: JANELA_S });
  } catch { console.log('kv: falha'); }
}

export async function limparErros(kv, chave) {
  if (!kv) return;
  try { await kv.delete(chave); } catch { console.log('kv: falha'); }
}
