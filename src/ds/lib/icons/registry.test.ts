import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keeniconFor } from './biToKeenicon';
import { iconFor, registeredNames } from './registry';

const SRC = join(__dirname, '..', '..', '..');
// The v2 kit imports Lucide components directly and never resolves a registry name; its
// cva maps (`icon: 'size-9'`) look like icon options to the scan below.
const V2_KIT = join(SRC, 'ds');

function tsxFiles(dir: string, out: string[] = []): string[] {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name !== 'node_modules' && full !== V2_KIT) tsxFiles(full, out);
        } else if (entry.name.endsWith('.tsx')) {
            out.push(full);
        }
    }
    return out;
}

/** Static icon-name literals only — a template literal has no name to check at rest. */
function iconNamesIn(source: string): string[] {
    const names: string[] = [];
    for (const [, name] of source.matchAll(/<AppIcon[^>]*?\sname=\{?"([a-z0-9-]+)"/g)) names.push(name);
    for (const [, name] of source.matchAll(/<KTIcon[^>]*?\siconName=\{?"([a-z0-9-]+)"/g)) names.push(name);
    // Names that reach an icon through an OPTIONS ARRAY or lookup map rather than JSX —
    // `{ value: 'table', icon: 'burger-menu-1' }`. Scanning JSX alone missed every one of
    // them, so the font migration left the Tasks board's Table toggle rendering a blank
    // button, and ~40 others like it, with the suite green.
    // `bi-*` names are checked too: the icon font is gone, and a kit IconSlot resolves them
    // through this registry, so an unmapped one (Salary's "Deduction Rules" tab) drew nothing.
    for (const [, , name] of source.matchAll(/(?:^|[\s,{(])(icon|iconName)\s*:\s*['"]([a-z0-9-]{3,})['"]/g)) {
        names.push(name);
    }
    // Names chosen INSIDE a JSX expression — `iconName={enabled ? 'a' : 'b'}`. The two
    // patterns above want the quote to follow the `=` or the `:` directly, so a ternary hid
    // both of its branches from them: that is how the nav-style toggle shipped rendering an
    // empty circle in shell mode. Every quoted literal inside the braces is a candidate name.
    for (const [, , expr] of source.matchAll(/<(AppIcon|KTIcon)[^>]*?\s(?:icon)?[nN]ame=\{([^}]*)\}/g)) {
        // Only the BRANCHES of the ternary, i.e. a literal sitting after `?` or `:`. Taking
        // every literal in the expression also swept up the operand being tested against —
        // `mode === 'dark' ? …` reported "dark" as a missing icon.
        for (const [, name] of expr.matchAll(/[?:]\s*['"]([a-z0-9-]{3,})['"]/g)) {
            names.push(name);
        }
    }
    return names;
}

describe('icon registry', () => {
    it('resolves every icon name written at a call site', () => {
        const missing = new Map<string, string>();
        for (const file of tsxFiles(SRC)) {
            for (const name of iconNamesIn(readFileSync(file, 'utf8'))) {
                if (!iconFor(name)) missing.set(name, file.slice(SRC.length + 1));
            }
        }
        // Reported as name -> first file, so a failure says what to add and where it is used.
        expect(Object.fromEntries(missing)).toEqual({});
    });

    it('points every registered name at a real component', () => {
        // Guards the upgrade path: Lucide renames icons between majors (HelpCircle became
        // CircleQuestionMark, Filter became Funnel), and a dropped export lands here as
        // `undefined` rather than as a blank square someone notices in production.
        //
        // Checked for presence, not for `typeof === 'function'` — Lucide wraps its icons in
        // `forwardRef`, so a perfectly good icon is an object.
        const broken = registeredNames().filter((name) => !iconFor(name));
        expect(broken).toEqual([]);
    });

    it("ignores inherited Object.prototype keys", () => {
        // A stored name is data. "constructor" must not resolve to Object itself.
        for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
            expect(iconFor(name), name).toBeNull();
        }
    });

    it("keeniconFor ignores inherited Object.prototype keys", () => {
        for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
            expect(keeniconFor(name), name).toBeNull();
        }
    });
});
