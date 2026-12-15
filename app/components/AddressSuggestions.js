import { useEffect, useRef } from 'react';

export default function AddressSuggestions({ listId, labelId, suggestions, active, choose }) {
  const selected = useRef(null);
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [active]);

  if (!suggestions.length) return null;
  return (
    <div className="addressSuggestions">
      <div id={listId} role="listbox" aria-labelledby={labelId}>
        {suggestions.map((address, index) => (
          <button
            key={listId + '-' + index}
            id={listId + '-' + index}
            ref={active === index ? selected : null}
            type="button"
            role="option"
            lang="en"
            aria-selected={active === index}
            tabIndex={-1}
            className="addressSuggestion"
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose(address)}
          >
            <span>{address}</span>
          </button>
        ))}
      </div>
      <div className="googleAttribution" lang="en">Powered by Google</div>
    </div>
  );
}
