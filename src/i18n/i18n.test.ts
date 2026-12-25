import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocale, LOCALES, resolveLocale, saveLocale, type Locale } from './locales.ts';
import { createTranslator, loadDictionary, missingKeys, type Key } from './translate.ts';
import zhCN from './dict/zh-CN.ts';
import { mapLabelExpression, usesNameField } from './mapLabels.ts';
import { formatMinor, formatReceiptAmount } from '../utils/money.ts';
import { listCurrencies, searchCurrencies } from '../utils/currencies.ts';

test('a valid saved preference wins, otherwise use the first supported phone language', () => {
  for (const { code } of LOCALES) assert.equal(resolveLocale(code, ['fr', 'th', 'en']), code);
  assert.equal(resolveLocale('invalid', ['fr', 'ms-MY', 'en']), 'ms');
  assert.equal(resolveLocale('toString', []), 'zh-CN');
  assert.equal(resolveLocale(null, ['de-DE', 'fr']), 'zh-CN');
});

test('phone language tags resolve to the supported scripts and languages', () => {
  const cases: Record<string, Locale> = {
    'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-MO': 'zh-Hant', 'zh-Hant-TW': 'zh-Hant',
    'zh-CN': 'zh-CN', 'zh-Hans': 'zh-CN', zh: 'zh-CN', 'en-GB': 'en', 'ms-MY': 'ms',
    ja: 'ja', 'ko-KR': 'ko', th: 'th',
  };
  for (const [tag, expected] of Object.entries(cases)) assert.equal(resolveLocale(null, [tag]), expected, tag);
});

test('t falls back to Chinese and substitutes named parameters literally', () => {
  const t = createTranslator({ languageHint: '{name} ({count}) {name}' });
  assert.equal(t('language'), '语言');
  assert.equal(t('languageHint', { name: '$&', count: 0 }), '$& (0) $&');
});

test('report missing translation keys by locale', async () => {
  const zhKeys = Object.keys(zhCN);
  assert.deepEqual(
    missingKeys({ settings: 'Settings' }),
    zhKeys.filter(key => key !== 'settings'),
  );
  // PR 3 tightens this per-locale check to full parity (zero missing keys).
  const pickerKeys = ['settings', 'language', 'languageHint'] as const;
  const zhKeySet = new Set(zhKeys);
  for (const { code } of LOCALES) {
    const dict = await loadDictionary(code);
    for (const key of pickerKeys) {
      assert.ok(Object.hasOwn(dict, key) && typeof dict[key] === 'string' && dict[key].length > 0, `${code}: ${key}`);
    }
    for (const key of missingKeys(dict)) {
      assert.ok(zhKeySet.has(key), `${code}: unexpected missing key ${key}`);
    }
  }
});

test('every locale has exact zh-CN key parity, key order, placeholders, and non-empty values', async () => {
  const zhKeys = Object.keys(zhCN) as Key[];
  const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const { code } of LOCALES) {
    const dict = await loadDictionary(code);
    assert.deepEqual(Object.keys(dict), zhKeys, `${code}: key set or order differs from zh-CN`);
    assert.deepEqual(missingKeys(dict), [], `${code}: missing keys`);
    for (const key of zhKeys) {
      const value = dict[key];
      assert.ok(typeof value === 'string', `${code}: ${key} must be a string`);
      assert.ok(value.trim().length > 0, `${code}: ${key} must not be empty`);
      assert.deepEqual(placeholders(value), placeholders(zhCN[key]), `${code}: ${key} placeholders differ`);
    }
  }
});

test('person names appear unchanged in every locale wherever zh-CN contains them', async () => {
  const personNames = ['小林', '晓婷', '阿木', '浩子', '思琪'] as const;
  const zhKeys = Object.keys(zhCN) as Key[];
  const keysWithNames = zhKeys.filter(key => personNames.some(name => zhCN[key].includes(name)));
  assert.ok(keysWithNames.length > 0);
  for (const { code } of LOCALES) {
    const dict = await loadDictionary(code);
    for (const key of keysWithNames) {
      const value = dict[key] ?? '';
      for (const name of personNames) {
        if (zhCN[key].includes(name)) {
          assert.ok(value.includes(name), `${code}: ${key} must keep person name ${name}`);
        }
      }
    }
  }
});

test('map labels follow tile field priority and remain switchable', () => {
  const expected: Record<Locale, string[]> = {
    'zh-CN': ['name:zh', 'name', 'name_en'],
    'zh-Hant': ['name:zh-Hant', 'name:zh', 'name', 'name_en'],
    en: ['name:en', 'name_en', 'name'],
    ms: ['name:en', 'name_en', 'name'],
    ja: ['name:ja', 'name', 'name_en'],
    ko: ['name:ko', 'name', 'name_en'],
    th: ['name:th', 'name', 'name_en'],
  };
  for (const { code } of LOCALES) {
    const expression = mapLabelExpression(code);
    assert.deepEqual(expression, ['coalesce', ...expected[code].map(field => ['get', field])], code);
    assert.ok(usesNameField(expression));
  }
  assert.equal(usesNameField(['get', 'ref']), false);
});

test('currency names and numbers follow the locale while receipt text stays fixed', t => {
  const original = getLocale();
  t.after(() => saveLocale(original));
  for (const { code } of LOCALES) {
    saveLocale(code);
    assert.equal(formatMinor(185050, 'MYR'), 'MYR ' + (1850.5).toLocaleString(code, { minimumFractionDigits: 2 }));
    assert.equal(formatReceiptAmount(185000, 'MYR'), '1,850 MYR');
    assert.equal(formatReceiptAmount(185050, 'MYR'), '1,850.50 MYR');
    const name = new Intl.DisplayNames(code, { type: 'currency' }).of('JPY')!;
    const currencies = listCurrencies();
    assert.equal(currencies.find(c => c.code === 'JPY')?.name, name);
    assert.ok(searchCurrencies(currencies, name).some(c => c.code === 'JPY'));
  }
});
