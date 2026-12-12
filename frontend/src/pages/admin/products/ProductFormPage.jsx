// Beginner-friendly summary: — This page provides the 5-step Admin form to create a new...

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  ArrowLeft,
  Check,
  Crop,
  GripVertical,
  Layers,
  Palette,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import ImageCropperModal from '@/components/admin/modals/ImageCropperModal';
import MobifysSelect from '@/components/common/MobifysSelect';
import OrbitLoader from '@/components/common/OrbitLoader';
import { toastFirstFormError } from '@/utils/formValidation';
import { getSwatchColor } from '@/utils/colorSwatches';
import '@/styles/adminForm.css';
import './ProductFormPage.css';

// --- Validation Constants & Helpers ---
const NO_SPECIAL_CHARS_REGEX = /^[A-Za-z0-9\s]+$/;
const SKU_REGEX = /^[A-Za-z0-9-]+$/;
const WHOLE_NUMBER_REGEX = /^\d+$/;
const POSITIVE_PRICE_REGEX = /^\d+(?:\.\d{1,2})?$/;

const hasNoSpecialChars = (value = '') => {
  const trimmed = String(value).trim();
  return /[A-Za-z0-9]/.test(trimmed) && NO_SPECIAL_CHARS_REGEX.test(trimmed);
};

// --- Helper Functions (Variant Keys, Tier Weight & Auto-SKU) ---
const makeComboKey = (color = '', tier = '') =>
  `${String(color).trim().toLowerCase()}::${String(tier).trim().toLowerCase()}`;

const getTierSortWeight = (tierName = '', defaultTier = '') => {
  const lower = String(tierName).trim().toLowerCase();
  if (defaultTier && lower === defaultTier.toLowerCase()) return -1;
  if (lower === 'standard') return 0;
  if (lower === 'pro') return 1;
  return 2;
};

const toSkuToken = (value = '') => {
  const words = String(value)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 3);
  return words
    .slice(0, 2)
    .map((word) => word.slice(0, 2))
    .join('');
};

