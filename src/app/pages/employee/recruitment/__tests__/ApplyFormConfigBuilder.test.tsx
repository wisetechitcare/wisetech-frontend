// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ApplyFormConfig } from '@services/recruitment';
import { ApplyFormConfigBuilder } from '../ApplyFormConfigBuilder';

let latest: ApplyFormConfig;

function Harness() {
    const [value, setValue] = useState<ApplyFormConfig>({
        fields: [{ id: 'f1', type: 'select', label: 'Notice period', required: false, options: [''] }],
    });
    latest = value;
    return <ApplyFormConfigBuilder value={value} onChange={setValue} />;
}

describe('ApplyFormConfigBuilder options', () => {
    it('lets several comma-separated options be typed one after another', async () => {
        render(<Harness />);
        const box = screen.getByRole('textbox', { name: /options/i });
        await userEvent.type(box, 'Yes, No, Maybe later');
        expect((box as HTMLInputElement).value).toBe('Yes, No, Maybe later');
        expect(latest.fields[0].options).toEqual(['Yes', 'No', 'Maybe later']);
    });
});
