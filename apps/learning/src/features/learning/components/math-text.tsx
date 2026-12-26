import { Text, type TextProps } from 'react-native';

const mathSymbols: readonly (readonly [RegExp, string])[] = [
  [/\\div(?![A-Za-z])/g, '÷'],
  [/\\times(?![A-Za-z])/g, '×'],
  [/\\cdot(?![A-Za-z])/g, '·'],
  [/\\pm(?![A-Za-z])/g, '±'],
  [/\\neq(?![A-Za-z])/g, '≠'],
  [/\\leq?(?![A-Za-z])/g, '≤'],
  [/\\geq?(?![A-Za-z])/g, '≥'],
  [/\\approx(?![A-Za-z])/g, '≈'],
  [/\\infty(?![A-Za-z])/g, '∞'],
  [/\\pi(?![A-Za-z])/g, 'π'],
  [/\\degree(?![A-Za-z])/g, '°'],
];

const superscriptCharacters: Readonly<Record<string, string>> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
};

const subscriptCharacters: Readonly<Record<string, string>> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function replaceCharacters(value: string, characters: Readonly<Record<string, string>>) {
  return [...value].map((character) => characters[character] ?? character).join('');
}

function normalizeFractions(value: string) {
  let normalized = value;

  for (let depth = 0; depth < 5; depth += 1) {
    const next = normalized.replace(
      /\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g,
      (_, numerator: string, denominator: string) => `${numerator}/${denominator}`,
    );

    if (next === normalized) {
      break;
    }
    normalized = next;
  }

  return normalized;
}

/**
 * Converts the small LaTeX subset commonly returned by the tutor into Unicode text.
 * This deliberately remains a text normalizer so it behaves identically on Web and Native.
 */
export function normalizeTutorMath(value: string) {
  let normalized = value
    .replace(/\\\((.*?)\\\)/gs, '$1')
    .replace(/\\\[(.*?)\\\]/gs, '$1')
    .replace(/\$\$(.*?)\$\$/gs, '$1')
    .replace(/\\(?:text|mathrm|mathbf)\{([^{}]*)\}/g, '$1')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\(?:left|right)\b/g, '')
    .replace(/\\[,;:!]/g, ' ');

  normalized = normalizeFractions(normalized);

  normalized = normalized
    .replace(/\^\{([0-9+-]+)\}/g, (_, exponent: string) =>
      replaceCharacters(exponent, superscriptCharacters),
    )
    .replace(/\^([0-9])/g, (_, exponent: string) => superscriptCharacters[exponent] ?? exponent)
    .replace(/_\{([0-9]+)\}/g, (_, subscript: string) =>
      replaceCharacters(subscript, subscriptCharacters),
    )
    .replace(/_([0-9])/g, (_, subscript: string) => subscriptCharacters[subscript] ?? subscript);

  for (const [pattern, replacement] of mathSymbols) {
    normalized = normalized.replace(pattern, replacement);
  }

  return normalized
    .replace(/\\([{}])/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

interface MathTextProps extends Omit<TextProps, 'children'> {
  children: string;
}

export function MathText({ children, ...textProps }: MathTextProps) {
  return <Text {...textProps}>{normalizeTutorMath(children)}</Text>;
}
