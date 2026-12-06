// Rota da Vercel: repassa para a função testada em functions/api/sessao.js
import { rota } from '../functions/_lib/vercel.js';
import { onRequestGet } from '../functions/api/sessao.js';

export const GET = rota(onRequestGet);
