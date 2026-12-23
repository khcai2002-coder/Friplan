import assert from 'node:assert/strict';
import test from 'node:test';
import { paperHeight, ticketFit, ticketLayout, ticketOffset, ticketSize } from './ticketLayout.ts';

for (const count of [1, 3, 6]) {
  for (const history of [false, true]) {
    test(`phone and desktop ticket geometry, ${count} trips, history=${history}`, () => {
      const phone = ticketLayout(390, 800, count, history);
      const desk = ticketLayout(1280, 800, count, history);
      assert.equal(phone.w, 374);
      assert.equal(desk.w, 600);
      assert.equal(phone.hf, 203.72528);
      assert.equal(desk.hf, 326.832);
      assert.equal(phone.m, count - 1);
      assert.equal(desk.m, Math.min(history ? 5 : 4, count - 1));
      assert.equal(phone.ovl, 47);
      assert.equal(desk.ovl, 99);
      assert.equal(phone.addHeight, history ? 0 : 103);
      assert.equal(desk.addHeight, history ? 0 : 165);
      assert.equal(+phone.y.toFixed(5), 354.13736);
      assert.equal(desk.y, count === 6 ? (history ? 350 : 292)
        : (history ? 196.584 : 163.584) + (count - 1) * 29);
      for (const g of [phone, desk]) {
        assert.equal(g.u, g.w / 344);
        assert.equal(g.controlsY, g.y + g.hf + (history ? 0 : g.ah) + 8);
        if (!history) assert.equal(g.addY + g.addHeight, g.controlsY - 8);
        const back = ticketOffset(g, g.m);
        assert.ok(back.visible && back.top >= 60);
        assert.equal(back.scale, 1 - g.m * .035);
        assert.equal(back.top, g.y - g.m * (g === desk ? 58 : 48));
        assert.equal(ticketOffset(g, g.m + 1).visible, false);
      }
    });
  }
}

test('blank ticket, short screens, paper repeats and heading fit', () => {
  assert.equal(ticketLayout(390, 800, 0).addY, 360);
  assert.equal(ticketLayout(900, 420, 3).w, 400);
  assert.equal(ticketLayout(650, 500, 6).m, 1);
  for (const w of [280, 344]) {
    const h = paperHeight(w, 410);
    assert.ok(h >= 410 && h < 410 + w * .013743);
    assert.equal(ticketSize(w).hf, paperHeight(w, 186 * w / 344));
  }
  assert.equal(ticketFit(200, 80, 40, 1), 1);
  assert.equal(ticketFit(200, 160, 80, 1), .8 * .98);
  assert.equal(ticketFit(160, 240, 120, 1), .6);
});
