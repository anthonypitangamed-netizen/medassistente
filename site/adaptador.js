// TonyMED — adaptador para rodar fora do Claude.
// Se window.claude já existe (artefato do Claude), não faz nada.
// Fora do Claude, imita claude.use('sample') e claude.use('downloads') usando /api/ia e o download do navegador.
(function (g) {
  if (g.claude) return;

  const TEMPO_MAX = g.TONYMED_TEMPO_MAX || 180000;
  const DEMOROU = 'A IA demorou demais, tente com menos conteúdo.';
  const INDISPONIVEL = 'IA indisponível no momento, tente em instantes.';

  function falha(mensagem) {
    const e = new Error(mensagem);
    e.code = mensagem;
    return e;
  }

  async function paraDataUrl(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + (blob.type || 'image/jpeg') + ';base64,' + btoa(s);
  }

  async function lerStream(resposta, onText) {
    const leitor = resposta.body.getReader();
    const dec = new TextDecoder();
    let resto = '', text = '', fim = null;
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) break;
      resto += dec.decode(value, { stream: true });
      const linhas = resto.split('\n');
      resto = linhas.pop();
      for (const linha of linhas) {
        const s = linha.trim();
        if (!s.startsWith('data:')) continue;
        const dado = s.slice(5).trim();
        if (dado === '[DONE]') continue;
        let j;
        try { j = JSON.parse(dado); } catch { continue; }
        const c = j.choices && j.choices[0];
        if (!c) continue;
        if (c.delta && c.delta.content) {
          text += c.delta.content;
          if (onText) onText({ text });
        }
        if (c.finish_reason) fim = c.finish_reason;
      }
    }
    return { text, truncated: fim === 'length' };
  }

  async function chamar(modo, prompt, opts) {
    opts = opts || {};
    const imagens = opts.images ? await Promise.all(opts.images.map(paraDataUrl)) : [];
    const ctrl = new AbortController();
    const relogio = setTimeout(() => ctrl.abort(), TEMPO_MAX);
    try {
      let r;
      try {
        r = await g.fetch('/api/ia', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ modo, prompt, imagens }),
          signal: ctrl.signal
        });
      } catch (e) {
        throw falha(ctrl.signal.aborted ? DEMOROU : 'Sem conexão com o servidor.');
      }
      if (!r.ok) {
        let mensagem = INDISPONIVEL;
        try { mensagem = (await r.json()).erro || mensagem; } catch (e) { /* corpo sem JSON */ }
        if (r.status === 401 && typeof g.tonymedSessaoExpirou === 'function') g.tonymedSessaoExpirou(mensagem);
        throw falha(mensagem);
      }
      try {
        return await lerStream(r, opts.onText);
      } catch (e) {
        throw falha(ctrl.signal.aborted ? DEMOROU : INDISPONIVEL);
      }
    } finally {
      clearTimeout(relogio);
    }
  }

  const amostra = (prompt, opts) => chamar('texto', prompt, opts);
  amostra.json = async (prompt, opts) => {
    opts = opts || {};
    for (let tentativa = 1; ; tentativa++) {
      const r = await chamar('json', prompt, { onText: opts.onText });
      try {
        return JSON.parse(r.text);
      } catch (e) {
        if (tentativa >= 2) throw falha('A IA devolveu uma resposta inválida. Tente de novo.');
      }
    }
  };
  amostra.limits = async () => ({ images: 6, bytes: 3000000 });

  const baixar = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(new Blob([data]));
      const a = g.document.createElement('a');
      a.href = url;
      a.download = filename;
      g.document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };

  g.TONYMED_SERVIDOR = true;
  g.claude = {
    use: async capacidade => {
      if (capacidade === 'sample') return amostra;
      if (capacidade === 'downloads') return baixar;
      throw falha('Capacidade indisponível: ' + capacidade);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
