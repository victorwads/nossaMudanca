/**
 * Fronteiras de import entre camadas:
 * - fora do DS, o Design System só é consumido por `@design/<grupo>` (ou `@design/tokens/*.css`);
 * - `src/shared/**` não depende de `src/modules/**` nem `src/app/**` (exceto a composição do catálogo i18n);
 * - um módulo só importa a API pública de outro: index, router, navigation e i18n.
 */
import { forEachModuleSource, projectPath, resolveSpecifier, stripIndex } from './paths.js';

const DS = 'src/shared/design-system';
const PUBLIC_MODULE_ENTRY =
  /^src\/modules\/[\w-]+(?:\/(?:index|router|navigation|i18n(?:\/[\w-]+)?))?$/;

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Restringe imports entre Design System, shared e módulos.' },
    schema: [],
    messages: {
      designSurface:
        'Import interno do Design System ({{source}}). Use a superfície pública do grupo: @design/<grupo>.',
      sharedToProduct:
        'src/shared não pode importar produto ({{source}}). Inverta a dependência via contrato em shared.',
      crossModule:
        'O módulo "{{from}}" importa um interno de "{{to}}" ({{source}}). Use a API pública: @/modules/{{to}} (index), router, navigation ou i18n.',
    },
  },
  create(context) {
    const file = projectPath(context.filename, context.cwd);
    if (!file.startsWith('src/')) return {};
    const inDesignSystem = file.startsWith(DS + '/');
    const inShared = file.startsWith('src/shared/') && !file.startsWith('src/shared/i18n/');
    const fromModule = /^src\/modules\/([\w-]+)\//.exec(file)?.[1];

    return forEachModuleSource((node, source) => {
      const target = resolveSpecifier(source, file);
      if (!target) return;
      const bare = stripIndex(target);

      if (!inDesignSystem && (bare === DS || bare.startsWith(DS + '/'))) {
        const rest = bare.slice(DS.length + 1);
        const isGroup = /^[\w-]+$/.test(rest) && source.startsWith('@design/');
        const isTokenCss = /^tokens\/[\w.-]+\.css$/.test(rest);
        const isViewerCatalog =
          file.startsWith('src/shared/i18n/') &&
          /^@design\/viewer3d\/i18n\/(base|pt|en)$/.test(source);
        if (!isGroup && !isTokenCss && !isViewerCatalog)
          context.report({ node, messageId: 'designSurface', data: { source } });
      }

      if (inShared && /^src\/(modules|app)(\/|$)/.test(bare)) {
        context.report({ node, messageId: 'sharedToProduct', data: { source } });
      }

      const toModule = /^src\/modules\/([\w-]+)/.exec(bare)?.[1];
      if (fromModule && toModule && toModule !== fromModule && !PUBLIC_MODULE_ENTRY.test(bare)) {
        context.report({
          node,
          messageId: 'crossModule',
          data: { source, from: fromModule, to: toModule },
        });
      }
    });
  },
};
