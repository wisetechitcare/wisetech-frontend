import { useEffect, useId, useState } from 'react';
import { ClipboardList, Pencil } from 'lucide-react';

import { SpecField } from './SpecField';
import { SpecHeadingDialog } from './SpecHeadingDialog';
import { DescriptionList } from '@/ds/patterns/description-list';
import { EmptyState } from '@/ds/patterns/empty-state';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { Card, CardContent, CardHeader, CardTitle } from '@/ds/ui/card';
import { Skeleton } from '@/ds/ui/skeleton';

import { getSpecTemplates } from '@services/project-spec';
import { canSection } from '@utils/can';
import { useProjectSpec } from './use-project-spec';
import { display } from './values';

import type { SpecHeading, SpecTemplate } from './types';

export function ProjectSpecSheet({ projectId }: { projectId: string }) {
  const id = useId();
  const { spec, loading, reload, save, pickTemplate } = useProjectSpec(projectId);
  const [templates, setTemplates] = useState<SpecTemplate[]>([]);
  const [editing, setEditing] = useState<SpecHeading | null>(null);
  const canEdit = canSection('projects', 'write');

  useEffect(() => {
    if (!canEdit) return;
    getSpecTemplates().then((res) => setTemplates(res.data?.templates ?? [])).catch(() => setTemplates([]));
  }, [canEdit]);

  if (loading) return <Skeleton className="h-40 w-full rounded-xl" aria-label="Loading specifications" />;
  if (!spec) {
    return (
      <EmptyState variant="error" size="sm" title="The specifications did not load"
        action={<Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => reload()}>Retry</Button>} />
    );
  }

  const picker = canEdit && templates.length > 0 && (
    <div className="w-full sm:w-72">
      <SpecField id={id} label="Specification template" type="select" value={spec.template?.id ?? ''}
        options={templates.map((t) => ({ value: t.id, label: t.name }))} onChange={(v) => pickTemplate(String(v))} />
    </div>
  );

  if (!spec.template) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="No specifications yet"
        description={templates.length ? 'Pick a template to start filling them in.' : 'Create a specification template in Leads → Configure first.'}
        action={picker || undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {picker ? <div className="flex justify-end">{picker}</div> : <p className="text-sm text-muted-foreground">Template: {spec.template.name}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {spec.template.headings.map((heading) => (
          <Card key={heading.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{heading.title}</CardTitle>
              {canEdit && (
                <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Pencil />}
                  aria-label={`Edit ${heading.title}`} onClick={() => setEditing(heading)}>Edit</Button>
              )}
            </CardHeader>
            <CardContent>
              <DescriptionList emptyText="No items under this heading."
                rows={heading.items.map((item) => ({ label: item.label, value: display(item, spec.values[item.id]) }))} />
            </CardContent>
          </Card>
        ))}
      </div>
      {editing && <SpecHeadingDialog heading={editing} spec={spec} onClose={() => setEditing(null)} onSave={save} onReload={reload} />}
    </div>
  );
}
