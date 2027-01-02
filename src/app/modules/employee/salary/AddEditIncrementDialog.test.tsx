// @vitest-environment jsdom
/**
 * The increment dialog on the kit: pay entered as a rate in a unit (hourly / daily / monthly / annual).
 * The server owns every rule; these check what the admin sees and what is sent.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { KitProvider } from '@/ds/provider';
import type { IncrementRecord } from '@services/incrementService';

vi.mock('@redux/store', () => ({ store: { getState: () => ({}) } }));

const createSalaryHistory = vi.fn();
const updateSalaryHistory = vi.fn();
const fetchConfiguration = vi.fn();
vi.mock('@services/company', () => ({
    createSalaryHistory: (...a: unknown[]) => createSalaryHistory(...a),
    updateSalaryHistory: (...a: unknown[]) => updateSalaryHistory(...a),
    deleteSalaryHistory: vi.fn(),
    fetchConfiguration: (...a: unknown[]) => fetchConfiguration(...a),
}));
vi.mock('@services/employee', () => ({ fetchAllEmployeeSalaryAllTimeDateRage: vi.fn() }));
vi.mock('@hooks/useCurrency', () => ({ useCurrencyCode: () => 'INR' }));
const toast = vi.fn();
vi.mock('@app/modules/common/components/ui/feedback', () => ({ toast: (...a: unknown[]) => toast(...a) }));

const { default: AddEditIncrementDialog, BASIS_SWITCH_HINT } = await import('./AddEditIncrementDialog');

/** A legacy row: no stored basis, so it reads as ANNUAL at its annual CTC. */
const legacyAnnual: IncrementRecord = {
    id: 'r1',
    effectiveDate: '2026-04-01',
    previousSalary: 0,
    newSalary: 50000,
    incrementAmount: 0,
    incrementPercentage: 0,
    createdAt: '2026-04-01',
    payBasis: 'ANNUAL',
    rateAmount: 600000,
    annualProjection: 600000,
};

const renderDialog = (props: Partial<React.ComponentProps<typeof AddEditIncrementDialog>> = {}) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onClose = vi.fn();
    render(
        <QueryClientProvider client={client}>
            <KitProvider>
                <AddEditIncrementDialog
                    open
                    onClose={onClose}
                    employeeId="emp-1"
                    employeeName="Meera Joshi"
                    history={[legacyAnnual]}
                    joiningDate="2025-01-15"
                    {...props}
                />
            </KitProvider>
        </QueryClientProvider>,
    );
    return { onClose };
};

const submitButton = () => screen.getByRole('button', { name: /create increment|save changes/i });

const chooseUnit = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
    await user.click(screen.getByRole('combobox', { name: 'Paid Per' }));
    await user.click(await screen.findByRole('option', { name: label }));
};

beforeAll(() => {
    // The kit Select's popup animates through Motion, which jsdom cannot do: inert stand-ins (as RecordPaymentModal.test).
    (globalThis as { SVGGeometryElement?: unknown }).SVGGeometryElement ??= class {};
    Element.prototype.getAnimations ??= () => [];
    Element.prototype.animate ??= function animate() {
        const done = Promise.resolve();
        return { finished: done, ready: done, cancel() {}, finish() {}, pause() {}, play() {}, onfinish: null, addEventListener() {}, removeEventListener() {} } as unknown as Animation;
    };
});

beforeEach(() => {
    vi.clearAllMocks();
    createSalaryHistory.mockResolvedValue({});
    updateSalaryHistory.mockResolvedValue({});
    fetchConfiguration.mockResolvedValue({ data: { configuration: { configuration: JSON.stringify({ defaultBasis: 'ANNUAL' }) } } });
});
afterEach(cleanup);

