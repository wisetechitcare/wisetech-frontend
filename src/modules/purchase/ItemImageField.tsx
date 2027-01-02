import { useState } from 'react';
import { useIsMutating, useMutation } from '@tanstack/react-query';
import { Controller, useFormContext } from 'react-hook-form';

import { ImageField, UploadRefusedError } from '@/ds/patterns/image-field';
import ItemImageDialog from './ItemImageDialog';

import type { ItemFormValues } from './item-form';
import { BY_STATUS } from './save-failure';
import { sharedFileUrl, uploadItemImage } from '@/services/purchase';

export const IMAGE_UPLOAD_KEY = ['purchase', 'image-upload'] as const;

/** The service's limit. */
const MAX_MB = 10;
const REASONS: Record<number, string> = {
  403: 'You don’t have permission to add images.',
  413: `That file is larger than ${MAX_MB} MB.`,
  429: 'Too many uploads. Wait a minute and try again.',
};

interface ErrorReply {
  response?: { status: number; data?: { validationError?: { message: string }[] } };
}

/** The service judges the file by its content, so its reason is the one to show. */
function refusal(error: unknown) {
  const { response } = (error ?? {}) as ErrorReply;
  if (!response) return error;
  const reason = response.data?.validationError?.[0]?.message ?? REASONS[response.status];
  if (reason) return new UploadRefusedError(reason);
  return BY_STATUS[response.status]
    ? new UploadRefusedError('Image upload is unavailable right now. You can save the item without one.')
    : error;
}

export default function ItemImageField({ className }: { className?: string }) {
  const { control, setValue, clearErrors } = useFormContext<ItemFormValues>();
  const [isViewing, setIsViewing] = useState<boolean>(false);
  const { mutateAsync } = useMutation({ mutationKey: IMAGE_UPLOAD_KEY, mutationFn: uploadItemImage });
  // Counted by key: an upload goes on when its step is left and come back to.
  const uploading = useIsMutating({ mutationKey: IMAGE_UPLOAD_KEY }) > 0;

  const upload = async (file: File) => {
    clearErrors('image');
    try {
      const image = await mutateAsync(file);
      setValue('image', image, { shouldDirty: true });
      return image.url;
    } catch (error) {
      throw refusal(error);
    }
  };

  return (
    <Controller
      control={control}
      name="image"
      render={({ field, fieldState }) => (
        <>
          <ImageField
            id="item-image"
            label="Item Image"
            size="lg"
            className={className}
            value={field.value?.url}
            upload={upload}
            // `upload` has set a new one; here it can only be removed.
            onChange={(url) => {
              if (url) return;
              clearErrors('image');
              setValue('image', null, { shouldDirty: true });
            }}
            onView={() => setIsViewing(true)}
            maxSizeMB={MAX_MB}
            hint={uploading ? 'Uploading…' : `JPG, PNG or WEBP up to ${MAX_MB} MB, at least 200 × 200 pixels.`}
            disabled={uploading}
            error={fieldState.error?.message}
          />
          {field.value && (
            <ItemImageDialog
              open={isViewing}
              onClose={() => setIsViewing(false)}
              title="Item Image"
              src={field.value.url}
              downloadUrl={field.value.code && sharedFileUrl(field.value.code, { download: true })}
            />
          )}
        </>
      )}
    />
  );
}
