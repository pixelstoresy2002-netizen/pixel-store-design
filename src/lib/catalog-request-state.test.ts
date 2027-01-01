import assert from 'node:assert/strict';
import test from 'node:test';

import { freshUntil, beforeOfferChange } from './public-freshness.ts';
import { canApplyCatalogResponse } from './catalog-request-state.ts';

test('only the latest non-aborted catalog request can update the UI', () => {
  assert.equal(canApplyCatalogResponse(4, 4, false), true);
  assert.equal(canApplyCatalogResponse(3, 4, false), false);
  assert.equal(canApplyCatalogResponse(4, 4, true), false);
});


test('origin freshness, response age and offer transitions bound snapshot reuse', () => {
  const now = Date.parse('2027-01-01T00:00:00Z');
  for (const policy of ['no-store', 'public, max-age=0, must-revalidate', 'no-cache, max-age=60', 'private, max-age=30', '']) {
    assert.ok(freshUntil(new Headers({ 'cache-control': policy }), now, now) <= now);
  }
  assert.equal(freshUntil(new Headers({ 'cache-control': 'public, max-age=60' }), now, now), now + 15000);
  assert.equal(freshUntil(new Headers({ 'cache-control': 'max-age=10', age: '7' }), now - 1000, now), now + 2000);
  assert.equal(beforeOfferChange(now + 15000, [{ startTime: new Date(now-5000).toISOString(), endTime: new Date(now+1200).toISOString() }], now), now+1200);
});
