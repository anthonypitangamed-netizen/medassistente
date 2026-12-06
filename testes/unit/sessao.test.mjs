import test from 'node:test';
import assert from 'node:assert/strict';
import { assinar, verificar, iguais, NOME_COOKIE, cookieSessao, cookieApagado } from '../../functions/_lib/sessao.js';

const S = 'segredo-de-teste';

test('cookie assinado é aceito', async () => {
  const v = await assinar('dr@teste.local', S);
  assert.equal(await verificar(`outro=1; ${NOME_COOKIE}=${v}`, S), 'dr@teste.local');
});

test('cookie com outro segredo é recusado', async () => {
  const v = await assinar('dr@teste.local', S);
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, 'outro-segredo'), null);
});

test('cookie adulterado é recusado', async () => {
  const v = await assinar('dr@teste.local', S);
  const assinatura = v.split('.')[1];
  const falso = Buffer.from(JSON.stringify({ e: 'invasor', x: Date.now() + 1e9 })).toString('base64url');
  assert.equal(await verificar(`${NOME_COOKIE}=${falso}.${assinatura}`, S), null);
});

test('cookie vencido é recusado', async () => {
  const v = await assinar('dr@teste.local', S, Date.now() - 13 * 3600 * 1000);
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, S), null);
});

test('sem cookie ou sem segredo devolve null', async () => {
  assert.equal(await verificar('', S), null);
  assert.equal(await verificar(null, S), null);
  assert.equal(await verificar(`${NOME_COOKIE}=abc.def`, ''), null);
});

test('iguais compara texto', () => {
  assert.equal(iguais('abc', 'abc'), true);
  assert.equal(iguais('abc', 'abd'), false);
  assert.equal(iguais('abc', 'abcd'), false);
});

test('cookie de sessão tem as proteções', () => {
  const c = cookieSessao('x');
  for (const p of ['tm_sessao=x', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=43200', 'Path=/']) assert.ok(c.includes(p), p);
  assert.ok(cookieApagado().includes('Max-Age=0'));
});

import { lerCookie, lerSessao, cookieAparelho, NOME_APARELHO, idAparelhoValido } from '../../functions/_lib/sessao.js';

test('assinar com dados extras e lerSessao', async () => {
  const v = await assinar('dr@teste.local', S, Date.now(), { sid: 'abc', t: 'celular', e: 'invasor' });
  const s = await lerSessao(`${NOME_COOKIE}=${v}`, S);
  assert.equal(s.e, 'dr@teste.local');
  assert.equal(s.sid, 'abc');
  assert.equal(s.t, 'celular');
  assert.equal(await verificar(`${NOME_COOKIE}=${v}`, S), 'dr@teste.local');
});

test('lerCookie e cookie de aparelho', () => {
  assert.equal(lerCookie('a=1; tm_aparelho=xyz; b=2', NOME_APARELHO), 'xyz');
  assert.equal(lerCookie('', NOME_APARELHO), null);
  const c = cookieAparelho('id-123');
  for (const p of ['tm_aparelho=id-123', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=31536000', 'Path=/']) assert.ok(c.includes(p), p);
  assert.equal(idAparelhoValido('0f8fad5b-d9cb-469f-a165-70867728950e'), true);
  assert.equal(idAparelhoValido('x'), false);
  assert.equal(idAparelhoValido('a"b'.repeat(10)), false);
});
