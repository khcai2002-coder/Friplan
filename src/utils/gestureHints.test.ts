import test from 'node:test';
import assert from 'node:assert/strict';
import { memoHint, plannerHint, ticketHint } from './gestureHints.ts';

test('ticket hints follow the front ticket actions and stack size', () => {
  const organizer = { edit: true, del: true };
  assert.equal(ticketHint(0, false), '');
  assert.equal(ticketHint(1, false, organizer), '点击进入 · 左滑编辑/删除');
  assert.equal(ticketHint(2, false, { edit: true, del: false }), '上下滑切换 · 点击进入 · 左滑编辑');
  assert.equal(ticketHint(1, false, { edit: false, del: false }), '点击进入');
  assert.equal(ticketHint(1, true, organizer), '点击查看旅程');
  assert.equal(ticketHint(2, true, organizer), '上下滑切换 · 点击查看旅程');
});

test('memo scope toggle stays available without deletable rows', () => {
  assert.equal(memoHint(true), '左滑删除 · 点公开/私密切换');
  assert.equal(memoHint(false), '点公开/私密切换');
});

test('notebook hints name only actionable chips and their destinations', () => {
  assert.equal(plannerHint(1, false, false), '');
  assert.equal(plannerHint(2, false, false), '左右滑换天');
  assert.equal(plannerHint(1, true, false), '点待确认去便签勾选');
  assert.equal(plannerHint(1, false, true), '点待投票去投票');
  assert.equal(plannerHint(3, true, true), '左右滑换天 · 点待确认去便签勾选 · 点待投票去投票');
});
