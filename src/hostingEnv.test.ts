import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const CHECK_SCRIPT = fileURLToPath(
  new URL('../scripts/check-hosting-env.mjs', import.meta.url),
);

const FAKE_SECRETS = {
  VITE_FIREBASE_API_KEY: 'FAKE_SECRET_API_KEY_12345',
  VITE_FIREBASE_AUTH_DOMAIN: 'fake-secret-domain.example.test',
  VITE_FIREBASE_PROJECT_ID: 'fake-secret-project-id',
  VITE_FIREBASE_STORAGE_BUCKET: 'fake-secret-bucket.example.test',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '999888777666',
  VITE_FIREBASE_APP_ID: '1:999888777666:web:fakeappid12345',
};

const FAKE_BANNER_URL = 'https://fake-secret-banner.example.test/';

function formatEnvLines(entries: Record<string, string>): string {
  return Object.entries(entries)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n') + '\n';
}

function cleanProcessEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (key.toUpperCase().startsWith('VITE_')) continue;
    env[key] = value;
  }
  return { ...env, ...extra };
}

function runCheck(
  files: Record<string, string>,
  extraEnv: Record<string, string> = {},
): { status: number | null; stdout: string; stderr: string } {
  const dir = mkdtempSync(join(tmpdir(), 'friplan-hosting-env-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(dir, name), content, 'utf8');
    }
    const result = spawnSync(process.execPath, [CHECK_SCRIPT], {
      cwd: dir,
      env: cleanProcessEnv(extraEnv),
      encoding: 'utf8',
    });
    assert.equal(result.error, undefined);
    return {
      status: result.status,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function assertNoSecretLeak(output: string, extraSecrets: string[] = []): void {
  for (const secret of [...Object.values(FAKE_SECRETS), FAKE_BANNER_URL, ...extraSecrets]) {
    assert.equal(
      output.includes(secret),
      false,
      'expected output not to contain secret test values',
    );
  }
}

test('exits 0 with hosting env ok when all six required keys are present', () => {
  const res = runCheck({
    '.env': formatEnvLines(FAKE_SECRETS),
  });
  assert.equal(res.status, 0);
  assert.equal(res.stdout.trim(), 'hosting env ok');
  assert.equal(res.stderr, '');
  assertNoSecretLeak(res.stdout + res.stderr);
});

test('accepts unquoted KEY=fake#comment values the same way Vite parses them', () => {
  const inlineCommentValue = 'FAKE_SECRET_INLINE_VAL';
  const commentText = 'FAKE_SECRET_COMMENT_TEXT';
  const res = runCheck({
    '.env': formatEnvLines({
      ...FAKE_SECRETS,
      VITE_FIREBASE_API_KEY: `${inlineCommentValue}#${commentText}`,
    }),
  });
  assert.equal(res.status, 0);
  assert.equal(res.stdout.trim(), 'hosting env ok');
  assert.equal(res.stderr, '');
  assertNoSecretLeak(res.stdout + res.stderr, [inlineCommentValue, commentText]);
});

test('exits 1 and names the key when a required key is missing', () => {
  const { VITE_FIREBASE_APP_ID: _omitted, ...partial } = FAKE_SECRETS;
  const res = runCheck({
    '.env': formatEnvLines(partial),
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_FIREBASE_APP_ID/);
  assertNoSecretLeak(res.stdout + res.stderr);
});

test('exits 1 when a required key has only an unquoted #comment value', () => {
  const commentText = 'FAKE_COMMENT_ONLY_VAL';
  const res = runCheck({
    '.env': formatEnvLines({
      ...FAKE_SECRETS,
      VITE_FIREBASE_API_KEY: `#${commentText}`,
    }),
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_FIREBASE_API_KEY/);
  assertNoSecretLeak(res.stdout + res.stderr, [commentText]);
});

test('exits 1 when VITE_TEST_BANNER_URL is set in .env.local', () => {
  const res = runCheck({
    '.env': formatEnvLines(FAKE_SECRETS),
    '.env.local': `VITE_TEST_BANNER_URL=${FAKE_BANNER_URL}\n`,
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_TEST_BANNER_URL/);
  assertNoSecretLeak(res.stdout + res.stderr);
});

test('exits 1 when a lower-case vite_test_banner_url= follows a populated VITE_TEST_BANNER_URL', () => {
  const res = runCheck({
    '.env':
      formatEnvLines(FAKE_SECRETS) +
      `VITE_TEST_BANNER_URL=${FAKE_BANNER_URL}\n` +
      'vite_test_banner_url=\n',
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_TEST_BANNER_URL/);
  assertNoSecretLeak(res.stdout + res.stderr);
});

test('exits 1 when a lower-case vite_test_banner_url is non-empty in an env file', () => {
  const res = runCheck({
    '.env': formatEnvLines(FAKE_SECRETS) + `vite_test_banner_url=${FAKE_BANNER_URL}\n`,
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_TEST_BANNER_URL/);
  assertNoSecretLeak(res.stdout + res.stderr);
});

test('exits 1 when VITE_TEST_BANNER_URL is set in process env', () => {
  const res = runCheck(
    {
      '.env': formatEnvLines(FAKE_SECRETS),
    },
    {
      VITE_TEST_BANNER_URL: FAKE_BANNER_URL,
    },
  );
  assert.equal(res.status, 1);
  assert.equal(res.stdout, '');
  assert.match(res.stderr, /VITE_TEST_BANNER_URL/);
  assertNoSecretLeak(res.stdout + res.stderr);
});
