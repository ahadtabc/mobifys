// React Component: MobifysSelect — A custom, accessible dropdown select component that...

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import './MobifysSelect.css';

// --- Component State & Hooks ---
export default function MobifysSelect({
  id,
  value,
  onChange,
  onBlur,
  options = [],
  placeholder = 'Select an option',
  prefix,
  leadingIcon: LeadingIcon,
  variant = 'toolbar',
  align = 'left',
  hasError = false,
  disabled = false,
  ariaLabel,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const selectedOption = options.find((option) => option.value === value);

  // --- Load Data / Side Effects (useEffect) ---
  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
        onBlur?.();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        onBlur?.();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onBlur]);

  // --- Event Handlers (Clicks / Submits) ---
  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (prev) {
        onBlur?.();
      }
      return !prev;
    });
  };

  const handleSelect = (nextValue) => {
    onChange(nextValue);
    setIsOpen(false);
    onBlur?.();
  };

  // --- UI Render (JSX) ---
  return (
    <div
      ref={containerRef}
      className={`mobifys-select ${variant === 'field' ? 'is-field' : 'is-toolbar'} ${className}`.trim()}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={`mobifys-select-trigger ${isOpen ? 'is-open' : ''} ${hasError ? 'has-error' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        onClick={handleToggle}
      >
        {LeadingIcon && <LeadingIcon size={14} className="mobifys-select-leading-icon" />}
        {prefix && <span className="mobifys-select-prefix">{prefix}</span>}
        <span className={`mobifys-select-value ${!selectedOption ? 'is-placeholder' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={14}
          className={`mobifys-select-chevron ${isOpen ? 'is-open' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel || placeholder}
          className={`mobifys-select-menu align-${align}`}
        >
          <div className="mobifys-select-list">
            {options.length === 0 ? (
              <div className="mobifys-select-empty">No options available</div>
            ) : (
              options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`mobifys-select-item ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelect(option.value)}
                  >
                    <span className="mobifys-select-item-label">{option.label}</span>
                    {isSelected && <Check size={14} className="mobifys-select-check" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
