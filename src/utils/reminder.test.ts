import assert from 'node:assert/strict';
import test from 'node:test';
import { formatReminder, isReminderOverdue } from './reminder.ts';

test('reminders use local minutes and become overdue strictly after the chosen time', () => {
  const iso = '2026-12-21T09:00';
  const time = new Date(2026, 11, 21, 9).getTime();
  assert.equal(formatReminder(iso), '12/21 09:00');
  assert.equal(isReminderOverdue(iso, time - 1), false);
  assert.equal(isReminderOverdue(iso, time), false);
  assert.equal(isReminderOverdue(iso, time + 1), true);
  assert.equal(formatReminder('2024-02-29T23:59'), '02/29 23:59');
});

test('legacy text and invalid local dates stay unchanged and never overdue', () => {
  for (const value of ['04.05 20:00', '出发前一晚', '2025-02-29T09:00', '2025-01-01T24:00', '']) {
    assert.equal(formatReminder(value), value);
    assert.equal(isReminderOverdue(value, new Date(2030, 0)), false);
  }
});
