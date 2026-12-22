import * as React from "react"
import { Eye, FileText, Trash2, Upload } from "lucide-react"
import Button from "@/components/common/button/Button"
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants"
import { Input } from "@/ds/ui/input"
import { cn } from "@/ds/lib/utils"
import { titleCase } from "@/ds/lib/text"

/**
 * One document, chosen now and uploaded when the form is saved: the file's name, Browse / Replace, View and
 * Remove. For a file that uploads the moment it is picked, use Image Field.
 */
export function FileField({
  id,
  label,
  fileName,
  viewUrl,
  onPick,
  onRemove,
  accept,
  validate,
  hint,
  disabled,
  className,
}: {
  id: string
  label: string
  /** The attached file — saved, or just picked. Empty shows "No file chosen". */
  fileName?: string | null
  /** A saved file's address. A file picked here is previewed from memory until then. */
  viewUrl?: string | null
  onPick: (file: File) => void
  /** Omit to offer replace only. */
  onRemove?: () => void
  /** The input's `accept` list. */
  accept: string
  /** A refusal message for this file, or null to take it. */
  validate?: (file: File) => string | null | undefined
  hint?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [preview, setPreview] = React.useState<string | null>(null)
  React.useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])
  const url = preview ?? viewUrl
  const hintId = `${id}-hint`

  function take(file: File | undefined) {
    if (!file) return
    const refused = validate?.(file) ?? null
    setError(refused)
    // Cleared so choosing the same file again still fires `change`.
    if (inputRef.current) inputRef.current.value = ""
    if (refused) return
    setPreview(URL.createObjectURL(file))
    onPick(file)
  }

  return (
    <div data-slot="file-field" className={cn("grid gap-2", className)}>
      <span className="text-sm font-medium">{titleCase(label)}</span>
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-3",
          error && "border-destructive",
        )}
      >
        {fileName ? <FileText aria-hidden className="size-5 shrink-0 text-primary" /> : <Upload aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
        <span className={cn("min-w-32 flex-1 truncate text-sm", !fileName && "text-muted-foreground")} title={fileName ?? undefined}>
          {fileName || "No file chosen"}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size={ButtonSize.SM}
            variant={ButtonVariant.GHOST}
            disabled={disabled}
            aria-label={`${fileName ? "Replace" : "Browse"} ${label}`}
            aria-describedby={hint ? hintId : undefined}
            onClick={() => inputRef.current?.click()}
          >
            {fileName ? "Replace" : "Browse"}
          </Button>
          {fileName && url && (
            <Button type="button" size={ButtonSize.SM} variant={ButtonVariant.TINTED} startIcon={<Eye aria-hidden />} aria-label={`View ${label}`} onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
              View
            </Button>
          )}
          {fileName && onRemove && (
            <Button
              type="button"
              size={ButtonSize.SM}
              variant={ButtonVariant.TINTED}
              startIcon={<Trash2 aria-hidden />}
              className="[--tint:var(--cta-danger)]"
              disabled={disabled}
              aria-label={`Remove ${label}`}
              onClick={() => {
                setPreview(null)
                setError(null)
                onRemove()
              }}
            >
              Remove
            </Button>
          )}
        </div>
        <Input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          disabled={disabled}
          className="sr-only"
          tabIndex={-1}
          aria-label={label}
          onChange={(e) => take(e.target.files?.[0])}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive-foreground">{error}</p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
