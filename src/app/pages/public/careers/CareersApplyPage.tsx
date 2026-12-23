import { useState, useRef, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { MapPin, Briefcase, DollarSign, Upload, CheckCircle2 } from "lucide-react";
import Button from "@/components/common/button/Button";
import { Spinner } from "@/ds/ui/spinner";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import {
    getPublicPosting,
    parsePublicResume,
    submitPublicApplication,
    type PublicJobPosting,
} from "@services/publicCareers";
import type { ApplyFormField } from "@services/recruitment";

const inputCls =
    "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 " +
    "placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 " +
    "disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500";

const initFields = () => ({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    currentTitle: "",
    currentEmployer: "",
    totalExperienceMonths: "",
    noticePeriodDays: "",
    expectedCtc: "",
    coverLetter: "",
});

export default function CareersApplyPage() {
    const { slug = "" } = useParams<{ slug: string }>();
    const formLoadedAt = useRef(Date.now());
    const honeypotRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [resume, setResume] = useState<File | null>(null);
    const [parsing, setParsing] = useState(false);
    const [fields, setFields] = useState(initFields);
    const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
    const [consent, setConsent] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const { data: posting, isLoading, isError } = useQuery({
        queryKey: ["public-posting", slug],
        queryFn: () => getPublicPosting(slug),
        retry: false,
        staleTime: 5 * 60 * 1000,
    });

    const handleResumeChange = useCallback(
        async (file: File) => {
            setResume(file);
            setParsing(true);
            try {
                const parsed = await parsePublicResume(slug, file);
                setFields((prev) => ({
                    ...prev,
                    firstName: prev.firstName || parsed.firstName || "",
                    lastName: prev.lastName || parsed.lastName || "",
                    email: prev.email || parsed.email || "",
                    phone: prev.phone || parsed.phone || "",
                    currentTitle: prev.currentTitle || parsed.currentTitle || "",
                    currentEmployer: prev.currentEmployer || parsed.currentEmployer || "",
                    totalExperienceMonths:
                        prev.totalExperienceMonths ||
                        (parsed.totalExperienceMonths != null ? String(parsed.totalExperienceMonths) : ""),
                }));
            } catch {
                // Best-effort — a parse failure just leaves the fields empty
            } finally {
                setParsing(false);
            }
        },
        [slug],
    );

    const setField = useCallback((name: keyof ReturnType<typeof initFields>, value: string) => {
        setFields((prev) => ({ ...prev, [name]: value }));
    }, []);

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            if (!resume) {
                setSubmitError("Please upload your resume.");
                return;
            }
            setSubmitting(true);
            setSubmitError(null);
            try {
                const message = await submitPublicApplication(
                    slug,
                    {
                        firstName: fields.firstName,
                        lastName: fields.lastName || undefined,
                        email: fields.email,
                        phone: fields.phone || undefined,
                        currentTitle: fields.currentTitle || undefined,
                        currentEmployer: fields.currentEmployer || undefined,
                        totalExperienceMonths: fields.totalExperienceMonths || undefined,
                        noticePeriodDays: fields.noticePeriodDays || undefined,
                        expectedCtc: fields.expectedCtc || undefined,
                        coverLetter: fields.coverLetter || undefined,
                        customAnswers: Object.keys(customAnswers).length ? customAnswers : undefined,
                        consent,
                        honeypot: honeypotRef.current?.value ?? "",
                        formLoadedAt: formLoadedAt.current,
                    },
                    resume,
                );
                void message; // message shown via success state
                setSubmitted(true);
            } catch (err: unknown) {
                const e = err as { response?: { data?: { message?: string } } };
                setSubmitError(e.response?.data?.message ?? "Something went wrong. Please try again.");
            } finally {
                setSubmitting(false);
            }
        },
        [slug, resume, fields, customAnswers, consent],
    );

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <Spinner aria-label="Loading job posting" />
            </div>
        );
    }

    if (isError || !posting) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-2 px-4 text-center">
                <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">Position not found</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    This job posting may have expired or been removed.
                </p>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
                <CheckCircle2 className="size-12 text-green-500" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Application received!</h2>
                <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">
                    {posting.confirmByEmail ? "Please check your email to confirm your application for" : "We have your application for"}{" "}
                    <strong className="text-gray-700 dark:text-gray-300">{posting.title}</strong>.
                </p>
            </div>
        );
    }

    const customFields: ApplyFormField[] = posting.applyFormConfig?.fields ?? [];
    const salaryText = formatSalary(posting.salary);

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
            <header className="sticky top-0 z-10 border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
                <div className="mx-auto flex h-14 max-w-5xl items-center px-4">
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">Careers</span>
                </div>
            </header>

            <div className="border-b border-gray-200 bg-white py-8 dark:border-gray-800 dark:bg-gray-900">
                <div className="mx-auto max-w-5xl px-4">
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">{posting.title}</h1>
                    <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-500 dark:text-gray-400">
                        {(posting.location || posting.isRemote) && (
                            <span className="flex items-center gap-1.5">
                                <MapPin className="size-4" aria-hidden="true" />
                                {posting.location
                                    ? posting.isRemote
                                        ? `${posting.location} · Remote`
                                        : posting.location
                                    : "Remote"}
                            </span>
                        )}
                        {posting.employmentType && (
                            <span className="flex items-center gap-1.5">
                                <Briefcase className="size-4" aria-hidden="true" />
                                {formatEmploymentType(posting.employmentType)}
                            </span>
                        )}
                        {salaryText && (
                            <span className="flex items-center gap-1.5">
                                <DollarSign className="size-4" aria-hidden="true" />
                                {salaryText}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 px-4 py-8 lg:grid-cols-[1fr_420px]">
                {/* Job description */}
                <div
                    className="rounded-xl border border-gray-200 bg-white p-6 text-sm leading-relaxed text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300
                        [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-gray-900 dark:[&_h1]:text-gray-100
                        [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-gray-900 dark:[&_h2]:text-gray-100
                        [&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:font-semibold [&_h3]:text-gray-800 dark:[&_h3]:text-gray-200
                        [&_p]:mb-2 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5
                        [&_li]:mb-0.5 [&_strong]:font-semibold"
                    dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(posting.descriptionHtml ?? "<p>No description provided.</p>"),
                    }}
                />

                {/* Apply form */}
                <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
                    <h2 className="mb-5 text-base font-semibold text-gray-900 dark:text-gray-100">Apply for this role</h2>

                    <form onSubmit={handleSubmit} noValidate className="space-y-4">
                        {/* Resume upload — visual area uses a div+programmatic click to avoid jsx-a11y crash with label children */}
                        <div>
                            <label
                                htmlFor="resume-upload"
                                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
                            >
                                Resume *
                            </label>
                            <div
                                className="flex h-24 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 transition-colors hover:border-blue-400 dark:border-gray-600 dark:bg-gray-800 dark:hover:border-blue-500"
                                role="button"
                                tabIndex={0}
                                aria-label="Upload resume — click to select a file"
                                onClick={() => fileInputRef.current?.click()}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                                }}
                            >
                                <input
                                    ref={fileInputRef}
                                    id="resume-upload"
                                    type="file"
                                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                    className="sr-only"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) void handleResumeChange(f);
                                    }}
                                />
                                {parsing ? (
                                    <span className="flex items-center gap-2 text-sm text-blue-500">
                                        <Spinner className="size-4" aria-label="Parsing resume" />
                                        Parsing resume…
                                    </span>
                                ) : resume ? (
                                    <span className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                                        <CheckCircle2 className="size-4" aria-hidden="true" />
                                        {resume.name}
                                    </span>
                                ) : (
                                    <span className="flex flex-col items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                                        <Upload className="size-5" aria-hidden="true" />
                                        Upload PDF, DOC or DOCX
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <FormField label="First name" required>
                                <input
                                    className={inputCls}
                                    required
                                    value={fields.firstName}
                                    onChange={(e) => setField("firstName", e.target.value)}
                                    placeholder="Jane"
                                    autoComplete="given-name"
                                />
                            </FormField>
                            <FormField label="Last name">
                                <input
                                    className={inputCls}
                                    value={fields.lastName}
                                    onChange={(e) => setField("lastName", e.target.value)}
                                    placeholder="Smith"
                                    autoComplete="family-name"
                                />
                            </FormField>
                        </div>

                        <FormField label="Email" required>
                            <input
                                className={inputCls}
                                type="email"
                                required
                                value={fields.email}
                                onChange={(e) => setField("email", e.target.value)}
                                placeholder="jane@example.com"
                                autoComplete="email"
                            />
                        </FormField>

                        <FormField label="Phone">
                            <input
                                className={inputCls}
                                type="tel"
                                value={fields.phone}
                                onChange={(e) => setField("phone", e.target.value)}
                                placeholder="+91 98765 43210"
                                autoComplete="tel"
                            />
                        </FormField>

                        <FormField label="Current title">
                            <input
                                className={inputCls}
                                value={fields.currentTitle}
                                onChange={(e) => setField("currentTitle", e.target.value)}
                                placeholder="Software Engineer"
                            />
                        </FormField>

                        <FormField label="Current employer">
                            <input
                                className={inputCls}
                                value={fields.currentEmployer}
                                onChange={(e) => setField("currentEmployer", e.target.value)}
                                placeholder="Acme Corp"
                            />
                        </FormField>

                        <div className="grid grid-cols-2 gap-3">
                            <FormField label="Experience (months)">
                                <input
                                    className={inputCls}
                                    type="number"
                                    min={0}
                                    value={fields.totalExperienceMonths}
                                    onChange={(e) => setField("totalExperienceMonths", e.target.value)}
                                    placeholder="24"
                                />
                            </FormField>
                            <FormField label="Notice period (days)">
                                <input
                                    className={inputCls}
                                    type="number"
                                    min={0}
                                    value={fields.noticePeriodDays}
                                    onChange={(e) => setField("noticePeriodDays", e.target.value)}
                                    placeholder="30"
                                />
                            </FormField>
                        </div>

                        <FormField label="Expected CTC (annual)">
                            <input
                                className={inputCls}
                                type="number"
                                min={0}
                                value={fields.expectedCtc}
                                onChange={(e) => setField("expectedCtc", e.target.value)}
                                placeholder="600000"
                            />
                        </FormField>

                        <FormField label="Cover letter">
                            <textarea
                                className={`${inputCls} min-h-[80px] resize-y`}
                                value={fields.coverLetter}
                                onChange={(e) => setField("coverLetter", e.target.value)}
                                placeholder="Tell us why you're a great fit…"
                                rows={3}
                            />
                        </FormField>

                        {customFields.map((cf) => (
                            <CustomQuestion
                                key={cf.id}
                                field={cf}
                                value={customAnswers[cf.id] ?? ""}
                                onChange={(v) => setCustomAnswers((prev) => ({ ...prev, [cf.id]: v }))}
                            />
                        ))}

                        <div className="flex items-start gap-2">
                            <input
                                id="consent-checkbox"
                                type="checkbox"
                                className="mt-0.5 size-4 rounded border-gray-300 accent-blue-600 dark:border-gray-600"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                required
                            />
                            <label
                                htmlFor="consent-checkbox"
                                className="cursor-pointer text-sm text-gray-600 dark:text-gray-400"
                            >
                                I consent to this organisation storing and processing my personal data for recruitment
                                purposes. *
                            </label>
                        </div>

                        {submitError && (
                            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                                {submitError}
                            </p>
                        )}

                        {/* Honeypot — visually hidden; bots may auto-fill it */}
                        <input
                            ref={honeypotRef}
                            name="website"
                            type="text"
                            className="absolute h-px w-px overflow-hidden opacity-0"
                            tabIndex={-1}
                            autoComplete="off"
                            aria-hidden="true"
                        />

                        <Button type="submit" disabled={!consent} loading={submitting} className="w-full">
                            Submit application
                        </Button>
                    </form>
                </div>
            </div>
        </div>
    );
}

