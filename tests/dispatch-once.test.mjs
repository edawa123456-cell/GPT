import test from 'node:test';
import assert from 'node:assert/strict';
import { tow, roadside } from './booking-modules.mjs';
import { pendingReceipts } from './booking-stubs.mjs';
import { attemptId } from '../app/lib/bookingAttempt.mjs';

const trip = {
  customerName: 'Test Customer', customerPhone: '8175550123', vehicleDetails: 'Test car',
  pickup: 'Example pickup', destination: 'Example destination', vehicleType: 'Sedan',
  rolls: 'Yes', timing: 'ASAP', when: 'ASAP', total: 150, miles: 10, smsConsent: true,
};
const assist = {
  service: 'lockout', location: 'Example pickup', name: 'Test Customer',
  phone: '8175550123', vehicle: 'Test car', quotedTotal: 65,
};
function post(route, data, id) {
  return route.POST(new Request('https://test.invalid', {
    method: 'POST', headers: { 'Idempotency-Key': id }, body: JSON.stringify(data),
  }));
}

for (const [kind, route, body] of [['tow', tow, trip], ['roadside', roadside, assist]]) {
  test(kind + ': double tap, lost response, edits, new booking and delivery failure', async t => {
    process.env.RESEND_API_KEY = process.env.GOOGLE_MAPS_API_KEY = 'mock';
    process.env.TOW_REQUEST_EMAIL = 'dispatch@example.invalid';
    pendingReceipts.length = 0;
    const keys = [];
    let maps = 0;
    let fail = false;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (url.startsWith('https://routes.googleapis.com/')) {
        maps++;
        return Response.json({ routes: [{ distanceMeters: 1600 }] });
      }
      assert.equal(url, 'https://api.resend.com/emails');
      keys.push(options.headers['Idempotency-Key']);
      await new Promise(resolve => setImmediate(resolve));
      if (fail) return Response.json({ error: 'simulated' }, { status: 503 });
      return Response.json({ id: 'message-' + keys.length });
    });
    const attempt = { current: {} };
    const retry = () => post(route, body, attemptId(attempt));
    const pair = await Promise.all([retry(), retry()]);
    const first = await pair[0].json();
    assert.equal(first.success, true);
    assert.deepEqual(await pair[1].json(), first);
    assert.deepEqual(await (await retry()).json(), first);
    assert.equal(keys.length, 1);
    assert.match(keys[0], new RegExp('^' + kind + '/[a-f0-9]{64}$'));
    assert.equal(maps, kind === 'roadside' ? 1 : 0);
    assert.equal(pendingReceipts.length, kind === 'tow' ? 1 : 0);

    const edit = kind === 'tow' ? { destination: 'New destination' } : { location: 'New location' };
    assert.equal((await post(route, { ...body, ...edit }, attemptId(attempt))).status, 200);
    attempt.current = {};
    assert.equal((await retry()).status, 200);
    assert.equal(new Set(keys).size, 3);

    attempt.current = {};
    fail = true;
    assert.equal((await retry()).ok, false);
    fail = false;
    assert.equal((await retry()).ok, true);
    assert.equal(keys.length, 5);
    assert.equal(keys[3], keys[4]);
    assert.equal((await post(route, body, 'invalid')).status, 400);
    assert.equal(keys.length, 5);
  });
}
