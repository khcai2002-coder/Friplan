import assert from 'node:assert/strict';
import test from 'node:test';
import { createTranslator, setActiveTranslator, tr } from './translate.ts';
import { headerStatusText } from '../utils/desk.ts';
import { categoryLabel } from '../utils/categories.ts';

test('tr defaults to zh-CN, switches after setActiveTranslator, and substitutes placeholders', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  assert.equal(tr('language'), '语言');
  assert.equal(tr('header.onlineSynced', { n: 2 }), '2 人在线 · 已同步');
  setActiveTranslator(createTranslator({
    language: 'Language',
    'header.onlineSynced': '{n} online · synced',
    'category.food': 'Food',
  }));
  assert.equal(tr('language'), 'Language');
  assert.equal(tr('header.onlineSynced', { n: 2 }), '2 online · synced');
  assert.equal(tr('settings'), '设置');
  assert.equal(categoryLabel('餐饮'), 'Food');
  assert.equal(categoryLabel('food'), 'Food');
});

test('header status formats synced, syncing, error, offline, and empty states', () => {
  assert.equal(headerStatusText(true, true, 4, 'synced'), '4 人在线 · 已同步');
  assert.equal(headerStatusText(true, true, 4, 'syncing'), '4 人在线 · 同步中');
  assert.equal(headerStatusText(true, true, 4, 'error'), '4 人在线 · 同步失败');
  assert.equal(headerStatusText(true, true, undefined, 'syncing'), '0 人在线 · 同步中');
  assert.equal(headerStatusText(false, true, 4, 'synced'), '离线中');
  assert.equal(headerStatusText(true, false, 4, 'synced'), '');
});
