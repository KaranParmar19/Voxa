import fs from 'fs';
import path from 'path';

/**
 * Parses tokens.css into an in-memory dictionary of CSS variables.
 */
export const loadTokensDictionary = () => {
  const tokensPath = path.resolve(__dirname, '../../tokens.css');
  const css = fs.readFileSync(tokensPath, 'utf-8');
  const tokens = {};

  const regex = /(--[\w-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = regex.exec(css)) !== null) {
    tokens[match[1].trim()] = match[2].trim();
  }
  return tokens;
};

/**
 * Validates that an element uses approved semantic light theme tokens.
 */
export const assertUsesSemanticToken = (element, styleProperty, expectedTokenVar) => {
  const inlineStyle = element.getAttribute('style') || '';
  const hasToken = inlineStyle.includes(expectedTokenVar);
  if (!hasToken) {
    throw new Error(
      `Element does not reference expected token ${expectedTokenVar}. Found style: "${inlineStyle}"`
    );
  }
};

/**
 * Asserts that no legacy dark-mode color remnants exist in element inline styles.
 */
export const assertNoDarkModeRemnants = (container) => {
  const darkColors = ['#18181b', '#121216', '#09090b', '#050508', 'rgb(24, 24, 27)'];
  const allElements = container.querySelectorAll('*');

  allElements.forEach((el) => {
    const style = el.getAttribute('style') || '';
    for (const dark of darkColors) {
      if (style.includes(dark)) {
        throw new Error(
          `Dark mode remnant detected (${dark}) on element: <${el.tagName.toLowerCase()} class="${el.className}"> with style="${style}"`
        );
      }
    }
  });
};

export default {
  loadTokensDictionary,
  assertUsesSemanticToken,
  assertNoDarkModeRemnants,
};
