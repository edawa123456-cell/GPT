import { attemptId } from '../app/lib/bookingAttempt.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const { transformSync } = require('next/dist/build/swc');
const url = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const timingUrl = url(await read('app/lib/bookingTiming.js'));
const timing = await import(timingUrl);
const validation = await import(url((await read('app/lib/bookingValidation.js')).replace("'./bookingTiming'", JSON.stringify(timingUrl))));
const priceUrl = url(await read('app/lib/bookingPrice.js'));
const price = await import(priceUrl);
const siteContent = await import(url((await read('app/lib/siteContent.js')).replace("'./bookingPrice'", JSON.stringify(priceUrl))));
const spanish = await import(url(await read('app/components/spanish.js')));
const source = process.env.TTOD_RENDER_SOURCE
  ? await readFile(process.env.TTOD_RENDER_SOURCE, 'utf8')
  : await read('app/components/TowBooking.js');
const responsiveSource = await read('app/components/ResponsiveTowBooking.js');
const mobileSource = await read('app/components/LegacyMobileTowBooking.js');
const mainSource = await read('app/components/useTowBooking.js');
const stateNames = [...mainSource.matchAll(/const\s*\[\s*(\w+)\s*,[^\]]*\]\s*=\s*useState\(/g)].map(match => match[1]);
function loadUiModule(text, imports) {
  const output = transformSync(text, {
    filename: 'Component.jsx',
    jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  }).code;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (!Object.hasOwn(imports, name)) throw new Error(`Unexpected import: ${name}`);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}
const sharedImports = { 'react/jsx-runtime': require('react/jsx-runtime'), '../lib/siteContent': siteContent };
const suggestionList = loadUiModule(await read('app/components/AddressSuggestions.js'), { ...sharedImports, react: React });
const bookingFocus = loadUiModule(await read('app/components/useBookingFocus.js'), { react: React });
const addressSuggestions = loadUiModule(await read('app/components/useAddressSuggestions.js'), { react: React });
const repeatedPickupTime = loadUiModule(await read('app/components/RepeatedPickupTime.js'), sharedImports);
const siteMenu = loadUiModule(await read('app/components/SiteMenu.js'), sharedImports);
const siteFooter = loadUiModule(await read('app/components/SiteFooter.js'), sharedImports);
const homeDiscover = loadUiModule(await read('app/components/HomeDiscover.js'), sharedImports);
const pageImports = {
  ...sharedImports, './SiteMenu': siteMenu, './SiteFooter': siteFooter,
};
const desktop = loadUiModule(await read('app/components/DesktopInformationPage.js'), pageImports);
const mobile = loadUiModule(await read('app/components/LegacyMobileInformationPage.js'), pageImports);
const informationPage = loadUiModule(await read('app/components/InformationPage.js'), {
  ...sharedImports, react: React,
  './DesktopInformationPage': desktop, './LegacyMobileInformationPage': mobile,
});

const mobileDiscover = loadUiModule(await read('app/components/LegacyMobileHomeDiscover.js'), sharedImports);

function renderBookingView(layout, overrides, locale) {
  let stateIndex = 0;
  const hooks = { ...React,
    useState: initial => {
      const name = stateNames[stateIndex++];
      return [Object.hasOwn(overrides, name) ? overrides[name] : typeof initial === 'function' ? initial() : initial, () => {}];
    },
    useEffect() {}, useMemo: fn => fn(), useRef: initial => ({ current: initial }),
  };
  const imports = {
    '../lib/bookingAttempt.mjs': { attemptId },
    './useBookingFocus': bookingFocus,
    './AddressSuggestions': suggestionList,
    './useAddressSuggestions': addressSuggestions,
    './RepeatedPickupTime': repeatedPickupTime,
    react: hooks, 'react/jsx-runtime': require('react/jsx-runtime'),
    '../lib/bookingTiming': timing, '../lib/bookingValidation': validation,
    '../lib/bookingPrice': price, './spanish': spanish,
    '../lib/analytics': { trackEvent() {} },
    './PickupPinMap': { __esModule: true, default: () => null },
    './SiteMenu': siteMenu, './SiteFooter': siteFooter, './HomeDiscover': homeDiscover,
  };
  imports['./LegacyMobileHomeDiscover'] = mobileDiscover;
  imports['./useTowBooking'] = loadUiModule(mainSource, imports);
  imports['./TowBooking'] = loadUiModule(source, imports);
  imports['./LegacyMobileTowBooking'] = loadUiModule(mobileSource, imports);
  const module = loadUiModule(responsiveSource, imports);
  const initialMobile = layout === 'mobile';
  const html = renderToStaticMarkup(React.createElement(module.default, { locale, initialMobile }));
  assert.equal(html.includes('ttodDesktopRefresh'), !initialMobile);
  return html;
}

const fixture = {
  pickup: '200 Texas St, Fort Worth, TX', dropoff: 'Dallas, TX',
  route: { exactMiles: 10, billedMiles: 10 }, showQuote: true,
  scheduledDate: '2099-10-23', scheduledTime: '14:30',
  customerName: 'Test Customer', customerPhone: '2108062061', vehicleDetails: 'Toyota Camry',
};
for (const layout of ['desktop', 'mobile']) {
  const renderBooking = (overrides, locale) => renderBookingView(layout, overrides, locale);
  for (const locale of ['en', 'es']) {
    for (const timing of ['ASAP', 'Schedule for later']) {
      test(`${layout} ${locale} ${timing}: actual quote screen renders with price breakdown`, () => {
        const html = renderBooking({ ...fixture, timing }, locale);
        assert.ok(html.includes(locale === 'es' ? 'Desglose del precio' : 'Price breakdown'));
        assert.match(html, /100/);
        assert.ok(html.includes(locale === 'es' ? 'RESERVAR ESTA GRÚA' : 'BOOK THIS TOW'));
      });
    }
    test(`${layout} ${locale}: scheduled checkout and receipt render with selected timing`, () => {
      const checkout = renderBooking({ ...fixture, timing: 'Schedule for later', booked: true, requestSubmitted: false }, locale);
      assert.match(checkout, /2099-10-23 14:30/);
      assert.ok(checkout.includes(locale === 'es' ? 'Pago al recoger' : 'Pay at pickup'));
      const receipt = renderBooking({ ...fixture, timing: 'Schedule for later', booked: true, requestSubmitted: true }, locale);
      assert.match(receipt, /2099-10-23 14:30/);
      assert.ok(receipt.includes(locale === 'es' ? 'Solicitud recibida' : 'Tow request received'));
      assert.ok(receipt.includes(locale === 'es' ? 'antes de enviar la grúa' : 'before dispatch'));
    });
  }
}

for (const [view, page] of [['server', informationPage], ['mobile', mobile]]) {
  for (const locale of ['en', 'es']) {
    for (const slug of siteContent.PAGE_SLUGS) {
      test(`${view} ${locale} ${slug}: information page renders with useful links and a quote CTA`, () => {
        const html = renderToStaticMarkup(React.createElement(page.default, { slug, locale }));
        assert.ok(html.includes(siteContent.pages[slug][locale].heading.replaceAll('&', '&amp;')));
        assert.ok(html.includes(`href="${siteContent.sitePath('', locale)}#booking"`));
        assert.ok(html.includes('tel:+16824753276'));
        assert.ok(!html.includes('href="#"'));
      });
    }
  }
}
