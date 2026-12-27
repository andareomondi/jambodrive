/**
 * Ranking for the command bar. Pure and dependency-free so it can be unit tested.
 * Every word typed must appear somewhere in an item's title, detail or keywords.
 * Matches in the title rank above matches elsewhere, and title prefixes rank highest.
 */

export interface Searchable {
  title: string;
  detail?: string;
  keywords?: string;
}

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function rank<T extends Searchable>(items: T[], query: string): T[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return items;

  const scored: { item: T; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const haystack = `${title} ${item.detail ?? ""} ${item.keywords ?? ""}`.toLowerCase();
    if (!tokens.every((token) => haystack.includes(token))) continue;

    let score = 1;
    if (tokens.every((token) => title.includes(token))) score += 4;
    if (title.startsWith(tokens[0])) score += 3;
    scored.push({ item, score });
  }

  return scored.sort((a, b) => b.score - a.score).map(({ item }) => item);
}

/** Removes characters that have a meaning in PostgREST filter strings before a query is sent. */
export function sanitizeRemoteTerm(query: string): string {
  return query.replace(/[%_,()*\\]/g, " ").replace(/\s+/g, " ").trim();
}
