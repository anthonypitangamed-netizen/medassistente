// Divide as imagens de um arquivo em lotes para a IA: no máximo maxImg imagens e maxChars caracteres em base64 por pedido
// (a Vercel recusa pedidos acima de 4,5 MB). Uma imagem maior que o limite vai sozinha. Sem imagens = um lote só de texto.
(function (raiz) {
  function montarLotes(imgs, maxImg, maxChars) {
    const lotes = []; let atual = [], soma = 0;
    for (const im of imgs) {
      const chars = Math.ceil((im.size || 0) / 3) * 4;
      if (atual.length && (atual.length >= (maxImg || 1) || (maxChars && soma + chars > maxChars))) { lotes.push(atual); atual = []; soma = 0; }
      atual.push(im); soma += chars;
    }
    if (atual.length || !lotes.length) lotes.push(atual);
    return lotes;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { montarLotes };
  else raiz.tonymedLotes = montarLotes;
})(this);
