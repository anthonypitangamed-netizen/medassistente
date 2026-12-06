// Monta o "env" das funções a partir das variáveis da Vercel (process.env), com o Upstash no lugar do KV,
// e transforma uma função no formato Cloudflare ({ request, env }) numa rota da Vercel (request => Response).
import { kvUpstash } from './kv-upstash.js';

export function envVercel(fonte = process.env) {
  // __TONYMED_KV_TESTE: só os testes unitários usam, para trocar o Upstash por um KV em memória
  const kv = globalThis.__TONYMED_KV_TESTE !== undefined ? globalThis.__TONYMED_KV_TESTE : kvUpstash(fonte);
  return { ...fonte, TONYMED_KV: kv };
}

export const rota = funcao => request => funcao({ request, env: envVercel() });
