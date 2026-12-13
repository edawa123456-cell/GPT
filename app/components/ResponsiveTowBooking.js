'use client';

import { useSyncExternalStore } from 'react';
import TowBooking from './TowBooking';
import LegacyMobileTowBooking from './LegacyMobileTowBooking';

const subscribe = (onChange) => {
  const media = window.matchMedia('(max-width: 1099px)');
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};
const getSnapshot = () => window.matchMedia('(max-width: 1099px)').matches;

/* Use untouched pre-redesign homepage on phones/tablets.
   Retain the approved new homepage on desktop. Only one booking form mounts. */
export default function ResponsiveTowBooking({ initialMobile = false, ...props }) {
  // Match the server's device-specific first render during hydration.
  // React can then switch if the user's viewport changes.
  const mobile = useSyncExternalStore(subscribe, getSnapshot, () => initialMobile);
  return mobile ? <LegacyMobileTowBooking {...props} /> : <TowBooking {...props} />;
}
