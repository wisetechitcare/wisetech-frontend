import { afterEach, beforeEach, describe, expect, it, vi, type Mocked } from "vitest";

import { CaseSession, CaseStatus, type CaseApi } from "./case-session";

const refused = (code: string) => ({ response: { status: 409, data: { meta: { code } } } });
const offline = () => new Error("Network Error");
const body = (text: string) => ({ values: { text }, personName: text, expectedJoiningDate: null });

const setup = (over: Partial<Mocked<CaseApi>> = {}) => {
  const api: Mocked<CaseApi> = {
    start: vi.fn<CaseApi["start"]>(async () => ({ revision: 0 })),
    load: vi.fn<CaseApi["load"]>(async () => ({ revision: 0, draft: null })),
    saveDraft: vi.fn<CaseApi["saveDraft"]>(async (_id, { revision }) => ({ revision: revision + 1 })),
    activate: vi.fn<CaseApi["activate"]>(async () => ({ id: "emp-1", userId: "user-1", warnings: [] })),
    ...over,
  };
  const statuses: CaseStatus[] = [];
  const session = new CaseSession(api, { onStatus: (status) => statuses.push(status) });
  return { api, session, statuses };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("CaseSession", () => {
  it("opens the case with the first save, once, and saves with the running revision", async () => {
    const { api, session, statuses } = setup();
    expect(api.start).not.toHaveBeenCalled();
    session.save(body("a"));
    await session.flush();
    session.save(body("b"));
    await session.flush();
    expect(api.start).toHaveBeenCalledTimes(1);
    expect(api.saveDraft.mock.calls.map(([, input]) => input.revision)).toEqual([0, 1]);
    expect(statuses.at(-1)).toBe(CaseStatus.SAVED);
  });

  it("never runs two saves at once and skips the versions in between", async () => {
    const answers: Array<() => void> = [];
    const { api, session } = setup({
      saveDraft: vi.fn((_id, { revision }) => new Promise<{ revision: number }>((resolve) => answers.push(() => resolve({ revision: revision + 1 })))),
    });
    session.save(body("a"));
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    session.save(body("ab"));
    session.save(body("abc"));
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
    answers[0]();
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]();
    await session.flush();
    expect(api.saveDraft.mock.calls[1][1]).toMatchObject({ revision: 1, personName: "abc" });
    expect(api.saveDraft).toHaveBeenCalledTimes(2);
  });

  it("keeps an unsaved form and tries again by itself when the connection fails", async () => {
    const { api, session, statuses } = setup();
    api.saveDraft.mockRejectedValueOnce(offline());
    session.save(body("a"));
    expect(await session.flush()).toBe(false);
    expect(statuses.at(-1)).toBe(CaseStatus.FAILED);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await session.flush()).toBe(true);
    expect(api.saveDraft.mock.calls[1][1]).toMatchObject({ personName: "a" });
  });

  it("stops, without overwriting, when someone else saved a newer version", async () => {
    const { api, session, statuses } = setup({ load: vi.fn(async () => ({ revision: 4, draft: { savedBy: "another-tab" } })) });
    api.saveDraft.mockRejectedValueOnce(refused("DRAFT_STALE"));
    session.save(body("a"));
    expect(await session.flush()).toBe(false);
    expect(statuses.at(-1)).toBe(CaseStatus.STALE);
    session.save(body("b"));
    await session.flush();
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
  });

  it("recognises its own save whose answer was lost, and carries on", async () => {
    const { api, session } = setup();
    let stored: unknown = null;
    api.saveDraft.mockImplementationOnce(async (_id, input) => {
      stored = (input as { draft: unknown }).draft;
      throw offline();
    });
    api.load.mockImplementation(async () => ({ revision: 1, draft: stored as never }));
    session.save(body("a"));
    await session.flush();
    api.saveDraft.mockRejectedValueOnce(refused("DRAFT_STALE"));
    session.save(body("ab"));
    expect(await session.flush()).toBe(true);
    expect(api.saveDraft.mock.calls.at(-1)?.[1]).toMatchObject({ revision: 1, personName: "ab" });
  });

  it("stops when the onboarding was cancelled or finished elsewhere", async () => {
    const { api, session, statuses } = setup();
    api.saveDraft.mockRejectedValueOnce(refused("CASE_CLOSED"));
    session.save(body("a"));
    expect(await session.flush()).toBe(false);
    expect(statuses.at(-1)).toBe(CaseStatus.CLOSED);
  });

  it("activates with the latest revision, after the running save, and saves nothing afterwards", async () => {
    const { api, session } = setup();
    session.save(body("a"));
    const hired = await session.activate({ employee: {} });
    expect(hired.id).toBe("emp-1");
    expect(api.activate).toHaveBeenCalledWith(expect.any(String), { revision: 1, employee: {} });
    session.save(body("late"));
    await session.flush();
    expect(api.saveDraft).toHaveBeenCalledTimes(1);
  });

  it("a refused activation leaves the form saving as before", async () => {
    const { api, session } = setup();
    api.activate.mockRejectedValueOnce({ response: { status: 400, data: { detail: "Personal Email ID already exists" } } });
    await expect(session.activate({ employee: {} })).rejects.toBeTruthy();
    session.save(body("fixed"));
    expect(await session.flush()).toBe(true);
  });

  it("an edit that could not be saved before a refused activation is saved afterwards", async () => {
    const { api, session } = setup();
    api.saveDraft.mockRejectedValueOnce(offline());
    api.activate.mockRejectedValueOnce(offline());
    session.save(body("a"));
    await expect(session.activate({})).rejects.toBeTruthy();
    expect(await session.flush()).toBe(true);
    expect(api.saveDraft.mock.calls.at(-1)?.[1]).toMatchObject({ personName: "a" });
  });

  it("continues a case that was already open", async () => {
    const { api } = setup();
    const session = new CaseSession(api, {}, { id: "case-1", revision: 7 });
    session.save(body("a"));
    await session.flush();
    expect(api.start).not.toHaveBeenCalled();
    expect(api.saveDraft).toHaveBeenCalledWith("case-1", expect.objectContaining({ revision: 7 }));
  });
});
