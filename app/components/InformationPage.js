'use client';
import { useSyncExternalStore } from 'react';
import Desktop from './DesktopInformationPage';
import Legacy from './LegacyMobileInformationPage';
const subscribe = callback => { const mq = window.matchMedia('(max-width: 1099px)'); mq.addEventListener('change', callback); return () => mq.removeEventListener('change', callback); };
const getSnapshot = () => window.matchMedia('(max-width: 1099px)').matches;
const getServerSnapshot = () => false;
export default function InformationPage(props) {
  const mobile = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return mobile ? <Legacy {...props} /> : <Desktop {...props} />;
}
