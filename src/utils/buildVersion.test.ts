import assert from 'node:assert/strict';
import test from 'node:test';
import {buildVersion} from './buildVersion.ts';

test('build version preserves the commit and defaults to dev locally', () => {
  const builtAt = '2026-12-23T00:00:00.000Z';
  const sha = 'abc1234567890';
  assert.deepEqual(buildVersion(sha, new Date(builtAt)), { sha, short: 'abc1234', builtAt });
  assert.equal(buildVersion(undefined).short, 'dev');
});
