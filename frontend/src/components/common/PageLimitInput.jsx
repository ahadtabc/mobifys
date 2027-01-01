// PageLimitInput: inline numeric page-limit input with validation

import { useRef, useState } from 'react';
import '@/styles/components/common/PageLimitInput.css';

// --- State ---
export default function PageLimitInput({
  id,
  value,
  onChange,
  min = 1,
  max = 100,
  suffix = '/ page',
}) {
  const inputRef = useRef(null);
  const [draft, setDraft] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(String(value));
  }

  // --- Validation ---
  const commitLimit = () => {
    const parsed = parseInt(draft.trim(), 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }

    const clamped = Math.min(max, Math.max(min, parsed));
    setDraft(String(clamped));

    if (clamped !== value) {
      onChange(clamped);
    }
  };

  // --- Handlers ---
  const handleSubmit = (event) => {
    event.preventDefault();
    commitLimit();
    inputRef.current?.blur();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setDraft(String(value));
      event.currentTarget.blur();
    }
  };

  // --- Render ---
  return (
    <form className="page-limit-ghost" onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitLimit}
        onKeyDown={handleKeyDown}
        className="page-limit-ghost-input"
        aria-label={`Items per page (${min} to ${max})`}
        title={`Enter ${min}â€“${max} items per page`}
      />
      <label htmlFor={id} className="page-limit-ghost-suffix">
        {suffix}
      </label>
    </form>
  );
}
