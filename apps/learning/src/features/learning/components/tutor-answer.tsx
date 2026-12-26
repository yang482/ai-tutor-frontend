import { EnrichedMarkdownText, type MarkdownStyle } from 'react-native-enriched-markdown';

import { normalizeTutorMarkdown } from './tutor-math-markdown';

const textColor = '#1e2b26';
const markdownStyle: MarkdownStyle = {
  paragraph: { color: textColor, fontSize: 16, lineHeight: 23 },
  codeBlock: {
    backgroundColor: '#f0f4f1',
    borderRadius: 8,
    color: textColor,
    fontSize: 14,
    padding: 10,
  },
  inlineMath: { color: textColor },
  math: { color: textColor, backgroundColor: 'transparent' },
};

export function TutorAnswer({ content }: { content: string }) {
  return (
    <EnrichedMarkdownText
      flavor="github"
      markdown={normalizeTutorMarkdown(content)}
      markdownStyle={markdownStyle}
    />
  );
}
