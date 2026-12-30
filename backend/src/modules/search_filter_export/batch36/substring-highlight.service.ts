export class SubstringHighlightService {
  buildHighlightTokens(text: string, search: string) {
    if (!text) return [];
    if (!search || !search.trim()) {
      return [{ text, isMatch: false }];
    }

    const clean = search.trim();
    if (clean.length > 256) {
      return [{ text, isMatch: false }];
    }
    const escaped = clean.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);

    return parts
      .filter(p => p.length > 0)
      .map(p => ({
        text: p,
        isMatch: p.toLowerCase() === clean.toLowerCase()
      }));
  }
}
