'use client';

import { useSyncExternalStore } from 'react';
import useBookingFocus from './useBookingFocus';
import useTowBooking from './useTowBooking';
import TowBooking from './TowBooking';
import LegacyMobileTowBooking from './LegacyMobileTowBooking';

const subscribe = (onChange) => {
  const media = window.matchMedia('(max-width: 1099px)');
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};
const getSnapshot = () => window.matchMedia('(max-width: 1099px)').matches;

export default function ResponsiveTowBooking({ initialMobile = false, locale = 'en' }) {
  // Match the server during hydration, then follow the actual viewport.
  const mobile = useSyncExternalStore(subscribe, getSnapshot, () => initialMobile);
  // Keep the booking and in-flight requests alive while only the view remounts.
  const booking = useTowBooking(locale);
  const View = mobile ? LegacyMobileTowBooking : TowBooking;
  const { t, requestSubmitted, booked, showQuote, quote } = booking;
  // Both server-rendered variants use the same narrow-screen copy before hydration.
  const phoneIntro = {
    headline: locale === 'es'
      ? <>¿Necesitas grúa? <span>Conoce tu precio.</span></>
      : <>Need a Tow? <span>Know Your Price.</span></>,
    description: locale === 'es'
      ? 'Cotiza al instante sin dar tu número de teléfono.'
      : 'Get an instant quote. No phone number required.',
  };
  const stage = requestSubmitted ? 'receipt' : booking.sendingRequest ? 'sending'
    : booked ? 'checkout' : booking.loadingRoute ? 'calculating'
    : showQuote && quote != null ? 'quoted' : 'initial';
  const focusProps = useBookingFocus(stage, {
    scrollSteps: !mobile,
    first: '#tow-pickup', quoted: '.quoteArea .bookButton', retryQuote: 'button[type="submit"]',
  });
  // Keep one live region mounted across layout switches. Checkout already
  // announces time-based price changes with its required reconfirmation alert.
  let announcement = '';
  if (requestSubmitted) {
    announcement = t('Tow request received') + '. ' +
      t('We’ll contact you to confirm availability and pickup time before dispatch.');
  } else if (!booked && showQuote && quote != null) {
    announcement = t('Your tow price') + ': $' + quote;
  }

  return (
    <>
      <View locale={locale} booking={booking} phoneIntro={phoneIntro} focusProps={focusProps} />
      <div className="srOnly" role="status" aria-live="polite" aria-atomic="true" lang={locale}>
        {announcement}
      </div>
    </>
  );
}
