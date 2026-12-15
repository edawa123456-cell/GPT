'use client';

import AddressSuggestions from './AddressSuggestions';
import useAddressSuggestions from './useAddressSuggestions';
import { useEffect, useState } from 'react';

let placesPromise;
function ensureGooglePlaces() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser unavailable'));
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('places');
  if (placesPromise) return placesPromise;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error('Google address suggestions are not configured'));
  placesPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('google-maps-script');
    const onReady = () => window.google?.maps?.importLibrary
      ? window.google.maps.importLibrary('places').then(resolve, reject)
      : reject(new Error('Google Places could not initialize'));
    if (existing) {
      const pollStart = Date.now();
      const poll = () => {
        if (window.google?.maps?.importLibrary) return onReady();
        if (Date.now() - pollStart > 12000) return reject(new Error('Google Places timed out'));
        setTimeout(poll, 100);
      };
      poll();
      return;
    }
    const callback = '__ttodRoadsidePlacesReady';
    window[callback] = () => {
      delete window[callback];
      onReady();
    };
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.async = true;
    script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) +
      '&v=weekly&loading=async&libraries=places&callback=' + callback;
    script.onerror = () => {
      placesPromise = null;
      delete window[callback];
      reject(new Error('Google Places could not load'));
    };
    document.head.appendChild(script);
  }).catch(error => { placesPromise = null; throw error; });
  return placesPromise;
}

export default function RoadsideAddressInput({ value, onChange, locale = 'en', placeholder, id }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    ensureGooglePlaces().then(() => { if (active) setReady(true); })
      .catch(() => { if (active) setError(locale === 'es'
        ? 'Las sugerencias no están disponibles. Escribe la dirección completa.'
        : 'Address suggestions unavailable. Enter the full address.'); });
    return () => { active = false; };
  }, [locale]);

  const { inputProps, listProps, onFieldBlur } = useAddressSuggestions({
    id,
    value, ready, onChange, onError: setError,
    locationBias: { center: { lat: 32.76, lng: -97.33 }, radius: 50000 },
    errorText: locale === 'es'
      ? 'No pudimos obtener sugerencias. Escribe la dirección completa.'
      : 'Could not fetch suggestions. Enter the full address.',
  });

  return (
    <div className="addressField roadsideAddressField" onBlur={onFieldBlur}>
      <input
        id={id}
        value={value}
        {...inputProps}
        placeholder={placeholder}
        maxLength={300}
        required
        autoComplete="off"
      />
      <AddressSuggestions {...listProps} />
      {error && <p className="roadsideAddressHint">{error}</p>}
    </div>
  );
}
