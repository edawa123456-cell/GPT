'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isTrackingExcluded } from '../lib/analytics';

const key = 'ttod.metaConsent.v1';
const publicPage = /^\/(?:es(?:\/|$))?(?:services|pricing|faq|towing-guide|about|contact|roadside-assistance|privacy-policy|terms)?$/;
let lastPage = null;

function preference() {
  try {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || isTrackingExcluded()) return 'blocked';
    return localStorage.getItem(key);
  } catch { return 'blocked'; }
}

// Use Meta's image pixel transport. No third-party script can read the booking
// form, automatically match customers or include the query string or referrer.
export function observeMeta(path) {
  if (!publicPage.test(path) || preference() !== 'yes') {
    lastPage = null;
    return;
  }
  function send(event) {
    if (location.pathname !== path || preference() !== 'yes') return;
    try {
      const pixel = new Image(1, 1);
      pixel.referrerPolicy = 'no-referrer';
      const params = new URLSearchParams({
        id: '2729128184186389', ev: event, noscript: '1',
        dl: location.origin + path, ts: String(Date.now()),
      });
      pixel.src = 'https://www.facebook.com/tr?' + params;
    } catch { /* Measurement must never block a request. */ }
  }
  if (lastPage !== path) {
    lastPage = path;
    send('PageView');
    if (/\/(services|roadside-assistance)$/.test(path)) send('ViewContent');
  }
  let started = false;
  function focus(e) {
    if (e.isTrusted && !started && e.target.closest?.('#booking form')) {
      started = true;
      send('QuoteStart');
    }
  }
  function click(e) {
    if (e.isTrusted && !e.defaultPrevented && e.target.closest?.('a[href^="tel:"]')) send('Contact');
  }
  const lead = () => send('Lead');
  const quote = () => send('QuoteDisplayed');
  document.addEventListener('focusin', focus);
  document.addEventListener('click', click);
  window.addEventListener('ttod:generate_lead', lead);
  window.addEventListener('ttod:quote_view', quote);
  return () => {
    document.removeEventListener('focusin', focus);
    document.removeEventListener('click', click);
    window.removeEventListener('ttod:generate_lead', lead);
    window.removeEventListener('ttod:quote_view', quote);
  };
}

export function MetaConsent() {
  const path = usePathname();
  const [choice, setChoice] = useState('blocked');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    function sync() { setChoice(preference()); }
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [path]);
  useEffect(() => observeMeta(path), [path, choice]);
  if (!publicPage.test(path) || choice === 'blocked') return null;
  const es = path.startsWith('/es');
  function choose(value) {
    try { localStorage.setItem(key, value); } catch { setChoice('blocked'); return; }
    setChoice(preference());
    setEditing(false);
  }
  const button = { padding: '8px 14px', margin: 4, color: '#12345a', background: 'white',
    border: '1px solid #aac2de', borderRadius: 8, cursor: 'pointer', fontSize: 14 };
  const label = es ? 'Privacidad de anuncios' : 'Ad privacy';
  return <aside aria-label={label} style={{textAlign:'center',padding:'8px 12px 80px',color:'#12345a',background:'white',fontSize:14}}>
    {choice && !editing ? <button type="button" style={button} onClick={() => setEditing(true)}>{label}</button> :
      <div style={{position:'fixed',bottom:'calc(78px + env(safe-area-inset-bottom))',left:'50%',transform:'translateX(-50%)',
        width:'min(440px, 94vw)',padding:12,background:'white',borderRadius:12,boxShadow:'0 2px 20px #00183333',zIndex:1000,boxSizing:'border-box'}}>
        {es ? '¿Permites que Meta use tu actividad y cookies para medir y personalizar anuncios? Es opcional.' :
          'Allow Meta to use site activity and cookies to measure and personalize ads? This is optional.'}
        {' '}<a href="/privacy-policy" style={{textDecoration:'underline',color:'#174e90'}}>{es ? 'Privacidad' : 'Privacy'}</a>
        <div>
          <button type="button" style={button} onClick={() => choose('no')}>{es ? 'Rechazar' : 'Decline'}</button>
          <button type="button" style={button} onClick={() => choose('yes')}>{es ? 'Permitir' : 'Allow'}</button>
        </div>
      </div>}
  </aside>;
}
