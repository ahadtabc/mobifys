// useAdminBreadcrumb: registers the active detail/branch label for the Admin topbar breadcrumb

import { useEffect } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';

export default function useAdminBreadcrumb(label, parent = null) {
  const { pathname } = useLocation();
  const outletContext = useOutletContext();
  const setBreadcrumbDetail = outletContext?.setBreadcrumbDetail;
  const parentName = parent?.name || '';
  const parentPath = parent?.path || '';

  useEffect(() => {
    if (!setBreadcrumbDetail) return undefined;
    if (label) {
      setBreadcrumbDetail(
        parentName || parentPath ? { label, parentName, parentPath } : label,
        pathname
      );
    }
    return () => setBreadcrumbDetail(null, pathname);
  }, [label, parentName, parentPath, pathname, setBreadcrumbDetail]);
}
