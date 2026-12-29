import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { onboardingKey } from '@/features/onboarding/components/FirstWorkGuide';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { useDraftDismiss } from '@/hooks/useDraftDismiss';
import { ApiError, ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { createProductResponse, updateProductResponse } from '../api/productManagementApi';
import type { Product, ProductFormState, TeamMember } from '../types';
import {
  EMPTY_PRODUCT_FORM,
  isProductFormChanged,
  MAX_PRODUCT_IMAGE_BYTES,
  productFormPayload,
  productManagerOptions,
  productToForm,
} from '../utils/productForm';
import type { ProductManagementCopy } from '../utils/productManagementCopy';

/** Makes the first-work guide open for the person who created the product. */
function openOnboardingGuide(userId: number, productId: number) {
  try {
    localStorage.setItem(onboardingKey(userId, productId), 'open');
  } catch {
    /* non-critical; safe to ignore */
  }
}

/** Dialog that creates a product or edits an existing one. */
export function useProductEditor({
  directoryScope,
  scope,
  teamMembers,
  copy,
  canCreate,
  limitReached,
  limitMessage,
  refreshDirectory,
  retryDirectory,
  refreshBilling,
}: {
  /** User and workspace of the page; the dialog closes when it changes. */
  directoryScope: string;
  scope: ReturnType<typeof useAsyncScope>;
  teamMembers: TeamMember[];
  copy: ProductManagementCopy;
  canCreate: boolean;
  limitReached: boolean;
  limitMessage: string;
  refreshDirectory: () => Promise<void>;
  retryDirectory: () => void;
  refreshBilling: () => Promise<void>;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { user } = useAuth();
  const { addNotification } = useNotification();
  const { currentAccountId, refreshProducts } = useProduct();
  const [open, setOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [form, setForm] = React.useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const saveLock = React.useRef(false);
  // Workspace the creation dialog was opened for: the product must not end up in another one.
  const creationAccountId = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    setOpen(false);
    setError('');
  }, [directoryScope]);

  const dismiss = useDraftDismiss({
    open,
    value: form,
    busy: saving,
    onClose: () => setOpen(false),
    theme,
    scope: String(currentAccountId),
  });

  const openCreate = () => {
    creationAccountId.current = currentAccountId;
    if (limitReached) {
      addNotification(limitMessage || 'Product limit reached.', 'warning');
      return;
    }
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT_FORM);
    setOpen(true);
  };

  const openEdit = (product: Product) => {
    setError('');
    setEditingProduct(product);
    setForm(productToForm(product));
    setOpen(true);
  };

  const changeForm = (changes: Partial<ProductFormState>) => setForm(previous => ({ ...previous, ...changes }));

  const changeImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const reject = (message: string) => {
      addNotification(message, 'warning');
      input.value = '';
    };
    if (!file.type.startsWith('image/')) {
      reject(locale === 'tr' ? 'Lütfen bir görsel dosyası seçin.' : 'Please select an image file.');
      return;
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      reject(locale === 'tr' ? 'Ürün görseli en fazla 1 MB olabilir.' : 'Product image can be up to 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => changeForm({ productImageUrl: String(reader.result || '') });
    reader.readAsDataURL(file);
  };

  const create = async () => {
    if (!canCreate || creationAccountId.current !== currentAccountId) return;
    if (!form.name || !form.manager || form.manager_user_id === 0) {
      addNotification(copy.fillAllFields, 'warning');
      return;
    }
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      const response = await createProductResponse(productFormPayload(form));
      await ensureApiSuccess(response, 'product.manage');
      const created = await response.json().catch(() => ({}));
      const createdId = Number(created?.product?.id);
      if (user?.userId && createdId > 0) openOnboardingGuide(user.userId, createdId);
      addNotification(copy.productAdded, 'success');
      setOpen(false);
      await refreshDirectory();
      await refreshProducts?.();
      await refreshBilling();
    } catch (requestError) {
      addNotification(getApiErrorMessage(requestError, { locale, operation: 'product.manage' }), 'error');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const update = async () => {
    if (!editingProduct || form.manager_user_id === 0) {
      addNotification(copy.fillAllFields, 'warning');
      return;
    }
    if (saveLock.current) return;
    setError('');
    const isCurrent = scope.capture();
    saveLock.current = true;
    setSaving(true);
    try {
      const { name, ...details } = productFormPayload(form);
      const response = await updateProductResponse(editingProduct.id, {
        id: editingProduct.id,
        name,
        manager_user_id: form.manager_user_id,
        ...details,
      });
      await ensureApiSuccess(response, 'product.manage');
      if (!isCurrent()) return;
      addNotification(copy.productUpdated, 'success');
      setOpen(false);
      await refreshDirectory();
      await refreshProducts?.();
    } catch (requestError) {
      if (!isCurrent()) return;
      setError(getApiErrorMessage(requestError, { locale, operation: 'product.manage' }));
      if (requestError instanceof ApiError && (requestError.status === 401 || requestError.status === 403)) {
        setOpen(false);
        retryDirectory();
      }
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return {
    open,
    editingProduct,
    form,
    changeForm,
    changeImage,
    managerOptions: productManagerOptions({
      product: editingProduct,
      teamMembers,
      creator: user,
      managerRoleLabel: copy.manager,
    }),
    changed: isProductFormChanged(form, editingProduct),
    saving,
    error,
    openCreate,
    openEdit,
    save: editingProduct ? update : create,
    dismiss,
  };
}

export type ProductEditor = ReturnType<typeof useProductEditor>;
