import { useEffect, useRef } from 'react';

// Remember keyboard activation across a disabled button or a replaced form.
// Never take focus back if the customer has already moved on.
export default function useBookingFocus(stage, { first, quoted, retryQuote, scrollSteps = false }) {
  const card = useRef(null);
  const source = useRef(null);
  const previous = useRef(stage);

  useEffect(() => {
    const from = previous.current;
    previous.current = stage;
    if (from === stage || stage === 'calculating' || stage === 'sending') return;
    const trigger = source.current;
    source.current = null;
    const backToQuote = from === 'checkout' && stage === 'quoted';
    const newStep = (from === 'quoted' && stage === 'checkout') || backToQuote || stage === 'receipt';
    // Use the page's scroll margins and reduced-motion preference. Leave a
    // visible card alone, and keep errors and price updates in place.
    const revealTop = scrollSteps && newStep && card.current?.getBoundingClientRect().top < 0;
    if (revealTop) card.current.scrollIntoView({ block: 'start' });
    if (!trigger || (document.activeElement !== document.body && document.activeElement !== trigger)) return;

    let target;
    if (stage === 'receipt') target = '.confirmation h2';
    else if (from === 'receipt') target = first;
    else if (from === 'sending') target = stage === 'initial' ? retryQuote : 'button[type="submit"]';
    else if (stage === 'checkout') target = '.stepTitle';
    else if (stage === 'quoted') target = scrollSteps && backToQuote ? first : quoted;
    else if (from === 'calculating') target = retryQuote;
    if (target) card.current?.querySelector(target)?.focus({ preventScroll: revealTop });
  }, [stage, first, quoted, retryQuote, scrollSteps]);

  return {
    ref: card,
    onPointerDownCapture: () => { source.current = null; },
    onKeyDownCapture: (event) => {
      source.current = event.key === 'Enter' || (event.key === ' ' && event.target.tagName === 'BUTTON')
        ? event.target : null;
    },
  };
}
