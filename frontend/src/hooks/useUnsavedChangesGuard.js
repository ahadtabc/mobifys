// useUnsavedChangesGuard: warn before leaving a page with unsaved input.
// Combines React Router route blocking (in-app navigation) with the
// browser `beforeunload` prompt (tab close / reload / external links).

import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';

export default function useUnsavedChangesGuard(isDirty) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(isDirty) && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    const proceed = window.confirm(
      'You have unsaved changes that will be lost. Leave this page?'
    );
    if (proceed) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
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
