import { useEffect, useId, useState } from 'react';
import { useFormikContext } from 'formik';

import { HeadingFields } from './HeadingFields';
import { SpecField } from './SpecField';

import { getLeadSpec, getSpecTemplates } from '@services/project-spec';
import { filterPlansForLead } from '@pages/employee/forms/lead/paymentPlanScope';
import { errorsOf, toInputs } from './values';

import type { SpecInputs, SpecTemplate } from './types';

export interface LeadSpecFormValues {
  id?: string;
  categoryIds?: string[];
  subcategoryIds?: string[];
  /** `''` = no template; `undefined` = not touched, so saving leaves the specifications alone. */
  specTemplateId?: string;
  specValues?: SpecInputs;
}

/** The lead form's specification block: pick a template (by project type), then fill it in. */
export function LeadSpecFields() {
  const id = useId();
  const { values, setFieldValue } = useFormikContext<LeadSpecFormValues>();
  const [templates, setTemplates] = useState<SpecTemplate[]>([]);

  useEffect(() => {
    getSpecTemplates().then((res) => setTemplates(res.data?.templates ?? [])).catch(() => setTemplates([]));
  }, []);

  // An existing lead opens with its template and values.
  useEffect(() => {
    if (!values.id || values.specTemplateId !== undefined) return;
    getLeadSpec(values.id)
      .then((res) => {
        const spec = res.data?.spec;
        if (!spec) return;
        setFieldValue('specTemplateId', spec.template?.id ?? '');
        setFieldValue('specValues', toInputs(spec.template?.headings ?? [], spec.values));
      })
      .catch(() => undefined);
  }, [values.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const scoped = filterPlansForLead(
    templates.map((t) => ({ ...t, scopes: t.categoryIds.map((categoryId) => ({ categoryId })) })),
    values.categoryIds,
    values.subcategoryIds,
  );
  const picked = templates.find((t) => t.id === values.specTemplateId);
  // Keep the picked one listed even if the lead's type has since changed.
  const list = picked && !scoped.some((t) => t.id === picked.id) ? [picked, ...scoped] : scoped;
  const inputs = values.specValues ?? {};
  const errors = errorsOf(picked?.headings.flatMap((h) => h.items) ?? [], inputs);

  return (
    <div className="space-y-4">
      <SpecField id={id} label="Specification template" type="select" value={values.specTemplateId ?? ''}
        options={list.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(value) => setFieldValue('specTemplateId', String(value))} />
      {picked?.headings.map((heading) => (
        <section key={heading.id} className="space-y-3 rounded-xl border border-border p-3">
          <h4 className="text-sm font-semibold text-foreground">{heading.title}</h4>
          <HeadingFields heading={heading} inputs={inputs} errors={errors} onChange={(next) => setFieldValue('specValues', next)} />
        </section>
      ))}
    </div>
  );
}
