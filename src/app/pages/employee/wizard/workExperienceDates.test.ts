import { yupToFormErrors } from "formik";
import { describe, expect, it } from "vitest";
import * as Yup from "yup";

import { workExperienceDateErrors, workExperienceDatesTest } from "./workExperienceDates";

const TODAY = "2026-06-15";
const person = { dateOfBirth: "1995-05-05", dateOfJoining: "2025-06-01" };
const check = (jobs: any[], ctx: any = person) => workExperienceDateErrors(jobs, ctx, TODAY);

describe("workExperienceDateErrors", () => {
  it("accepts no dates, consecutive jobs in any order, and a same-day switch", () => {
    expect(check([{ companyName: "A" }])).toEqual([{}]);
    expect(check([
      { fromDate: "2022-03-31", toDate: "2025-06-01" },
      { fromDate: "2020-01-01", toDate: "2022-03-31" },
    ])).toEqual([{}, {}]);
  });

  it("wants both ends of a job, unless it is the current one", () => {
    expect(check([{ toDate: "2020-01-01" }])[0].fromDate).toMatch(/required/);
    expect(check([{ isCurrentEmployer: true }])[0].fromDate).toMatch(/required/);
    expect(check([{ fromDate: "2020-01-01" }])[0].toDate).toMatch(/required/);
    expect(check([{ fromDate: "2020-01-01", isCurrentEmployer: true }])).toEqual([{}]);
  });

  it("rejects reversed dates and dates outside the person's working life before us", () => {
    expect(check([{ fromDate: "2021-01-01", toDate: "2020-01-01" }])[0].toDate).toMatch(/before From Date/);
    expect(check([{ fromDate: "1990-01-01", toDate: "2020-01-01" }])[0].fromDate).toMatch(/birth/);
    expect(check([{ fromDate: "2020-01-01", toDate: "2025-06-02" }])[0].toDate).toMatch(/joining date \(01 Jun 2025\)/);
    expect(check([{ fromDate: "2025-07-01", toDate: "2025-08-01" }])[0].fromDate).toMatch(/joining date/);
    expect(check([{ fromDate: "2027-01-01", isCurrentEmployer: true }], {})[0].fromDate).toMatch(/future/);
    expect(check([{ fromDate: "2020-01-01", toDate: "2027-01-01" }], {})[0].toDate).toMatch(/future/);
  });

  it("allows a job between leaving and rejoining, and a notice period ending on a future joining date", () => {
    const job = { fromDate: "2025-09-01", toDate: "2026-01-01" };
    expect(check([job], { ...person, rejoinHistory: [{ dateOfReJoining: "2026-02-01" }] })).toEqual([{}]);
    expect(check([{ fromDate: "2020-01-01", toDate: "2026-06-30" }], { dateOfJoining: "2026-07-01" })).toEqual([{}]);
  });

  it("names the job an entry overlaps with", () => {
    const [first, second] = check([
      { companyName: "Alphabet", fromDate: "2020-01-01", toDate: "2022-01-01" },
      { companyName: "Google", fromDate: "2021-01-01", isCurrentEmployer: true },
    ]);
    expect(first).toEqual({});
    expect(second.fromDate).toBe("These dates overlap with Experience 1 (Alphabet)");
  });
});

it("puts each error on its own form field", async () => {
  const schema = Yup.object({ dateOfJoining: Yup.string(), workExpInfo: Yup.array().of(Yup.object()).test(workExperienceDatesTest) });
  const errors: any = await schema
    .validate({ dateOfJoining: "2020-01-01", workExpInfo: [{}, { fromDate: "2019-01-01", toDate: "2018-01-01" }, { toDate: "2018-01-01" }] }, { abortEarly: false })
    .then(() => null, yupToFormErrors);
  expect(errors.workExpInfo[1].toDate).toMatch(/before From Date/);
  expect(errors.workExpInfo[2].fromDate).toMatch(/required/);
});
