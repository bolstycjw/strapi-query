import { describe, expect, it } from 'vitest';
import { stringifyQuery } from './query-string.js';

describe('stringifyQuery', () => {
  it('serializes Strapi-style nested filters and populate objects', () => {
    const query = stringifyQuery({
      filters: {
        slug: { $eq: 'best-reits' },
        themes: { uid: { $in: ['reits', 'etfs'] } }
      },
      populate: {
        cover: true,
        themes: {
          fields: ['name', 'uid'],
          count: true,
          page: 1,
          pageSize: 5,
          _q: 'income'
        }
      },
      sort: [{ publishedAt: 'desc' }],
      pagination: { page: 1, pageSize: 10 },
      publicationFilter: 'has-published-version',
      _q: 'reit'
    });

    expect(decodeURIComponent(query)).toContain('filters[slug][$eq]=best-reits');
    expect(decodeURIComponent(query)).toContain('filters[themes][uid][$in][0]=reits');
    expect(decodeURIComponent(query)).toContain('populate[cover]=true');
    expect(decodeURIComponent(query)).toContain('populate[themes][fields][0]=name');
    expect(decodeURIComponent(query)).toContain('populate[themes][count]=true');
    expect(decodeURIComponent(query)).toContain('populate[themes][page]=1');
    expect(decodeURIComponent(query)).toContain('populate[themes][_q]=income');
    expect(decodeURIComponent(query)).toContain('sort[0][publishedAt]=desc');
    expect(decodeURIComponent(query)).toContain('pagination[page]=1');
    expect(decodeURIComponent(query)).toContain('publicationFilter=has-published-version');
    expect(decodeURIComponent(query)).toContain('_q=reit');
  });

  it('serializes `on` fragments for dynamic zones', () => {
    const query = decodeURIComponent(
      stringifyQuery({ populate: { teamMembers: { on: { 'people.person': { populate: { photo: true } } } } } })
    );

    expect(query).toBe('populate[teamMembers][on][people.person][populate][photo]=true');
  });
});
