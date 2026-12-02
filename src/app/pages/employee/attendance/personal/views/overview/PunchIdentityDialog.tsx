import { lazy, Suspense, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Amplify } from 'aws-amplify';
import {
  beginAttendanceFace,
  finishAttendanceFace,
  getAttendanceIdentityStatus,
  verifyAttendancePasskey,
  type AttendanceIdentityStatus,
  type AttendancePunchAction,
} from '@services/attendanceIdentity';
import '@aws-amplify/ui-react-liveness/styles.css';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { Button } from '@/ds/ui/button';
import { Spinner } from '@/ds/ui/spinner';

const FaceLivenessDetector = lazy(async () => {
  const module = await import('@aws-amplify/ui-react-liveness');
  return { default: module.FaceLivenessDetector };
});

const identityPoolId = import.meta.env.VITE_ATTENDANCE_COGNITO_IDENTITY_POOL_ID;
if (identityPoolId) {
  Amplify.configure({ Auth: { Cognito: { identityPoolId, allowGuestAccess: true } } });
}

type Pending = {
  action: AttendancePunchAction;
  status: AttendanceIdentityStatus;
  resolve: (verificationId?: string) => void;
  reject: (error: Error) => void;
};

const messageOf = (error: any) =>
  error?.response?.data?.detail || error?.response?.data?.message || error?.message || 'Identity verification failed';

/** One-shot identity proof. The server still owns enforcement and consumes the proof atomically. */
export function usePunchIdentity() {
  const pendingRef = useRef<Pending | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [face, setFace] = useState<{ challengeId: string; sessionId: string; region: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = (failure?: Error) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    setFace(null);
    setBusy(false);
    setError('');
    if (failure) current?.reject(failure);
  };

  const verify = async (action: AttendancePunchAction): Promise<string | undefined> => {
    const status = await getAttendanceIdentityStatus();
    if (!status.required) return undefined;
    if (!status.passkeys.length && !status.faceEnrolled) {
      throw new Error('No attendance identity is enrolled. Ask HR to enroll a passkey or face, or raise an attendance request.');
    }
    return new Promise((resolve, reject) => {
      const request = { action, status, resolve, reject };
      pendingRef.current = request;
      setPending(request);
    });
  };

  const succeed = (verificationId: string) => {
    const current = pendingRef.current;
    close();
    current?.resolve(verificationId);
  };

  const passkey = async () => {
    if (!pending) return;
    try {
      setBusy(true);
      setError('');
      succeed(await verifyAttendancePasskey(pending.action));
    } catch (e) {
      setBusy(false);
      setError(`${messageOf(e)} You can retry or raise an attendance request.`);
    }
  };

  const startFace = async () => {
    if (!pending) return;
    if (!identityPoolId) {
      setError('Face verification is not configured on this deployment. Use a passkey or raise an attendance request.');
      return;
    }
    try {
      setBusy(true);
      setError('');
      setFace(await beginAttendanceFace(pending.action));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const finishFace = async () => {
    if (!pending || !face) return;
    try {
      setBusy(true);
      const result = await finishAttendanceFace(pending.action, face.challengeId);
      if (!result.verificationId) throw new Error('Face verification did not return a proof');
      succeed(result.verificationId);
    } catch (e) {
      setBusy(false);
      setFace(null);
      setError(`${messageOf(e)} You can retry or raise an attendance request.`);
    }
  };

  const dialog = (
    <FormDialog
      open={Boolean(pending)}
      onOpenChange={(open) => { if (!open) close(new Error('Identity verification was cancelled')); }}
      title="Verify it’s you"
      description="Confirm your identity before this attendance punch is accepted."
      icon={<ShieldCheck aria-hidden />}
      size={face ? 'lg' : 'sm'}
      footer={(requestClose) => (
        <div className="flex w-full justify-end">
          <Button type="button" variant="outline" onClick={requestClose}>Cancel</Button>
        </div>
      )}
    >
      {error ? (
        <Alert variant="warning" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {face ? (
        <Suspense fallback={<div className="flex justify-center p-8"><Spinner /></div>}>
          <FaceLivenessDetector
            sessionId={face.sessionId}
            region={face.region}
            onAnalysisComplete={finishFace}
            onUserCancel={() => setFace(null)}
            onError={(e) => { setFace(null); setError(e.error.message); }}
          />
        </Suspense>
      ) : (
        <div className="flex flex-col gap-3">
          {pending?.status.passkeys.length ? (
            <Button type="button" disabled={busy} onClick={passkey}>Use device passkey</Button>
          ) : null}
          {pending?.status.faceEnrolled ? (
            <Button type="button" variant="outline" disabled={busy} onClick={startFace}>Use face verification</Button>
          ) : null}
          {busy ? <div className="flex justify-center"><Spinner /></div> : null}
        </div>
      )}
    </FormDialog>
  );

  return { verify, dialog };
}

