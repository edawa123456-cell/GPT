'use client';

import { attemptId } from '../lib/bookingAttempt.mjs';

import { trackEvent, isTrackingExcluded } from '../lib/analytics';
import { centralNow, isAfterHoursCentral, pickupInstants } from '../lib/bookingTiming';
import { BookingValidationError, validateBooking, validationMessage } from '../lib/bookingValidation';
import { SPANISH } from './spanish';
import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateTowPrice, reviewTowPrice } from '../lib/bookingPrice';

const REFERRAL_PARTNERS = {
  'jo-towing': 'Jo Towing',
  'xpress-towing': 'Xpress Towing',
  'j-jasmine-towing': 'J-Jasmine Towing',
  'jasmine-towing': 'Jasmine Towing',
  'wow-towing': 'WOW Towing',
};
/* GOOGLE MAPS LOADER */

let googleMapsPromise = null;

function loadGoogleMaps(apiKey) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps requires a browser.'));
  }

  if (!apiKey) {
    return Promise.reject(
      new Error('Google Maps browser key is missing.')
    );
  }

  if (window.google?.maps?.importLibrary) {
    return Promise.resolve(window.google);
  }

  if (googleMapsPromise) {
    return googleMapsPromise;
  }

  googleMapsPromise = new Promise((resolve, reject) => {
    const callbackName = '__towTruckGoogleMapsReady';

    window[callbackName] = () => {
      if (window.google?.maps?.importLibrary) {
        resolve(window.google);
      } else {
        googleMapsPromise = null;

        reject(
          new Error(
            'Google Maps loaded, but the Maps JavaScript API is unavailable.'
          )
        );
      }

      delete window[callbackName];
    };

    const oldScript = document.getElementById('google-maps-script');

    if (oldScript) {
      oldScript.remove();
    }

    const script = document.createElement('script');

    script.id = 'google-maps-script';

    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
      `&v=weekly&loading=async&libraries=places&callback=${callbackName}`;

    script.async = true;

    script.onerror = () => {
      googleMapsPromise = null;
      delete window[callbackName];

      reject(
        new Error(
          'Google Maps JavaScript failed to load. Check the browser API key.'
        )
      );
    };

    document.head.appendChild(script);
  });

  return googleMapsPromise;
}

