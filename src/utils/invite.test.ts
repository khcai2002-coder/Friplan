import test from 'node:test';
import assert from 'node:assert/strict';
import { boardingInviteLink, buildInviteLink, inviteHashFromLink, parseJoinHash } from './invite.ts';

const token = 'Ab_9-' + 'x'.repeat(19);

test('boarding pass shows only organizers a complete real or example invite', () => {
  const base = 'https://example.org/Friplan/';
  assert.equal(boardingInviteLink('organizer', token, base), base + '#/join/' + token);
  assert.equal(boardingInviteLink('organizer', 'DEMO', null), 'https://friplan.example/invite/DEMO');
  assert.equal(boardingInviteLink('organizer', '', base), null);
  assert.equal(boardingInviteLink('friend', token, base), null);
  assert.equal(boardingInviteLink('friend', 'DEMO', null), null);
});

test('accepts a complete join hash with at least 24 URL-safe characters', () => {
  assert.equal(parseJoinHash(`#/join/${token}`), token);
  assert.equal(parseJoinHash(`#/join/${token}12345678`), token + '12345678');
});

test('rejects short, malformed and unrelated join hashes', () => {
  const suffixes = ['/more', '?x', '#', '+', '=', '%20', ' ', '旅'];
  for (const hash of [
    '', '#/join/', '#/join/' + token.slice(1), '/join/' + token, '#/share/' + token,
    ...suffixes.map(s => '#/join/' + token + s),
  ]) {
    assert.equal(parseJoinHash(hash), null, hash);
  }
});

test('pasted links must be web URLs with a valid invite hash', () => {
  const hash = '#/join/' + token;
  assert.equal(inviteHashFromLink(' https://example.org/Friplan/' + hash + ' '), hash);
  assert.equal(inviteHashFromLink('http://localhost:3000/' + hash), hash);
  for (const text of [hash, 'invalid', 'https://example.org/#/join/short', 'file:///app/' + hash]) {
    assert.equal(inviteHashFromLink(text), null);
  }
});

test('invite links preserve the app base path and round-trip through the hash', () => {
  for (const path of ['', '/', '/Friplan', '/Friplan/']) {
    const link = buildInviteLink('https://example.org' + path, token);
    const base = path.includes('Friplan') ? 'https://example.org/Friplan/' : 'https://example.org/';
    assert.equal(link, base + '#/join/' + token);
    assert.equal(parseJoinHash(new URL(link).hash), token);
  }
});
