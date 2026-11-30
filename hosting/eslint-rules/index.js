/** Plugin local `nossa-mudanca`: proteções arquiteturais do app web. */
import previewUsage from './design-system-preview-usage.js';
import importBoundaries from './import-boundaries.js';
import noIntrinsicJsx from './no-intrinsic-jsx.js';
import screenLayers from './screen-layers.js';

export default {
  meta: { name: 'nossa-mudanca' },
  rules: {
    'design-system-preview-usage': previewUsage,
    'import-boundaries': importBoundaries,
    'no-intrinsic-jsx': noIntrinsicJsx,
    'screen-layers': screenLayers,
  },
};
