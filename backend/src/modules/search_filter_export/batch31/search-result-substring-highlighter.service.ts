export interface HighlightSegment {
  text: string;
  isMatch: boolean;
  start: number;
  end: number;
}

export class SearchResultSubstringHighlighter {
  highlight(sourceText: string, query: string): HighlightSegment[] {
    if (!sourceText) return [];
    if (!query || !query.trim()) {
      return [{ text: sourceText, isMatch: false, start: 0, end: sourceText.length }];
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length > 256) {
      return [{ text: sourceText, isMatch: false, start: 0, end: sourceText.length }];
    }
    // Escape regex special characters
    const escaped = trimmedQuery.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');

    const segments: HighlightSegment[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(sourceText)) !== null) {
      if (match.index > lastIndex) {
        segments.push({
          text: sourceText.slice(lastIndex, match.index),
          isMatch: false,
          start: lastIndex,
          end: match.index
        });
      }
      segments.push({
        text: match[0],
        isMatch: true,
        start: match.index,
        end: regex.lastIndex
      });
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < sourceText.length) {
      segments.push({
        text: sourceText.slice(lastIndex),
        isMatch: false,
        start: lastIndex,
        end: sourceText.length
      });
    }

    return segments;
  }
}
