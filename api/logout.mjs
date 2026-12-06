// Rota da Vercel: repassa para a função testada em functions/api/logout.js
import { rota } from '../functions/_lib/vercel.js';
import { onRequestPost } from '../functions/api/logout.js';

export const POST = rota(onRequestPost);
