import { lazy, Suspense, useState } from 'react';
import { ScanFace } from 'lucide-react';

import { Amplify } from 'aws-amplify';
import { toast } from '@/ds/ui/sonner';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Spinner } from '@/ds/ui/spinner';
import { beginAttendanceFace, finishAttendanceFace, type AttendanceIdentityStatus } from '@services/attendanceIdentity';
import '@aws-amplify/ui-react-liveness/styles.css';
import { WtButton } from '@app/modules/common/components/ui';
import { apiErrorMessage } from '@utils/apiError';

const FaceLivenessDetector = lazy(async () => {
  const module = await import('@aws-amplify/ui-react-liveness');
  return { default: module.FaceLivenessDetector };
});

const identityPoolId = import.meta.env.VITE_ATTENDANCE_COGNITO_IDENTITY_POOL_ID;
if (identityPoolId) Amplify.configure({ Auth: { Cognito: { identityPoolId, allowGuestAccess: true } } });

export function AttendanceFaceEnrollmentButton({ employeeId, onEnrolled }: {
  employeeId: string;
  onEnrolled: (status: AttendanceIdentityStatus) => void;
}) {
  const [session, setSession] = useState<{ challengeId: string; sessionId: string; region: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (!identityPoolId) {
      toast.error('Configure VITE_ATTENDANCE_COGNITO_IDENTITY_POOL_ID before face enrollment.');
      return;
    }
    try {
      setBusy(true);
      setSession(await beginAttendanceFace('ENROLL_FACE', employeeId));
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      toast.error(apiErrorMessage(err, 'Could not start face enrollment'));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!session) return;
    try {
      setBusy(true);
      onEnrolled(await finishAttendanceFace('ENROLL_FACE', session.challengeId, employeeId));
      setSession(null);
      toast.success('Attendance face enrolled');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      toast.error(apiErrorMessage(err, 'Face enrollment failed'));
      setSession(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <WtButton
        disabled={busy}
        onClick={start}
        startIcon={<ScanFace aria-hidden className="size-4" />}
      >
        Enroll Face
      </WtButton>
      <FormDialog
        open={Boolean(session)}
        onOpenChange={(open) => {
          if (!open) setSession(null);
        }}
        title="Enroll attendance face"
        description="Complete the camera check to register this employee"
        icon={<ScanFace aria-hidden />}
        size="lg"
      >
        {session ? (
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Spinner className="size-6" />
                Loading camera…
              </div>
            }
          >
            <FaceLivenessDetector
              sessionId={session.sessionId}
              region={session.region}
              onAnalysisComplete={finish}
              onUserCancel={() => setSession(null)}
              onError={(error) => {
                toast.error(error.error.message);
                setSession(null);
              }}
            />
          </Suspense>
        ) : null}
      </FormDialog>
    </>
  );
}
