/* Tema Reumatologia: troca cabeçalho e imagem nos modelos de receita, receita especial e pedido de exames */
function criarTema() {
  const AZUL = [0.17, 0.42, 0.69];
  async function aplicar(PDFLib, bytes, modelo, logoB64) {
    if (!['receita', 'exames', 'especial'].includes(modelo)) return bytes;
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const pdf = await PDFDocument.load(bytes);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold), reg = await pdf.embedFont(StandardFonts.Helvetica);
    const bin = atob(logoB64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const img = await pdf.embedPng(arr), azul = rgb(...AZUL), branco = rgb(1, 1, 1), preto = rgb(0.1, 0.1, 0.1);
    const centro = (pg, t, f, s, cx, y, cor) => pg.drawText(t, { x: cx - f.widthOfTextAtSize(t, s) / 2, y, size: s, font: f, color: cor });
    for (const pg of pdf.getPages()) {
      const { width: W, height: H } = pg.getSize();
      if (modelo === 'receita') {
        pg.drawRectangle({ x: 0, y: H - 132, width: W, height: 132, color: branco });
        pg.drawImage(img, { x: 36, y: H - 108, width: 84, height: 84 });
        pg.drawText('SERVIÇO DE REUMATOLOGIA', { x: 134, y: H - 56, size: 20, font: bold, color: azul });
        pg.drawText('HOSPITAL DAS CLÍNICAS – UFG', { x: 134, y: H - 77, size: 12, font: bold, color: preto });
        pg.drawText('Rua 235, nº 285, Quadra 68, Lote Área, s/nº, Setor Leste Universitário  |  (62) 3269-8200  |  Goiânia – GO  |  CEP: 74605-050', { x: 134, y: H - 94, size: 6.4, font: reg, color: preto });
        pg.drawRectangle({ x: 36, y: H - 120, width: W - 72, height: 1.6, color: azul });
      } else if (modelo === 'exames') {
        pg.drawRectangle({ x: 14, y: H - 69, width: 391, height: 56, color: branco });
        pg.drawImage(img, { x: 24, y: H - 64, width: 48, height: 48 });
        pg.drawText('SERVIÇO DE REUMATOLOGIA', { x: 84, y: H - 36, size: 14, font: bold, color: azul });
        pg.drawText('HOSPITAL DAS CLÍNICAS – UFG', { x: 84, y: H - 51, size: 8.5, font: bold, color: preto });
      } else {
        for (const ox of [0, 404.6]) {
          pg.drawRectangle({ x: ox + 118, y: H - 182, width: 152, height: 44.4, color: branco });
          pg.drawImage(img, { x: ox + 194 - 19, y: H - 180.5, width: 38, height: 38 });
        }
      }
    }
    return pdf.save();
  }
  return { aplicar };
}
if (typeof module !== 'undefined') module.exports = { criarTema };
