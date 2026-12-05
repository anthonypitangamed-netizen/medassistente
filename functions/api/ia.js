import { verificar } from '../_lib/sessao.js';
import { chamarDeepSeek } from '../_lib/deepseek.js';

const LIMITE_BYTES = 40 * 1024 * 1024;
const MAX_IMAGENS = 6;
const INDISPONIVEL = 'IA indisponível no momento, tente em instantes.';
const GRANDE = 'Pedido grande demais, envie menos imagens.';
const erro = (status, mensagem) => Response.json({ erro: mensagem }, { status });

export async function onRequestPost({ request, env, fetchFn, pausaMs }) {
  if (!await verificar(request.headers.get('Cookie'), env.SEGREDO_COOKIE)) return erro(401, 'Sua sessão expirou, entre de novo.');
  if (Number(request.headers.get('Content-Length') || 0) > LIMITE_BYTES) return erro(413, GRANDE);

  let dados;
  try { dados = await request.json(); } catch { return erro(400, 'Pedido inválido.'); }
  const imagens = dados && dados.imagens === undefined ? [] : dados && dados.imagens;
  const valido = dados && ['texto', 'json'].includes(dados.modo) && typeof dados.prompt === 'string' && dados.prompt &&
    Array.isArray(imagens) && imagens.every(i => typeof i === 'string' && i.startsWith('data:image/'));
  if (!valido) return erro(400, 'Pedido inválido.');
  if (imagens.length > MAX_IMAGENS) return erro(413, GRANDE);

  let r;
  try {
    r = await chamarDeepSeek({ prompt: dados.prompt, imagens, json: dados.modo === 'json', env, fetchFn, pausaMs });
  } catch {
    console.log('deepseek: falha de rede');
    return erro(503, INDISPONIVEL);
  }
  if (r.ok) return new Response(r.body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });

  console.log('deepseek: status ' + r.status);
  if (r.status === 402) return erro(402, 'Créditos da IA esgotados.');
  if (r.status === 401 || r.status === 403) return erro(500, 'Erro de configuração do servidor.');
  if (r.status === 429 || r.status >= 500) return erro(503, INDISPONIVEL);
  return erro(502, 'A IA recusou o pedido.');
}
