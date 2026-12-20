// useProductFormOptions: color & tier option handlers extracted from ProductFormPage.
// State lives in the page; this hook only owns the handler logic and receives
// the current state values + setters via a single context object each render.

import toast from 'react-hot-toast';
import { getSwatchColor } from '@/utils/colorSwatches';
import { hasNoSpecialChars } from './productFormHelpers';

export default function useProductFormOptions(ctx) {
  const {
    colorOptions, setColorOptions, setCustomColorName, setHexManuallyPicked, editingColorId, setEditingColorId, editingColorName, setEditingColorName, editingColorHex, setEditingColorHex, draggedColorIdRef, setDraggedColorId, dragOverColorId, setDragOverColorId, selectedImageColor, setSelectedImageColor, setGallery, setVariantMatrix, nextSeq, tierOptions, setTierOptions, setCustomTierName, defaultTierName, setDefaultTierName, selectedDescTier, setSelectedDescTier, editingTierId, setEditingTierId, editingTierName, setEditingTierName, setTierQuickPricing, setTierDescriptions,
  } = ctx;

// --- Color Option Handlers ---
const addColorOption = (nameInput, hexInput = '') => {
  const cleanName = String(nameInput || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) return toast.error('Please enter a color name');
  if (!hasNoSpecialChars(cleanName)) {
    return toast.error('Color name cannot contain special characters');
  }
  const existing = colorOptions.find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    setSelectedImageColor(existing.name);
    return toast(`${cleanName} is already selected`);
  }
  const resolvedHex = hexInput || getSwatchColor(cleanName);
  setColorOptions((prev) => [
    ...prev,
    { id: `col-${nextSeq()}`, name: cleanName, hex: resolvedHex },
  ]);
  setSelectedImageColor(cleanName);
  setCustomColorName('');
  setHexManuallyPicked(false);
};

const startEditColor = (col) => {
  setEditingColorId(col.id);
  setEditingColorName(col.name);
  setEditingColorHex(col.hex || getSwatchColor(col.name));
};

const cancelEditColor = () => {
  setEditingColorId(null);
  setEditingColorName('');
};

const saveEditColor = (targetCol) => {
  const cleanName = editingColorName.trim().replace(/\s+/g, ' ');
  if (!cleanName) return toast.error('Color name cannot be empty');
  if (!hasNoSpecialChars(cleanName)) {
    return toast.error('Color name cannot contain special characters');
  }
  const duplicate = colorOptions.some(
    (c) => c.id !== targetCol.id && c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) return toast.error(`${cleanName} already exists`);

  const oldLower = targetCol.name.toLowerCase();
  const newLower = cleanName.toLowerCase();

  setColorOptions((prev) =>
    prev.map((c) =>
      c.id === targetCol.id ? { ...c, name: cleanName, hex: editingColorHex } : c
    )
  );

  if (oldLower !== newLower) {
    setGallery((prev) =>
      prev.map((item) =>
        item.color.toLowerCase() === oldLower ? { ...item, color: cleanName } : item
      )
    );
    if (selectedImageColor.toLowerCase() === oldLower) {
      setSelectedImageColor(cleanName);
    }
    setVariantMatrix((prev) => {
      const next = { ...prev };
      Object.keys(prev).forEach((k) => {
        if (k.startsWith(`${oldLower}::`)) {
          const tierPart = k.slice(oldLower.length + 2);
          next[`${newLower}::${tierPart}`] = prev[k];
          delete next[k];
        }
      });
      return next;
    });
  }
  cancelEditColor();
};

const removeColorOption = (colorName) => {
  const lower = colorName.toLowerCase();
  setColorOptions((prev) => prev.filter((c) => c.name.toLowerCase() !== lower));
  setGallery((prev) => {
    prev.forEach((item) => {
      if (item.color.toLowerCase() === lower && item.url?.startsWith('blob:')) {
        URL.revokeObjectURL(item.url);
      }
    });
    return prev.filter((item) => item.color.toLowerCase() !== lower);
  });
  setVariantMatrix((prev) => {
    const next = { ...prev };
    Object.keys(next).forEach((k) => {
      if (k.startsWith(`${lower}::`)) delete next[k];
    });
    return next;
  });
  if (selectedImageColor.toLowerCase() === lower) setSelectedImageColor('');
  if (
    editingColorId &&
    colorOptions.find((c) => c.id === editingColorId)?.name.toLowerCase() === lower
  ) {
    cancelEditColor();
  }
};

const moveColorById = (fromId, toId) => {
  if (!fromId || !toId || fromId === toId) return;
  setColorOptions((prev) => {
    const fromIndex = prev.findIndex((c) => c.id === fromId);
    const toIndex = prev.findIndex((c) => c.id === toId);
    if (fromIndex === -1 || toIndex === -1) return prev;
    const next = [...prev];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  });
};

const handleColorDragStart = (event, colorId) => {
  if (event.target.closest('button, input') || editingColorId === colorId) {
    event.preventDefault();
    return;
  }
  draggedColorIdRef.current = colorId;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', colorId);
  requestAnimationFrame(() => {
    if (draggedColorIdRef.current === colorId) {
      setDraggedColorId(colorId);
      setDragOverColorId(colorId);
    }
  });
};

const handleColorDragEnter = (event, colorId) => {
  event.preventDefault();
  if (dragOverColorId !== colorId) setDragOverColorId(colorId);
};

