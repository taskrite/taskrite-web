import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { createSprint, type SprintItem } from '@/features/task-management';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { createSprintText } from '../utils/backlogText';
import {
  findOverlappingSprints,
  getSprintEndDate,
  sprintDraftErrors,
  suggestSprintDraft,
  type SprintDraftField,
} from '../utils/sprintPlanningModel';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { LoadBacklogSprints } from './useBacklogSprints';
import type { ProductScope } from './useProductScope';

type SprintDraft = {
  name: string;
  goal: string;
  startDate: string;
  durationWeeks: number | 'custom';
  endDate: string;
  capacityPoints: string;
};

const EMPTY_DRAFT: SprintDraft = {
  name: '',
  goal: '',
  startDate: '',
  durationWeeks: 2,
  endDate: '',
  capacityPoints: '',
};

/** The "plan a sprint" dialog: its draft, validation and saving. A draft survives closing the dialog. */
export function useSprintDraft({
  productId,
  productScope,
  sprints,
  loadSprints,
}: {
  productId: number | null;
  productScope: ProductScope;
  sprints: SprintItem[];
  loadSprints: LoadBacklogSprints;
}) {
  const { locale } = useI18n();
  const { notify } = useBacklogNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<SprintDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [invalidFields, setInvalidFields] = React.useState<SprintDraftField[]>([]);
  const savingRef = React.useRef(false);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const endDate = getSprintEndDate(draft.startDate, draft.durationWeeks, draft.endDate);

  const open = () => setIsOpen(true);
  const close = () => {
    if (!savingRef.current) setIsOpen(false);
  };
  const updateDraft = (changes: Partial<SprintDraft>) => setDraft(current => ({ ...current, ...changes }));
  useDialogFocus(isOpen, dialogRef, close);

  React.useEffect(() => {
    if (!isOpen) return;
    setSaveError(null);
    setInvalidFields([]);
  }, [isOpen]);

  // An untouched draft starts from the next name in the series, the day after the last sprint and its capacity.
  React.useEffect(() => {
    if (!isOpen) return;
    setDraft(current =>
      current.name || current.startDate || current.capacityPoints
        ? current
        : { ...current, ...suggestSprintDraft(sprints, new Date()) },
    );
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps -- suggest once per opening, from the sprints known then

  // The board's "Plan a sprint" lands here with ?planSprint=1: open the sprint form right away and drop the flag,
  // so a reload or Back does not open it again.
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('planSprint') !== '1') return;
    setIsOpen(true);
    params.delete('planSprint');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const overlappingSprints = React.useMemo(
    () => (isOpen ? findOverlappingSprints(sprints, draft.startDate, endDate) : []),
    [draft.startDate, endDate, isOpen, sprints],
  );

  const save = async () => {
    if (savingRef.current) return;
    setSaveError(null);
    const errors = sprintDraftErrors(draft, endDate);
    setInvalidFields(errors);
    if (errors.length > 0) {
      dialogRef.current?.querySelector<HTMLElement>(`#sprint-field-${errors[0]}`)?.focus();
      return;
    }
    if (!productId) return;

    const isCurrent = productScope.capture(productId);
    try {
      savingRef.current = true;
      setSaving(true);
      await createSprint({
        productId,
        name: draft.name.trim(),
        goal: draft.goal.trim() || undefined,
        startDate: draft.startDate || undefined,
        durationWeeks: draft.durationWeeks === 'custom' ? null : draft.durationWeeks,
        endDate,
        capacityPoints: draft.capacityPoints.trim() ? Number(draft.capacityPoints) : null,
      });
      if (!isCurrent()) return;
      notify(createSprintText(locale)('plannedSuccess'), 'success');
      setIsOpen(false);
      setDraft(EMPTY_DRAFT);
      await loadSprints(true);
    } catch (err: unknown) {
      console.error('Sprint create error:', err);
      if (isCurrent()) setSaveError(getApiErrorMessage(err, { locale, operation: 'sprint.manage' }));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return {
    isOpen,
    open,
    close,
    dialogRef,
    draft,
    updateDraft,
    endDate,
    overlappingSprints,
    invalidFields,
    saveError,
    saving,
    save,
  };
}

export type SprintDraftForm = ReturnType<typeof useSprintDraft>;
