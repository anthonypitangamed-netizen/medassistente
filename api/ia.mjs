// Rota da Vercel: repassa para a função testada em functions/api/ia.js (resposta em streaming)
import { rota } from '../functions/_lib/vercel.js';
import { onRequestPost } from '../functions/api/ia.js';

export const maxDuration = 60;
export const POST = rota(onRequestPost);
