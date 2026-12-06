// Rota da Vercel: repassa para a função testada em functions/api/login.js
import { rota } from '../functions/_lib/vercel.js';
import { onRequestPost } from '../functions/api/login.js';

export const POST = rota(onRequestPost);
