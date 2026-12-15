import { createHash } from 'node:crypto';

// A warm instance can replay a successful response without repeating Maps or
// SMS work. Resend's idempotency key also protects email across instances.
const pending = new Map();
const accepted = new Map();
const day = 24 * 60 * 60 * 1000;

export async function dispatchOnce(request, service, payload, deliver) {
  const id = request.headers.get('Idempotency-Key');
  if (!id) return deliver({}); // Older forms have no per-booking identifier.
  if (!/^[a-f0-9]{32}$/.test(id)) {
    return Response.json({ error: 'Invalid request identifier.' }, { status: 400 });
  }

  // A corrected request must not receive a previous confirmation. Never
  // put names, phone numbers, or addresses in headers or cache keys.
  const digest = createHash('sha256').update(id).update(JSON.stringify(payload)).digest('hex');
  const key = service + '/' + digest;
  const saved = accepted.get(key);
  if (saved?.expires > Date.now()) return Response.json(saved.body);
  const running = pending.get(key);
  if (running) {
    const result = await running;
    return Response.json(result.body, { status: result.status });
  }

  const operation = (async () => {
    const response = await deliver({ 'Idempotency-Key': key });
    const body = await response.json();
    if (response.ok && body.success === true) {
      if (accepted.size >= 500) accepted.delete(accepted.keys().next().value);
      accepted.set(key, { expires: Date.now() + day, body });
    }
    return { status: response.status, body };
  })();
  pending.set(key, operation);
  try {
    const result = await operation;
    return Response.json(result.body, { status: result.status });
  } finally {
    pending.delete(key);
  }
}
