import { useEffect } from 'react';
import toast, { useToasterStore } from 'react-hot-toast';

export default function ToastDeduplicator() {
  const { toasts } = useToasterStore();

  useEffect(() => {
    const seen = new Set();
    for (const item of toasts) {
      if (!item.visible) continue;
      const key = `${item.type}:${typeof item.message === 'string' ? item.message : ''}`;
      if (seen.has(key)) {
        toast.dismiss(item.id);
      } else {
        seen.add(key);
      }
    }
  }, [toasts]);

  return null;
}
