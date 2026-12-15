import test from 'node:test';
import assert from 'node:assert/strict';
import { tow, roadside, distance } from './booking-modules.mjs';

const name = "José O'Neil\r\n& Sons";
const trip = {
  customerName: name, customerPhone: '8175550123', vehicleDetails: 'Van <blue>',
  pickup: 'A & B', destination: 'Gate "B" <east>', pickupNotes: 'Near <sign>',
  leadSource: 'Smith & Co.', vehicleType: 'Sedan', rolls: 'Yes', timing: 'ASAP',
  when: 'ASAP', total: 150, miles: 10,
};
const assistance = {
  name, phone: trip.customerPhone, vehicle: trip.vehicleDetails, service: 'lockout',
  location: trip.destination, notes: trip.pickupNotes, quotedTotal: 65,
};
const post = (route, data) => route.POST(new Request('https://test.invalid', {
  method: 'POST', body: JSON.stringify(data),
}));

function mockServices(t, email) {
  process.env.RESEND_API_KEY = process.env.GOOGLE_MAPS_API_KEY = 'mock';
  process.env.TOW_REQUEST_EMAIL = 'dispatch@example.invalid';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://routes.googleapis.com/')) {
      return Response.json({ routes: [{ distanceMeters: 1600 }] });
    }
    assert.equal(url, 'https://api.resend.com/emails');
    return email(JSON.parse(options.body));
  });
}

test('dispatch templates preserve names, addresses and notes as text', async t => {
  const emails = [];
  mockServices(t, mail => {
    emails.push(mail);
    return Response.json({ id: 'mock' });
  });
  assert.equal((await post(tow, trip)).status, 200);
  assert.equal((await post(roadside, assistance)).status, 200);
  assert.equal(emails.length, 2);
  for (const { subject, html } of emails) {
    assert.match(subject, /José O'Neil & Sons/);
    assert.doesNotMatch(subject, /[\r\n]/);
    assert.match(html, /José O&#39;Neil\s+&amp; Sons/);
    assert.match(html, /Van &lt;blue&gt;/);
    assert.match(html, /Gate &quot;B&quot; &lt;east&gt;/);
    assert.match(html, /Near &lt;sign&gt;/);
  }
  assert.match(emails[0].html, /Smith &amp; Co\./);
  assert.match(emails[0].html, /Quote: \$150/);
});

test('provider details stay out of dispatch responses and application logs', async t => {
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')));
  const privateText = 'mock-private-provider-detail';
  let throws = false;
  mockServices(t, () => {
    if (throws) throw new Error(privateText);
    return Response.json({ message: privateText }, { status: 502 });
  });
  for (const [route, body] of [[tow, trip], [roadside, assistance]]) {
    for (throws of [false, true]) {
      const response = await post(route, body);
      assert.ok(response.status >= 500);
      const result = await response.json();
      assert.deepEqual(Object.keys(result), ['error']);
      assert.ok(!result.error.includes(privateText));
    }
  }
  assert.ok(!logs.join(' ').includes(privateText));
});

test('route failure never forwards the provider message', async t => {
  process.env.GOOGLE_MAPS_API_KEY = 'mock';
  t.mock.method(globalThis, 'fetch', async url => url.includes('/geocode/')
    ? Response.json({ status: 'OK', results: [{ address_components: [
      { types: ['administrative_area_level_1'], short_name: 'TX' },
    ] }] })
    : Response.json({ error: { message: 'mock-private-detail' } }, { status: 502 }));
  const response = await post(distance, { origin: 'Example pickup', destination: 'Example dropoff' });
  assert.equal(response.ok, false);
  assert.deepEqual(await response.json(), { error: 'Could not calculate route.' });
});
