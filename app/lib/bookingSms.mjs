import { createHash } from 'node:crypto';

const callback = '(682) 475-3276';
const testRecipient = '+16824753276';
const recent = new Map();

function line(value) {
  return value.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim();
}

export function receipt(booking) {
  const name = line(booking.customerName).split(' ')[0];
  const pickup = line(booking.pickup);
  const destination = line(booking.destination);
  // Never relay links or arbitrary long notes through the public form.
  if ([name, pickup, destination].some(s => !s || /https?:|www\.|@|[\p{L}\d-]+\.[\p{L}]{2,}/iu.test(s))
      || name.length > 40 || pickup.length > 150 || destination.length > 150) return null;

  return booking.locale === 'es'
    ? `Tow Truck On Demand: ¡Gracias, ${name}! Recibimos tu solicitud de grúa.
Recogida: ${pickup}
Destino: ${destination}
¿Preguntas o cambios? Llama al ${callback}.
Responde STOP para cancelar o HELP para ayuda.`
    : `Tow Truck On Demand: Thank you, ${name}! We received your tow request.
Pickup: ${pickup}
Drop-off: ${destination}
Questions or changes? Call ${callback}.
Reply STOP to opt out or HELP for help.`;
}

export async function sendReceipt(booking) {
  try {
    const to = booking.customerPhone;
    if (booking.smsConsent !== true || !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(to)) return;
    const { VERCEL_ENV, TTOD_SMS_MODE: mode, TWILIO_ACCOUNT_SID: sid,
      TWILIO_AUTH_TOKEN: token, TWILIO_FROM_NUMBER: from } = process.env;
    if (VERCEL_ENV !== 'production' || !(mode === 'live' || (mode === 'test' && to === testRecipient))) return;
    if (!sid || !token || !from) {
      console.warn('Booking SMS configuration incomplete');
      return;
    }
    const body = receipt(booking);
    if (!body) return;

    // Best-effort duplicate protection per warm instance; no raw phones retained.
    const now = Date.now();
    for (const [key, expiry] of recent) if (expiry <= now) recent.delete(key);
    const recipient = createHash('sha256').update(to).digest('hex');
    if (recent.has(recipient) || recent.size >= 100) return;
    recent.set(recipient, now + 60000);

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4000),
      headers: { Authorization: 'Basic ' + Buffer.from(sid + ':' + token).toString('base64') },
      body: new URLSearchParams({ From: from, To: to, Body: body }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.warn('Booking SMS rejected', response.status, Number(error?.code) || 0);
    } else {
      console.info('Booking SMS accepted by Twilio');
    }
  } catch {
    // A timeout may occur after acceptance. Do not retry or fail the booking.
    console.warn('Booking SMS outcome unknown');
  }
}
