import test from 'node:test';
import assert from 'node:assert/strict';
import { pinZIndex, projectStops, shouldShowDiagram } from './routeDiagram.ts';

test('earlier stops stack above later stops across days until selection', () => {
  const [day1First, day1Second, day2First] = [0, 1, 2].map(i => pinZIndex(i, 3, false));
  assert.ok(day1First > day1Second && day1Second > day2First);
  assert.ok(pinZIndex(2, 3, true) > day1First);
});

test('online fallback requires multiple failures or a missing style and no usable tiles', () => {
  const view = { online: true, usable: false, failedTiles: 1 };
  assert.equal(shouldShowDiagram(view), false);
  assert.equal(shouldShowDiagram({ ...view, failedTiles: 2 }), true);
  assert.equal(shouldShowDiagram({ ...view, styleFailed: true }), true);
  assert.equal(shouldShowDiagram({ ...view, failedTiles: 2, usable: true }), false);
});

test('offline keeps cached tiles and an empty view returns to the map on reconnect', () => {
  const view = { online: false, usable: false, failedTiles: 0 };
  assert.equal(shouldShowDiagram({ ...view, usable: true }), false);
  assert.equal(shouldShowDiagram(view), true);
  assert.equal(shouldShowDiagram({ ...view, online: true }), false);
});

test('empty, single and coincident stops', () => {
  const stop = { lat: 38, lng: -9 };
  const center = { x: 160, y: 100 };
  assert.deepEqual(projectStops([], 320, 200), []);
  assert.deepEqual(projectStops([stop], 320, 200), [center]);
  assert.deepEqual(projectStops([stop, stop], 320, 200), [center, center]);
});

test('north is up and longitude distances halve at 60 degrees', () => {
  const points = projectStops([{ lat: 59, lng: -1 }, { lat: 61, lng: 1 }], 240, 200, 20);
  assert.deepEqual(points.map(p => p.y), [180, 20]);
  assert.ok(Math.abs(points[0].x - 80) < 1e-8);
  assert.ok(Math.abs(points[1].x - 160) < 1e-8);
});

test('horizontal and vertical routes fit the padded viewBox in input order', () => {
  const origin = { lat: 0, lng: 0 };
  assert.deepEqual(projectStops([{ lat: 0, lng: 2 }, origin], 120, 80, 10),
    [{ x: 110, y: 40 }, { x: 10, y: 40 }]);
  assert.deepEqual(projectStops([origin, { lat: 2, lng: 0 }], 120, 80, 10),
    [{ x: 60, y: 70 }, { x: 60, y: 10 }]);
});
