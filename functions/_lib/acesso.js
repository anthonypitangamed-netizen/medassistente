import { lerSessao } from './sessao.js';
import { conferir, MSG_ENCERRADA } from './aparelhos.js';

// Sessão assinada e ainda dona da vaga do seu tipo de aparelho.
export async function conferirAcesso(request, env) {
  const s = await lerSessao(request.headers.get('Cookie'), env.SEGREDO_COOKIE);
  if (!s) return { status: 401, erro: 'Sua sessão expirou, entre de novo.' };
  if (!await conferir(env.TONYMED_KV || null, s.e, s.t, s.sid)) return { status: 401, erro: MSG_ENCERRADA };
  return { sessao: s };
}
