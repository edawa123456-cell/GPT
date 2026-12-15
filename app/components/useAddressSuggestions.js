'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

export default function useAddressSuggestions({ id, value, ready, locationBias, onChange, onError, errorText }) {
  const [query, setQuery] = useState(null);
  const [matches, setMatches] = useState([]);
  const [index, setIndex] = useState(-1);
  const session = useRef(null);
  const revision = useRef(0);

  // Late GPS updates and parent renders must not repeat a paid lookup.
  const currentBias = useEffectEvent(() => locationBias);
  const report = useEffectEvent(failed => onError(failed ? errorText : ''));

  function dismiss() {
    revision.current++;
    setIndex(-1);
    setQuery(null);
    setMatches([]);
  }

  function edit(text) {
    dismiss();
    if (!text.trim()) session.current = null;
    if (text.trim().length >= 3) setQuery({ text, revision: revision.current });
    onChange(text);
  }

  function choose(address) {
    dismiss();
    session.current = null;
    onChange(address);
  }

  useEffect(() => {
    // Only user edits start a search, never a pin, selection or restored form.
    if (!ready || !query || query.text !== value) return;
    let active = true;
    const current = () => active && query.revision === revision.current;
    const timer = setTimeout(async () => {
      if (!current()) return;
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } =
          await window.google.maps.importLibrary('places');
        if (!current()) return;
        if (!session.current && AutocompleteSessionToken) {
          session.current = new AutocompleteSessionToken();
        }
        const bias = currentBias();
        const result = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query.text.trim(),
          includedRegionCodes: ['us'],
          language: 'en',
          region: 'us',
          ...(bias ? { locationBias: bias } : {}),
          ...(session.current ? { sessionToken: session.current } : {}),
        });
        if (!current()) return;
        setMatches((result?.suggestions || [])
          .map(item => item.placePrediction?.text?.toString())
          .filter(Boolean).slice(0, 6));
        report(false);
      } catch {
        if (!current()) return;
        setMatches([]);
        report(true);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, ready, value]);

  const suggestions = ready && query?.text === value ? matches : [];
  const open = suggestions.length > 0;
  const listId = id + '-suggestions';
  const active = suggestions[index] ? index : -1;

  function onKeyDown(event) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key } = event;
    if (open && (key === 'ArrowDown' || key === 'ArrowUp')) {
      event.preventDefault();
      const last = suggestions.length - 1;
      setIndex(key === 'ArrowDown' ? Math.min(active + 1, last)
        : active < 0 ? last : Math.max(active - 1, 0));
    } else if (key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if (key === 'Escape' || key === 'Enter' || key === 'Tab') {
      // Without an active option, Enter retains normal manual form submission.
      if (key === 'Escape' && open) event.preventDefault();
      dismiss();
    } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) {
      setIndex(-1);
    }
  }

  return {
    inputProps: {
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': open,
      'aria-controls': open ? listId : undefined,
      'aria-activedescendant': active >= 0 ? listId + '-' + active : undefined,
      onChange: event => edit(event.target.value),
      onKeyDown,
    },
    listProps: { listId, labelId: id + '-label', suggestions, active, choose },
    onFieldBlur: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) dismiss();
    },
  };
}