describe('AddEditIncrementDialog', () => {
    test('editing a legacy ANNUAL row shows its annual amount, not a monthly re-reading', async () => {
        renderDialog({ record: legacyAnnual });
        const amount = await screen.findByRole('textbox', { name: /^Annual CTC$/i });
        expect((amount as HTMLInputElement).value).toMatch(/6,00,000/);
        expect(screen.queryByText(/New Monthly Salary/i)).toBeNull();
    });

    test('shows the salary in force today, in both units, before anything is typed', async () => {
        renderDialog({ history: [{ ...legacyAnnual, effectiveDate: '2025-04-01' }] });
        const card = await screen.findByRole('region', { name: 'Pay change' });
        expect(card.textContent).toMatch(/6,00,000\s*\/ year/);
        expect(card.textContent).toMatch(/50,000 \/ month/);
        expect(card.textContent).toMatch(/since Apr 2025/);
        expect(within(card).getByText('Enter the new pay below.')).toBeTruthy();
    });

    test('typing a new figure shows the change against the pay it replaces', async () => {
        const user = userEvent.setup();
        renderDialog({ history: [{ ...legacyAnnual, effectiveDate: '2025-04-01' }] });
        await user.type(await screen.findByRole('textbox', { name: /^Annual CTC$/i }), '720000');
        await user.tab(); // the number field commits on blur
        const card = await screen.findByRole('region', { name: 'Pay change' });
        await waitFor(() => expect(card.textContent).toMatch(/Increment \+/));
        expect(card.textContent).toMatch(/\+20%/);
    });

    test('with no history it says there is no salary on record', async () => {
        renderDialog({ history: [] });
        expect(await screen.findByText('No salary on record yet.')).toBeTruthy();
    });

    test('a new revision starts on the org default basis', async () => {
        fetchConfiguration.mockResolvedValue({ data: { configuration: { configuration: JSON.stringify({ defaultBasis: 'MONTHLY' }) } } });
        renderDialog();
        expect(await screen.findByRole('textbox', { name: /^Monthly salary$/i })).toBeTruthy();
    });

    test('switching to Hourly relabels the amount and flags the basis change', async () => {
        const user = userEvent.setup();
        renderDialog();
        await screen.findByRole('textbox', { name: /^Annual CTC$/i });
        await chooseUnit(user, 'Hourly');
        expect(await screen.findByRole('textbox', { name: /^Hourly rate$/i })).toBeTruthy();
        // Assert on the component's own exported constant, not a re-typed copy of it. 638497d9
        // renamed the label to "pay-type" and this literal silently went stale; the export exists
        // precisely so the wording lives in one place.
        expect(screen.getByText(BASIS_SWITCH_HINT)).toBeTruthy();
    });

    test('submitting HOURLY 150 sends the rate and its basis, no ctcInLpa', async () => {
        const user = userEvent.setup();
        renderDialog();
        await screen.findByRole('textbox', { name: /^Annual CTC$/i });
        await chooseUnit(user, 'Hourly');
        const amount = await screen.findByRole('textbox', { name: /^Hourly rate$/i });
        await user.type(amount, '150');
        await user.tab();
        await user.click(submitButton());

        await waitFor(() => expect(createSalaryHistory).toHaveBeenCalledTimes(1));
        const body = createSalaryHistory.mock.calls[0][0];
        expect(body).toMatchObject({ employeeId: 'emp-1', payBasis: 'HOURLY', rateAmount: 150 });
        expect(body).not.toHaveProperty('ctcInLpa');
        expect(body.effectiveFrom).toMatch(/-01$/);
        await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ icon: 'success' })));
    });

    test("a refused save shows the server's detail inside the form", async () => {
        const detail = 'Changing pay basis from ANNUAL to HOURLY must start on the 1st of a month (got 2026-04-15).';
        createSalaryHistory.mockRejectedValue({ response: { status: 400, data: { detail } } });
        const user = userEvent.setup();
        const { onClose } = renderDialog();
        await chooseUnit(user, 'Hourly');
        const amount = await screen.findByRole('textbox', { name: /^Hourly rate$/i });
        await user.type(amount, '150');
        await user.tab();
        await user.click(submitButton());

        const dialog = screen.getByRole('dialog', { name: /add increment/i });
        expect(await within(dialog).findByText(detail)).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();
        expect(toast).not.toHaveBeenCalled();
    });

    test('editing a legacy ANNUAL row and saving unchanged sends the exact stored rate back', async () => {
        const user = userEvent.setup();
        renderDialog({ record: legacyAnnual });
        const amount = await screen.findByRole('textbox', { name: /^Annual CTC$/i });
        expect((amount as HTMLInputElement).value).toMatch(/6,00,000/);
        await user.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(updateSalaryHistory).toHaveBeenCalledTimes(1));
        const [id, body] = updateSalaryHistory.mock.calls[0];
        expect(id).toBe('r1');
        expect(body).toMatchObject({ employeeId: 'emp-1', payBasis: 'ANNUAL', rateAmount: 600000, ctcInLpa: 600000 });
        expect(body.effectiveFrom).toBe('2026-04-01');
    });

    test('submit is never disabled; an empty amount is explained inline instead', async () => {
        const user = userEvent.setup();
        renderDialog();
        await screen.findByRole('textbox', { name: /^Annual CTC$/i });
        expect((submitButton() as HTMLButtonElement).disabled).toBe(false);
        await user.click(submitButton());
        expect(await screen.findByText('Enter an amount greater than zero.')).toBeTruthy();
        expect((submitButton() as HTMLButtonElement).disabled).toBe(false);
        expect(createSalaryHistory).not.toHaveBeenCalled();
    });
});
