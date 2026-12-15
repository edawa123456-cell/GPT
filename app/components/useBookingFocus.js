import { useEffect, useRef } from 'react';

// Remember keyboard activation across a disabled button or a replaced form.
// Never take focus back if the customer has already moved on.
export default function useBookingFocus(stage, { first, quoted, retryQuote }) {
  const card = useRef(null);
  const source = useRef(null);
  const previous = useRef(stage);

  useEffect(() => {
    const from = previous.current;
    previous.current = stage;
    if (from === stage || stage === 'calculating' || stage === 'sending') return;
    const trigger = source.current;
    source.current = null;
    if (!trigger || (document.activeElement !== document.body && document.activeElement !== trigger)) return;

    let target;
    if (stage === 'receipt') target = '.confirmation h2';
    else if (from === 'receipt') target = first;
    else if (from === 'sending') target = stage === 'initial' ? retryQuote : 'button[type="submit"]';
    else if (stage === 'checkout') target = '.stepTitle';
    else if (stage === 'quoted') target = quoted;
    else if (from === 'calculating') target = retryQuote;
    if (target) card.current?.querySelector(target)?.focus();
  }, [stage, first, quoted, retryQuote]);

  return {
    ref: card,
    onPointerDownCapture: () => { source.current = null; },
    onKeyDownCapture: (event) => {
      source.current = event.key === 'Enter' || (event.key === ' ' && event.target.tagName === 'BUTTON')
        ? event.target : null;
    },
  };
}