export default function useTowBooking(locale) {
  const isSpanish = locale === "es";
  const t = (text) => isSpanish ? (SPANISH[text] || text) : text;
  const [languageHref, setLanguageHref] = useState(isSpanish ? "/" : "/es");
  useEffect(() => {
    document.documentElement.lang = locale;
    setLanguageHref(`${isSpanish ? "/" : "/es"}${window.location.search}`);
  }, [locale, isSpanish]);
  const [locationBias, setLocationBias] = useState(null);
  const locationRequested = useRef(false);

  function requestLocationOnce() {
    if (locationRequested.current || !navigator.geolocation) return;
    locationRequested.current = true;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocationBias({
          center: { lat: coords.latitude, lng: coords.longitude },
          radius: 30000,
        });
      },
      () => {
        // Keep address entry available; Google retains its default IP bias.
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  const [leadSource, setLeadSource] = useState('Direct');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [pickupPin, setPickupPin] = useState(null);
  const [draftPin, setDraftPin] = useState(null);
  const [pinAccuracy, setPinAccuracy] = useState(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState('');

  function locatePickup() {
    setPinError('');
    if (!navigator.geolocation) {
      setPinError(isSpanish ? 'Tu navegador no permite obtener la ubicación. Escribe una dirección o un punto de referencia.' : 'Location is unavailable in this browser. Enter an address or landmark instead.');
      return;
    }
    invalidateRoute();
    setPinBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDraftPin({ lat: coords.latitude, lng: coords.longitude });
        setPinAccuracy(Math.round(coords.accuracy));
        setLocationBias({ center: { lat: coords.latitude, lng: coords.longitude }, radius: 30000 });
        invalidateRoute();
        setPinBusy(false);
      },
      (error) => {
        setPinBusy(false);
        setPinError(isSpanish
          ? (error.code === 1 ? 'Permite el acceso a tu ubicación o escribe una dirección.' : 'No se pudo obtener tu ubicación. Inténtalo de nuevo o escribe una dirección.')
          : (error.code === 1 ? 'Allow location access or type an address instead.' : 'Could not get your location. Try again or type an address.'));
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  function confirmPickupPin() {
    setPickupPin(draftPin);
    setPickup(`GPS: ${draftPin.lat.toFixed(6)}, ${draftPin.lng.toFixed(6)}`);
    setDraftPin(null);
    invalidateRoute();
  }

  const [vehicle, setVehicle] = useState('Sedan');
  const [rolls, setRolls] = useState('Yes');

  const [timing, setTiming] = useState('ASAP');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [occurrence, setOccurrence] = useState('');
  const repeatedHour = timing !== 'ASAP' && scheduledDate && scheduledTime &&
    pickupInstants(scheduledDate, scheduledTime).length === 2;
  const zone = repeatedHour && occurrence ? (occurrence === 'first' ? ' CDT' : ' CST') : '';
  const pickupLabel = timing === 'ASAP' ? t('ASAP') : `${scheduledDate} ${scheduledTime}${zone}`;

  function changeSchedule(setField, next) {
    setField(next);
    setOccurrence('');
    setRouteError('');
  }

  const serverClockOffset = useRef(0);
  const [asapAfterHours, setAsapAfterHours] = useState(() => {
    const current = centralNow();
    return isAfterHoursCentral(current.date, current.time);
  });

  function currentAsapHours() {
    const current = centralNow(new Date(Date.now() + serverClockOffset.current));
    return isAfterHoursCentral(current.date, current.time);
  }

  function priceChangeMessage(total) {
    return isSpanish
      ? `Cambió el horario de servicio. Tu precio actualizado es $${total}. Revisa el importe y pulsa SOLICITAR MI GRÚA otra vez para confirmarlo. Todavía no se ha enviado la solicitud.`
      : `Service hours changed. Your updated price is $${total}. Review it and press REQUEST MY TOW again to confirm. Your request has not been sent yet.`;
  }

  const [route, setRoute] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [loadingRoute, setLoadingRoute] = useState(false);

  const [showQuote, setShowQuote] = useState(false);
  const [booked, setBooked] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const attempt = useRef({});
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestError, setRequestError] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [smsConsent, setSmsConsent] = useState(false);
  const [vehicleDetails, setVehicleDetails] = useState('');

  const [placesReady, setPlacesReady] = useState(false);
  const [placesError, setPlacesError] = useState('');
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  const partner = ref && Object.hasOwn(REFERRAL_PARTNERS, ref) ? REFERRAL_PARTNERS[ref] : null;
  const storageKey = 'towReferralVisit';
  let source = partner || 'Direct';

  // Retire the old permanent attribution, including previously saved test links.
  try { window.localStorage.removeItem('towReferralSource'); } catch {}

  try {
    const now = Date.now();
    const navigationType = window.performance.getEntriesByType('navigation')[0]?.type;
    let internalNavigation = false;
    try { internalNavigation = new URL(document.referrer).origin === window.location.origin; } catch {}
    const continuingVisit = internalNavigation || navigationType === 'reload' || navigationType === 'back_forward';

    if (partner) {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ ref, expiresAt: now + 30 * 60 * 1000 }));
    } else if (!params.has('ref') && continuingVisit) {
      const saved = JSON.parse(window.sessionStorage.getItem(storageKey) || 'null');
      if (saved && Object.hasOwn(REFERRAL_PARTNERS, saved.ref) && Number.isFinite(saved.expiresAt) && saved.expiresAt > now) {
        source = REFERRAL_PARTNERS[saved.ref];
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } else {
      window.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // Booking still works when browser storage is unavailable or contains invalid data.
    try { window.sessionStorage.removeItem(storageKey); } catch {}
  }
  setLeadSource(source);
}, []);
  useEffect(() => {
    let active = true;

    const key =
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    if (!key) {
      setPlacesError(
        t("Address suggestions are unavailable. You can type the full address.")
      );

      return;
    }

    async function startGoogle() {
      try {
        const google = await loadGoogleMaps(key);

        await google.maps.importLibrary('places');

        if (!active) return;

        setPlacesReady(true);
        setPlacesError('');
      } catch {
        if (!active) return;

        setPlacesReady(false);

        setPlacesError(
          t("Google address suggestions could not load.")
        );
      }
    }

    startGoogle();

    return () => {
      active = false;
    };
  }, []);

  const afterHours = timing === 'Schedule for later'
    ? isAfterHoursCentral(scheduledDate, scheduledTime)
    : asapAfterHours;

  const quote = useMemo(() => calculateTowPrice({
    billedMiles: route?.billedMiles, vehicle, rolls, afterHours,
  }), [route, vehicle, rolls, afterHours]);

  function bookingInput() {
    return {
      locale, customerName, customerPhone, vehicleDetails, pickup,
      pickupCoordinates: pickupPin, destination: dropoff, total: quote,
      miles: route?.exactMiles, vehicleType: vehicle, rolls,
      nonRolling: rolls === 'No', timing, smsConsent, leadSource,
      quotedAfterHours: afterHours,
      scheduledDate: timing === 'ASAP' ? '' : scheduledDate,
      scheduledTime: timing === 'ASAP' ? '' : scheduledTime,
      ...(repeatedHour ? { occurrence } : {}),
      timeZone: 'America/Chicago',
      when: timing === 'ASAP' ? 'ASAP' : `${scheduledDate} ${scheduledTime}`,
    };
  }

  const pendingRoute = useRef(null);
  useEffect(() => () => pendingRoute.current?.abort(), []);

  function invalidateRoute() {
    pendingRoute.current?.abort();
    pendingRoute.current = null;
    setLoadingRoute(false);
    setRouteError('');
    setRoute(null);
    setShowQuote(false);
    setBooked(false);
  }

  function checkBooking(requireContact) {
    if (requireContact && (!route || !showQuote || loadingRoute || draftPin || pinBusy)) {
      throw new Error(isSpanish ? 'Vuelve a calcular tu precio.' : 'Please get a new quote.');
    }
    return validateBooking(bookingInput(), { requireContact }).booking;
  }

  function bookingEvent(name) {
    trackEvent(name, { language: locale, timing, vehicle, leadSource });
  }

  async function getQuote(e) {
    e.preventDefault();

    invalidateRoute();
    if (pinBusy) return;
    setRequestSubmitted(false);

    try {
      checkBooking(false);
    } catch (error) {
      setRouteError(error instanceof BookingValidationError ? validationMessage(error, locale) : error.message);
      return;
    }

    if (draftPin) {
      setRouteError(isSpanish ? 'Confirma el pin de recogida antes de cotizar.' : 'Confirm your pickup pin before getting a quote.');
      return;
    }

    const request = new AbortController();
    pendingRoute.current = request;
    bookingEvent('quote_request');
    setLoadingRoute(true);

    try {
      const response = await fetch(
        '/api/route-distance',
        {
          signal: request.signal,
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify({
            locale,
            origin: pickup,
            originCoordinates: pickupPin,
            destination: dropoff,
          }),
        }
      );

      const data =
        await response.json();

      // Ignore late results even if an edit happened during JSON parsing.
      if (request.signal.aborted) return;
      if (!response.ok) {
        bookingEvent('quote_error');
        const safeMessages = [
          'We could not verify your pickup address. Please try again or call us.',
          'Sorry, we currently accept towing requests with pickup locations in Texas only.',
          'Unable to verify your pickup location right now. Please try again or call us.',
        ];
        setRouteError(data.errorCode ? validationMessage({ code: data.errorCode }, locale)
          : t(safeMessages.includes(data.error) ? data.error : 'Could not calculate route.'));
        return;
      }

      setRoute(data);
      if (timing === 'ASAP') setAsapAfterHours(currentAsapHours());
      setShowQuote(true);
      bookingEvent('quote_view');
    } catch {
      if (request.signal.aborted) return;
      bookingEvent('quote_error');
      setRouteError(t('Could not calculate route.'));
    } finally {
      if (pendingRoute.current === request) {
        pendingRoute.current = null;
        setLoadingRoute(false);
      }
    }
  }

  async function submitTowRequest(e) {
    e.preventDefault();
    if (attempt.current.busy) return;
    setRequestError('');
    let validatedBooking;
    try {
      validatedBooking = checkBooking(true);
    } catch (error) {
      setRequestError(error instanceof BookingValidationError ? validationMessage(error, locale) : error.message);
      return;
    }
    if (timing === 'ASAP') {
      const freshAfterHours = currentAsapHours();
      const review = reviewTowPrice(quote, {
        billedMiles: route?.billedMiles, vehicle, rolls, afterHours: freshAfterHours,
      });
      setAsapAfterHours(freshAfterHours);
      if (review.needsConfirmation) {
        setRequestError(priceChangeMessage(review.total));
        return;
      }
      validatedBooking.quotedAfterHours = freshAfterHours;
    }
    attempt.current.busy = true;
    bookingEvent('booking_attempt');
    setSendingRequest(true);

    try {
      const response = await fetch('/api/send-tow-request', {
        method: 'POST',
        headers: {
          'Idempotency-Key': attemptId(attempt),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validatedBooking),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.errorCode === 'pickup_hours_changed' && typeof data.afterHours === 'boolean') {
          const serverTime = Date.parse(data.evaluatedAt);
          if (Number.isFinite(serverTime)) serverClockOffset.current = serverTime - Date.now();
          setAsapAfterHours(data.afterHours);
          const updatedTotal = calculateTowPrice({ billedMiles: route?.billedMiles, vehicle, rolls, afterHours: data.afterHours });
          setRequestError(priceChangeMessage(updatedTotal));
          return;
        }
        bookingEvent('booking_error');
        setRequestError(data.errorCode ? validationMessage({ code: data.errorCode }, locale)
          : t("Could not send your tow request. Please try again."));
        return;
      }
      bookingEvent('generate_lead');
      try { if (!isTrackingExcluded() && typeof window !== 'undefined' && window.gtag) {
        window.gtag('event', 'conversion', {
          send_to: 'AW-18487849737/r7DCCNP3jY0dEInm2O9E',
          value: 1.0,
          currency: 'USD',
        });
      } } catch { /* Advertising measurement must not interrupt the confirmation. */ }
      attempt.current.accepted = true;
      setRequestSubmitted(true);
    } catch {
      bookingEvent('booking_error');
      setRequestError(t("Could not send your tow request. Please try again."));
    } finally {
      if (!attempt.current.accepted) attempt.current.busy = false;
      setSendingRequest(false);
    }
  }

  function changePickup(value) {
    setPickup(value);
    setPickupPin(null);
    setDraftPin(null);
    setPinError('');
    invalidateRoute();
  }

  function changeDropoff(value) {
    setDropoff(value);
    invalidateRoute();
  }

  function startBooking() {
    try {
      checkBooking(false);
    } catch (error) {
      setRouteError(error instanceof BookingValidationError ? validationMessage(error, locale) : error.message);
      return;
    }
    setRequestSubmitted(false);
    setBooked(true);
    bookingEvent('booking_start');
  }

  function startAnother() {
    attempt.current = {};
    setRequestSubmitted(false);
    invalidateRoute();

    setPickup('');
    setPickupPin(null);
    setDraftPin(null);
    setPinAccuracy(null);
    setPinError('');
    setDropoff('');
    setVehicle('Sedan');
    setRolls('Yes');
    setTiming('ASAP');
    setScheduledDate('');
    setScheduledTime('');
    setOccurrence('');
    setAsapAfterHours(currentAsapHours());
    setRequestError('');

    setCustomerName('');
    setCustomerPhone('');
    setSmsConsent(false);
    setVehicleDetails('');
  }

  function editPin() {
    setDraftPin(pickupPin);
    invalidateRoute();
  }

  function changeOccurrence(next) {
    setOccurrence(next);
    setRouteError('');
  }

  return {
    isSpanish, t, languageHref,
    locationBias, requestLocationOnce, placesReady, placesError, setPlacesError,
    pickup, changePickup, dropoff, changeDropoff,
    pickupPin, draftPin, setDraftPin, pinAccuracy, pinBusy, pinError,
    locatePickup, confirmPickupPin, editPin,
    vehicle, setVehicle, rolls, setRolls,
    timing, setTiming, scheduledDate, setScheduledDate, scheduledTime, setScheduledTime,
    changeSchedule, repeatedHour, occurrence, changeOccurrence, pickupLabel,
    afterHours, route, routeError, loadingRoute, getQuote, showQuote, quote,
    booked, setBooked, startBooking, submitTowRequest, startAnother,
    sendingRequest, requestSubmitted, requestError,
    customerName, setCustomerName, customerPhone, setCustomerPhone,
    vehicleDetails, setVehicleDetails, smsConsent, setSmsConsent,
  };
}
