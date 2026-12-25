import process from 'node:process';
import { loadEnv } from 'vite';

const REQUIRED_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

const BANNER_KEY = 'VITE_TEST_BANNER_URL';
const BANNER_KEY_LOWER = BANNER_KEY.toLowerCase();

function hasForbiddenBanner(record) {
  for (const [key, value] of Object.entries(record)) {
    if (
      key.toLowerCase() === BANNER_KEY_LOWER &&
      typeof value === 'string' &&
      value.trim().length > 0
    ) {
      return true;
    }
  }
  return false;
}

if (hasForbiddenBanner(process.env)) {
  process.stderr.write(
    `check-hosting-env: ${BANNER_KEY} must not be set in the environment for Hosting builds.\n`,
  );
  process.exit(1);
}

for (const key of Object.keys(process.env)) {
  if (key.toLowerCase() === BANNER_KEY_LOWER) {
    delete process.env[key];
  }
}

const cwd = process.cwd();
const env = loadEnv('production', cwd, 'VITE_');
const allEnv = loadEnv('production', cwd, '');

if (hasForbiddenBanner(env) || hasForbiddenBanner(allEnv)) {
  process.stderr.write(
    `check-hosting-env: ${BANNER_KEY} must not be set in Vite env files for Hosting builds.\n`,
  );
  process.exit(1);
}

const missingKeys = REQUIRED_KEYS.filter((key) => {
  const value = env[key];
  return typeof value !== 'string' || value.trim().length === 0;
});

if (missingKeys.length > 0) {
  process.stderr.write(
    `check-hosting-env: missing or empty required key(s): ${missingKeys.join(', ')}\n`,
  );
  process.exit(1);
}

process.stdout.write('hosting env ok\n');
