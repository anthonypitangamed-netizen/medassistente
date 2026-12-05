const esperar = ms => new Promise(ok => setTimeout(ok, ms));

export function montarCorpo({ prompt, imagens = [], json = false, modelo }) {
  const content = imagens.length
    ? [{ type: 'text', text: prompt }, ...imagens.map(url => ({ type: 'image_url', image_url: { url } }))]
    : prompt;
  const messages = [{ role: 'user', content }];
  if (json) messages.unshift({ role: 'system', content: 'Responda somente com um objeto JSON válido.' });
  const corpo = {
    model: modelo || 'deepseek-flash',
    messages,
    stream: true,
    max_tokens: 16000,
    thinking: { type: 'disabled' }
  };
  if (json) corpo.response_format = { type: 'json_object' };
  return corpo;
}

export async function chamarDeepSeek({ prompt, imagens, json, env, fetchFn = fetch, pausaMs = 2000 }) {
  const url = (env.DEEPSEEK_URL || 'https://api.deepseek.com') + '/chat/completions';
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.DEEPSEEK_API_KEY },
    body: JSON.stringify(montarCorpo({ prompt, imagens, json, modelo: env.MODELO_IA }))
  };
  let r = await fetchFn(url, init);
  if (r.status === 429 || r.status >= 500) {
    await esperar(pausaMs);
    r = await fetchFn(url, init);
  }
  return r;
}
