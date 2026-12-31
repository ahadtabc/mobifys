// useAdminListLoader: shared fetch/loading/error lifecycle for admin list
// pages. The page owns filter/pagination state and provides a fetcher
// (reacting to those states) plus an applyData callback that writes the
// response into page state. Returns loading state + a reload() for
// refresh buttons and post-action refetches.

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export default function useAdminListLoader({
  fetchPage,
  applyData,
  errorMessage = 'Failed to load data',
}) {
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPage();
      applyData(data);
      return data;
    } catch (err) {
      toast.error(err?.response?.data?.message || errorMessage, { id: errorMessage });
      return null;
    } finally {
      setLoading(false);
    }
  }, [fetchPage, applyData, errorMessage]);

  useEffect(() => {
    let active = true;
    fetchPage()
      .then((data) => {
        if (active) applyData(data);
      })
      .catch((err) => {
        if (active) {
          toast.error(err?.response?.data?.message || errorMessage, { id: errorMessage });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchPage, applyData, errorMessage]);

  return { loading, setLoading, reload };
}
