import { useEffect, useId, useState } from 'react';
import { useFormikContext } from 'formik';

import { SpecField } from './SpecField';

import { getProjectSpec, getSpecTemplates } from '@services/project-spec';
import { filterPlansForLead } from '@pages/employee/forms/lead/paymentPlanScope';

import type { SpecTemplate } from './types';

interface LeadValues {
  id?: string;
  categoryIds?: string[];
  subcategoryIds?: string[];
  /** `''` = no template; `undefined` = not touched, so saving leaves the sheet alone. */
  specTemplateId?: string;
}

/** The lead form's template picker, offered by project type like a payment plan. */
export function LeadSpecTemplateSelect() {
  const id = useId();
  const { values, setFieldValue } = useFormikContext<LeadValues>();
  const [templates, setTemplates] = useState<SpecTemplate[]>([]);

  useEffect(() => {
    getSpecTemplates().then((res) => setTemplates(res.data?.templates ?? [])).catch(() => setTemplates([]));
  }, []);

  // An existing lead opens with the template its sheet already follows.
  useEffect(() => {
    if (!values.id || values.specTemplateId !== undefined) return;
    getProjectSpec(values.id)
      .then((res) => setFieldValue('specTemplateId', res.data?.spec.template?.id ?? ''))
      .catch(() => undefined);
  }, [values.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const scoped = filterPlansForLead(
    templates.map((t) => ({ ...t, scopes: t.categoryIds.map((categoryId) => ({ categoryId })) })),
    values.categoryIds,
    values.subcategoryIds,
  );
  // Keep the picked one listed even if the lead's type has since changed.
  const picked = templates.find((t) => t.id === values.specTemplateId);
  const list = picked && !scoped.some((t) => t.id === picked.id) ? [picked, ...scoped] : scoped;

  return (
    <SpecField
      field={{ key: 'specTemplateId', label: 'Specification template', type: 'select', options: list.map((t) => ({ value: t.id, label: t.name })) }}
      id={id}
      value={values.specTemplateId ?? ''}
      areaUnit="SQFT"
      onChange={(value) => setFieldValue('specTemplateId', String(value))}
    />
  );
}
