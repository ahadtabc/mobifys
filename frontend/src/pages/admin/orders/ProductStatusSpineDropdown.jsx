// ProductStatusSpineDropdown: branch-connected mini Order Status tree popover for individual product status updates

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronDown, GitBranch } from 'lucide-react';
import {
  buildOrderTimelineModel,
  normalizeOrderStatus,
} from '@/pages/user/account/components/orderTimelineVariants';
import { getOrderStatusBadgeStyle } from '@/utils/formatters';
import {
  isForwardStatusTransition,
  NEXT_STATUS_MAP,
  renderStepIcon,
  STEP_KEY_TO_STATUS,
} from './orderStatusSpineHelpers';

export default function ProductStatusSpineDropdown({
  order,
  item,
  effectiveStatus,
  disabled = false,
  onSelectStatus,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [portalState, setPortalState] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const badgeStyle = getOrderStatusBadgeStyle(effectiveStatus);
  const normalizedItemStatus = normalizeOrderStatus(effectiveStatus);
  const itemTimeline = buildOrderTimelineModel(order, item);
  const nextStepStatus = NEXT_STATUS_MAP[normalizedItemStatus] || null;

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = Math.min(296, window.innerWidth - 16);
    const estimatedHeight = 328;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    const caretLeft = Math.max(18, Math.min(rect.left + rect.width / 2 - left, menuWidth - 18));

    const style = {
      position: 'fixed',
      width: `${menuWidth}px`,
      left: `${left}px`,
      zIndex: 1300,
      '--caret-left': `${caretLeft}px`,
    };

    if (openUpward) {
      style.bottom = `${window.innerHeight - rect.top + 9}px`;
    } else {
      style.top = `${rect.bottom + 9}px`;
    }

    setPortalState({
      style,
      placement: openUpward ? 'top' : 'bottom',
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    const handlePointerDown = (event) => {
      const insideTrigger = triggerRef.current?.contains(event.target);
      const insideMenu = menuRef.current?.contains(event.target);
      if (!insideTrigger && !insideMenu) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  const handleChooseStatus = (targetStatus) => {
    if (disabled || !isForwardStatusTransition(normalizedItemStatus, targetStatus)) return;
    setIsOpen(false);
    onSelectStatus(targetStatus);
  };

  const popoverNode =
    isOpen && portalState
      ? createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label={`Update status branch for ${item?.name || 'product'}`}
            data-placement={portalState.placement}
            className={`aos-mini-spine-popover aos-branch-popover tone-${itemTimeline.tone}`}
            style={portalState.style}
          >
            <span className="aos-branch-caret" aria-hidden="true" />

            <div className="aos-mini-spine-head">
              <div style={{ minWidth: 0 }}>
                <strong className="aos-branch-root-title">
                  <GitBranch size={12} /> Product Branch
                </strong>
                <span className="aos-mini-spine-sub" title={item?.name}>
                  {item?.name || 'Product'}
                </span>
              </div>
              <span
                className="aos-status-pill"
                style={{ ...badgeStyle, padding: '3px 9px', fontSize: '10.5px' }}
              >
                {effectiveStatus}
              </span>
            </div>

            <div className="aos-branch-tree">
              {itemTimeline.steps.map((step, idx) => {
                const isLast = idx === itemTimeline.steps.length - 1;
                const target = STEP_KEY_TO_STATUS[step.key];
                const clickable =
                  !disabled && isForwardStatusTransition(normalizedItemStatus, target);

                return (
                  <div
                    key={step.key}
                    className={`aos-branch-item state-${step.state} step-${step.key} ${
                      isLast ? 'is-last' : ''
                    } ${clickable ? 'is-clickable' : ''}`}
                  >
                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => handleChooseStatus(target)}
                      className={`aos-branch-node ${clickable ? 'is-clickable' : ''}`}
                      title={clickable ? `Switch status to ${target}` : step.label}
                    >
                      <span className="aos-branch-dot">{renderStepIcon(step, 10)}</span>
                      <span className="aos-branch-copy">
                        <span className="aos-branch-row">
                          <strong>{step.label}</strong>
                          <span className="aos-branch-time">{step.timestamp}</span>
                        </span>
                        <small>{step.detail}</small>
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {nextStepStatus && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleChooseStatus(nextStepStatus)}
                className="aos-next-btn is-mini"
                style={{ justifyContent: 'center' }}
              >
                <span>Advance to {nextStepStatus}</span>
                <ArrowRight size={12} />
              </button>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="aos-mini-spine-wrap">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`aos-mini-spine-trigger ${isOpen ? 'is-open' : ''}`}
        style={badgeStyle}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Status for ${item?.name || 'product'}: ${effectiveStatus}`}
        title="Open status branch menu"
      >
        <span>{effectiveStatus}</span>
        <ChevronDown
          size={12}
          className={`aos-mini-chevron ${isOpen ? 'is-open' : ''}`}
        />
      </button>
      {popoverNode}
    </div>
  );
}
