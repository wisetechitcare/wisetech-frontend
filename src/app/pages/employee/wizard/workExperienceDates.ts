import dayjs from "dayjs";
import * as Yup from "yup";

interface Job {
  companyName?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
  isCurrentEmployer?: boolean;
}

export interface WorkExperienceContext {
  dateOfBirth?: string | null;
  dateOfJoining?: string | null;
  rejoinHistory?: Array<{ dateOfReJoining?: string | null }> | null;
}

type DateErrors = { fromDate?: string; toDate?: string };

const OPEN_END = "9999-12-31";
const day = (value?: string | null) => (value ? String(value).slice(0, 10) : "");
const show = (iso: string) => dayjs(iso).format("DD MMM YYYY");

/**
 * The days a previous job can cover. It ends by the day they joined us; someone who left and
 * rejoined may have worked elsewhere in between, so the latest joining date counts. That day can
 * be ahead (a new joiner serving notice), but no job starts in the future.
 */
export const workExperienceBounds = (ctx: WorkExperienceContext, today = dayjs().format("YYYY-MM-DD")) => {
  const joinings = [day(ctx.dateOfJoining), ...(ctx.rejoinHistory ?? []).map((r) => day(r?.dateOfReJoining))];
  const joined = joinings.reduce((a, b) => (b > a ? b : a), "");
  const latestEnd = joined || today;
  return { earliest: day(ctx.dateOfBirth), joined, latestEnd, latestStart: latestEnd < today ? latestEnd : today };
};

/** One entry per job, empty when its dates are fine. A job with no dates at all is allowed. */
export const workExperienceDateErrors = (
  jobs: Job[], ctx: WorkExperienceContext, today = dayjs().format("YYYY-MM-DD"),
): DateErrors[] => {
  const { earliest, joined, latestEnd, latestStart } = workExperienceBounds(ctx, today);

  const errors = jobs.map((job): DateErrors => {
    const from = day(job?.fromDate);
    const to = job?.isCurrentEmployer ? "" : day(job?.toDate);
    if (!from) return to || job?.isCurrentEmployer ? { fromDate: "From Date is required" } : {};

    const found: DateErrors = {};
    if (earliest && from <= earliest) found.fromDate = "From Date must be after the date of birth";
    else if (from > today) found.fromDate = "From Date cannot be in the future";
    else if (from > latestStart) found.fromDate = `From Date must be on or before the joining date (${show(joined)})`;

    if (!to) {
      if (!job.isCurrentEmployer) found.toDate = 'To Date is required, or tick "Currently work here"';
    } else if (to < from) found.toDate = "To Date cannot be before From Date";
    else if (to > latestEnd) {
      found.toDate = joined ? `To Date must be on or before the joining date (${show(joined)})` : "To Date cannot be in the future";
    }
    return found;
  });

  // Leaving one job and starting the next on the same day is fine; anything more is an overlap.
  const isValid = (i: number) => day(jobs[i]?.fromDate) && !errors[i].fromDate && !errors[i].toDate;
  const endOf = (job: Job) => (job.isCurrentEmployer ? OPEN_END : day(job.toDate));
  jobs.forEach((job, i) => {
    if (!isValid(i)) return;
    const clash = jobs.findIndex((other, j) =>
      j < i && isValid(j) && day(job.fromDate) < endOf(other) && day(other.fromDate) < endOf(job));
    if (clash === -1) return;
    const name = jobs[clash].companyName ? ` (${jobs[clash].companyName})` : "";
    errors[i].fromDate = `These dates overlap with Experience ${clash + 1}${name}`;
  });
  return errors;
};

/** For the `workExpInfo` array of a form that also holds the birth and joining dates. */
export const workExperienceDatesTest = {
  name: "work-experience-dates",
  test(jobs: unknown, ctx: Yup.TestContext) {
    const found = workExperienceDateErrors((jobs as Job[] | undefined) ?? [], (ctx.parent ?? {}) as WorkExperienceContext)
      .flatMap((row, i) => Object.entries(row).map(([field, message]) =>
        ctx.createError({ path: `${ctx.path}[${i}].${field}`, message })));
    return found.length ? new Yup.ValidationError(found) : true;
  },
};
