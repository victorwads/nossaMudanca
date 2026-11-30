import firebaseConfig from '../../../firebase.json' with { type: 'json' };

export const legacyRedirects = firebaseConfig.hosting.redirects;

const compiled = legacyRedirects.map(({ source, destination, type }) => ({
  pattern: new RegExp(`^${source.replace(/:\w+/g, '([^/]+)')}/?$`, 'i'),
  parameters: Array.from(source.matchAll(/:\w+/g), ([parameter]) => parameter),
  destination,
  type,
}));

/** Matches the restricted Firebase glob syntax used by these rules, retaining encoded segments. */
export function matchLegacyPath(inputPathname: string) {
  for (const { pattern, parameters, destination, type } of compiled) {
    const match = pattern.exec(inputPathname);
    if (!match) continue;
    const pathname = destination.replace(/:\w+/g, (parameter) => {
      return match[parameters.indexOf(parameter) + 1] ?? parameter;
    });
    return { pathname, type };
  }
  return null;
}
