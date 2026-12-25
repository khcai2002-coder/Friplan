import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPickerOptions } from './dayPicker.ts';

test('overview hides all option and uses an empty placeholder value', () => {
  assert.deepEqual(dayPickerOptions('all', [1, 2, 3]), {
    value: '',
    options: [1, 2, 3],
    placeholder: true,
  });
});

test('picked day puts all option first without placeholder', () => {
  assert.deepEqual(dayPickerOptions(1, [1, 2, 3]), {
    value: '1',
    options: ['all', 1, 2, 3],
    placeholder: false,
  });
  assert.deepEqual(dayPickerOptions(3, [1, 2, 3]), {
    value: '3',
    options: ['all', 1, 2, 3],
    placeholder: false,
  });
});

test('empty availableDays still uses placeholder in overview and lists all when a day is picked', () => {
  assert.deepEqual(dayPickerOptions('all', []), {
    value: '',
    options: [],
    placeholder: true,
  });
  assert.deepEqual(dayPickerOptions(2, []), {
    value: '2',
    options: ['all'],
    placeholder: false,
  });
});

test('does not mutate availableDays', () => {
  const days = [1, 2];
  const overview = dayPickerOptions('all', days);
  const picked = dayPickerOptions(1, days);
  assert.deepEqual(days, [1, 2]);
  assert.notEqual(overview.options, days);
  assert.notEqual(picked.options, days);
});
