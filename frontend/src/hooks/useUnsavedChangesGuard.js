// useUnsavedChangesGuard: warn before leaving a page with unsaved input using Mobifys UI modal.
// Combines React Router route blocking (in-app navigation) with the
// browser `beforeunload` prompt (tab close / reload / external links).

import { createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useBlocker } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import '@/styles/adminConfirmModal.css';

function showMobifysUnsavedModal() {
  return new Promise((resolve) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const cleanup = (result) => {
      document.removeEventListener('keydown', handleKeyDown);
      root.unmount();
      container.remove();
      resolve(result);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        cleanup(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    root.render(
      createElement(
        'div',
        {
          className: 'block-modal-backdrop',
          onClick: (event) => {
            if (event.target === event.currentTarget) cleanup(false);
          },
        },
        createElement(
          'div',
          {
            className: 'block-modal-card',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'unsaved-modal-title',
            'aria-describedby': 'unsaved-modal-desc',
          },
          createElement(
            'div',
            {
              className: 'block-modal-icon',
              style: { color: '#ff5722', backgroundColor: '#fff7f2', borderColor: '#fed7aa' },
            },
            createElement(AlertTriangle, { size: 23 })
          ),
          createElement('h2', { id: 'unsaved-modal-title' }, 'Unsaved Changes'),
          createElement(
            'p',
            { id: 'unsaved-modal-desc' },
            'You have unsaved changes that will be lost. Leave this page?'
          ),
          createElement(
            'div',
            { className: 'block-modal-actions' },
            createElement(
              'button',
              {
                type: 'button',
                className: 'block-modal-cancel',
                onClick: () => cleanup(false),
              },
              'Stay on Page'
            ),
            createElement(
              'button',
              {
                type: 'button',
                className: 'block-modal-confirm',
                style: { backgroundColor: '#ff5722', borderColor: '#ff5722' },
                onClick: () => cleanup(true),
              },
              'Leave Page'
            )
          )
        )
      )
    );
  });
}

export default function useUnsavedChangesGuard(isDirty) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(isDirty) && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    let active = true;

    showMobifysUnsavedModal().then((proceed) => {
      if (!active) return;
      if (proceed) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });

    return () => {
      active = false;
    };
  }, [blocker]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);
}
