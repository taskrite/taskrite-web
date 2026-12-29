import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DepartmentEditor } from '../hooks/useDepartmentEditor';
import { departmentCategoryLabel } from '../utils/departmentCategory';
import {
  canStoreCategories,
  categoryOptionLabel,
  missingStandardCategories,
  NEW_CATEGORY_VALUE,
  standardCategoryValue,
} from '../utils/departmentCategoryChoices';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { FormField } from './DepartmentManagementUi';

function CategoryField({ editor, copy }: { editor: DepartmentEditor; copy: DepartmentManagementCopy }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { form, categories, selectedCategory } = editor;
  const canStore = canStoreCategories(categories);
  const missingCategories = missingStandardCategories(categories);
  const namesNewCategory = form.categoryId === NEW_CATEGORY_VALUE;
  const createdOnSave = namesNewCategory || (canStore && selectedCategory !== null && selectedCategory.id < 0);
  const existingHint = selectedCategory
    ? selectedCategory.description || selectedCategory.dashboardTemplateKey || selectedCategory.code
    : copy.categoryRequired;
  const hint = createdOnSave ? copy.newCategoryHint : existingHint;
  return (
    <div className="space-y-2">
      <select
        value={form.categoryId}
        onChange={event => editor.changeForm({ categoryId: event.target.value })}
        className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
      >
        {!form.categoryId && <option value="">{copy.categoryRequired}</option>}
        {categories.length > 0 && (
          <optgroup label={canStore ? copy.existingCategories : copy.builtInCategories}>
            {categories.map(category => (
              <option key={category.id} value={String(category.id)}>
                {categoryOptionLabel(category, locale)}
              </option>
            ))}
          </optgroup>
        )}
        {missingCategories.length > 0 && (
          <optgroup label={copy.standardCategories}>
            {missingCategories.map(category => (
              <option key={category.code} value={standardCategoryValue(category.code)}>
                {departmentCategoryLabel(category.code, locale)}
              </option>
            ))}
          </optgroup>
        )}
        {canStore && <option value={NEW_CATEGORY_VALUE}>{copy.newCategoryOption}</option>}
      </select>
      {namesNewCategory && (
        <input
          value={editor.newCategoryName}
          onChange={event => editor.setNewCategoryName(event.target.value)}
          aria-label={copy.newCategoryName}
          placeholder={copy.newCategoryName}
          maxLength={100}
          className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
        />
      )}
      <span className={`block text-xs ${workspace.textSecondary}`}>{hint}</span>
    </div>
  );
}

/** Dialog to create a department or edit the one in `editor.editingDepartment`. */
export function DepartmentEditorModal({ editor, copy }: { editor: DepartmentEditor; copy: DepartmentManagementCopy }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { currentProduct } = useProduct();
  const workspace = getWorkspaceStyles(theme);
  const { form, editingDepartment, saving } = editor;
  return (
    <EnterpriseModal
      ariaLabel={editingDepartment ? copy.editDepartment : copy.createDepartment}
      theme={theme}
      open={editor.open}
      busy={saving}
      onClose={editor.dismiss.requestClose}
      className="max-w-xl"
    >
      <div className="flex max-h-[85vh] flex-col">
        <div
          className={`sticky top-0 z-10 flex items-center justify-between border-b px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <div>
            <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {editingDepartment ? copy.editDepartment : copy.createDepartment}
            </h2>
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{currentProduct || copy.workspaceLabel}</p>
          </div>
          <button
            type="button"
            aria-label={t('common.close')}
            disabled={saving}
            onClick={editor.dismiss.requestClose}
            className={`rounded-md p-2 ${workspace.buttonGhost}`}
          >
            {'\u00d7'}
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <FormField label={copy.name} theme={theme}>
            <input
              type="text"
              value={form.name}
              onChange={event => editor.changeForm({ name: event.target.value })}
              placeholder={copy.enterName}
              maxLength={100}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <FormField label={t('enterpriseUi.category')} theme={theme}>
            <CategoryField editor={editor} copy={copy} />
          </FormField>
          <FormField label={copy.description} theme={theme}>
            <textarea
              value={form.description}
              onChange={event => editor.changeForm({ description: event.target.value })}
              placeholder={copy.enterDescription}
              rows={4}
              maxLength={500}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <FormField label={t('departments.sortOrder')} theme={theme}>
            <input
              type="number"
              value={form.sortOrder}
              onChange={event => editor.changeForm({ sortOrder: event.target.value })}
              min={0}
              max={9999}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
        </div>
        <div
          className={`sticky bottom-0 flex items-center justify-end gap-2 border-t px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <button
            type="button"
            disabled={saving}
            onClick={editor.dismiss.requestClose}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
          >
            {copy.cancel}
          </button>
          <EnterpriseButton
            theme={theme}
            variant="primary"
            type="button"
            onClick={() => void editor.save()}
            disabled={!editor.canSave}
          >
            {editingDepartment ? copy.update : copy.createDepartment}
          </EnterpriseButton>
        </div>
      </div>
    </EnterpriseModal>
  );
}
