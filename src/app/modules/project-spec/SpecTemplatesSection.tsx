import { useCallback, useEffect, useState } from 'react';
import { ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';

import { SpecTemplateDialog } from './SpecTemplateDialog';
import { ConfigSectionCard } from '@app/modules/configuration';
import { ConfirmDialog, ConfirmDialogKind } from '@/components/common/modal/ConfirmDialog';
import { EmptyState } from '@/ds/patterns/empty-state';
import { toast } from '@/ds/ui/sonner';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize } from '@/components/common/button/button-variants';

import { deleteSpecTemplate, getSpecTemplates } from '@services/project-spec';
import { getAllProjectCategories } from '@services/projects';

import { errorText } from './values';

import type { Option, SpecTemplate } from './types';

/** Leads -> Configure: one template per kind of project, picked on a lead. */
export function SpecTemplatesSection() {
  const [templates, setTemplates] = useState<SpecTemplate[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  /** `null` = closed, `'new'` = creating. */
  const [editing, setEditing] = useState<SpecTemplate | 'new' | null>(null);
  const [deleting, setDeleting] = useState<SpecTemplate | null>(null);
  const [removing, setRemoving] = useState<boolean>(false);

  const load = useCallback(async () => {
    try {
      const [list, types] = await Promise.all([getSpecTemplates(), getAllProjectCategories()]);
      setTemplates(list.data?.templates ?? []);
      setCategories((types?.projectCategories ?? []).map((c: { id: string; name: string }) => ({ value: c.id, label: c.name })));
    } catch {
      toast.error('Specification templates did not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (template: SpecTemplate) => {
    let message = 'Could not delete the template.';
    let isError = true;
    setRemoving(true);
    try {
      const response = await deleteSpecTemplate(template.id);
      message = response.message || message;
      isError = !!response.hasError;
      await load();
    } catch (error) {
      message = errorText(error, message);
    } finally {
      if (isError) toast.error(message);
      else toast.success(message);
      setDeleting(null);
      setRemoving(false);
    }
  };

  const typesOf = (template: SpecTemplate) =>
    categories.filter((c) => template.categoryIds.includes(c.value)).map((c) => c.label).join(', ') || 'All project types';

  return (
    <ConfigSectionCard
      title="Specification templates"
      description="Build your own headings and items for each kind of project. Pick a template on a lead; the lead and its project show it."
      icon={ListChecks}
      iconColor="teal"
      primaryAction={{ label: 'New template', icon: Plus, onClick: () => setEditing('new'), variant: 'primary' }}
      loading={loading}
    >
      {!templates.length ? (
        <EmptyState size="sm" title="No templates yet" description="Create one, then pick it on a lead." />
      ) : (
        <ul className="space-y-2">
          {templates.map((template) => (
            <li key={template.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{template.name}</p>
                <p className="truncate text-sm text-muted-foreground">{typesOf(template)} · {template.headings.length} headings · {template.headings.reduce((n, h) => n + h.items.length, 0)} items</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <IconButton size={ButtonSize.SM} icon={<Pencil />} label={`Edit ${template.name}`} onClick={() => setEditing(template)} />
                <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${template.name}`} onClick={() => setDeleting(template)} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <SpecTemplateDialog
          template={editing === 'new' ? undefined : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        variant={ConfirmDialogKind.DELETE}
        title={`Delete ${deleting?.name ?? 'template'}?`}
        message="A template that is used on a lead cannot be deleted."
        loading={removing}
        onConfirm={() => deleting && remove(deleting)}
      />
    </ConfigSectionCard>
  );
}
