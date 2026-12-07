/* The final Button is src/components/common/button (docs/BUTTONS.md, 2026-12-07). The older kit Button and the
 * wrappers over it are frozen: existing files are listed in .eslint-frozen-button-baseline.cjs and only warn;
 * a new import anywhere else fails. */
const WRAPPERS = new Set(['WtButton', 'WtIconButton', 'ActionIconButton', 'WtCloseButton']);
const KIT_NAMES = new Set(['Button', 'buttonVariants']);

module.exports = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { frozen: '`{{name}}` is frozen: use Button / IconButton from @/components/common/button (docs/BUTTONS.md).' },
  },
  create(context) {
    const file = context.getFilename().split(String.fromCharCode(92)).join('/');
    const isKit = (source) =>
      /(^|\/)ds\/ui\/button$/.test(source) ||
      (source === './button' && file.includes('/src/ds/ui/')) ||
      (source === '../ui/button' && file.includes('/src/ds/'));

    return {
      ImportDeclaration(node) {
        if (node.importKind === 'type') return;
        const fromKit = isKit(node.source.value);
        for (const specifier of node.specifiers) {
          if (specifier.importKind === 'type') continue;
          const name = specifier.type === 'ImportSpecifier' ? specifier.imported.name : specifier.local.name;
          if (WRAPPERS.has(name) || (fromKit && KIT_NAMES.has(name))) {
            context.report({ node: specifier, messageId: 'frozen', data: { name } });
          }
        }
      },
    };
  },
};
