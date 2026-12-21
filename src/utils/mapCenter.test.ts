import test from 'node:test';
import assert from 'node:assert/strict';
import { initialMapView } from './mapCenter.ts';

test('granted coordinates use map longitude first, including zero', () => {
  assert.deepEqual(initialMapView({ latitude: 0, longitude: -78.5 }), { center: [-78.5, 0], zoom: 12 });
});

test('denied, unavailable or invalid coordinates fall back to Malaysia', () => {
  const malaysia = { center: [102, 4.2], zoom: 5.5 };
  assert.deepEqual(initialMapView(), malaysia);
  assert.deepEqual(initialMapView(null), malaysia);
  assert.deepEqual(initialMapView({ latitude: NaN, longitude: 0 }), malaysia);
  assert.deepEqual(initialMapView({ latitude: 91, longitude: 0 }), malaysia);
  assert.deepEqual(initialMapView({ latitude: 0, longitude: -181 }), malaysia);
});
