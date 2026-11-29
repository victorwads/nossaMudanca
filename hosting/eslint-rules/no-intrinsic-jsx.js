/** Fronteira visual web: tags HTML intrínsecas em JSX só existem dentro do Design System. */
import { projectPath } from './paths.js';

const DESIGN_SYSTEM = 'src/shared/design-system/';

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Proíbe tags HTML intrínsecas (<div>, <button>...) fora de src/shared/design-system.',
    },
    schema: [],
    messages: {
      intrinsic:
        'Tag HTML <{{name}}> fora do Design System. Use um componente semântico de @design/<grupo> (ou crie-o em src/shared/design-system).',
    },
  },
  create(context) {
    if (projectPath(context.filename, context.cwd).startsWith(DESIGN_SYSTEM)) return {};
    return {
      JSXOpeningElement(node) {
        const name = node.name;
        let tag = null;
        if (name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name)) tag = name.name;
        else if (name.type === 'JSXNamespacedName')
          tag = name.namespace.name + ':' + name.name.name;
        if (tag) context.report({ node, messageId: 'intrinsic', data: { name: tag } });
      },
    };
  },
};
