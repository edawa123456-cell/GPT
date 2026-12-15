'use client';

import RoadsideRequestForm from './RoadsideRequestForm';

export default function LegacyMobileRoadsideRequest({ locale, children }) {
  return <RoadsideRequestForm locale={locale}>{children}</RoadsideRequestForm>;
}
