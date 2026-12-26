const digits = '일이삼사오육칠팔구';
const digit = `[${digits}]`;
const numberWord = `[영공${digits}십백천만]+`;
const underTenThousand = new RegExp(
  `^(?:([${digits}]?)천)?(?:([${digits}]?)백)?(?:([${digits}]?)십)?(${digit})?$`,
);

function parseSmallNumber(word: string) {
  const parts = underTenThousand.exec(word);
  if (!word || !parts) {
    return undefined;
  }

  const units = [1000, 100, 10, 1];
  return units.reduce((total, unit, index) => {
    const coefficient = parts[index + 1];
    const value = coefficient === undefined ? 0 : coefficient ? digits.indexOf(coefficient) + 1 : 1;
    return total + value * unit;
  }, 0);
}

function parseNumber(word: string): number | undefined {
  if (word === '영' || word === '공') {
    return 0;
  }

  const sections = word.split('만');
  if (sections.length === 1) {
    return parseSmallNumber(word);
  }
  if (sections.length === 2) {
    const [high, low] = sections;
    const highValue = high ? parseSmallNumber(high) : 1;
    const lowValue = low ? parseSmallNumber(low) : 0;
    if (highValue !== undefined && lowValue !== undefined) {
      return highValue * 10_000 + lowValue;
    }
  }
  return undefined;
}

const operand = `(${numberWord}|[0-9]+)`;
const beforeOperand = '(^|[^가-힣a-zA-Z0-9])';
const afterExpression = '(?![가-힣a-zA-Z0-9]|[.,][0-9])';
const operationPhrases = [
  `(을|를)(\\s+)${operand}(으로|로)(\\s+)(나누면|나누기|나누세요|나눠|나눠요|나눈|나눴어요)`,
  `(에)(\\s+)${operand}(을|를)(\\s+)(곱하면|곱하기|곱하세요|곱해|곱해요|곱한|곱했어요|더하면|더하기|더하세요|더해|더해요|더한|더했어요)`,
  `(에서)(\\s+)${operand}(을|를)(\\s+)(빼면|빼기|빼세요|빼|빼요|뺀|뺐어요)`,
];
const explicitOperator = new RegExp(
  `${beforeOperand}${operand}(\\s+(?:더하기|빼기|곱하기|나누기)\\s+)${operand}${afterExpression}`,
  'gu',
);
const standaloneAnswer = new RegExp(
  `^(\\s*)(${numberWord})((?:입니다|이에요|예요)?[.!?。！？]*\\s*)$`,
);
const asksForValue =
  /(?:얼마|몇(?:\s|이|일|인|입|[?.!]|$)|값을\s*(?:구|말)|계산해\s*(?:봐|보|볼|줘|주))/;
const mathContext =
  /(?:\d\s*[+×÷*/−-]\s*\d|나누|나눗|나눠|곱|더하|더해|빼|뺄셈|몫|나머지|계산|수식)/;
const arithmeticQuestion = /^\s*\d+\s*[+×÷*/−-]\s*\d+\s*(?:=\s*)?\?\s*$/;
const asksForNonNumericResponse = /(?:이유|왜|어떻게|설명|방법|과정|예를\s*들)/;

const splitNumberBefore = new RegExp(`(?:^|[^가-힣a-zA-Z0-9])${numberWord}\\s+$`);

const splitNumberAfter = new RegExp(`^\\s+${numberWord}${afterExpression}`);

function startsWithinNumber(text: string, position: number) {
  const prefix = text.slice(0, position);
  return splitNumberBefore.test(prefix) || /\d[.,]$/.test(prefix);
}

function numericText(text: string) {
  return /^\d+$/.test(text) ? text : parseNumber(text)?.toString();
}

export function normalizeSpokenMath(text: string, tutorQuestion?: string) {
  let normalized = text.replace(
    explicitOperator,
    (original, prefix, left, operator, right, offset) => {
      if (
        startsWithinNumber(text, offset + prefix.length) ||
        splitNumberAfter.test(text.slice(offset + original.length))
      ) {
        return original;
      }
      const first = numericText(left);
      const second = numericText(right);
      return first === undefined || second === undefined
        ? original
        : `${prefix}${first}${operator}${second}`;
    },
  );

  for (const phrase of operationPhrases) {
    const expression = new RegExp(`${beforeOperand}${operand}${phrase}${afterExpression}`, 'gu');
    normalized = normalized.replace(
      expression,
      (
        original,
        prefix,
        left,
        firstParticle,
        firstGap,
        right,
        secondParticle,
        secondGap,
        verb,
        offset,
        input,
      ) => {
        if (startsWithinNumber(input, offset + prefix.length)) {
          return original;
        }
        const first = numericText(left);
        const second = numericText(right);
        if (first === undefined || second === undefined) {
          return original;
        }
        return `${prefix}${first}${firstParticle}${firstGap}${second}${secondParticle}${secondGap}${verb}`;
      },
    );
  }

  if (
    tutorQuestion &&
    (asksForValue.test(tutorQuestion) || arithmeticQuestion.test(tutorQuestion)) &&
    mathContext.test(tutorQuestion) &&
    !asksForNonNumericResponse.test(tutorQuestion)
  ) {
    return normalized.replace(standaloneAnswer, (original, leading, word, ending) => {
      const value = parseNumber(word);
      return value === undefined ? original : `${leading}${value}${ending}`;
    });
  }
  return normalized;
}
