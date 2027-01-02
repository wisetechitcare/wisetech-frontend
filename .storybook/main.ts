import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';
import { mergeConfig } from 'vite';

/**
 * Every third-party module the v2 kit imports, read from `src/ds` itself — so it is never a second list
 * to keep in sync. Vite pre-bundles these at startup; without it, a module first seen mid-session (a new
 * Animate UI primitive, say) gets re-bundled while the browser still holds the old hash, and the story
 * fails with "Failed to fetch dynamically imported module" (Vite: 504 Outdated Optimize Dep).
 */
function kitDependencies(): string[] {
  // The kit plus Storybook's own screens, which import kit-adjacent packages (e.g. @internationalized/date).
  const roots = ['../src/ds', '../src/storybook'].map((dir) => fileURLToPath(new URL(dir, import.meta.url)));
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
    );
  const deps = new Set<string>();
  for (const file of roots.flatMap(files)) {
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      // Bare package specifiers only: not relative, not the @/ alias, not Storybook's own virtual modules.
      if (/^(\.|@\/|node:|storybook|@storybook\/)/.test(spec)) continue;
      deps.add(spec);
    }
  }
  return [...deps].sort();
}

const config: StorybookConfig = {
  // Explicit roots (docs/Cleaning-docs/STORYBOOK_STRUCTURE.md): Storybook-only pages, the kit, the shared form fields,
  // and app components that document themselves beside their source.
  "stories": [
    "../src/storybook/**/*.mdx",
    "../src/storybook/**/*.stories.@(ts|tsx)",
    "../src/ds/**/*.mdx",
    "../src/ds/**/*.stories.@(ts|tsx)",
    "../src/components/**/*.mdx",
    "../src/components/**/*.stories.@(ts|tsx)",
    "../src/app/**/*.stories.@(ts|tsx)",
    "../src/modules/**/*.stories.@(ts|tsx)"
  ],
  "addons": [
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-mcp",
    "@storybook/addon-vitest",
    "storybook-addon-pseudo-states",
    "@chromatic-com/storybook"
  ],
  "framework": "@storybook/react-vite",
  // Serve public/ as the app does, so stories can use its assets (e.g. the WT logo in /icons).
  "staticDirs": ["../public"],
  // Storybook MCP docs toolset (docs-list / docs-show / docs-show-story) reads this manifest.
  "features": {
    "componentsManifest": true
  },
  // react-router-dom comes in with app components that hold links (Meetings Calendar); the kit does not import it.
  viteFinal: (viteConfig) => mergeConfig(viteConfig, { optimizeDeps: { include: [...kitDependencies(), 'react-router-dom'] } }),
};
export default config;
