/** Casos permitidos/proibidos das regras locais. Rode com `npm run lint:rules`. */
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import plugin from './index.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const rules = plugin.rules;

tester.run('no-intrinsic-jsx', rules['no-intrinsic-jsx'], {
  valid: [
    {
      filename: 'src/shared/design-system/buttons/index.tsx',
      code: 'const B = () => <button type="button" />;',
    },
    {
      filename: 'src/modules/boxes/features/packing/screens/Box.page.tsx',
      code: 'const P = () => <Screen><Text /></Screen>;',
    },
    { filename: 'src/modules/boxes/x.tsx', code: 'const P = () => <ds.Button />;' },
    { filename: 'src/modules/boxes/x.tsx', code: 'const P = () => <></>;' },
  ],
  invalid: [
    {
      filename: 'src/modules/boxes/features/packing/screens/Box.page.tsx',
      code: 'const P = () => <div />;',
      errors: [{ messageId: 'intrinsic' }],
    },
    {
      filename: 'src/main.tsx',
      code: 'const P = () => <Screen><span>x</span></Screen>;',
      errors: [{ messageId: 'intrinsic' }],
    },
    {
      filename: 'src/shared/navigation/x.tsx',
      code: 'const P = () => <svg:path />;',
      errors: [{ messageId: 'intrinsic' }],
    },
  ],
});

tester.run('import-boundaries', rules['import-boundaries'], {
  valid: [
    {
      filename: 'src/modules/boxes/features/packing/screens/Box.page.tsx',
      code: "import { Button } from '@design/buttons';",
    },
    { filename: 'src/main.tsx', code: "import '@design/tokens/styles.css';" },
    {
      filename: 'src/shared/design-system/forms/index.tsx',
      code: "import { Text } from '../typography/index';",
    },
    {
      filename: 'src/modules/boxes/features/packing/screens/Box.page.tsx',
      code: "import { RequireSession } from '@/modules/shell';",
    },
    {
      filename: 'src/modules/labels/router.tsx',
      code: "import { routes } from '@/modules/boxes/router';",
    },
    {
      filename: 'src/modules/labels/i18n/pt.ts',
      code: "import boxes from '@/modules/boxes/i18n/pt';",
    },
    {
      filename: 'src/modules/boxes/index.ts',
      code: "export * from './features/packing/models/box';",
    },
    {
      filename: 'src/shared/i18n/index.ts',
      code: "import shell from '@/modules/shell/i18n/base';",
    },
    { filename: 'src/shared/config/env.ts', code: "import { initializeApp } from 'firebase/app';" },
  ],
  invalid: [
    {
      filename: 'src/modules/boxes/x.tsx',
      code: "import { Button } from '@design/buttons/Button';",
      errors: [{ messageId: 'designSurface' }],
    },
    {
      filename: 'src/modules/boxes/x.tsx',
      code: "import { Button } from '../../shared/design-system/buttons';",
      errors: [{ messageId: 'designSurface' }],
    },
    {
      filename: 'src/modules/boxes/x.tsx',
      code: "export { Button } from '@design';",
      errors: [{ messageId: 'designSurface' }],
    },
    {
      filename: 'src/shared/navigation/x.ts',
      code: "import { a } from '@/modules/boxes';",
      errors: [{ messageId: 'sharedToProduct' }],
    },
    {
      filename: 'src/shared/design-system/lists/index.tsx',
      code: "import { a } from '../../../modules/boxes';",
      errors: [{ messageId: 'sharedToProduct' }],
    },
    {
      filename: 'src/shared/config/x.ts',
      code: "const m = import('@/app/routes');",
      errors: [{ messageId: 'sharedToProduct' }],
    },
    {
      filename: 'src/modules/labels/x.ts',
      code: "import { box } from '@/modules/boxes/features/packing/models/box';",
      errors: [{ messageId: 'crossModule' }],
    },
    {
      filename: 'src/modules/labels/x.ts',
      code: "import { r } from '../boxes/features/packing/services/boxRepository';",
      errors: [{ messageId: 'crossModule' }],
    },
  ],
});

const page = 'src/modules/boxes/features/packing/screens/Box.page.tsx';
tester.run('screen-layers', rules['screen-layers'], {
  valid: [
    {
      filename: page,
      code: "import { useBoxViewModel } from './Box.viewmodel'; export function Box() { const vm = useBoxViewModel(); return vm.title; }",
    },
    {
      filename: page,
      code: "import { useMemo } from 'react'; const x = () => useMemo(() => 1, []);",
    },
    {
      filename: 'src/modules/boxes/features/packing/screens/Box.viewmodel.ts',
      code: "import { useState } from 'react'; import { repo } from '../services/boxRepository'; async function load() { await repo.list(); useState(0); }",
    },
    {
      filename: 'src/modules/boxes/features/packing/services/boxRepository.ts',
      code: 'async function f() { try { await g(); } catch { } }',
    },
    {
      filename: 'src/shared/design-system/forms/index.tsx',
      code: "import { useState } from 'react'; import { Text } from '../typography';",
    },
  ],
  invalid: [
    {
      filename: 'src/modules/shell/features/auth/screens/Login.viewmodel.tsx',
      code: 'export const x = 1;',
      errors: [{ messageId: 'viewModelExtension' }],
    },
    {
      filename: page,
      code: "import { repo } from '../services/boxRepository';",
      errors: [{ messageId: 'pageImport' }],
    },
    {
      filename: page,
      code: "import { authService } from '@/modules/shell/features/auth/services/authService';",
      errors: [{ messageId: 'pageImport' }],
    },
    {
      filename: page,
      code: "import { getFirestore } from 'firebase/firestore';",
      errors: [{ messageId: 'pageImport' }],
    },
    {
      filename: page,
      code: "import { useState as s } from 'react'; s(0);",
      errors: [{ messageId: 'pageLogic' }],
    },
    {
      filename: page,
      code: 'React.useEffect(() => {}, []);',
      errors: [{ messageId: 'pageLogic' }],
    },
    {
      filename: page,
      code: 'async function f() { await g(); }',
      errors: [{ messageId: 'pageLogic' }, { messageId: 'pageLogic' }],
    },
    { filename: page, code: 'p.then(r);', errors: [{ messageId: 'pageLogic' }] },
    { filename: page, code: 'try { f(); } catch { }', errors: [{ messageId: 'pageLogic' }] },
    {
      filename: 'src/shared/design-system/forms/index.tsx',
      code: "import { repo } from '@/modules/boxes';",
      errors: [{ messageId: 'designImport' }],
    },
  ],
});
