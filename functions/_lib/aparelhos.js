// Vagas por conta: 1 computador + 1 celular. Um aparelho a mais do mesmo tipo encerra as duas sessões.
// Guarda só identificadores e horários, nunca conteúdo. Sem KV (ou com falha), não bloqueia.
const VALIDADE_MS = 12 * 60 * 60 * 1000;
export const MSG_ENCERRADA = 'Sua sessão foi encerrada porque esta conta entrou em outro aparelho do mesmo tipo.';
export const msgConflito = tipo => `Detectamos outro ${tipo} conectado com esta conta. Por segurança, as duas sessões foram encerradas. Entre de novo apenas no aparelho que vai usar.`;
export const normalizarTipo = v => (v === 'celular' ? 'celular' : 'computador');

const chave = email => 'sess:' + String(email).trim().toLowerCase();
async function ler(kv, email) {
  const bruto = await kv.get(chave(email));
  try { return JSON.parse(bruto) || {}; } catch { return {}; }
}
const gravar = (kv, email, reg) => kv.put(chave(email), JSON.stringify(reg), { expirationTtl: VALIDADE_MS / 1000 });

export async function registrar(kv, email, tipo, aparelhoId, sid, agora = Date.now()) {
  if (!kv) return { ok: true };
  try {
    const reg = await ler(kv, email);
    const vaga = reg[tipo];
    if (vaga && vaga.expira > agora && vaga.aparelhoId !== aparelhoId) {
      reg[tipo] = null;
      await gravar(kv, email, reg);
      return { conflito: true };
    }
    reg[tipo] = { sid, aparelhoId, expira: agora + VALIDADE_MS };
    await gravar(kv, email, reg);
    return { ok: true };
  } catch {
    console.log('kv: falha');
    return { ok: true };
  }
}

export async function conferir(kv, email, tipo, sid, agora = Date.now()) {
  if (!kv) return true;
  if (!sid) return false;
  try {
    const vaga = (await ler(kv, email))[tipo];
    return Boolean(vaga && vaga.sid === sid && vaga.expira > agora);
  } catch {
    console.log('kv: falha');
    return true;
  }
}

export async function liberar(kv, email, tipo, sid) {
  if (!kv) return;
  try {
    const reg = await ler(kv, email);
    if (reg[tipo] && reg[tipo].sid === sid) {
      reg[tipo] = null;
      await gravar(kv, email, reg);
    }
  } catch {
    console.log('kv: falha');
  }
}
