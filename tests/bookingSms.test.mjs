import test from 'node:test';
import assert from 'node:assert/strict';
import { sendReceipt } from '../app/lib/bookingSms.mjs';

test('booking SMS consent, rollout, privacy and failure handling', async t => {
  const calls = [];
  Object.assign(process.env, { VERCEL_ENV:'production', TWILIO_ACCOUNT_SID:'mock',
    TWILIO_AUTH_TOKEN:'mock', TWILIO_FROM_NUMBER:'+18175550199', TTOD_SMS_MODE:'test' });
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push(opts.body);
    if (calls.length === 3) throw new Error('timeout');
    return new Response('{}', { status: calls.length === 2 ? 400 : 201 });
  });
  const b = { customerName:'Ana Smith', pickup:'1 Main St', destination:'2 Lake Rd',
    customerPhone:'+18175550101', smsConsent:true, total:123, pickupNotes:'private' };
  await sendReceipt(b);
  await sendReceipt({...b, customerPhone:'+16824753276', smsConsent:false});
  assert.equal(calls.length, 0);
  await sendReceipt({...b, customerPhone:'+16824753276'});
  assert.equal(calls.length, 1);
  const msg = calls[0].get('Body');
  for (const s of ['Ana!', 'Pickup: 1 Main St', 'Drop-off: 2 Lake Rd', '(682) 475-3276', 'STOP', 'HELP']) assert.ok(msg.includes(s));
  assert.doesNotMatch(msg, /123|private|Smith|availability|price|quote|dispatch/i);
  process.env.TTOD_SMS_MODE = 'live';
  for (const smsConsent of [undefined, 'true', false]) await sendReceipt({...b, smsConsent});
  await sendReceipt({...b, pickup:'https://example.com'});
  await sendReceipt({...b, customerPhone:'+442071234567'});
  process.env.VERCEL_ENV = 'preview';
  await sendReceipt(b);
  assert.equal(calls.length, 1);
  process.env.VERCEL_ENV = 'production';
  await sendReceipt({...b, locale:'es'});
  assert.match(calls[1].get('Body'), /Recogida: 1 Main St\nDestino: 2 Lake Rd/);
  assert.equal(calls[1].get('To'), b.customerPhone);
  await sendReceipt(b);
  assert.equal(calls.length, 2);
  await sendReceipt({...b, customerPhone:'+18175550102'});
  assert.equal(calls.length, 3);
});
