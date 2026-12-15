import { registerHooks } from 'node:module';

// Resolve Next's extensionless local imports only while loading the actual modules.
// No live SMS or Next request context is needed in the endpoint tests.
const app = new URL('../app/', import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(app.href)) {
      if (name === 'next/server' || name === '../../lib/bookingSms.mjs') {
        return next(new URL('./booking-stubs.mjs', import.meta.url).href, context);
      }
      if (name.startsWith('.') && !/\.\w+$/.test(name)) return next(name + '.js', context);
    }
    return next(name, context);
  },
});

async function loadModules() {
  try {
    return await Promise.all([
      import('../app/lib/bookingValidation.js'),
      import('../app/api/send-tow-request/route.js'),
      import('../app/api/route-distance/route.js'),
      import('../app/api/send-roadside-request/route.js'),
    ]);
  } finally {
    hooks.deregister();
  }
}

export const [validation, tow, distance, roadside] = await loadModules();
