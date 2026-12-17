import axios from "axios";
import type { ApplyFormConfig } from "./recruitment";

const BASE = import.meta.env.VITE_APP_WISE_TECH_BACKEND as string;

export interface ParsedResumeFields {
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    currentTitle: string | null;
    currentEmployer: string | null;
    totalExperienceMonths: number | null;
}

export interface PublicJobPosting {
    slug: string;
    title: string;
    descriptionHtml: string | null;
    location: string | null;
    isRemote: boolean;
    employmentType: string | null;
    applyFormConfig: ApplyFormConfig | null;
    publishedAt: string;
    expiresAt: string | null;
    salary: { min: number | null; max: number | null; currency: string; period: "YEAR" } | null;
}

export async function getPublicPosting(slug: string): Promise<PublicJobPosting> {
    const { data } = await axios.get<PublicJobPosting>(`${BASE}/api/public/careers/${slug}`);
    return data;
}

export async function parsePublicResume(slug: string, file: File): Promise<ParsedResumeFields> {
    const form = new FormData();
    form.append("resume", file);
    const { data } = await axios.post<{ hasError: false; fields: ParsedResumeFields }>(
        `${BASE}/api/public/careers/${slug}/parse-resume`,
        form,
    );
    return data.fields ?? {};
}

export interface ApplyPayload {
    firstName: string;
    lastName?: string;
    email: string;
    phone?: string;
    currentTitle?: string;
    currentEmployer?: string;
    totalExperienceMonths?: string;
    noticePeriodDays?: string;
    expectedCtc?: string;
    coverLetter?: string;
    customAnswers?: Record<string, unknown>;
    consent: boolean;
    turnstileToken?: string;
    honeypot: string;
    formLoadedAt: number;
}

export async function submitPublicApplication(slug: string, payload: ApplyPayload, resume: File): Promise<string> {
    const form = new FormData();
    form.append("resume", resume);
    form.append("firstName", payload.firstName);
    if (payload.lastName) form.append("lastName", payload.lastName);
    form.append("email", payload.email);
    if (payload.phone) form.append("phone", payload.phone);
    if (payload.currentTitle) form.append("currentTitle", payload.currentTitle);
    if (payload.currentEmployer) form.append("currentEmployer", payload.currentEmployer);
    if (payload.totalExperienceMonths) form.append("totalExperienceMonths", payload.totalExperienceMonths);
    if (payload.noticePeriodDays) form.append("noticePeriodDays", payload.noticePeriodDays);
    if (payload.expectedCtc) form.append("expectedCtc", payload.expectedCtc);
    if (payload.coverLetter) form.append("coverLetter", payload.coverLetter);
    if (payload.customAnswers) form.append("customAnswers", JSON.stringify(payload.customAnswers));
    form.append("consent", String(payload.consent));
    if (payload.turnstileToken) form.append("turnstileToken", payload.turnstileToken);
    // Honeypot: always blank for a legitimate browser user; bots may auto-fill it and get rejected.
    form.append("website", payload.honeypot);
    form.append("formLoadedAt", String(payload.formLoadedAt));
    const { data } = await axios.post<{ message: string }>(`${BASE}/api/public/careers/${slug}/apply`, form);
    return data.message;
}
