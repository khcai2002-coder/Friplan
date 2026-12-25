import assert from 'node:assert/strict';
import test from 'node:test';
import { testBannerHost, testBannerUrl } from './testBanner.ts';

test('testBannerUrl accepts trimmed https URLs without credentials', () => {
  assert.equal(testBannerUrl('https://friplan.web.app/'), 'https://friplan.web.app/');
  assert.equal(testBannerUrl('  https://friplan.web.app/path?a=1  '), 'https://friplan.web.app/path?a=1');
  assert.equal(testBannerUrl('https://friplan.web.app:8443/'), 'https://friplan.web.app:8443/');
});

test('testBannerUrl rejects empty, undefined, non-https, credentialed, and invalid values', () => {
  const invalid: Array<string | undefined> = [
    undefined,
    '',
    '   ',
    'http://friplan.web.app/',
    'javascript:alert(1)',
    'data:text/html,hi',
    'https://user:pass@friplan.web.app/',
    'https://user@friplan.web.app/',
    'https://:pass@friplan.web.app/',
    'https://@friplan.web.app/',
    'not a url',
    '//friplan.web.app/',
    'https://',
  ];
  for (const value of invalid) {
    assert.equal(testBannerUrl(value), null, `expected null for ${String(value)}`);
  }
});

test('testBannerHost extracts the host from a valid URL', () => {
  assert.equal(testBannerHost('https://friplan.web.app/'), 'friplan.web.app');
  assert.equal(testBannerHost('https://friplan.web.app:8443/test'), 'friplan.web.app:8443');
});
