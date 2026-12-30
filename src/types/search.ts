export type SearchItemType =
  | 'page'
  | 'deck'
  | 'question'
  | 'keep'
  | 'report'
  | 'tool'
  | 'section';

export type SearchScope =
  | 'all'
  | 'decks'
  | 'questions'
  | 'keeps'
  | 'reports'
  | 'application';

export type AppTab = 'studio' | 'quiz' | 'vault';
export type StudioSubTab = 'paste' | 'direct_ai';

export interface SearchItemMetadata {
  deckId?: string;
  questionId?: number;
  questionIndex?: number;
  keepId?: string;
  reportId?: string;
  tab?: AppTab;
  studioSubTab?: StudioSubTab;
  openSettings?: boolean;
}

export interface SearchIndexItem {
  id: string;
  title: string;
  type: SearchItemType;
  route?: string;
  summary: string;
  searchableText: string;
  tags: string[];
  updated?: string;
  pinned?: boolean;
  metadata?: SearchItemMetadata;
}

export interface SearchRankingMetadata {
  exactTitle: boolean;
  exactPhrase: boolean;
  titlePrefix: boolean;
  titleWordStart: boolean;
  exactKeyword: boolean;
  questionMatch: boolean;
  bodyMatch: boolean;
  tagMatch: boolean;
  fuzzyMatch: boolean;
  pinnedBoost: number;
  recencyBoost: number;
}

export interface SearchResult {
  item: SearchIndexItem;
  score: number;
  ranking: SearchRankingMetadata;
}

export interface SearchQuery {
  text: string;
  scope?: SearchScope;
  limit?: number;
}

export interface SearchHighlightSegment {
  text: string;
  matched: boolean;
}

export interface SearchGroupedResults {
  scope: SearchScope;
  query: string;
  totalCount: number;
  latencyMs: number;
  groups: {
    type: SearchItemType;
    label: string;
    results: SearchResult[];
  }[];
}
