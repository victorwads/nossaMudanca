/** Resolução mínima de specifiers para caminhos relativos à raiz do projeto (src/...). */
import path from 'node:path';

export const toPosix = (value) => value.replaceAll('\\', '/');

/** Caminho do arquivo relativo à raiz, começando em `src/` quando aplicável. */
export function projectPath(filename, cwd) {
  const posix = toPosix(filename);
  const index = posix.lastIndexOf('/src/');
  if (index >= 0) return posix.slice(index + 1);
  if (posix.startsWith('src/')) return posix;
  return toPosix(path.relative(cwd, filename));
}

/** Resolve `@/`, `@design/` e imports relativos; retorna null para pacotes externos. */
export function resolveSpecifier(specifier, fromFile) {
  if (specifier.startsWith('@design/')) return 'src/shared/design-system/' + specifier.slice(8);
  if (specifier === '@design') return 'src/shared/design-system';
  if (specifier.startsWith('@/')) return 'src/' + specifier.slice(2);
  if (specifier.startsWith('.'))
    return path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), specifier));
  return null;
}

/** Remove extensão e sufixo `/index` para comparar alvos. */
export const stripIndex = (target) => target.replace(/\.(tsx?|jsx?)$/, '').replace(/\/index$/, '');

/** Chama `check(node, specifier)` para import, export-from, import() dinâmico e require. */
export function forEachModuleSource(check) {
  const visit = (node) => {
    if (node.source && typeof node.source.value === 'string') check(node.source, node.source.value);
  };
  return {
    ImportDeclaration: visit,
    ExportNamedDeclaration: visit,
    ExportAllDeclaration: visit,
    ImportExpression(node) {
      if (node.source.type === 'Literal' && typeof node.source.value === 'string')
        check(node.source, node.source.value);
    },
  };
}
