export interface SearchParamsState {
  q?: string;
  lang?: string;
  diff?: string;
  page?: number;
  tags?: string[];
}

export class SearchUrlParamsSynchronizer {
  serialize(state: SearchParamsState): string {
    const params = new URLSearchParams();

    if (state.q && state.q.trim()) {
      params.set('q', state.q.trim());
    }
    if (state.lang && state.lang !== 'all') {
      params.set('lang', state.lang);
    }
    if (state.diff && state.diff !== 'all') {
      params.set('diff', state.diff);
    }
    if (typeof state.page === 'number' && state.page > 1) {
      params.set('page', state.page.toString());
    }
    if (Array.isArray(state.tags) && state.tags.length > 0) {
      params.set('tags', state.tags.join(','));
    }

    const query = params.toString();
    return query ? `?${query}` : '';
  }

  deserialize(queryString: string): SearchParamsState {
    const clean = (queryString || '').replace(/^\?/, '');
    const params = new URLSearchParams(clean);

    const state: SearchParamsState = {};
    if (params.has('q')) state.q = params.get('q') || undefined;
    if (params.has('lang')) state.lang = params.get('lang') || undefined;
    if (params.has('diff')) state.diff = params.get('diff') || undefined;
    if (params.has('page')) {
      const p = parseInt(params.get('page') || '1', 10);
      if (Number.isFinite(p) && p > 0) state.page = p;
    }
    if (params.has('tags')) {
      const rawTags = params.get('tags') || '';
      state.tags = rawTags.split(',').map(t => t.trim()).filter(Boolean);
    }

    return state;
  }
}
