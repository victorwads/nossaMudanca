import path from 'node:path';
import { readdirSync, existsSync } from 'node:fs';
import ts from 'typescript';

/** Resolve public exports and JSX tags through the TypeScript symbol graph. */
export function missingPreviewComponents(root, configFile) {
  const config = ts.readConfigFile(configFile, ts.sys.readFile);
  if (config.error)
    throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configFile));
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const checker = program.getTypeChecker();
  const canonical = (symbol) =>
    symbol && (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
  const groups = readdirSync(root, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && entry.name !== 'preview',
  );
  const components = [];
  for (const group of groups) {
    const index = ['index.tsx', 'index.ts']
      .map((name) => path.join(root, group.name, name))
      .find(existsSync);
    const source = index && program.getSourceFile(index);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) continue;
    for (const exported of checker.getExportsOfModule(module)) {
      if (!/^[A-Z]/.test(exported.name)) continue;
      const symbol = canonical(exported);
      if (!symbol?.valueDeclaration) continue;
      const type = checker.getTypeOfSymbolAtLocation(symbol, symbol.valueDeclaration);
      if (type.getCallSignatures().length)
        components.push({ name: `${group.name}/${exported.name}`, symbol });
    }
  }
  const rendered = new Set();
  for (const source of program.getSourceFiles()) {
    if (
      !source.fileName.startsWith(path.join(root, 'preview') + path.sep) ||
      !source.fileName.endsWith('.tsx') ||
      path.basename(source.fileName) === 'catalog.tsx'
    )
      continue;
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const symbol = canonical(checker.getSymbolAtLocation(node.tagName));
        if (symbol) rendered.add(symbol);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return components
    .filter(({ symbol }) => !rendered.has(symbol))
    .map(({ name }) => name)
    .sort();
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { missing: 'Public component {{name}} needs a rendered design-system preview.' },
  },
  create(context) {
    if (!context.filename.endsWith('/design-system/preview/catalog.tsx')) return {};
    return {
      Program(node) {
        const cwd = context.cwd;
        for (const name of missingPreviewComponents(
          path.resolve(cwd, 'src/shared/design-system'),
          path.resolve(cwd, 'tsconfig.app.json'),
        )) {
          context.report({ node, messageId: 'missing', data: { name } });
        }
      },
    };
  },
};
