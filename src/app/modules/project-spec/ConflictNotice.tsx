import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

interface ConflictNoticeProps {
  onReload: () => Promise<boolean>;
}

/** Shown after a 409: what happened, and a reload that keeps what the user typed. */
export function ConflictNotice({ onReload }: ConflictNoticeProps) {
  const [reloaded, setReloaded] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const reload = async () => {
    setBusy(true);
    setReloaded(await onReload());
    setBusy(false);
  };

  return (
    <Alert className="mb-4">
      <TriangleAlert />
      <AlertTitle>Someone else changed this sheet</AlertTitle>
      <AlertDescription>
        {reloaded
          ? 'Reloaded. Your entries are still here: check them and save again.'
          : 'Your entries are still here. Reload to get the latest sheet, then save again.'}
        {!reloaded && (
          <div className="mt-2">
            <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} loading={busy} onClick={reload}>Reload</Button>
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}
