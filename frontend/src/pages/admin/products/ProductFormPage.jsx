// Admin ProductFormPage: 5-step form orchestrator for creating and editing products

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { ArrowLeft, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import ImageCropperModal from '@/components/admin/modals/ImageCropperModal';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import { toastFirstFormError } from '@/utils/formValidation';
import BasicInfoSection from './components/BasicInfoSection';
import ColorAndTierOptionsSection from './components/ColorAndTierOptionsSection';
import ProductGallerySection from './components/ProductGallerySection';
import InventoryPricingSection from './components/InventoryPricingSection';
import ProductDescriptionSection from './components/ProductDescriptionSection';
import {
  POSITIVE_PRICE_REGEX,
  WHOLE_NUMBER_REGEX,
  buildProductFormDataPayload,
  buildVariantCombinations,
  getTierSortWeight,
  hasNoSpecialChars,
  hydrateProductFormData,
  validateVariantsMatrix,
} from './components/productFormHelpers';
import useProductFormOptions from './components/useProductFormOptions';
import useUnsavedChangesGuard from '@/hooks/useUnsavedChangesGuard';
import '@/styles/adminForm.css';
import '@/styles/pages/admin/products/ProductFormPage.css';

export default function ProductFormPage() {
  // --- Route & Form State ---
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath =
    location.state?.from === '/admin/inventory' ? '/admin/inventory' : '/admin/products';
  const backLabel =
    returnPath === '/admin/inventory' ? 'Back to Inventory' : 'Back to Products';

  const [categories, setCategories] = useState([]);
  const [loadingData, setLoadingData] = useState(isEdit);

  // Step 02: Color Finishes & Configuration Tiers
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

  // Step 03: Gallery & Cropping
  const [gallery, setGallery] = useState([]);
  const [selectedImageColor, setSelectedImageColor] = useState('');
  const [cropQueue, setCropQueue] = useState([]);
  const [recropSlotId, setRecropSlotId] = useState(null);
  const [draggedSlotId, setDraggedSlotId] = useState(null);
  const [dragOverSlotId, setDragOverSlotId] = useState(null);

  // Step 04 & 05: Variant Matrix & Tier Descriptions
  const [variantMatrix, setVariantMatrix] = useState({});
  const [variantCellErrors, setVariantCellErrors] = useState({});
  const [tierQuickPricing, setTierQuickPricing] = useState({});
  const [tierDescriptions, setTierDescriptions] = useState({});
  const [selectedDescTier, setSelectedDescTier] = useState('');

  const fileInputRef = useRef(null);
  const seqRef = useRef(0);
  const draggedSlotIdRef = useRef(null);
  const galleryRef = useRef([]);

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
    formState: { errors, isSubmitting, isDirty },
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

  const watchedName = useWatch({ control, name: 'name', defaultValue: '' }) || '';
  const watchedSku = useWatch({ control, name: 'sku', defaultValue: '' }) || '';

  useAdminBreadcrumb(
    isEdit ? watchedName || 'Edit Product' : 'New Product',
    returnPath === '/admin/inventory'
      ? { name: 'Inventory', path: '/admin/inventory' }
      : null
  );
  const watchedRawStock = useWatch({ control, name: 'stock', defaultValue: '10' }) ?? '10';
  const watchedRawMaxQty =
    useWatch({ control, name: 'maxOrderQuantity', defaultValue: '5' }) ?? '5';
  const watchedIsListed = useWatch({ control, name: 'isListed', defaultValue: true });
  const watchedIsFeatured = useWatch({ control, name: 'isFeatured', defaultValue: false });

  // Warn before abandoning unsaved product edits (route change / tab close).
  // In create mode, gallery/color/tier selections count as unsaved work too.
  const isFormDirty =
    isDirty ||
    (!isEdit &&
      (gallery.length > 0 || colorOptions.length > 0 || tierOptions.length > 0));
  useUnsavedChangesGuard(isFormDirty);

  // --- Load Initial Data ---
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
        const hydrated = hydrateProductFormData(data.product);
        reset(hydrated.formDefaults);
        setColorOptions(hydrated.colors);
        setTierOptions(hydrated.tiers);
        setDefaultTierName(hydrated.defaultTier);
        setVariantMatrix(hydrated.variantMatrix);
        setTierDescriptions(hydrated.tierDescriptions);
        setGallery(hydrated.gallery);
        if (hydrated.initialImageColor) {
          setSelectedImageColor(hydrated.initialImageColor);
        }
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load product');
        navigate('/admin/products');
      })
      .finally(() => setLoadingData(false));
  }, [id, isEdit, reset, navigate]);

  // --- Derived State ---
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
    if (selectedImageColor === '__general__' && gallery.some((item) => !item.color)) {
      return '__general__';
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

  const variantCombinations = useMemo(
    () =>
      buildVariantCombinations({
        colorOptions,
        sortedTierOptions,
        variantMatrix,
        tierQuickPricing,
        watchedSku,
        watchedRawStock,
        watchedRawMaxQty,
      }),
    [
      colorOptions,
      sortedTierOptions,
      variantMatrix,
      tierQuickPricing,
      watchedSku,
      watchedRawStock,
      watchedRawMaxQty,
    ]
  );

  const hasVariantOptions = variantCombinations.length > 0;

  const tierQuickSummary = useMemo(() => {
    const fields = ['regularPrice', 'salePrice', 'stock', 'maxOrderQuantity'];
    const summary = {};
    sortedTierOptions.forEach((tier) => {
      const tierKey = tier.name.toLowerCase();
      const rows = variantCombinations.filter((row) => row.tier.toLowerCase() === tierKey);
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

  const nextSeq = () => {
    seqRef.current += 1;
    return seqRef.current;
  };

  // --- Color & Tier Option Handlers (see components/useProductFormOptions) ---
  const {
    addColorOption,
    startEditColor,
    cancelEditColor,
    saveEditColor,
    removeColorOption,
    handleColorDragStart,
    handleColorDragEnter,
    handleColorDragOver,
    handleColorDragLeave,
    handleColorDrop,
    handleColorDragEnd,
    handleColorKeyDown,
    addTierOption,
    startEditTier,
    cancelEditTier,
    saveEditTier,
    removeTierOption,
  } = useProductFormOptions({
    colorOptions,
    setColorOptions,
    customColorName,
    setCustomColorName,
    hexManuallyPicked,
    setHexManuallyPicked,
    editingColorId,
    setEditingColorId,
    editingColorName,
    setEditingColorName,
    editingColorHex,
    setEditingColorHex,
    draggedColorIdRef,
    setDraggedColorId,
    dragOverColorId,
    setDragOverColorId,
    selectedImageColor,
    setSelectedImageColor,
    setGallery,
    setVariantMatrix,
    nextSeq,
    tierOptions,
    setTierOptions,
    setCustomTierName,
    defaultTierName,
    setDefaultTierName,
    selectedDescTier,
    setSelectedDescTier,
    editingTierId,
    setEditingTierId,
    editingTierName,
    setEditingTierName,
    setTierQuickPricing,
    setTierDescriptions,
  });

  // --- Gallery & Cropper Handlers ---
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
      return toast.error('Maximum 24 total product images allowed');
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
          if (item.url?.startsWith('blob:')) URL.revokeObjectURL(item.url);
          return { ...item, url: previewUrl, file: croppedFile, sourceFile: originalFile };
        })
      );
      setRecropSlotId(null);
      setCropQueue([]);
      return;
    }

    setGallery((prev) => [
      ...prev,
      {
        id: `new-${nextSeq()}`,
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
      return toast('Upload a replacement image to crop existing server images');
    }
    setRecropSlotId(slotId);
    setCropQueue([
      { id: `recrop-${slotId}-${nextSeq()}`, file: target.sourceFile, color: target.color },
    ]);
  };

  const handleRemoveSlot = (slotId) => {
    setGallery((prev) => {
      const removed = prev.find((item) => item.id === slotId);
      if (removed?.url?.startsWith('blob:')) URL.revokeObjectURL(removed.url);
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
    if (event.target.closest('button')) return event.preventDefault();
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
    const fromSlotId = event.dataTransfer.getData('text/plain') || draggedSlotIdRef.current;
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

  // --- Variant Matrix Handlers ---
  const clearVariantCellError = (key, field) => {
    setVariantCellErrors((prev) => {
      if (!prev[key]?.[field]) return prev;
      const nextRow = { ...prev[key] };
      delete nextRow[field];
      const next = { ...prev };
      if (Object.keys(nextRow).length === 0) delete next[key];
      else next[key] = nextRow;
      return next;
    });
  };

  const handleUpdateVariantCell = (key, field, value) => {
    clearVariantCellError(key, field);
    if (field === 'regularPrice') clearVariantCellError(key, 'salePrice');
    setVariantMatrix((prev) => {
      const current = prev[key] || { regularPrice: '', salePrice: '', sku: '', skuManual: false };
      if (field === 'sku') {
        return {
          ...prev,
          [key]: { ...current, sku: value, skuManual: String(value).trim().length > 0 },
        };
      }
      return { ...prev, [key]: { ...current, [field]: value } };
    });
  };

  const handleTierQuickPriceChange = (tierName, field, value) => {
    const tierKey = tierName.toLowerCase();
    setTierQuickPricing((prev) => ({
      ...prev,
      [tierKey]: { ...(prev[tierKey] || {}), [field]: value },
    }));
    setVariantMatrix((prev) => {
      const next = { ...prev };
      variantCombinations.forEach((row) => {
        if (row.tier.toLowerCase() !== tierKey) return;
        clearVariantCellError(row.key, field);
        if (field === 'regularPrice') clearVariantCellError(row.key, 'salePrice');
        const current = next[row.key] || {
          regularPrice: row.regularPrice ?? '',
          salePrice: row.salePrice ?? '',
          stock: row.stock ?? String(watchedRawStock),
          maxOrderQuantity: row.maxOrderQuantity ?? String(watchedRawMaxQty),
          sku: '',
          skuManual: false,
        };
        next[row.key] = { ...current, [field]: value };
      });
      return next;
    });
  };

  const handleTierDescriptionChange = (tierName, value) => {
    setTierDescriptions((prev) => ({ ...prev, [tierName.toLowerCase()]: value }));
  };

  // --- Form Submit ---
  const onSubmit = async (values) => {
    if (colorOptions.length === 0) return toast.error('Please add at least 1 color variant');
    if (sortedTierOptions.length === 0) return toast.error('Please add at least 1 configuration tier');

    for (const col of colorOptions) {
      if (!hasNoSpecialChars(col.name)) {
        return toast.error(`Color "${col.name}" cannot contain special characters`);
      }
    }
    for (const tier of sortedTierOptions) {
      if (!hasNoSpecialChars(tier.name)) {
        return toast.error(`Tier "${tier.name}" cannot contain special characters`);
      }
    }
    if (gallery.length < 3) {
      return toast.error('Please upload and crop at least 3 total product images');
    }

    let baseRegularPrice;
    let baseSalePrice;
    let baseStockNum;
    let baseMaxQtyNum;
    let variantsPayload = [];

    if (hasVariantOptions) {
      const matrixValidation = validateVariantsMatrix({
        variantCombinations,
        resolvedDefaultTier,
      });
      setVariantCellErrors(matrixValidation.nextVariantErrors);
      if (matrixValidation.firstVariantErrorMsg) {
        return toast.error(matrixValidation.firstVariantErrorMsg);
      }
      variantsPayload = matrixValidation.variantsPayload;
      const defaultVariant = variantsPayload.find((v) => v.isFeatured) || variantsPayload[0];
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
        return toast.error('Default stock quantity must be 0 or a positive whole number');
      }
      if (!Number.isInteger(baseMaxQtyNum) || baseMaxQtyNum < 1 || baseMaxQtyNum > 20) {
        return toast.error('Max Qty Per Order must be a whole number between 1 and 20');
      }
      if (!Number.isFinite(baseRegularPrice) || baseRegularPrice <= 0) {
        return toast.error('Base MRP / Original Price must be greater than â‚¹0');
      }
      if (!Number.isFinite(baseSalePrice) || baseSalePrice <= 0) {
        return toast.error('Base Sale / Offer Price must be greater than â‚¹0');
      }
      if (baseSalePrice > baseRegularPrice) {
        return toast.error('Selling price cannot be greater than MRP');
      }
    }

    let baseDescription = (values.description || '').trim();
    const tierDescriptionsPayload = [];

    if (sortedTierOptions.length > 0) {
      for (const tier of sortedTierOptions) {
        const desc = String(tierDescriptions[tier.name.toLowerCase()] || '').trim();
        if (!desc) {
          setSelectedDescTier(tier.name);
          return toast.error(`Please enter a product description for ${tier.name} tier`);
        }
        tierDescriptionsPayload.push({ tier: tier.name, description: desc });
      }
      baseDescription =
        (resolvedDefaultTier &&
          tierDescriptions[resolvedDefaultTier.toLowerCase()]?.trim()) ||
        tierDescriptionsPayload[0]?.description ||
        baseDescription;
    } else if (!baseDescription) {
      return toast.error('Product description is required');
    }

    try {
      const formData = buildProductFormDataPayload({
        values,
        baseRegularPrice,
        baseSalePrice,
        baseStockNum,
        baseMaxQtyNum,
        baseDescription,
        tierDescriptionsPayload,
        variantsPayload,
        colorOptions,
        gallery,
      });

      const endpoint = isEdit ? `/admin/products/${id}` : '/admin/products';
      const method = isEdit ? 'put' : 'post';
      const { data } = await axiosInstance[method](endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(data.message);
      navigate(returnPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    }
  };

  if (loadingData) {
    return <TimelessLoader section label="Loading product..." />;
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
              5 simple steps: Info â†’ Colors &amp; Tiers â†’ Photos by Color â†’ Inventory &amp; Prices â†’ Description
            </p>
          </div>

          <Link to={returnPath} className="btn-back-users">
            <ArrowLeft size={14} /> {backLabel}
          </Link>
        </div>

        <BasicInfoSection
          register={register}
          control={control}
          errors={errors}
          categories={categories}
          watchedIsListed={watchedIsListed}
          watchedIsFeatured={watchedIsFeatured}
          setValue={setValue}
        />

        <ColorAndTierOptionsSection
          colorOptions={colorOptions}
          customColorName={customColorName}
          setCustomColorName={setCustomColorName}
          customColorHex={customColorHex}
          setCustomColorHex={setCustomColorHex}
          hexManuallyPicked={hexManuallyPicked}
          setHexManuallyPicked={setHexManuallyPicked}
          editingColorId={editingColorId}
          editingColorName={editingColorName}
          setEditingColorName={setEditingColorName}
          editingColorHex={editingColorHex}
          setEditingColorHex={setEditingColorHex}
          draggedColorId={draggedColorId}
          dragOverColorId={dragOverColorId}
          addColorOption={addColorOption}
          startEditColor={startEditColor}
          cancelEditColor={cancelEditColor}
          saveEditColor={saveEditColor}
          removeColorOption={removeColorOption}
          handleColorDragStart={handleColorDragStart}
          handleColorDragEnter={handleColorDragEnter}
          handleColorDragOver={handleColorDragOver}
          handleColorDragLeave={handleColorDragLeave}
          handleColorDrop={handleColorDrop}
          handleColorDragEnd={handleColorDragEnd}
          handleColorKeyDown={handleColorKeyDown}
          sortedTierOptions={sortedTierOptions}
          customTierName={customTierName}
          setCustomTierName={setCustomTierName}
          editingTierId={editingTierId}
          editingTierName={editingTierName}
          setEditingTierName={setEditingTierName}
          addTierOption={addTierOption}
          startEditTier={startEditTier}
          cancelEditTier={cancelEditTier}
          saveEditTier={saveEditTier}
          removeTierOption={removeTierOption}
        />

        <ProductGallerySection
          colorOptions={colorOptions}
          gallery={gallery}
          activeColorTab={activeColorTab}
          setSelectedImageColor={setSelectedImageColor}
          sharedGalleryCount={sharedGalleryCount}
          visibleGallery={visibleGallery}
          draggedSlotId={draggedSlotId}
          dragOverSlotId={dragOverSlotId}
          fileInputRef={fileInputRef}
          handleFilesSelected={handleFilesSelected}
          handleRecropSlot={handleRecropSlot}
          handleRemoveSlot={handleRemoveSlot}
          handleAssignSharedImageToColor={handleAssignSharedImageToColor}
          handleGalleryDragStart={handleGalleryDragStart}
          handleGalleryDragEnter={handleGalleryDragEnter}
          handleGalleryDragOver={handleGalleryDragOver}
          handleGalleryDragLeave={handleGalleryDragLeave}
          handleGalleryDrop={handleGalleryDrop}
          handleGalleryDragEnd={handleGalleryDragEnd}
          handleGalleryKeyDown={handleGalleryKeyDown}
        />

        <InventoryPricingSection
          register={register}
          errors={errors}
          getValues={getValues}
          trigger={trigger}
          hasVariantOptions={hasVariantOptions}
          colorOptions={colorOptions}
          sortedTierOptions={sortedTierOptions}
          variantCombinations={variantCombinations}
          variantCellErrors={variantCellErrors}
          tierQuickSummary={tierQuickSummary}
          handleTierQuickPriceChange={handleTierQuickPriceChange}
          handleUpdateVariantCell={handleUpdateVariantCell}
        />

        <ProductDescriptionSection
          sortedTierOptions={sortedTierOptions}
          activeDescTier={activeDescTier}
          setSelectedDescTier={setSelectedDescTier}
          tierDescriptions={tierDescriptions}
          handleTierDescriptionChange={handleTierDescriptionChange}
          register={register}
          errors={errors}
        />

        <div className="cat-form-footer">
          <span style={{ fontSize: '11px', color: '#6b7280' }}>
            {gallery.length} image{gallery.length === 1 ? '' : 's'} uploaded (min 3)
            {colorOptions.length > 0 ? ` â€¢ ${colorOptions.length} colors` : ''}
            {sortedTierOptions.length > 0 ? ` â€¢ ${sortedTierOptions.length} tiers` : ''}
          </span>
          <div className="cat-form-footer-actions">
            <Link to={returnPath} className="btn-secondary-outline">
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} className="btn-add-category">
              {isSubmitting ? (
                <TimelessLoader inline size="xs" tone="light" label="Saving..." />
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
