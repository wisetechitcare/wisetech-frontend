import { uid } from "@utils/uid";

/** What the server knows of one onboarding that this screen needs. */
export interface CaseApi {
  start(id: string): Promise<{ revision: number }>;
  load(id: string): Promise<{ revision: number; draft: { savedBy?: string } | null }>;
  saveDraft(id: string, input: DraftBody & { revision: number }): Promise<{ revision: number }>;
  activate(id: string, input: { revision: number } & Record<string, unknown>): Promise<HiredEmployee>;
}

export interface DraftBody {
  draft: { schemaVersion: 1; savedBy: string; values: Record<string, unknown> };
  personName: string | null;
  expectedJoiningDate: string | null;
}

export interface FormSnapshot {
  values: Record<string, unknown>;
  personName: string | null;
  expectedJoiningDate: string | null;
}

export interface HiredEmployee {
  id: string;
  userId: string;
  warnings?: string[];
}

export enum CaseStatus {
  IDLE = "IDLE",
  SAVING = "SAVING",
  SAVED = "SAVED",
  /** Not saved, but the form is kept and the save is tried again. */
  FAILED = "FAILED",
  /** Someone else saved a newer version: saving on would overwrite it. */
  STALE = "STALE",
  /** Cancelled, or joined, from another screen. */
  CLOSED = "CLOSED",
}

interface CaseListener {
  onStatus?: (status: CaseStatus) => void;
  onOpened?: (id: string) => void;
}

const RETRY_MS = 10_000;

const refusalCode = (error: unknown): string | undefined =>
  (error as { response?: { data?: { meta?: { code?: string } } } })?.response?.data?.meta?.code;

/**
 * The browser's side of one onboarding case: opens it, saves the form one request at a time, and confirms the
 * joining. Knows nothing about React or the form's fields.
 */
export class CaseSession {
  readonly id: string;
  private revision: number;
  private opened: Promise<void> | null;
  private pending: DraftBody | null = null;
  private running: Promise<void> | null = null;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private status = CaseStatus.IDLE;
  private finished = false;
  private disposed = false;
  /** Marks this screen's saves, so that its own save is recognised when the answer to it was lost. */
  private readonly savedBy = uid();

  constructor(
    private readonly api: CaseApi,
    private readonly listener: CaseListener = {},
    existing?: { id: string; revision: number },
  ) {
    this.id = existing?.id ?? uid();
    this.revision = existing?.revision ?? 0;
    this.opened = existing ? Promise.resolve() : null;
  }

  /** Whether the server has, or is being given, this case. */
  get isOpen(): boolean {
    return this.opened !== null;
  }

  /** Opens the case on the server if it is not open yet. The id is chosen here, so a repeat cannot open a second one. */
  open(): Promise<void> {
    this.opened ??= this.api.start(this.id).then(
      ({ revision }) => {
        this.revision = revision;
        this.listener.onOpened?.(this.id);
      },
      (error: unknown) => {
        this.opened = null;
        throw error;
      },
    );
    return this.opened;
  }

  save(form: FormSnapshot): void {
    if (this.stopped) return;
    this.pending = {
      draft: { schemaVersion: 1, savedBy: this.savedBy, values: form.values },
      personName: form.personName,
      expectedJoiningDate: form.expectedJoiningDate,
    };
    void this.run();
  }

  /** Waits until everything is stored. False when it could not be. */
  async flush(): Promise<boolean> {
    while (this.running || (this.pending && !this.stopped)) {
      await this.run();
      if (this.status === CaseStatus.FAILED) return false;
    }
    return !this.pending && this.status !== CaseStatus.STALE && this.status !== CaseStatus.CLOSED;
  }

  /** Confirms the joining. Safe to call again after a failure: the case can only ever give one employee. */
  async activate(payload: Record<string, unknown>): Promise<HiredEmployee> {
    await this.open();
    await this.flush();
    clearTimeout(this.retry);
    const join = () => this.api.activate(this.id, { revision: this.revision, ...payload });
    const hired = await join().catch(async (error: unknown) => {
      if (refusalCode(error) === "DRAFT_STALE" && (await this.adoptOwnSave())) return join();
      throw error;
    }).catch((error: unknown) => {
      // Not hired: an edit that could not be saved before is still worth saving.
      if (this.pending) void this.run();
      throw error;
    });
    this.finished = true;
    this.pending = null;
    return hired;
  }

  /** The screen is gone: a last save still goes out, but nothing is tried again. */
  dispose(): void {
    this.disposed = true;
    clearTimeout(this.retry);
  }

  private get stopped(): boolean {
    return this.finished || this.status === CaseStatus.STALE || this.status === CaseStatus.CLOSED;
  }

  private setStatus(status: CaseStatus): void {
    this.status = status;
    this.listener.onStatus?.(status);
  }

  private run(): Promise<void> {
    this.running ??= this.saveAll().finally(() => { this.running = null; });
    return this.running;
  }

  private async saveAll(): Promise<void> {
    clearTimeout(this.retry);
    while (this.pending && !this.stopped) {
      const body = this.pending;
      this.pending = null;
      this.setStatus(CaseStatus.SAVING);
      try {
        await this.open();
        await this.store(body);
      } catch (error) {
        this.pending ??= body;
        const code = refusalCode(error);
        if (code === "DRAFT_STALE" || code === "CASE_CLOSED") {
          this.setStatus(code === "DRAFT_STALE" ? CaseStatus.STALE : CaseStatus.CLOSED);
          return;
        }
        this.setStatus(CaseStatus.FAILED);
        if (!this.disposed) this.retry = setTimeout(() => void this.run(), RETRY_MS);
        return;
      }
      if (!this.pending) this.setStatus(CaseStatus.SAVED);
    }
  }

  private async store(body: DraftBody): Promise<void> {
    const send = async () => {
      this.revision = (await this.api.saveDraft(this.id, { revision: this.revision, ...body })).revision;
    };
    try {
      await send();
    } catch (error) {
      if (refusalCode(error) !== "DRAFT_STALE" || !(await this.adoptOwnSave())) throw error;
      await send();
    }
  }

  /** A save can be stored while its answer is lost. The "newer version" is then this screen's own. */
  private async adoptOwnSave(): Promise<boolean> {
    const { revision, draft } = await this.api.load(this.id);
    if (draft?.savedBy !== this.savedBy) return false;
    this.revision = revision;
    return true;
  }
}
