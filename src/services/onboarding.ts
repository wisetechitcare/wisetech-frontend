import axios from "axios";

import { FILE, ONBOARDING } from "@constants/api-endpoint";
import type { CaseApi, DraftBody } from "@/lib/onboarding/case-session";

const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;

/** People joining: a case holds the form on the server until HR confirms the joining. */

export enum OnboardingState {
  DRAFT = "DRAFT",
  PREBOARDING = "PREBOARDING",
  READY = "READY",
  ON_HOLD = "ON_HOLD",
  JOINED = "JOINED",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export const OPEN_ONBOARDING_STATES: readonly OnboardingState[] = [
  OnboardingState.DRAFT, OnboardingState.PREBOARDING, OnboardingState.READY, OnboardingState.ON_HOLD,
];

export interface OnboardingCase {
  id: string;
  state: OnboardingState;
  revision: number;
  employeeId: string | null;
  draft: DraftBody["draft"] | null;
}

export interface OpenOnboarding {
  id: string;
  state: OnboardingState;
  personName: string | null;
  expectedJoiningDate: string | null;
  applicationId: string | null;
  updatedAt: string;
  updatedByName: string | null;
}

export interface StoredFile {
  path: string;
  /** Short-lived link for a private file. View it; never save it. */
  previewUrl?: string;
}

const url = (endpoint: string, id = "") => `${API_BASE_URL}/${endpoint.replace(":id", encodeURIComponent(id))}`;

export const fetchOpenOnboardings = async (): Promise<OpenOnboarding[]> =>
  (await axios.get(url(ONBOARDING.CASES))).data.data.cases;

export const fetchOnboarding = async (id: string): Promise<{ case: OnboardingCase; previews: Record<string, string> }> =>
  (await axios.get(url(ONBOARDING.CASE_BY_ID, id))).data.data;

const startOnboarding = async (body: { id?: string; applicationId?: string }): Promise<OnboardingCase> =>
  (await axios.post(url(ONBOARDING.CASES), body)).data.data.case;

const saveOnboardingDraft = async (id: string, body: DraftBody & { revision: number }): Promise<{ revision: number }> =>
  (await axios.put(url(ONBOARDING.CASE_DRAFT, id), body)).data.data;

/** Stops an onboarding. The server deletes its form and its files. */
export const cancelOnboarding = async (id: string, reason?: string): Promise<void> => {
  await axios.post(url(ONBOARDING.CASE_CANCEL, id), { reason });
};

export const onboardingCaseApi: CaseApi = {
  start: (id) => startOnboarding({ id }),
  load: async (id) => (await fetchOnboarding(id)).case,
  saveDraft: saveOnboardingDraft,
  activate: async (id, body) => (await axios.post(url(ONBOARDING.CASE_ACTIVATE, id), body)).data.data,
};

/**
 * The case of a hired candidate, filled in with what recruitment knows about them. One candidate has one case, so
 * opening it again returns what HR has entered since.
 */
export const openCandidateOnboarding = async (
  applicationId: string,
  known: Omit<DraftBody, "draft"> & { values: Record<string, unknown> },
): Promise<string> => {
  const { values, ...summary } = known;
  const { id, revision, draft } = await startOnboarding({ applicationId });
  if (!draft) {
    await saveOnboardingDraft(id, { revision, ...summary, draft: { schemaVersion: 1, savedBy: "recruitment", values } });
  }
  return id;
};

/** Stores a file of someone who is still joining. They have no login yet, so it belongs to their case. */
export const uploadOnboardingFile = async (
  caseId: string, file: File, name: string, category: string,
): Promise<StoredFile> => {
  const form = new FormData();
  form.append("file", file);
  const { data } = await axios.post(url(FILE.UPLOAD), form, {
    params: { onboardingCaseId: caseId, sectionName: name, category },
    headers: { "Content-Type": "multipart/form-data" },
  });
  return { path: data.data.path, previewUrl: data.data.previewUrl ?? data.data.path };
};
