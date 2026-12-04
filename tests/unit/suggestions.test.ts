import { describe, expect, it } from 'vitest';
import { suggestionsFor } from '../../src/entrypoints/panel/suggestions';

const page = (changes: { luminance?: number; article?: number; recipe?: boolean; landmarks?: string[] } = {}) => ({
  colors: {
    rootBackground: '',
    bodyBackground: '',
    bodyText: '',
    visibleBackground: '',
    visibleBackgroundLuminance: changes.luminance ?? 1,
  },
  focusAvailability: {
    article: changes.article === undefined ? null : { title: 'Story', words: changes.article },
    recipe: changes.recipe ? { name: 'Soup' } : null,
  },
  landmarks: changes.landmarks ?? [],
});

describe('suggestionsFor', () => {
  it('offers nothing while the page is unknown', () => {
    expect(suggestionsFor(null, [])).toEqual([]);
  });

  it('offers nothing page-specific on a plain light page', () => {
    expect(suggestionsFor(page(), [])).toEqual([]);
  });

  it('offers the recipe view first on recipe pages', () => {
    expect(suggestionsFor(page({ recipe: true, article: 900 }), [])).toEqual(['Show just the recipe']);
  });

  it('offers the article view only for real articles', () => {
    expect(suggestionsFor(page({ article: 900 }), [])).toEqual(['Show just the article']);
    expect(suggestionsFor(page({ article: 40 }), [])).toEqual([]);
  });

  it('suggests a light theme on dark pages', () => {
    expect(suggestionsFor(page({ luminance: 0.05 }), [])).toEqual(['Make it a light theme']);
  });

  it('offers to hide a sidebar only when there is one', () => {
    expect(suggestionsFor(page({ landmarks: ['main > aside.related (300×800)'] }), [])).toEqual(['Hide the sidebar']);
    expect(suggestionsFor(page({ landmarks: ['main > section.related (300×800)'] }), [])).toEqual([]);
  });

  it('leaves out what the user already has among their defaults, ignoring case', () => {
    const all = page({ article: 900, luminance: 0.05, landmarks: ['aside.related (300×800)'] });
    expect(suggestionsFor(all, [])).toEqual(['Show just the article', 'Make it a light theme', 'Hide the sidebar']);
    expect(suggestionsFor(all, ['hide the sidebar', 'Create a dark mode'])).toEqual(['Show just the article', 'Make it a light theme']);
  });
});