const handleColorDragOver = (event, colorId) => {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  if (dragOverColorId !== colorId) setDragOverColorId(colorId);
};

const handleColorDragLeave = (event, colorId) => {
  if (!event.currentTarget.contains(event.relatedTarget) && dragOverColorId === colorId) {
    setDragOverColorId(null);
  }
};

const handleColorDrop = (event, targetColorId) => {
  event.preventDefault();
  const fromColorId = event.dataTransfer.getData('text/plain') || draggedColorIdRef.current;
  moveColorById(fromColorId, targetColorId);
  draggedColorIdRef.current = null;
  setDraggedColorId(null);
  setDragOverColorId(null);
};

const handleColorDragEnd = () => {
  draggedColorIdRef.current = null;
  setDraggedColorId(null);
  setDragOverColorId(null);
};

const handleColorKeyDown = (event, colorId) => {
  if (event.target !== event.currentTarget) return;
  const idx = colorOptions.findIndex((c) => c.id === colorId);
  if (event.key === 'ArrowLeft' && idx > 0) {
    event.preventDefault();
    moveColorById(colorId, colorOptions[idx - 1].id);
  } else if (event.key === 'ArrowRight' && idx < colorOptions.length - 1) {
    event.preventDefault();
    moveColorById(colorId, colorOptions[idx + 1].id);
  }
};

// --- Tier Option Handlers ---
const addTierOption = (tierInput) => {
  const cleanName = String(tierInput || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) return toast.error('Please enter a configuration tier name');
  if (!hasNoSpecialChars(cleanName)) {
    return toast.error('Configuration tier name cannot contain special characters');
  }
  if (tierOptions.some((t) => t.name.toLowerCase() === cleanName.toLowerCase())) {
    return toast(`${cleanName} tier is already added`);
  }
  const isFirstTier = tierOptions.length === 0;
  const isStandard = cleanName.toLowerCase() === 'standard';
  setTierOptions((prev) => [...prev, { id: `tier-${nextSeq()}`, name: cleanName }]);
  if (isFirstTier || isStandard || !defaultTierName) {
    setDefaultTierName(cleanName);
  }
  setCustomTierName('');
};

const startEditTier = (tier) => {
  setEditingTierId(tier.id);
  setEditingTierName(tier.name);
};

const cancelEditTier = () => {
  setEditingTierId(null);
  setEditingTierName('');
};

const saveEditTier = (targetTier) => {
  const cleanName = editingTierName.trim().replace(/\s+/g, ' ');
  if (!cleanName) return toast.error('Tier name cannot be empty');
  if (!hasNoSpecialChars(cleanName)) {
    return toast.error('Configuration tier name cannot contain special characters');
  }
  const duplicate = tierOptions.some(
    (t) => t.id !== targetTier.id && t.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) return toast.error(`${cleanName} tier already exists`);

  const oldLower = targetTier.name.toLowerCase();
  const newLower = cleanName.toLowerCase();

  setTierOptions((prev) =>
    prev.map((t) => (t.id === targetTier.id ? { ...t, name: cleanName } : t))
  );
  if (defaultTierName.toLowerCase() === oldLower) setDefaultTierName(cleanName);
  if (selectedDescTier.toLowerCase() === oldLower) setSelectedDescTier(cleanName);

  if (oldLower !== newLower) {
    setTierQuickPricing((prev) => {
      if (!prev[oldLower]) return prev;
      const next = { ...prev, [newLower]: prev[oldLower] };
      delete next[oldLower];
      return next;
    });
    setTierDescriptions((prev) => {
      if (prev[oldLower] === undefined) return prev;
      const next = { ...prev, [newLower]: prev[oldLower] };
      delete next[oldLower];
      return next;
    });
    setVariantMatrix((prev) => {
      const next = { ...prev };
      Object.keys(prev).forEach((k) => {
        if (k.endsWith(`::${oldLower}`)) {
          const colPart = k.slice(0, -(oldLower.length + 2));
          next[`${colPart}::${newLower}`] = prev[k];
          delete next[k];
        }
      });
      return next;
    });
  }
  cancelEditTier();
};

const removeTierOption = (tierName) => {
  const lower = tierName.toLowerCase();
  const remaining = tierOptions.filter((t) => t.name.toLowerCase() !== lower);
  setTierOptions(remaining);
  if (defaultTierName.toLowerCase() === lower) {
    const nextDefault =
      remaining.find((t) => t.name.toLowerCase() === 'standard')?.name ||
      remaining[0]?.name ||
      '';
    setDefaultTierName(nextDefault);
  }
  setVariantMatrix((prev) => {
    const next = { ...prev };
    Object.keys(next).forEach((k) => {
      if (k.endsWith(`::${lower}`)) delete next[k];
    });
    return next;
  });
  setTierDescriptions((prev) => {
    if (prev[lower] === undefined) return prev;
    const next = { ...prev };
    delete next[lower];
    return next;
  });
  if (
    editingTierId &&
    tierOptions.find((t) => t.id === editingTierId)?.name.toLowerCase() === lower
  ) {
    cancelEditTier();
  }
};

  return {
    addColorOption, startEditColor, cancelEditColor, saveEditColor, removeColorOption, moveColorById, handleColorDragStart, handleColorDragEnter, handleColorDragOver, handleColorDragLeave, handleColorDrop, handleColorDragEnd, handleColorKeyDown, addTierOption, startEditTier, cancelEditTier, saveEditTier, removeTierOption,
  };
}
