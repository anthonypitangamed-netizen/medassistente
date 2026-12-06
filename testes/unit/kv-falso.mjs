// KV de mentira para os testes: mesma interface usada do KV da Cloudflare (get/put/delete).
export function kvFalso() {
  const dados = new Map();
  return {
    dados,
    ultimaOpcao: null,
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v, opcao) { dados.set(k, String(v)); this.ultimaOpcao = opcao || null; },
    async delete(k) { dados.delete(k); }
  };
}

export function kvQuebrado() {
  const falha = async () => { throw new Error('kv fora do ar'); };
  return { get: falha, put: falha, delete: falha };
}
