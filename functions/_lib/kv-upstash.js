// Ponte para o Upstash Redis (API REST), com a mesma interface do KV da Cloudflare: get, put(expirationTtl), delete.
// Sem as variáveis do Upstash devolve null (os limites de senha e de aparelhos ficam desligados).
export function kvUpstash(env, fetchFn = fetch) {
  const url = String(env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  async function comando(cmd) {
    const r = await fetchFn(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error('upstash');
    return j.result;
  }
  return {
    get: k => comando(['GET', k]),
    put: (k, v, opcao = {}) => comando(opcao.expirationTtl ? ['SET', k, String(v), 'EX', String(opcao.expirationTtl)] : ['SET', k, String(v)]),
    delete: k => comando(['DEL', k])
  };
}
