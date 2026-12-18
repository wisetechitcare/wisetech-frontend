import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { draftFingerprint, draftSnapshot } from "@app/pages/employee/wizard/draft-snapshot";
import type { WizardValues } from "@app/pages/employee/wizard/hire-payload";
import { CaseSession, CaseStatus } from "@/lib/onboarding/case-session";
import { onboardingCaseApi, uploadOnboardingFile, type StoredFile } from "@services/onboarding";

export const CASE_PARAM = "case";

export type UploadFile = (file: File, name: string, category: string) => Promise<StoredFile>;

export interface OnboardingCaseHandle {
  session: CaseSession;
  status: CaseStatus;
  savedAt: Date | null;
  /** Saves the form if it changed since the last save. */
  save: (values: WizardValues) => void;
  upload: UploadFile;
  isUploading: () => boolean;
}

/** The case behind the create form, or null when the form edits an existing employee or cases are switched off. */
export const useOnboardingCase = (
  enabled: boolean,
  initialValues: WizardValues,
  existing?: { id: string; revision: number },
): OnboardingCaseHandle | null => {
  const [status, setStatus] = useState<CaseStatus>(CaseStatus.IDLE);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [, setSearchParams] = useSearchParams();
  const isMounted = useRef<boolean>(false);
  const uploads = useRef<number>(0);
  const [initialFingerprint] = useState<string>(() => (enabled ? draftFingerprint(initialValues) : ""));
  const lastSaved = useRef<string>(initialFingerprint);

  const [session] = useState<CaseSession>(() => new CaseSession(onboardingCaseApi, {
    onStatus: (next) => {
      if (!isMounted.current) return;
      setStatus(next);
      if (next === CaseStatus.SAVED) setSavedAt(new Date());
    },
    // In the address, so a refresh or a shared link opens this person again.
    onOpened: (id) => {
      if (isMounted.current) setSearchParams({ [CASE_PARAM]: id }, { replace: true, state: window.history.state?.usr });
    },
  }, existing));

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      session.dispose();
    };
  }, [session]);

  const save = useCallback((values: WizardValues) => {
    const fingerprint = draftFingerprint(values);
    if (fingerprint === lastSaved.current) return;
    lastSaved.current = fingerprint;
    session.save(draftSnapshot(values));
  }, [session]);

  const upload = useCallback<UploadFile>(async (file, name, category) => {
    uploads.current += 1;
    try {
      await session.open();
      return await uploadOnboardingFile(session.id, file, name, category);
    } finally {
      uploads.current -= 1;
    }
  }, [session]);

  const isUploading = useCallback(() => uploads.current > 0, []);

  return enabled ? { session, status, savedAt, save, upload, isUploading } : null;
};
