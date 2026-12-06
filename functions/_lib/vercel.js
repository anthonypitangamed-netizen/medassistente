// Monta o "env" das funções a partir das variáveis da Vercel (process.env), com o Upstash no lugar do KV.
import { kvUpstash } from './kv-upstash.js';

export function envVercel(fonte = process.env) {
  return { ...fonte, TONYMED_KV: kvUpstash(fonte) };
}
