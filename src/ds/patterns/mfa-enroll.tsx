import { FormEvent, useEffect, useState } from "react"
import { Info } from "lucide-react"

import OtpField, { OtpLength } from "@/components/form/otp-field"
import { cn } from "@/ds/lib/utils"
import { Stepper } from "@/ds/patterns/stepper"
import { Alert, AlertDescription, AlertTitle } from "@/ds/ui/alert"
import { Button } from "@/ds/ui/button"
import { Card, CardContent } from "@/ds/ui/card"
import { Spinner } from "@/ds/ui/spinner"

const ENROLL_STEPS = [
  { label: "First code", description: "Current TOTP" },
  { label: "Next code", description: "After refresh" },
] as const

export type MfaEnrollStage = "setup" | "next"

/**
 * The one authenticator enrolment screen (System PIN MFA and platform operator MFA).
 * Kit only: Stepper, six-box code (Input OTP, split 3–3), Alert, Card (the QR frame), Button.
 * Callers own the API.
 */
export function MfaEnrollScreen({
  stage,
  qrDataUrl,
  manualSecret,
  busy,
  onVerify,
  onBack,
  onCancel,
  acceptedCode,
}: {
  stage: MfaEnrollStage
  qrDataUrl: string | null
  manualSecret: string | null
  busy: boolean
  onVerify: (code: string) => Promise<void>
  onBack?: () => void
  onCancel?: () => void
  /** First code, once accepted, so the next step can reject a repeat and show a preview. */
  acceptedCode?: string
}) {
  const [code, setCode] = useState("")
  const isNext = stage === "next"

  useEffect(() => {
    setCode("")
  }, [stage])

  const sameAsFirst = Boolean(acceptedCode) && code.length === 6 && code === acceptedCode
  const repeatMessage = "Wait for your authenticator to show a new code, then enter that one."

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || code.length !== 6 || sameAsFirst) return
    await onVerify(code)
    setCode("")
  }

  return (
    <form className="mx-auto grid w-full max-w-[480px] gap-5" onSubmit={(event) => void onSubmit(event)} noValidate>
      <Stepper
        steps={[...ENROLL_STEPS]}
        activeStep={isNext ? 1 : 0}
        completed={isNext ? { 0: true } : {}}
      />

      {qrDataUrl ? (
        <div
          className={cn(
            "grid items-center gap-4 sm:grid-cols-[140px_minmax(0,1fr)]",
            isNext && "opacity-70",
          )}
        >
          {/* The kit Card, not a hand-drawn frame. `panel` is the kit's documented recipe for a
              surface whose job is to hold content rather than be a tile — "a lifting, glowing frame
              competes with the data inside it" (ui/card.tsx) — and a QR code is there to be scanned,
              not hovered. The image sits in CardContent rather than directly in Card so Card's
              media rule (`has-[>img:first-child]:pt-0`) does not strip the padding that widens the
              code's quiet zone; the server renders it at margin 1, which is thin. */}
          <Card variant="panel" size="sm" className="mx-auto size-[140px] py-0 sm:mx-0">
            <CardContent className="grid size-full place-items-center p-2">
              <img src={qrDataUrl} alt="Authenticator QR code" className="size-full" />
            </CardContent>
          </Card>
          <div className="min-w-0 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              {isNext
                ? "First code accepted. Keep the account in your authenticator app."
                : "Scan with Google Authenticator, Microsoft Authenticator, or any TOTP app. Then enter the current code below and verify."}
            </p>
            {!isNext && manualSecret ? (
              <p className="rounded-lg border border-dashed border-border bg-muted/60 p-3 font-mono text-xs break-all text-foreground">
                {manualSecret}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {isNext ? (
        <Alert variant="info">
          <Info aria-hidden />
          <AlertTitle>First Code Accepted</AlertTitle>
          <AlertDescription>
            Wait until your authenticator shows a <strong>new</strong> code (~30 seconds), then enter it and verify.
          </AlertDescription>
        </Alert>
      ) : null}

      {isNext && acceptedCode ? (
        <p className="text-sm text-muted-foreground">First code accepted · {acceptedCode.slice(0, 3)}···</p>
      ) : null}
      {!isNext ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the <strong className="font-medium text-foreground">current</strong> 6-digit code from your authenticator.
        </p>
      ) : null}

      <MfaCodeField
        label={isNext ? "Second authenticator code" : "First authenticator code"}
        value={code}
        onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
        disabled={busy}
        error={sameAsFirst ? repeatMessage : undefined}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="submit" disabled={busy || code.length !== 6 || sameAsFirst}>
          {busy ? <Spinner data-icon="inline-start" aria-hidden /> : null}
          {isNext ? "Verify and enable MFA" : "Verify first code"}
        </Button>
        {isNext && onBack ? (
          <Button type="button" variant="outline" disabled={busy} onClick={onBack}>
            Back
          </Button>
        ) : null}
        {onCancel ? (
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  )
}

/**
 * Six-digit authenticator code. Forms/Input/OTP Field on feat/mustafa/storybook-revamp
 * (the catalogue replacement for PinInput): six boxes, split 3–3.
 */
export function MfaCodeField({
  id,
  label,
  value,
  onChange,
  disabled,
  error,
  autoFocus,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  error?: string
  autoFocus?: boolean
}) {
  return (
    <OtpField
      id={id}
      label={label}
      length={OtpLength.SIX}
      value={value}
      onChange={(next) => onChange(next.replace(/\D/g, "").slice(0, 6))}
      disabled={disabled}
      autoFocus={autoFocus}
      error={error ? { type: "validate", message: error } : undefined}
    />
  )
}

/**
 * Recovery codes at the end of enrolment. One list, copy, and a text-file download.
 */
export function MfaRecoveryCodes({
  codes,
  documentTitle,
  fileNamePrefix,
  continueLabel,
  onContinue,
}: {
  codes: string[]
  /** First line of the downloaded text file. */
  documentTitle: string
  /** Download name, without the date or extension. */
  fileNamePrefix: string
  continueLabel: string
  onContinue: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked */
    }
  }

  function downloadCodes() {
    const body = [
      documentTitle,
      `Saved: ${new Date().toLocaleString()}`,
      "",
      "Each code works once. Store this file somewhere safe.",
      "",
      ...codes,
      "",
    ].join("\n")
    const stamped = new Date().toISOString().slice(0, 10)
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${fileNamePrefix}-${stamped}.txt`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-4">
      <Alert variant="warning">
        <Info aria-hidden />
        <AlertDescription>
          Save these recovery codes now. They are shown once and each works only once.
        </AlertDescription>
      </Alert>
      <ul className="grid gap-1 rounded-xl border border-border bg-muted/50 p-4 font-mono text-sm leading-7">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" className="sm:flex-1" onClick={() => void copyCodes()}>
          {copied ? "Copied" : "Copy codes"}
        </Button>
        <Button type="button" variant="outline" className="sm:flex-1" onClick={downloadCodes}>
          Download codes
        </Button>
      </div>
      <Button type="button" className="w-full" onClick={onContinue}>
        {continueLabel}
      </Button>
    </div>
  )
}
