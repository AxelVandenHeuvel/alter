import type { PageSummary } from '../../lib/messages';

const MAX = 3;
/** Below this, "just the article" isn't worth offering: the page is mostly not an article. */
const ARTICLE_WORDS = 250;

/**
 * Requests that fit this particular page, offered next to the user's own defaults: the
 * recipe or article view when there is one, a light theme for pages that are already dark,
 * and hiding the sidebar where there is one. Anything already among the defaults is left out.
 */
export function suggestionsFor(
  summary: Pick<PageSummary, 'colors' | 'focusAvailability' | 'landmarks'> | null,
  defaults: readonly string[],
): string[] {
  if (!summary) return [];
  const picks: string[] = [];
  const { recipe, article } = summary.focusAvailability;
  if (recipe) picks.push('Show just the recipe');
  else if (article && article.words >= ARTICLE_WORDS) picks.push('Show just the article');

  if (summary.colors.visibleBackgroundLuminance < 0.2) picks.push('Make it a light theme');
  // Landmarks are selector hints like "main > aside.related (300×800)".
  if (summary.landmarks.some((l) => /(^|> )aside\b/.test(l))) picks.push('Hide the sidebar');

  const taken = new Set(defaults.map((d) => d.toLowerCase()));
  return picks.filter((p) => !taken.has(p.toLowerCase())).slice(0, MAX);
}
