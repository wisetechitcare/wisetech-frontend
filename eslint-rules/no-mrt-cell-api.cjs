/**
 * wisetech/no-mrt-cell-api
 *
 * `renderedCellValue` is Material React Table's cell prop. The kit DataTable is TanStack-based
 * and passes `getValue()` instead, so reading it yields `undefined`: the cell renders blank
 * (or a fallback such as "—") while the data is fine. Declaring a local `const renderedCellValue`
 * is allowed; destructuring or reading the prop is not.
 */
'use strict';

const MESSAGE =
  '`renderedCellValue` is Material React Table API and is undefined on the kit DataTable. Use `getValue()` from the cell context.';

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow the Material React Table cell prop renderedCellValue' },
    schema: [],
  },
  create(context) {
    return {
      'ObjectPattern > Property[key.name="renderedCellValue"]'(node) {
        context.report({ node, message: MESSAGE });
      },
      'MemberExpression[computed=false][property.name="renderedCellValue"]'(node) {
        context.report({ node, message: MESSAGE });
      },
    };
  },
};