const buildAutoVariantSku = (baseSku = '', color = '', tier = '', usedSet = new Set()) => {
  const cleanBase = String(baseSku || '').trim().toUpperCase();
  if (!cleanBase) return '';
  const parts = [cleanBase, toSkuToken(color), toSkuToken(tier)].filter(Boolean);
  const root = parts.join('-') || cleanBase;
  let candidate = root;
  let suffix = 2;
  while (usedSet.has(candidate)) {
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
  usedSet.add(candidate);
  return candidate;
};

export default function ProductFormPage() {
  // --- Component State, Refs & Route Params ---
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loadingData, setLoadingData] = useState(isEdit);

  // Step 02: Color Finishes (editable + draggable) & Configuration Tiers (editable)
  const [colorOptions, setColorOptions] = useState([]);
  const [customColorName, setCustomColorName] = useState('');
  const [customColorHex, setCustomColorHex] = useState('#ff5722');
  const [hexManuallyPicked, setHexManuallyPicked] = useState(false);

  const [editingColorId, setEditingColorId] = useState(null);
  const [editingColorName, setEditingColorName] = useState('');
  const [editingColorHex, setEditingColorHex] = useState('#ff5722');

  const [draggedColorId, setDraggedColorId] = useState(null);
  const [dragOverColorId, setDragOverColorId] = useState(null);
  const draggedColorIdRef = useRef(null);

  const [tierOptions, setTierOptions] = useState([]);
  const [customTierName, setCustomTierName] = useState('');
  const [defaultTierName, setDefaultTierName] = useState('');
  const [editingTierId, setEditingTierId] = useState(null);
  const [editingTierName, setEditingTierName] = useState('');

  // Step 03: Gallery items { id, url, file, sourceFile, color }
  const [gallery, setGallery] = useState([]);
  const [selectedImageColor, setSelectedImageColor] = useState('');
  const [cropQueue, setCropQueue] = useState([]);
  const [recropSlotId, setRecropSlotId] = useState(null);
  const [draggedSlotId, setDraggedSlotId] = useState(null);
  const [dragOverSlotId, setDragOverSlotId] = useState(null);

  // Step 04: Variant Matrix keyed by `${color}::${tier}`
  const [variantMatrix, setVariantMatrix] = useState({});
  const [variantCellErrors, setVariantCellErrors] = useState({});
  const [tierQuickPricing, setTierQuickPricing] = useState({});
  // Step 05: Per-tier descriptions keyed by tier.toLowerCase()
  const [tierDescriptions, setTierDescriptions] = useState({});
  const [selectedDescTier, setSelectedDescTier] = useState('');

  const fileInputRef = useRef(null);
  const seqRef = useRef(0);
  const draggedSlotIdRef = useRef(null);
  const galleryRef = useRef([]);

  // --- Blob URL Cleanup & React Hook Form Setup ---
  useEffect(() => {
    galleryRef.current = gallery;
  }, [gallery]);

  useEffect(() => {
    return () => {
      galleryRef.current.forEach((item) => {
        if (item?.url?.startsWith('blob:')) {
          URL.revokeObjectURL(item.url);
        }
      });
    };
  }, []);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: '',
      sku: '',
      brand: '',
      category: '',
      regularPrice: '',
      salePrice: '',
      stock: '10',
      maxOrderQuantity: '5',
      description: '',
      isListed: true,
      isFeatured: false,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedSku = useWatch({ control, name: 'sku', defaultValue: '' }) || '';
  const watchedRawStock = useWatch({ control, name: 'stock', defaultValue: '10' }) ?? '10';
  const watchedRawMaxQty =
    useWatch({ control, name: 'maxOrderQuantity', defaultValue: '5' }) ?? '5';
  const watchedIsListed = useWatch({ control, name: 'isListed', defaultValue: true });
  const watchedIsFeatured = useWatch({ control, name: 'isFeatured', defaultValue: false });

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    axiosInstance
      .get('/admin/categories', { params: { limit: 100 } })
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => toast.error('Failed to load categories'));
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    axiosInstance
      .get(`/admin/products/${id}`)
      .then(({ data }) => {
        const p = data.product;
        reset({
          name: p.name || '',
          sku: p.sku || '',
          brand: p.brand || '',
          category: p.category?._id || p.category || '',
          regularPrice: String(p.regularPrice || ''),
          salePrice: String(p.salePrice || ''),
          stock: String(p.stock ?? 0),
          maxOrderQuantity: String(p.maxOrderQuantity ?? 5),
          description: p.description || '',
          isListed: Boolean(p.isListed),
          isFeatured: Boolean(p.isFeatured),
        });

        const nextColors = [];
        const seenColorKeys = new Set();
        const urlColorMap = new Map();

        (p.colorImages || []).forEach((group) => {
          const cleanName = String(group?.color || '').trim();
          if (!cleanName) return;
          const key = cleanName.toLowerCase();
          if (!seenColorKeys.has(key)) {
            seenColorKeys.add(key);
            nextColors.push({
              id: `col-init-${nextColors.length}`,
              name: cleanName,
              hex: group.hex || getSwatchColor(cleanName),
            });
          }
          (group.images || []).forEach((url) => {
            if (url && !urlColorMap.has(url)) {
              urlColorMap.set(url, cleanName);
            }
          });
        });

        const nextTiers = [];
        const seenTierKeys = new Set();
        const nextMatrix = {};
        const variantList = Array.isArray(p.variants) ? p.variants : [];
        let hydratedDefaultTier = '';

        variantList.forEach((v) => {
          const cName = String(v.color || '').trim();
          const tName = String(v.tier || '').trim();

          if (cName && !seenColorKeys.has(cName.toLowerCase())) {
            seenColorKeys.add(cName.toLowerCase());
            nextColors.push({
              id: `col-var-${nextColors.length}`,
              name: cName,
              hex: getSwatchColor(cName),
            });
          }

          if (tName && !seenTierKeys.has(tName.toLowerCase())) {
            seenTierKeys.add(tName.toLowerCase());
            nextTiers.push({
              id: `tier-var-${nextTiers.length}`,
              name: tName,
            });
          }
        });

        if (variantList.length > 0) {
          variantList.forEach((v) => {
            const cName = nextColors.length > 0 ? String(v.color || '').trim() : '';
            const tName = nextTiers.length > 0 ? String(v.tier || '').trim() : '';
            const key = makeComboKey(cName, tName);
            const savedSku = String(v.sku || '').trim().toUpperCase();
            nextMatrix[key] = {
              regularPrice: v.regularPrice ? String(v.regularPrice) : '',
              salePrice: v.salePrice ? String(v.salePrice) : '',
              stock:
                v.stock !== undefined && v.stock !== null
                  ? String(v.stock)
                  : String(p.stock ?? 0),
              maxOrderQuantity:
                v.maxOrderQuantity !== undefined && v.maxOrderQuantity !== null
                  ? String(v.maxOrderQuantity)
                  : String(p.maxOrderQuantity ?? 5),
              sku: savedSku,
              skuManual: Boolean(savedSku),
            };
            if (v.isFeatured && !hydratedDefaultTier && tName) {
              hydratedDefaultTier = tName;
            }
          });

          if (!hydratedDefaultTier && nextTiers.length > 0) {
            hydratedDefaultTier =
              nextTiers.find((t) => t.name.toLowerCase() === 'standard')?.name ||
              nextTiers[0].name;
          }
        }

        const hydratedGallery = (p.images || []).map((url, idx) => ({
          id: `existing-${idx}-${url}`,
          url,
          file: null,
          sourceFile: null,
          color: urlColorMap.get(url) || '',
        }));

        const nextTierDescriptions = {};
        (p.tierDescriptions || []).forEach((td) => {
          const cleanTier = String(td?.tier || '').trim().toLowerCase();
          if (cleanTier) {
            nextTierDescriptions[cleanTier] = String(td?.description || '');
          }
        });
        nextTiers.forEach((t) => {
          const key = t.name.toLowerCase();
          if (nextTierDescriptions[key] === undefined) {
            nextTierDescriptions[key] = p.description || '';
          }
        });

        setColorOptions(nextColors);
        setTierOptions(nextTiers);
        setDefaultTierName(hydratedDefaultTier);
        setVariantMatrix(nextMatrix);
        setTierDescriptions(nextTierDescriptions);
        setGallery(hydratedGallery);
        if (nextColors.length > 0) {
          const hasMatchingPhotos = hydratedGallery.some(
            (g) => g.color.toLowerCase() === nextColors[0].name.toLowerCase()
          );
          const hasShared = hydratedGallery.some((g) => !g.color);
          setSelectedImageColor(
            hasMatchingPhotos || !hasShared ? nextColors[0].name : '__general__'
          );
        }
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load product');
        navigate('/admin/products');
      })
      .finally(() => setLoadingData(false));
  }, [id, isEdit, reset, navigate]);

  // --- Derived State & Variant Matrix Calculations (useMemo) ---
  const sortedTierOptions = useMemo(() => {
    const activeDefault =
      tierOptions.find((t) => t.name.toLowerCase() === defaultTierName.toLowerCase())?.name ||
      tierOptions.find((t) => t.name.toLowerCase() === 'standard')?.name ||
      tierOptions[0]?.name ||
      '';
    return [...tierOptions].sort(
      (a, b) => getTierSortWeight(a.name, activeDefault) - getTierSortWeight(b.name, activeDefault)
    );
  }, [tierOptions, defaultTierName]);

  const resolvedDefaultTier = useMemo(() => {
    if (sortedTierOptions.length === 0) return '';
    const match = sortedTierOptions.find(
      (t) => t.name.toLowerCase() === defaultTierName.toLowerCase()
    );
    return match ? match.name : sortedTierOptions[0].name;
  }, [sortedTierOptions, defaultTierName]);

  const activeColorTab = useMemo(() => {
    if (colorOptions.length === 0) return '';
    if (selectedImageColor === '__general__') {
      const hasShared = gallery.some((item) => !item.color);
      if (hasShared) return '__general__';
    }
    const matched = colorOptions.find(
      (c) => c.name.toLowerCase() === String(selectedImageColor).toLowerCase()
    );
    return matched ? matched.name : colorOptions[0].name;
  }, [colorOptions, gallery, selectedImageColor]);

  const activeDescTier = useMemo(() => {
    if (sortedTierOptions.length === 0) return '';
    const matched = sortedTierOptions.find(
      (t) => t.name.toLowerCase() === String(selectedDescTier).toLowerCase()
    );
    return matched ? matched.name : sortedTierOptions[0].name;
  }, [sortedTierOptions, selectedDescTier]);

  const sharedGalleryCount = useMemo(
    () => gallery.filter((item) => !item.color).length,
    [gallery]
  );

  const visibleGallery = useMemo(() => {
    if (colorOptions.length === 0) return gallery;
    if (activeColorTab === '__general__') {
      return gallery.filter((item) => !item.color);
    }
    return gallery.filter(
      (item) => item.color.toLowerCase() === activeColorTab.toLowerCase()
    );
  }, [gallery, colorOptions.length, activeColorTab]);

  const variantCombinations = useMemo(() => {
    if (colorOptions.length === 0 && sortedTierOptions.length === 0) return [];
    const cols = colorOptions.length > 0 ? colorOptions : [{ name: '', hex: '' }];
    const tiers = sortedTierOptions.length > 0 ? sortedTierOptions : [{ name: '' }];

    const usedSkus = new Set();
    const rows = [];

    cols.forEach((colObj) => {
      tiers.forEach((tierObj) => {
        const key = makeComboKey(colObj.name, tierObj.name);
        const saved = variantMatrix[key];
        const quickEntry = tierObj.name
          ? tierQuickPricing[tierObj.name.toLowerCase()]
          : null;
        const manualSku = saved?.skuManual ? String(saved.sku || '').trim().toUpperCase() : '';
        if (manualSku) usedSkus.add(manualSku);
        rows.push({
          key,
          color: colObj.name,
          hex: colObj.hex || (colObj.name ? getSwatchColor(colObj.name) : ''),
          tier: tierObj.name,
          regularPrice:
            saved?.regularPrice !== undefined
              ? saved.regularPrice
              : (quickEntry?.regularPrice ?? ''),
          salePrice:
            saved?.salePrice !== undefined
              ? saved.salePrice
              : (quickEntry?.salePrice ?? ''),
          stock:
            saved?.stock !== undefined
              ? saved.stock
              : (quickEntry?.stock ?? String(watchedRawStock)),
          maxOrderQuantity:
            saved?.maxOrderQuantity !== undefined
              ? saved.maxOrderQuantity
              : (quickEntry?.maxOrderQuantity ?? String(watchedRawMaxQty)),
          skuManual: Boolean(saved?.skuManual),
          savedSku: saved?.sku ?? '',
        });
      });
    });

    return rows.map((row) => {
      const resolvedSku = row.skuManual
        ? row.savedSku
        : buildAutoVariantSku(watchedSku, row.color, row.tier, usedSkus);
      return {
        ...row,
        sku: resolvedSku,
      };
    });
  }, [
    colorOptions,
    sortedTierOptions,
    variantMatrix,
    tierQuickPricing,
    watchedSku,
    watchedRawStock,
    watchedRawMaxQty,
  ]);

  const hasVariantOptions = variantCombinations.length > 0;

  const tierQuickSummary = useMemo(() => {
    const fields = ['regularPrice', 'salePrice', 'stock', 'maxOrderQuantity'];
    const summary = {};

    sortedTierOptions.forEach((tier) => {
      const tierKey = tier.name.toLowerCase();
      const rows = variantCombinations.filter(
        (row) => row.tier.toLowerCase() === tierKey
      );
      const tierEntry = {};

      fields.forEach((field) => {
        const vals = rows.map((row) => String(row[field] ?? ''));
        const allSameNonEmpty =
          vals.length > 0 && vals.every((val) => val !== '' && val === vals[0]);
        const hasAnyValue = vals.some((val) => val !== '');

        tierEntry[field] = {
          value: allSameNonEmpty ? vals[0] : '',
          isMixed: !allSameNonEmpty && hasAnyValue,
        };
      });

      summary[tierKey] = tierEntry;
    });

    return summary;
  }, [sortedTierOptions, variantCombinations]);

  // --- Event Handlers (Colors, Tiers, Images, Matrix & Form Submit) ---
  const nextSeq = () => {
    seqRef.current += 1;
    return seqRef.current;
  };

  // --- Color Option handlers (Add / Edit / Drag & Drop Reorder / Remove) ---
  const addColorOption = (nameInput, hexInput = '') => {
    const cleanName = String(nameInput || '').trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      toast.error('Please enter a color name');
      return;
    }
    if (!hasNoSpecialChars(cleanName)) {
      toast.error('Color name cannot contain special characters');
      return;
    }
    const alreadyExists = colorOptions.some(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (alreadyExists) {
      setSelectedImageColor(
        colorOptions.find((c) => c.name.toLowerCase() === cleanName.toLowerCase())?.name || cleanName
      );
      toast(`${cleanName} is already selected`);
      return;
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
    if (!cleanName) {
      toast.error('Color name cannot be empty');
      return;
    }
    if (!hasNoSpecialChars(cleanName)) {
      toast.error('Color name cannot contain special characters');
      return;
    }
    const duplicate = colorOptions.some(
      (c) => c.id !== targetCol.id && c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      toast.error(`${cleanName} already exists`);
      return;
    }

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
    if (selectedImageColor.toLowerCase() === lower) {
      setSelectedImageColor('');
    }
    if (editingColorId && colorOptions.find((c) => c.id === editingColorId)?.name.toLowerCase() === lower) {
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
    const rawFrom = event.dataTransfer.getData('text/plain');
    const fromColorId = rawFrom || draggedColorIdRef.current;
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

  // --- Configuration Tier handlers (Add / Edit / Auto-Default) ---
  const addTierOption = (tierInput) => {
    const cleanName = String(tierInput || '').trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      toast.error('Please enter a configuration tier name');
      return;
    }
    if (!hasNoSpecialChars(cleanName)) {
      toast.error('Configuration tier name cannot contain special characters');
      return;
    }
    if (tierOptions.some((t) => t.name.toLowerCase() === cleanName.toLowerCase())) {
      toast(`${cleanName} tier is already added`);
      return;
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
    if (!cleanName) {
      toast.error('Tier name cannot be empty');
      return;
    }
    if (!hasNoSpecialChars(cleanName)) {
      toast.error('Configuration tier name cannot contain special characters');
      return;
    }
    const duplicate = tierOptions.some(
      (t) => t.id !== targetTier.id && t.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      toast.error(`${cleanName} tier already exists`);
      return;
    }

    const oldLower = targetTier.name.toLowerCase();
    const newLower = cleanName.toLowerCase();

    setTierOptions((prev) =>
      prev.map((t) => (t.id === targetTier.id ? { ...t, name: cleanName } : t))
    );

    if (defaultTierName.toLowerCase() === oldLower) {
      setDefaultTierName(cleanName);
    }

    if (selectedDescTier.toLowerCase() === oldLower) {
      setSelectedDescTier(cleanName);
    }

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
    if (editingTierId && tierOptions.find((t) => t.id === editingTierId)?.name.toLowerCase() === lower) {
      cancelEditTier();
    }
  };

  // --- Image Upload & Cropping handlers ---
  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (!selected.length) return;

    const validImages = selected.filter((f) => f.type.startsWith('image/'));
    if (validImages.length !== selected.length) {
      toast.error('Only image files (JPG, PNG, WebP) are supported');
    }

    const remainingSlots = 24 - gallery.length;
    if (remainingSlots <= 0) {
      toast.error('Maximum 24 total product images allowed');
      return;
    }

    const targetColor =
      colorOptions.length > 0 && activeColorTab !== '__general__' ? activeColorTab : '';

    const queuedItems = validImages.slice(0, remainingSlots).map((file, idx) => ({
      id: `crop-${nextSeq()}-${idx}`,
      file,
      color: targetColor,
    }));

    setRecropSlotId(null);
    setCropQueue(queuedItems);
  };

  const handleCroppedResult = (croppedFile, previewUrl) => {
    const activeItem = cropQueue[0];
    const originalFile = activeItem?.file || croppedFile;
    const targetColor = activeItem?.color || '';

    if (recropSlotId) {
      setGallery((prev) =>
        prev.map((item) => {
          if (item.id !== recropSlotId) return item;
          if (item.url?.startsWith('blob:')) {
            URL.revokeObjectURL(item.url);
          }
          return { ...item, url: previewUrl, file: croppedFile, sourceFile: originalFile };
        })
      );
      setRecropSlotId(null);
      setCropQueue([]);
      return;
    }

    const slotId = `new-${nextSeq()}`;
    setGallery((prev) => [
      ...prev,
      {
        id: slotId,
        url: previewUrl,
        file: croppedFile,
        sourceFile: originalFile,
        color: targetColor,
      },
    ]);
    setCropQueue((prev) => prev.slice(1));
  };

  const handleCancelCrop = () => {
    setRecropSlotId(null);
    setCropQueue((prev) => prev.slice(1));
  };

  const handleRecropSlot = (slotId) => {
    const target = gallery.find((item) => item.id === slotId);
    if (!target?.sourceFile) {
      toast('Upload a replacement image to crop existing server images');
      return;
    }
    setRecropSlotId(slotId);
    setCropQueue([
      {
        id: `recrop-${slotId}-${nextSeq()}`,
        file: target.sourceFile,
        color: target.color,
      },
    ]);
  };

  const handleRemoveSlot = (slotId) => {
    setGallery((prev) => {
      const removed = prev.find((item) => item.id === slotId);
      if (removed?.url?.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
      }
      return prev.filter((item) => item.id !== slotId);
    });
  };

  const handleAssignSharedImageToColor = (slotId, targetColor) => {
    if (!targetColor || targetColor === '__general__') return;
    setGallery((prev) =>
      prev.map((item) => (item.id === slotId ? { ...item, color: targetColor } : item))
    );
    toast.success(`Assigned image to ${targetColor}`);
  };

  const moveGalleryById = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    setGallery((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === fromId);
      const toIndex = prev.findIndex((i) => i.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleGalleryDragStart = (event, slotId) => {
    if (event.target.closest('button')) {
      event.preventDefault();
      return;
    }
    draggedSlotIdRef.current = slotId;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', slotId);
    requestAnimationFrame(() => {
      if (draggedSlotIdRef.current === slotId) {
        setDraggedSlotId(slotId);
        setDragOverSlotId(slotId);
      }
    });
  };

  const handleGalleryDragEnter = (event, slotId) => {
    event.preventDefault();
    if (dragOverSlotId !== slotId) setDragOverSlotId(slotId);
  };

  const handleGalleryDragOver = (event, slotId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverSlotId !== slotId) setDragOverSlotId(slotId);
  };

  const handleGalleryDragLeave = (event, slotId) => {
    if (!event.currentTarget.contains(event.relatedTarget) && dragOverSlotId === slotId) {
      setDragOverSlotId(null);
    }
  };

  const handleGalleryDrop = (event, targetSlotId) => {
    event.preventDefault();
    const rawFrom = event.dataTransfer.getData('text/plain');
    const fromSlotId = rawFrom || draggedSlotIdRef.current;
    moveGalleryById(fromSlotId, targetSlotId);
    draggedSlotIdRef.current = null;
    setDraggedSlotId(null);
    setDragOverSlotId(null);
  };

  const handleGalleryDragEnd = () => {
    draggedSlotIdRef.current = null;
    setDraggedSlotId(null);
    setDragOverSlotId(null);
  };

  const handleGalleryKeyDown = (event, slotId) => {
    if (event.target !== event.currentTarget) return;
    const idx = visibleGallery.findIndex((item) => item.id === slotId);
    if (event.key === 'ArrowLeft' && idx > 0) {
      event.preventDefault();
      moveGalleryById(slotId, visibleGallery[idx - 1].id);
    } else if (event.key === 'ArrowRight' && idx < visibleGallery.length - 1) {
      event.preventDefault();
      moveGalleryById(slotId, visibleGallery[idx + 1].id);
    }
  };

  // --- Variant Matrix pricing & SKU handlers ---
  const clearVariantCellError = (key, field) => {
    setVariantCellErrors((prev) => {
      if (!prev[key]?.[field]) return prev;
      const nextRow = { ...prev[key] };
      delete nextRow[field];
      const next = { ...prev };
      if (Object.keys(nextRow).length === 0) {
        delete next[key];
      } else {
        next[key] = nextRow;
      }
      return next;
    });
  };

  const handleUpdateVariantCell = (key, field, value) => {
    clearVariantCellError(key, field);
    if (field === 'regularPrice') {
      clearVariantCellError(key, 'salePrice');
    }
    setVariantMatrix((prev) => {
      const current = prev[key] || {
        regularPrice: '',
        salePrice: '',
        sku: '',
        skuManual: false,
      };
      if (field === 'sku') {
        return {
          ...prev,
          [key]: {
            ...current,
            sku: value,
            skuManual: String(value).trim().length > 0,
          },
        };
      }
      return {
        ...prev,
        [key]: { ...current, [field]: value },
      };
    });
  };

  const handleTierQuickPriceChange = (tierName, field, value) => {
    const tierKey = tierName.toLowerCase();
    setTierQuickPricing((prev) => ({
      ...prev,
      [tierKey]: {
        ...(prev[tierKey] || {}),
        [field]: value,
      },
    }));

    setVariantMatrix((prev) => {
      const next = { ...prev };
      variantCombinations.forEach((row) => {
        if (row.tier.toLowerCase() !== tierKey) return;
        clearVariantCellError(row.key, field);
        if (field === 'regularPrice') {
          clearVariantCellError(row.key, 'salePrice');
        }
        const current = next[row.key] || {
          regularPrice: row.regularPrice ?? '',
          salePrice: row.salePrice ?? '',
          stock: row.stock ?? String(watchedRawStock),
          maxOrderQuantity: row.maxOrderQuantity ?? String(watchedRawMaxQty),
          sku: '',
          skuManual: false,
        };
        next[row.key] = {
          ...current,
          [field]: value,
        };
      });
      return next;
    });
  };

  const handleTierDescriptionChange = (tierName, value) => {
    const key = tierName.toLowerCase();
    setTierDescriptions((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // --- Form Submit ---
  const onSubmit = async (values) => {
    if (colorOptions.length === 0) {
      toast.error('Please add at least 1 color variant');
      return;
    }

    if (sortedTierOptions.length === 0) {
      toast.error('Please add at least 1 configuration tier');
      return;
    }

    for (const col of colorOptions) {
      if (!hasNoSpecialChars(col.name)) {
        toast.error(`Color "${col.name}" cannot contain special characters`);
        return;
      }
    }

    for (const tier of sortedTierOptions) {
      if (!hasNoSpecialChars(tier.name)) {
        toast.error(`Tier "${tier.name}" cannot contain special characters`);
        return;
      }
    }

    if (gallery.length < 3) {
      toast.error('Please upload and crop at least 3 total product images');
      return;
    }

    let baseRegularPrice;
    let baseSalePrice;
    let baseStockNum;
    let baseMaxQtyNum;
    const variantsPayload = [];

    if (hasVariantOptions) {
      const primaryKey =
        (resolvedDefaultTier &&
          variantCombinations.find(
            (r) => r.tier.toLowerCase() === resolvedDefaultTier.toLowerCase()
          )?.key) ||
        variantCombinations[0]?.key;

      const nextVariantErrors = {};
      let firstVariantErrorMsg = '';

      const recordVariantError = (key, field, msg) => {
        if (!nextVariantErrors[key]) nextVariantErrors[key] = {};
        if (!nextVariantErrors[key][field]) nextVariantErrors[key][field] = msg;
        if (!firstVariantErrorMsg) firstVariantErrorMsg = msg;
      };

      for (const row of variantCombinations) {
        const regStr = String(row.regularPrice ?? '').trim();
        const saleStr = String(row.salePrice ?? '').trim();
        const stockStr = String(row.stock ?? '').trim();
        const maxQtyStr = String(row.maxOrderQuantity ?? '').trim();
        const skuStr = String(row.sku ?? '').trim().toUpperCase();
        const label = [row.color, row.tier].filter(Boolean).join(' · ');

        const regPrice = POSITIVE_PRICE_REGEX.test(regStr) ? Number(regStr) : NaN;
        const sPrice = POSITIVE_PRICE_REGEX.test(saleStr) ? Number(saleStr) : NaN;
        const rowStock = WHOLE_NUMBER_REGEX.test(stockStr) ? Number(stockStr) : NaN;
        const rowMaxQty =
          maxQtyStr === '' ? 5 : WHOLE_NUMBER_REGEX.test(maxQtyStr) ? Number(maxQtyStr) : NaN;

        if (!Number.isFinite(regPrice) || regPrice <= 0) {
          recordVariantError(
            row.key,
            'regularPrice',
            `${label}: MRP must be a valid number greater than ₹0`
          );
        }
        if (!Number.isFinite(sPrice) || sPrice <= 0) {
          recordVariantError(
            row.key,
            'salePrice',
            `${label}: Selling price must be a valid number greater than ₹0`
          );
        } else if (Number.isFinite(regPrice) && regPrice > 0 && sPrice > regPrice) {
          recordVariantError(
            row.key,
            'salePrice',
            `${label}: Selling price cannot be greater than MRP`
          );
        }
        if (!Number.isInteger(rowStock) || rowStock < 0) {
          recordVariantError(
            row.key,
            'stock',
            `${label}: Stock quantity must be 0 or a positive whole number`
          );
        }
        if (!Number.isInteger(rowMaxQty) || rowMaxQty < 1 || rowMaxQty > 20) {
          recordVariantError(
            row.key,
            'maxOrderQuantity',
            `${label}: Max Qty Per Order must be a whole number between 1 and 20`
          );
        }
        if (skuStr && !SKU_REGEX.test(skuStr)) {
          recordVariantError(
            row.key,
            'sku',
            `${label}: Variant SKU cannot contain special characters`
          );
        }

        if (!nextVariantErrors[row.key]) {
          variantsPayload.push({
            color: row.color,
            tier: row.tier,
            sku: skuStr,
            regularPrice: regPrice,
            salePrice: sPrice,
            stock: rowStock,
            maxOrderQuantity: rowMaxQty,
            isFeatured: row.key === primaryKey,
          });
        }
      }

      setVariantCellErrors(nextVariantErrors);
      if (firstVariantErrorMsg) {
        toast.error(firstVariantErrorMsg);
        return;
      }

      const defaultVariant =
        variantsPayload.find((v) => v.isFeatured) || variantsPayload[0];
      baseRegularPrice = defaultVariant.regularPrice;
      baseSalePrice = defaultVariant.salePrice;
      baseStockNum = defaultVariant.stock;
      baseMaxQtyNum = defaultVariant.maxOrderQuantity;
    } else {
      const regStr = String(values.regularPrice ?? '').trim();
      const saleStr = String(values.salePrice ?? '').trim();
      const stockStr = String(values.stock ?? '').trim();
      const maxQtyStr = String(values.maxOrderQuantity ?? '').trim();

      baseRegularPrice = POSITIVE_PRICE_REGEX.test(regStr) ? Number(regStr) : NaN;
      baseSalePrice = POSITIVE_PRICE_REGEX.test(saleStr) ? Number(saleStr) : NaN;
      baseStockNum = WHOLE_NUMBER_REGEX.test(stockStr) ? Number(stockStr) : NaN;
      baseMaxQtyNum =
        maxQtyStr === '' ? 5 : WHOLE_NUMBER_REGEX.test(maxQtyStr) ? Number(maxQtyStr) : NaN;

      if (!Number.isInteger(baseStockNum) || baseStockNum < 0) {
        toast.error('Default stock quantity must be 0 or a positive whole number');
        return;
      }
      if (!Number.isInteger(baseMaxQtyNum) || baseMaxQtyNum < 1 || baseMaxQtyNum > 20) {
        toast.error('Max Qty Per Order must be a whole number between 1 and 20');
        return;
      }
      if (!Number.isFinite(baseRegularPrice) || baseRegularPrice <= 0) {
        toast.error('Base MRP / Original Price must be greater than ₹0');
        return;
      }
      if (!Number.isFinite(baseSalePrice) || baseSalePrice <= 0) {
        toast.error('Base Sale / Offer Price must be greater than ₹0');
        return;
      }
      if (baseSalePrice > baseRegularPrice) {
        toast.error('Selling price cannot be greater than MRP');
        return;
      }
    }

    let baseDescription = (values.description || '').trim();
    const tierDescriptionsPayload = [];

    if (sortedTierOptions.length > 0) {
      for (const tier of sortedTierOptions) {
        const desc = String(tierDescriptions[tier.name.toLowerCase()] || '').trim();
        if (!desc) {
          setSelectedDescTier(tier.name);
          toast.error(`Please enter a product description for ${tier.name} tier`);
          return;
        }
        tierDescriptionsPayload.push({ tier: tier.name, description: desc });
      }
      baseDescription =
        (resolvedDefaultTier &&
          tierDescriptions[resolvedDefaultTier.toLowerCase()]?.trim()) ||
        tierDescriptionsPayload[0]?.description ||
        baseDescription;
    } else if (!baseDescription) {
      toast.error('Product description is required');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', values.name.trim());
      if (values.sku.trim()) formData.append('sku', values.sku.trim().toUpperCase());
      formData.append('brand', values.brand.trim());
      formData.append('category', values.category);
      formData.append('regularPrice', String(baseRegularPrice));
      formData.append('salePrice', String(baseSalePrice));
      formData.append('stock', String(baseStockNum));
      formData.append('maxOrderQuantity', String(baseMaxQtyNum));
      formData.append('description', baseDescription);
      formData.append('tierDescriptions', JSON.stringify(tierDescriptionsPayload));
      formData.append('isListed', String(Boolean(values.isListed)));
      formData.append('isFeatured', String(Boolean(values.isFeatured)));
      formData.append('variants', JSON.stringify(variantsPayload));
      formData.append(
        'colorMeta',
        JSON.stringify(colorOptions.map((c) => ({ color: c.name, hex: c.hex })))
      );

      // Order gallery following colorOptions order first so #1 cover reflects dragged color order
      const colorRankMap = new Map(
        colorOptions.map((c, idx) => [c.name.toLowerCase(), idx])
      );
      const sortedGallery =
        colorOptions.length > 0
          ? [...gallery].sort((a, b) => {
              const rankA = a.color
                ? (colorRankMap.get(a.color.toLowerCase()) ?? Number.MAX_SAFE_INTEGER)
                : Number.MAX_SAFE_INTEGER;
              const rankB = b.color
                ? (colorRankMap.get(b.color.toLowerCase()) ?? Number.MAX_SAFE_INTEGER)
                : Number.MAX_SAFE_INTEGER;
              return rankA - rankB;
            })
          : gallery;

      const existingUrls = sortedGallery.filter((g) => !g.file).map((g) => g.url);
      let newFileIdx = 0;
      const imageOrder = sortedGallery.map((item) =>
        item.file
          ? { type: 'new', index: newFileIdx++, color: item.color || '' }
          : { type: 'existing', url: item.url, color: item.color || '' }
      );
      formData.append('existingImages', JSON.stringify(existingUrls));
      formData.append('imageOrder', JSON.stringify(imageOrder));

      sortedGallery.forEach((item) => {
        if (item.file) {
          formData.append('images', item.file);
        }
      });

      if (isEdit) {
        const { data } = await axiosInstance.put(`/admin/products/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      }

      navigate('/admin/products');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    }
  };

  // --- UI Render (JSX) ---
  if (loadingData) {
    return <div style={{ fontSize: '12px', color: '#6b7280' }}>Loading product...</div>;
  }

  return (
    <>
      <form
        onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
        className="prod-form-page"
        noValidate
      >
        <div className="prod-form-header">
          <div>
            <h1>{isEdit ? 'Edit Product' : 'Add Product'}</h1>
            <p>
              5 simple steps: Info → Colors &amp; Tiers → Photos by Color → Inventory &amp; Prices → Description
            </p>
          </div>

          <Link to="/admin/products" className="btn-back-users">
            <ArrowLeft size={14} /> Back to Products
          </Link>
        </div>

        {/* Section 01: Basic Information */}
        <div className="cat-section-card">
          <div className="cat-section-head">
            <div className="cat-section-title-group">
              <span className="cat-step-num">01</span>
              <div>
                <h2>Basic Information</h2>
                <p className="cat-section-sub">Primary product name, SKU, category, and visibility</p>
              </div>
            </div>
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="prod-name">Product Name *</label>
              <input
                id="prod-name"
                type="text"
                placeholder="e.g. Tesla Optimus Gen 2"
                className={`cat-input ${errors.name ? 'has-error' : ''}`}
                {...register('name', {
                  validate: (value) => {
                    const clean = String(value || '').trim().replace(/\s+/g, ' ');
                    if (!clean) return 'Product name is required';
                    if (clean.length < 2) return 'Product name must be at least 2 characters';
                    if (clean.length > 120) return 'Product name must not exceed 120 characters';
                    if (!hasNoSpecialChars(clean)) {
                      return 'Product name cannot contain special characters';
                    }
                    return true;
                  },
                })}
              />
              {errors.name && <p className="field-error-text">{errors.name.message}</p>}
            </div>

            <div className="cat-two-col">
              <div className="cat-field">
                <label htmlFor="prod-sku">SKU / Model Code</label>
                <input
                  id="prod-sku"
                  type="text"
                  placeholder="Optional SKU / Model Code"
                  className={`cat-input ${errors.sku ? 'has-error' : ''}`}
                  {...register('sku', {
                    validate: (value) => {
                      const clean = String(value || '').trim();
                      if (!clean) return true;
                      if (clean.length > 40) return 'SKU must not exceed 40 characters';
                      if (!SKU_REGEX.test(clean)) {
                        return 'SKU can only contain letters, numbers, and hyphens';
                      }
                      return true;
                    },
                  })}
                />
                {errors.sku && <p className="field-error-text">{errors.sku.message}</p>}
              </div>

              <div className="cat-field">
                <label htmlFor="prod-brand">Brand</label>
                <input
                  id="prod-brand"
                  type="text"
                  placeholder="e.g. Tesla, Robolta"
                  className={`cat-input ${errors.brand ? 'has-error' : ''}`}
                  {...register('brand', {
                    validate: (value) => {
                      const clean = String(value || '').trim().replace(/\s+/g, ' ');
                      if (!clean) return true;
                      if (clean.length < 2) return 'Brand must be at least 2 characters';
                      if (clean.length > 60) return 'Brand must not exceed 60 characters';
                      if (!hasNoSpecialChars(clean)) {
                        return 'Brand cannot contain special characters';
                      }
                      return true;
                    },
                  })}
                />
                {errors.brand && <p className="field-error-text">{errors.brand.message}</p>}
              </div>
            </div>
          </div>

          <div className="prod-three-col">
            <div className="cat-field">
              <label htmlFor="prod-category">Category *</label>
              <Controller
                name="category"
                control={control}
                rules={{ required: 'Please select a category' }}
                render={({ field }) => (
                  <MobifysSelect
                    id="prod-category"
                    variant="field"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={Boolean(errors.category)}
                    placeholder="Select Category"
                    ariaLabel="Select product category"
                    options={categories.map((cat) => ({
                      value: cat._id,
                      label: cat.name,
                    }))}
                  />
                )}
              />
              {errors.category && <p className="field-error-text">{errors.category.message}</p>}
            </div>

            <div className="cat-toggle-card">
              <div>
                <strong>Status ({watchedIsListed ? 'Active' : 'Draft'})</strong>
                <span>Visible to storefront buyers</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={watchedIsListed}
                onClick={() => setValue('isListed', !watchedIsListed)}
                className={`switch-toggle ${watchedIsListed ? 'is-on' : ''}`}
              >
                <span className="switch-thumb" />
              </button>
            </div>

            <div className="cat-toggle-card">
              <div>
                <strong>Featured Product</strong>
                <span>Promote on homepage showcase</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={watchedIsFeatured}
                onClick={() => setValue('isFeatured', !watchedIsFeatured)}
                className={`switch-toggle ${watchedIsFeatured ? 'is-on' : ''}`}
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </div>
        </div>

        {/* Section 02: Colors & Configuration Tiers */}
        <div className="cat-section-card">
          <div className="cat-section-head">
            <div className="cat-section-title-group">
              <span className="cat-step-num">02</span>
              <div>
                <h2>Color Finishes &amp; Configuration Tiers *</h2>
                <p className="cat-section-sub">
                  Create, edit, and drag colors to reorder • Add and edit configuration tiers
                </p>
              </div>
            </div>
          </div>

          <div className="prod-options-grid">
            {/* Colors Panel */}
            <div className="prod-option-panel">
              <div className="prod-option-panel-head">
                <div>
                  <h3>
                    <Palette size={14} color="#ff5722" />
                    Color Variants
                  </h3>
                  <p>Select a shade, name it, edit anytime, or drag to reorder</p>
                </div>
                <span className={`prod-count-pill ${colorOptions.length > 0 ? 'is-active' : ''}`}>
                  {colorOptions.length} selected
                </span>
              </div>

              <div className="prod-custom-add-row">
                <label className="prod-color-preview-pill" title="Pick color">
                  <span
                    className="prod-color-preview-fill"
                    style={{ backgroundColor: customColorHex }}
                  />
                  <input
                    type="color"
                    value={customColorHex}
                    onChange={(e) => {
                      setCustomColorHex(e.target.value);
                      setHexManuallyPicked(true);
                    }}
                    className="prod-hidden-color-input"
                    aria-label="Color swatch"
                  />
                </label>
                <input
                  type="text"
                  value={customColorName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setCustomColorName(nextName);
                    if (!hexManuallyPicked && nextName.trim()) {
                      setCustomColorHex(getSwatchColor(nextName));
                    }
                  }}
                  placeholder="Enter color name (e.g. Obsidian Black)"
                  className="prod-custom-input"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addColorOption(customColorName, customColorHex);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => addColorOption(customColorName, customColorHex)}
                  className="prod-btn-inline-add"
                >
                  <Plus size={13} /> Add Color
                </button>
              </div>

              {colorOptions.length > 0 ? (
                <div className="prod-created-list-wrap">
                  <div className="prod-created-list-head">
                    <span className="prod-mini-label">Created Colors</span>
                    {colorOptions.length > 1 && (
                      <span className="prod-reorder-hint">Drag chips to reorder</span>
                    )}
                  </div>
                  <div className="prod-selected-chips">
                    {colorOptions.map((col, idx) => {
                      const isEditing = editingColorId === col.id;

                      if (isEditing) {
                        return (
                          <div key={col.id} className="prod-inline-edit-chip">
                            <label
                              className="prod-inline-edit-swatch"
                              style={{ backgroundColor: editingColorHex }}
                              title="Change swatch color"
                            >
                              <input
                                type="color"
                                value={editingColorHex}
                                onChange={(e) => setEditingColorHex(e.target.value)}
                                className="prod-hidden-color-input"
                                aria-label="Edit color swatch"
                              />
                            </label>
                            <input
                              type="text"
                              value={editingColorName}
                              onChange={(e) => setEditingColorName(e.target.value)}
                              className="prod-inline-edit-input"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEditColor(col);
                                } else if (e.key === 'Escape') {
                                  cancelEditColor();
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => saveEditColor(col)}
                              className="prod-chip-action-btn save"
                              aria-label="Save color changes"
                              title="Save"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditColor}
                              className="prod-chip-action-btn"
                              aria-label="Cancel color edit"
                              title="Cancel"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={col.id}
                          draggable={colorOptions.length > 1}
                          tabIndex={0}
                          onDragStart={(e) => handleColorDragStart(e, col.id)}
                          onDragEnter={(e) => handleColorDragEnter(e, col.id)}
                          onDragOver={(e) => handleColorDragOver(e, col.id)}
                          onDragLeave={(e) => handleColorDragLeave(e, col.id)}
                          onDrop={(e) => handleColorDrop(e, col.id)}
                          onDragEnd={handleColorDragEnd}
                          onKeyDown={(e) => handleColorKeyDown(e, col.id)}
                          className={`prod-selected-chip ${
                            colorOptions.length > 1 ? 'is-draggable' : ''
                          } ${draggedColorId === col.id ? 'is-dragging' : ''} ${
                            dragOverColorId === col.id &&
                            draggedColorId !== null &&
                            draggedColorId !== col.id
                              ? 'is-drag-over'
                              : ''
                          }`}
                          title={
                            colorOptions.length > 1
                              ? `Position #${idx + 1} • Drag or use arrow keys to reorder`
                              : col.name
                          }
                        >
                          {colorOptions.length > 1 && (
                            <span className="prod-chip-grip" aria-hidden="true">
                              <GripVertical size={12} />
                            </span>
                          )}
                          <span
                            className="prod-swatch-dot"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span>{col.name}</span>
                          <button
                            type="button"
                            onClick={() => startEditColor(col)}
                            className="prod-chip-action-btn"
                            aria-label={`Edit color ${col.name}`}
                            title="Edit color"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeColorOption(col.name)}
                            className="prod-chip-action-btn danger"
                            aria-label={`Remove color ${col.name}`}
                            title="Remove color"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="prod-empty-hint">
                  No color variants added — add at least 1 color finish.
                </div>
              )}
            </div>

            {/* Configuration Tiers Panel */}
            <div className="prod-option-panel">
              <div className="prod-option-panel-head">
                <div>
                  <h3>
                    <Layers size={14} color="#ff5722" />
                    Configuration Tiers
                  </h3>
                  <p>Enter a tier name, edit anytime, or add multiple options</p>
                </div>
                <span className={`prod-count-pill ${sortedTierOptions.length > 0 ? 'is-active' : ''}`}>
                  {sortedTierOptions.length} selected
                </span>
              </div>

              <div className="prod-custom-add-row">
                <input
                  type="text"
                  value={customTierName}
                  onChange={(e) => setCustomTierName(e.target.value)}
                  placeholder="Enter tier name (e.g. Standard, Pro)"
                  className="prod-custom-input"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTierOption(customTierName);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => addTierOption(customTierName)}
                  className="prod-btn-inline-add"
                >
                  <Plus size={13} /> Add Tier
                </button>
              </div>

              {sortedTierOptions.length > 0 ? (
                <div className="prod-created-list-wrap">
                  <span className="prod-mini-label">Created Tiers</span>
                  <div className="prod-selected-chips">
                    {sortedTierOptions.map((tier) => {
                      const isEditing = editingTierId === tier.id;

                      if (isEditing) {
                        return (
                          <div key={tier.id} className="prod-inline-edit-chip">
                            <input
                              type="text"
                              value={editingTierName}
                              onChange={(e) => setEditingTierName(e.target.value)}
                              className="prod-inline-edit-input"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEditTier(tier);
                                } else if (e.key === 'Escape') {
                                  cancelEditTier();
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => saveEditTier(tier)}
                              className="prod-chip-action-btn save"
                              aria-label="Save tier changes"
                              title="Save"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditTier}
                              className="prod-chip-action-btn"
                              aria-label="Cancel tier edit"
                              title="Cancel"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <span key={tier.id} className="prod-selected-chip">
                          {tier.name}
                          <button
                            type="button"
                            onClick={() => startEditTier(tier)}
                            className="prod-chip-action-btn"
                            aria-label={`Edit tier ${tier.name}`}
                            title="Edit tier"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTierOption(tier.name)}
                            className="prod-chip-action-btn danger"
                            aria-label={`Remove tier ${tier.name}`}
                            title="Remove tier"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="prod-empty-hint">
                  No tiers added — add at least 1 configuration tier.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Section 03: Product Images (Selected by Color) */}
        <div className="cat-section-card">
          <div className="cat-section-head">
            <div className="cat-section-title-group">
              <span className="cat-step-num">03</span>
              <div>
                <h2>
                  {colorOptions.length > 0
                    ? 'Product Images by Color (Min 3 Total)'
                    : 'Product Media & Gallery (Min 3 Required)'}
                </h2>
                <p className="cat-section-sub">
                  {colorOptions.length > 0
                    ? 'Click a color tab to upload & crop photos for that color • Drag cards to reorder'
                    : 'Each photo is cropped before upload • Drag cards to reorder (first image is cover)'}
                </p>
              </div>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: gallery.length >= 3 ? '#059669' : '#dc2626',
              }}
            >
              {gallery.length} of 24 total uploaded (min 3)
            </span>
          </div>

          {colorOptions.length > 0 && (
            <div className="prod-color-tabs-bar" role="tablist" aria-label="Select color for images">
              {colorOptions.map((col) => {
                const isActive = activeColorTab.toLowerCase() === col.name.toLowerCase();
                const count = gallery.filter(
                  (g) => g.color.toLowerCase() === col.name.toLowerCase()
                ).length;
                return (
                  <button
                    key={col.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedImageColor(col.name)}
                    className={`prod-color-tab ${isActive ? 'is-active' : ''}`}
                  >
                    <span className="prod-swatch-dot" style={{ backgroundColor: col.hex }} />
                    <span>{col.name}</span>
                    <span className={`prod-color-tab-count ${count === 0 ? 'is-empty' : ''}`}>
                      {count} {count === 1 ? 'photo' : 'photos'}
                    </span>
                  </button>
                );
              })}

              {sharedGalleryCount > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeColorTab === '__general__'}
                  onClick={() => setSelectedImageColor('__general__')}
                  className={`prod-color-tab ${activeColorTab === '__general__' ? 'is-active' : ''}`}
                >
                  <span>Shared / Unassigned</span>
                  <span className="prod-color-tab-count">{sharedGalleryCount}</span>
                </button>
              )}
            </div>
          )}

          <div className="gallery-grid">
            {visibleGallery.map((item, idx) => {
              const isPrimaryColor =
                colorOptions.length === 0 ||
                item.color.toLowerCase() === colorOptions[0].name.toLowerCase();
              const isCover = isPrimaryColor && idx === 0;
              return (
                <div
                  key={item.id}
                  draggable
                  tabIndex={0}
                  aria-label={`Product image ${idx + 1}${isCover ? ' (Cover)' : ''}. Drag or use arrow keys to reorder.`}
                  onDragStart={(e) => handleGalleryDragStart(e, item.id)}
                  onDragEnter={(e) => handleGalleryDragEnter(e, item.id)}
                  onDragOver={(e) => handleGalleryDragOver(e, item.id)}
                  onDragLeave={(e) => handleGalleryDragLeave(e, item.id)}
                  onDrop={(e) => handleGalleryDrop(e, item.id)}
                  onDragEnd={handleGalleryDragEnd}
                  onKeyDown={(e) => handleGalleryKeyDown(e, item.id)}
                  className={`gallery-slot-card ${isCover ? 'is-cover' : ''} ${
                    draggedSlotId === item.id ? 'is-dragging' : ''
                  } ${
                    dragOverSlotId === item.id &&
                    draggedSlotId !== null &&
                    draggedSlotId !== item.id
                      ? 'is-drag-over'
                      : ''
                  }`}
                  title="Drag to reorder"
                >
                  {isCover ? (
                    <span className="gallery-cover-tag">#1 COVER</span>
                  ) : (
                    <span className="gallery-order-tag">#{idx + 1}</span>
                  )}
                  <span className="gallery-drag-handle" aria-hidden="true">
                    <GripVertical size={13} />
                  </span>
                  <img
                    src={item.url}
                    alt={`${item.color || 'Product'} ${idx + 1}`}
                    className="gallery-slot-img"
                    draggable={false}
                  />
                  <div className="gallery-slot-actions">
                    {item.sourceFile && (
                      <button
                        type="button"
                        onClick={() => handleRecropSlot(item.id)}
                        className="gallery-slot-btn"
                      >
                        <Crop size={12} /> Crop
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(item.id)}
                      className="gallery-slot-btn danger"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>
                  {activeColorTab === '__general__' && colorOptions.length > 0 && (
                    <div className="gallery-assign-row">
                      <button
                        type="button"
                        onClick={() =>
                          handleAssignSharedImageToColor(item.id, colorOptions[0].name)
                        }
                        className="gallery-assign-btn"
                      >
                        Move to {colorOptions[0].name}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {gallery.length < 24 && activeColorTab !== '__general__' && (
              <>
                <button
                  type="button"
                  className="gallery-add-tile"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={22} color="#ff5722" />
                  <strong>
                    {colorOptions.length > 0
                      ? `Add Photos for ${activeColorTab}`
                      : 'Add & Crop Images'}
                  </strong>
                  <span>Select 1 or more photos (PNG, JPG, WebP)</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFilesSelected}
                  style={{ display: 'none' }}
                />
              </>
            )}
          </div>
        </div>

        {/* Section 04: Stock & Pricing */}
        <div className="cat-section-card">
          <div className="cat-section-head">
            <div className="cat-section-title-group">
              <span className="cat-step-num">04</span>
              <div>
                <h2>Inventory &amp; Pricing</h2>
                <p className="cat-section-sub">
                  {hasVariantOptions
                    ? 'Set pricing, stock, max quantity per order, and SKU for your selected options'
                    : 'Set Default Stock Quantity, Max Order Limit, and product pricing'}
                </p>
              </div>
            </div>
            <span className="cat-field-hint">Currency: INR (₹)</span>
          </div>

          {!hasVariantOptions ? (
            <>
              <div className="cat-two-col">
                <div className="cat-field">
                  <label htmlFor="prod-stock">Default Stock Quantity *</label>
                  <input
                    id="prod-stock"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g. 10"
                    className={`cat-input ${errors.stock ? 'has-error' : ''}`}
                    {...register('stock', {
                      validate: (value) => {
                        const clean = String(value ?? '').trim();
                        if (!clean) return 'Stock quantity is required';
                        if (!WHOLE_NUMBER_REGEX.test(clean)) {
                          return 'Stock must be a non-negative whole number (no special characters)';
                        }
                        return true;
                      },
                    })}
                  />
                  {errors.stock && <p className="field-error-text">{errors.stock.message}</p>}
                </div>

                <div className="cat-field">
                  <label htmlFor="prod-max-qty">Max Qty Per Order</label>
                  <input
                    id="prod-max-qty"
                    type="text"
                    inputMode="numeric"
                    placeholder="1 to 20"
                    className={`cat-input ${errors.maxOrderQuantity ? 'has-error' : ''}`}
                    {...register('maxOrderQuantity', {
                      validate: (value) => {
                        const clean = String(value ?? '').trim();
                        if (!clean) return true;
                        if (!WHOLE_NUMBER_REGEX.test(clean)) {
                          return 'Max qty must be a whole number between 1 and 20';
                        }
                        const num = Number(clean);
                        if (num < 1 || num > 20) {
                          return 'Max qty per order must be between 1 and 20';
                        }
                        return true;
                      },
                    })}
                  />
                  {errors.maxOrderQuantity && (
                    <p className="field-error-text">{errors.maxOrderQuantity.message}</p>
                  )}
                </div>
              </div>

              <div className="cat-two-col">
                <div className="cat-field">
                  <label htmlFor="prod-mrp">Base MRP / Original Price (₹) *</label>
                  <input
                    id="prod-mrp"
                    type="text"
                    inputMode="decimal"
                    placeholder="Enter MRP"
                    className={`cat-input ${errors.regularPrice ? 'has-error' : ''}`}
                    {...register('regularPrice', {
                      validate: (value) => {
                        const clean = String(value ?? '').trim();
                        if (!clean) return 'Regular price (MRP) is required';
                        if (!POSITIVE_PRICE_REGEX.test(clean) || Number(clean) <= 0) {
                          return 'MRP must be a valid number greater than 0';
                        }
                        return true;
                      },
                      onChange: () => {
                        if (String(getValues('salePrice') ?? '').trim()) {
                          trigger('salePrice');
                        }
                      },
                    })}
                  />
                  {errors.regularPrice && (
                    <p className="field-error-text">{errors.regularPrice.message}</p>
                  )}
                </div>

                <div className="cat-field">
                  <label htmlFor="prod-sale">Base Sale / Offer Price (₹) *</label>
                  <input
                    id="prod-sale"
                    type="text"
                    inputMode="decimal"
                    placeholder="Enter sale price"
                    className={`cat-input ${errors.salePrice ? 'has-error' : ''}`}
                    {...register('salePrice', {
                      validate: (value) => {
                        const clean = String(value ?? '').trim();
                        if (!clean) return 'Selling price is required';
                        if (!POSITIVE_PRICE_REGEX.test(clean) || Number(clean) <= 0) {
                          return 'Selling price must be greater than 0';
                        }
                        const mrpClean = String(getValues('regularPrice') ?? '').trim();
                        if (POSITIVE_PRICE_REGEX.test(mrpClean) && Number(mrpClean) > 0) {
                          if (Number(clean) > Number(mrpClean)) {
                            return 'Selling price cannot be greater than MRP';
                          }
                        }
                        return true;
                      },
                    })}
                  />
                  {errors.salePrice && (
                    <p className="field-error-text">{errors.salePrice.message}</p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="prod-variant-pricing-wrap">
              <div className="prod-variant-pricing-head">
                <div>
                  <h3>
                    Prices for Selected Options ({variantCombinations.length})
                  </h3>
                  <p>
                    Set MRP, offer price, stock, max quantity, and SKU for each option
                  </p>
                </div>
              </div>

              {sortedTierOptions.length > 0 && (
                <div className="prod-tier-quick-grid">
                  {sortedTierOptions.map((tier) => {
                    const summary = tierQuickSummary[tier.name.toLowerCase()] || {};
                    const getQuickFieldProps = (field, defaultPlaceholder) => {
                      const info = summary[field] || { value: '', isMixed: false };
                      return {
                        value: info.value,
                        placeholder: info.isMixed ? 'Mixed values' : defaultPlaceholder,
                      };
                    };
                    return (
                      <div key={tier.id} className="prod-tier-quick-card">
                        <div className="prod-tier-quick-top">
                          <strong>Bulk-Fill {tier.name} Variants</strong>
                          <span className="prod-tier-quick-hint">
                            Applies to all {tier.name} rows
                          </span>
                        </div>
                        <div className="prod-tier-quick-inputs">
                          <label className="prod-mini-field">
                            <span>MRP (₹)</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              {...getQuickFieldProps('regularPrice', 'Set MRP for all')}
                              onChange={(e) =>
                                handleTierQuickPriceChange(
                                  tier.name,
                                  'regularPrice',
                                  e.target.value
                                )
                              }
                            />
                          </label>
                          <label className="prod-mini-field">
                            <span>Offer Price (₹)</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              {...getQuickFieldProps('salePrice', 'Set offer price')}
                              onChange={(e) =>
                                handleTierQuickPriceChange(
                                  tier.name,
                                  'salePrice',
                                  e.target.value
                                )
                              }
                            />
                          </label>
                          <label className="prod-mini-field">
                            <span>Stock Qty</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              {...getQuickFieldProps('stock', 'Set stock qty')}
                              onChange={(e) =>
                                handleTierQuickPriceChange(
                                  tier.name,
                                  'stock',
                                  e.target.value
                                )
                              }
                            />
                          </label>
                          <label className="prod-mini-field">
                            <span>Max Qty Per Order</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              {...getQuickFieldProps('maxOrderQuantity', 'Set max qty')}
                              onChange={(e) =>
                                handleTierQuickPriceChange(
                                  tier.name,
                                  'maxOrderQuantity',
                                  e.target.value
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="prod-variant-table-scroll">
                <table className="prod-variant-table">
                  <thead>
                    <tr>
                      {colorOptions.length > 0 && <th className="prod-col-color">Color</th>}
                      {sortedTierOptions.length > 0 && <th className="prod-col-tier">Tier</th>}
                      <th className="prod-col-price">MRP (₹) *</th>
                      <th className="prod-col-price">Offer Price (₹) *</th>
                      <th className="prod-col-qty">Stock *</th>
                      <th className="prod-col-qty">Max Qty</th>
                      <th className="prod-col-sku">SKU</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantCombinations.map((row) => {
                      const rowErrors = variantCellErrors[row.key] || {};
                      return (
                        <tr key={row.key}>
                          {colorOptions.length > 0 && (
                            <td>
                              <div className="prod-variant-label-cell">
                                {row.color ? (
                                  <>
                                    <span
                                      className="prod-swatch-dot"
                                      style={{ backgroundColor: row.hex }}
                                    />
                                    <strong>{row.color}</strong>
                                  </>
                                ) : (
                                  <span className="prod-variant-empty">—</span>
                                )}
                              </div>
                            </td>
                          )}
                          {sortedTierOptions.length > 0 && (
                            <td>
                              {row.tier ? (
                                <span className="prod-tier-pill">{row.tier}</span>
                              ) : (
                                <span className="prod-variant-empty">—</span>
                              )}
                            </td>
                          )}
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Enter MRP"
                              value={row.regularPrice}
                              title={rowErrors.regularPrice || ''}
                              onChange={(e) =>
                                handleUpdateVariantCell(row.key, 'regularPrice', e.target.value)
                              }
                              className={`prod-table-input${rowErrors.regularPrice ? ' has-error' : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Enter price"
                              value={row.salePrice}
                              title={rowErrors.salePrice || ''}
                              onChange={(e) =>
                                handleUpdateVariantCell(row.key, 'salePrice', e.target.value)
                              }
                              className={`prod-table-input${rowErrors.salePrice ? ' has-error' : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="10"
                              value={row.stock}
                              title={rowErrors.stock || ''}
                              onChange={(e) =>
                                handleUpdateVariantCell(row.key, 'stock', e.target.value)
                              }
                              className={`prod-table-input prod-table-input--compact${rowErrors.stock ? ' has-error' : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="5"
                              value={row.maxOrderQuantity}
                              title={rowErrors.maxOrderQuantity || ''}
                              onChange={(e) =>
                                handleUpdateVariantCell(
                                  row.key,
                                  'maxOrderQuantity',
                                  e.target.value
                                )
                              }
                              className={`prod-table-input prod-table-input--compact${rowErrors.maxOrderQuantity ? ' has-error' : ''}`}
                            />
                          </td>
                          <td>
                            <div className="prod-sku-cell-wrap">
                              <input
                                type="text"
                                placeholder="Variant SKU"
                                value={row.sku}
                                title={rowErrors.sku || ''}
                                onChange={(e) =>
                                  handleUpdateVariantCell(
                                    row.key,
                                    'sku',
                                    e.target.value.toUpperCase()
                                  )
                                }
                                className={`prod-table-input${rowErrors.sku ? ' has-error' : ''}`}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Section 05: Description */}
        <div className="cat-section-card">
          <div className="cat-section-head">
            <div className="cat-section-title-group">
              <span className="cat-step-num">05</span>
              <div>
                <h2>Product Description</h2>
                <p className="cat-section-sub">
                  {sortedTierOptions.length > 0
                    ? 'Click a configuration tier tab to write its description (not tied to color)'
                    : 'Detailed product specifications shown on the store page'}
                </p>
              </div>
            </div>
            {sortedTierOptions.length > 0 && (
              <span className="cat-field-hint">
                {sortedTierOptions.length} tier{sortedTierOptions.length === 1 ? '' : 's'}
              </span>
            )}
          </div>

          {sortedTierOptions.length > 0 ? (
            <>
              <div
                className="prod-color-tabs-bar"
                role="tablist"
                aria-label="Select configuration tier for description"
              >
                {sortedTierOptions.map((tier) => {
                  const isActive = activeDescTier.toLowerCase() === tier.name.toLowerCase();
                  const hasDesc = Boolean(
                    String(tierDescriptions[tier.name.toLowerCase()] || '').trim()
                  );
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedDescTier(tier.name)}
                      className={`prod-color-tab ${isActive ? 'is-active' : ''}`}
                    >
                      <span>{tier.name}</span>
                      <span className={`prod-color-tab-count ${hasDesc ? '' : 'is-empty'}`}>
                        {hasDesc ? 'Added' : 'Empty'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="cat-field">
                <label htmlFor="prod-desc-tier">{activeDescTier} Description *</label>
                <textarea
                  id="prod-desc-tier"
                  rows={4}
                  value={tierDescriptions[activeDescTier.toLowerCase()] || ''}
                  onChange={(e) => handleTierDescriptionChange(activeDescTier, e.target.value)}
                  placeholder={`Describe ${activeDescTier} capabilities, sensors, battery life, and warranty...`}
                  className="cat-textarea"
                />
              </div>
            </>
          ) : (
            <div className="cat-field">
              <label htmlFor="prod-desc">Full Description *</label>
              <textarea
                id="prod-desc"
                rows={4}
                placeholder="Describe capabilities, sensors, battery life, and warranty..."
                className={`cat-textarea ${errors.description ? 'has-error' : ''}`}
                {...register('description', { required: 'Product description is required' })}
              />
              {errors.description && (
                <p className="field-error-text">{errors.description.message}</p>
              )}
            </div>
          )}
        </div>

        <div className="cat-form-footer">
          <span style={{ fontSize: '11px', color: '#6b7280' }}>
            {gallery.length} image{gallery.length === 1 ? '' : 's'} uploaded (min 3)
            {colorOptions.length > 0 ? ` • ${colorOptions.length} colors` : ''}
            {sortedTierOptions.length > 0 ? ` • ${sortedTierOptions.length} tiers` : ''}
          </span>
          <div className="cat-form-footer-actions">
            <Link to="/admin/products" className="btn-secondary-outline">
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} className="btn-add-category">
              {isSubmitting ? (
                <OrbitLoader inline size="xs" tone="light" label="Saving..." />
              ) : (
                <>
                  <Check size={15} />
                  {isEdit ? 'Update Product' : 'Publish Product'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <ImageCropperModal
        file={cropQueue[0]?.file || null}
        cropKey={cropQueue[0]?.id || ''}
        queueCount={cropQueue.length}
        onCancel={handleCancelCrop}
        onCropped={handleCroppedResult}
      />
    </>
  );
}
