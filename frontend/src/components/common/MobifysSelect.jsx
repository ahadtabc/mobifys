// React Component: MobifysSelect â€” A custom, accessible dropdown select component that...

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import '@/styles/components/common/MobifysSelect.css';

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
  menuInPortal = true,
  triggerStyle = undefined,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [portalStyle, setPortalStyle] = useState(null);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const selectedOption = options.find((option) => option.value === value);

  const updatePortalPosition = useCallback(() => {
    if (!menuInPortal || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(250, options.length * 36 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    const minWidth = Math.max(rect.width, 184);

    const style = {
      position: 'fixed',
      minWidth: `${minWidth}px`,
      zIndex: 1200,
    };

    if (openUpward) {
      style.bottom = `${window.innerHeight - rect.top + 6}px`;
    } else {
      style.top = `${rect.bottom + 6}px`;
    }

    if (align === 'right') {
      style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    } else {
      style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8))}px`;
    }

    setPortalStyle(style);
  }, [menuInPortal, options.length, align]);

  // --- Load Data / Side Effects (useEffect) ---
  useEffect(() => {
    if (!isOpen) return undefined;

    if (menuInPortal) {
      updatePortalPosition();
      window.addEventListener('scroll', updatePortalPosition, true);
      window.addEventListener('resize', updatePortalPosition);
    }

    const handlePointerDown = (event) => {
      const insideTrigger = containerRef.current?.contains(event.target);
      const insideMenu = menuRef.current?.contains(event.target);
      if (!insideTrigger && !insideMenu) {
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
      if (menuInPortal) {
        window.removeEventListener('scroll', updatePortalPosition, true);
        window.removeEventListener('resize', updatePortalPosition);
      }
    };
  }, [isOpen, onBlur, menuInPortal, updatePortalPosition]);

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
  const menuNode = isOpen ? (
    <div
      ref={menuRef}
      id={listboxId}
      role="listbox"
      aria-label={ariaLabel || placeholder}
      className={`mobifys-select-menu align-${align}`}
      style={menuInPortal && portalStyle ? portalStyle : undefined}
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
                <span className="mobifys-select-item-main">
                  {option.dotColor && (
                    <span
                      className="mobifys-select-dot"
                      style={{ backgroundColor: option.dotColor }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="mobifys-select-item-label">{option.label}</span>
                </span>
                {isSelected && <Check size={14} className="mobifys-select-check" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  ) : null;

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
        style={triggerStyle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        onClick={handleToggle}
      >
        {LeadingIcon && <LeadingIcon size={14} className="mobifys-select-leading-icon" />}
        {prefix && <span className="mobifys-select-prefix">{prefix}</span>}
        {selectedOption?.dotColor && (
          <span
            className="mobifys-select-dot"
            style={{ backgroundColor: selectedOption.dotColor }}
            aria-hidden="true"
          />
        )}
        <span className={`mobifys-select-value ${!selectedOption ? 'is-placeholder' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={14}
          className={`mobifys-select-chevron ${isOpen ? 'is-open' : ''}`}
        />
      </button>

      {menuInPortal ? (menuNode ? createPortal(menuNode, document.body) : null) : menuNode}
    </div>
  );
}
