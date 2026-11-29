/** Plugin local `nossa-mudanca`: proteções arquiteturais do app web. */
import importBoundaries from './import-boundaries.js';
import noIntrinsicJsx from './no-intrinsic-jsx.js';
import screenLayers from './screen-layers.js';

export default {
  meta: { name: 'nossa-mudanca' },
  rules: {
    'import-boundaries': importBoundaries,
    'no-intrinsic-jsx': noIntrinsicJsx,
    'screen-layers': screenLayers,
  },
};