function FormField({
    label,
    required,
    children,
}: {
    label: string;
    required?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {required ? `${label} *` : label}
            </label>
            {children}
        </div>
    );
}

function CustomQuestion({
    field,
    value,
    onChange,
}: {
    field: ApplyFormField;
    value: string;
    onChange: (v: string) => void;
}) {
    return (
        <FormField label={field.label} required={field.required}>
            {field.type === "select" || field.type === "boolean" ? (
                <select
                    className={inputCls}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    required={field.required}
                >
                    <option value="">Select…</option>
                    {field.type === "boolean" ? (
                        <>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                        </>
                    ) : (
                        (field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                                {opt}
                            </option>
                        ))
                    )}
                </select>
            ) : field.type === "date" ? (
                <DatePickerField
                    value={value || null}
                    onChange={(v) => onChange(v)}
                />
            ) : field.type === "number" ? (
                <input
                    className={inputCls}
                    type="number"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    required={field.required}
                />
            ) : (
                <input
                    className={inputCls}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    required={field.required}
                />
            )}
        </FormField>
    );
}

function formatSalary(salary: PublicJobPosting["salary"]): string | null {
    if (!salary) return null;
    const { min, max, currency } = salary;
    if (!min && !max) return null;
    const fmt = (n: number) => {
        if (n >= 100000) return `${(n / 100000).toFixed(0)}L`;
        if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
        return String(n);
    };
    if (min && max) return `${currency} ${fmt(min)}–${fmt(max)} / yr`;
    if (min) return `${currency} ${fmt(min)}+ / yr`;
    return `Up to ${currency} ${fmt(max!)} / yr`;
}

function formatEmploymentType(type: string): string {
    return type.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
