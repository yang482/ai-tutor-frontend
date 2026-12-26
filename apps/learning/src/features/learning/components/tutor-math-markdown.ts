const fenceStart = /^ {0,3}(`{3,}|~{3,})/;
const fenceEnd = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const inlineMathOrCode = /\\\\|(`+)(?!`)[\s\S]*?\1(?!`)|\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;

const wordCharacter = /[a-zA-Z0-9가-힣]/;

function normalizeMath(markdown: string) {
  return markdown.replace(inlineMathOrCode, (original, _codeTicks, inline, block, offset) => {
    if (inline?.trim()) {
      // MD4C needs a word boundary between a math delimiter and adjacent prose.
      const before = wordCharacter.test(markdown.charAt(offset - 1)) ? '\u202f' : '';
      const after = wordCharacter.test(markdown.charAt(offset + original.length)) ? '\u202f' : '';
      return `${before}$${inline.trim()}$${after}`;
    }
    if (block?.trim()) {
      return `\n\n$$\n${block.trim()}\n$$\n\n`;
    }
    return original;
  });
}

export function normalizeTutorMarkdown(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const sections: string[] = [];
  let start = 0;
  let fence: string | undefined;

  for (const [index, line] of lines.entries()) {
    if (fence) {
      const closing = fenceEnd.exec(line)?.[1];
      if (closing?.startsWith(fence)) {
        sections.push(lines.slice(start, index + 1).join('\n'));
        start = index + 1;
        fence = undefined;
      }
    } else {
      fence = fenceStart.exec(line)?.[1];
      if (fence) {
        if (start < index) {
          sections.push(normalizeMath(lines.slice(start, index).join('\n')));
        }
        start = index;
      }
    }
  }

  if (start < lines.length) {
    const tail = lines.slice(start).join('\n');
    sections.push(fence ? tail : normalizeMath(tail));
  }
  return sections.join('\n');
}
