/**
 * Camadas de tela: `*.page.tsx` só renderiza o estado do ViewModel e liga suas ações.
 * - ViewModels são `*.viewmodel.ts` (sem JSX);
 * - pages não importam services/repositórios/infra (firebase) nem usam estado, efeitos ou async;
 * - componentes visuais do Design System não importam services, ViewModels nem módulos.
 */
import { forEachModuleSource, projectPath, resolveSpecifier } from './paths.js';

const STATE_HOOKS = new Set(['useState', 'useReducer', 'useEffect', 'useLayoutEffect']);
const INFRA = /(^|\/)(services|repositories|infra)(\/|$)|[Rr]epository$|[Ss]ervice$/;
const INFRA_PACKAGES = /^(firebase|@firebase)(\/|$)/;

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Separa Page (apresentação) de ViewModel (estado/orquestração) e de serviços.',
    },
    schema: [],
    messages: {
      viewModelExtension:
        'ViewModel deve ser .viewmodel.ts, sem JSX. Mova a apresentação para a page.',
      pageImport:
        'Page não importa serviços/infra ({{source}}). Consuma o estado e as ações do ViewModel colocalizado.',
      pageLogic:
        '{{construct}} em .page.tsx. Estado, efeitos e trabalho assíncrono pertencem ao ViewModel.',
      designImport:
        'Design System não importa produto/serviços ({{source}}). Receba valores e callbacks por props.',
    },
  },
  create(context) {
    const file = projectPath(context.filename, context.cwd);
    if (/\.viewmodel\.tsx$/.test(file)) {
      return { Program: (node) => context.report({ node, messageId: 'viewModelExtension' }) };
    }
    const inDesignSystem = file.startsWith('src/shared/design-system/');
    const page = /\.page\.tsx?$/.test(file);
    if (!page && !inDesignSystem) return {};

    const imports = forEachModuleSource((node, source) => {
      const target = resolveSpecifier(source, file);
      if (
        page &&
        (INFRA_PACKAGES.test(source) ||
          (target && INFRA.test(target.replace(/\.(tsx?|jsx?)$/, ''))))
      ) {
        context.report({ node, messageId: 'pageImport', data: { source } });
      }
      if (
        inDesignSystem &&
        (INFRA_PACKAGES.test(source) ||
          (target &&
            (/^src\/(modules|app)(\/|$)/.test(target) ||
              INFRA.test(target) ||
              /\.viewmodel$/.test(target))))
      ) {
        context.report({ node, messageId: 'designImport', data: { source } });
      }
    });
    if (!page) return imports;

    const hookAliases = new Map();
    const logic = (node, construct) =>
      context.report({ node, messageId: 'pageLogic', data: { construct } });
    const memberName = (node) => (node.computed ? node.property.value : node.property.name);
    return {
      ...imports,
      ImportDeclaration(node) {
        imports.ImportDeclaration(node);
        if (node.source.value !== 'react') return;
        for (const spec of node.specifiers) {
          if (spec.type === 'ImportSpecifier') hookAliases.set(spec.local.name, spec.imported.name);
        }
      },
      TryStatement: (node) => logic(node, 'try/catch'),
      AwaitExpression: (node) => logic(node, 'await'),
      ':function[async=true]': (node) => logic(node, 'Função async'),
      NewExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'Promise')
          logic(node, 'new Promise()');
      },
      CallExpression(node) {
        const { callee } = node;
        if (callee.type === 'Identifier' && STATE_HOOKS.has(hookAliases.get(callee.name) ?? '')) {
          logic(node, hookAliases.get(callee.name) + '()');
        }
        if (callee.type !== 'MemberExpression') return;
        const name = memberName(callee);
        if (['then', 'catch', 'finally'].includes(name)) logic(node, '.' + name + '()');
        if (
          callee.object.type === 'Identifier' &&
          callee.object.name === 'React' &&
          STATE_HOOKS.has(name)
        ) {
          logic(node, 'React.' + name + '()');
        }
        if (callee.object.type === 'Identifier' && callee.object.name === 'Promise')
          logic(node, 'Promise.' + name + '()');
      },
    };
  },
};
