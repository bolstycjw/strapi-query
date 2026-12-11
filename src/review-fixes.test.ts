import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collection, createStrapiClient, defineSchema, entity } from './public-api.js';
import { readStrapiSchemaFiles } from './strapi-schema-files.js';
import { generateSchemaFromStrapiSchemas } from './strapi-schema.js';

const contentType = (singularName: string, pluralName: string, attributes: Record<string, unknown> = {}) => ({
  kind: 'collectionType',
  info: { singularName, pluralName },
  attributes
});

async function writeJson(root: string, path: string, value: unknown) {
  await mkdir(join(root, path, '..'), { recursive: true });
  await writeFile(join(root, path), typeof value === 'string' ? value : JSON.stringify(value));
}

describe('plugin and extension content types', () => {
  it('infers plugin:: UIDs, so relations to them resolve', () => {
    const output = generateSchemaFromStrapiSchemas([
      {
        path: 'src/api/article/content-types/article/schema.json',
        schema: contentType('article', 'articles', {
          author: { type: 'relation', relation: 'manyToOne', target: 'plugin::users-permissions.user' },
          widget: { type: 'relation', relation: 'manyToOne', target: 'plugin::reit-widget.widget' }
        })
      },
      { path: 'src/extensions/users-permissions/content-types/user/schema.json', schema: contentType('user', 'users') },
      { path: 'src/plugins/reit-widget/server/src/content-types/widget/schema.json', schema: contentType('widget', 'widgets') }
    ]);

    expect(output).toContain("author: one('user')");
    expect(output).toContain("widget: one('widget')");
  });
});

describe('readStrapiSchemaFiles', () => {
  it('matches the Strapi layout below the scanned directory only', async () => {
    const root = await mkdtemp(join(tmpdir(), 'components-'));
    await writeJson(root, 'src/api/article/content-types/article/schema.json', contentType('article', 'articles'));
    await writeJson(root, 'src/components/shared/seo.json', { attributes: {} });
    await writeJson(root, 'src/admin/components/Foo/translations/en.json', '{ not json');
    await writeJson(root, 'src/config/settings.json', { a: 1 });

    const files = await readStrapiSchemaFiles([join(root, 'src')]);

    expect(files.map((file) => file.path)).toEqual([
      join(root, 'src/api/article/content-types/article/schema.json'),
      join(root, 'src/components/shared/seo.json')
    ]);
  });

  it('reads a file only once when the given paths overlap', async () => {
    const root = await mkdtemp(join(tmpdir(), 'overlap-'));
    await writeJson(root, 'src/api/article/content-types/article/schema.json', contentType('article', 'articles'));

    const files = await readStrapiSchemaFiles([join(root, 'src'), join(root, 'src/api')]);

    expect(files).toHaveLength(1);
  });

  it('names the file in a JSON parse error', async () => {
    const root = await mkdtemp(join(tmpdir(), 'bad-json-'));
    await writeJson(root, 'src/components/shared/bad.json', '{ "attributes": { }, }');

    await expect(readStrapiSchemaFiles([join(root, 'src')])).rejects.toThrow(
      `Invalid JSON in ${join(root, 'src/components/shared/bad.json')}`
    );
  });
});

describe('generated field types', () => {
  const output = generateSchemaFromStrapiSchemas([
    {
      path: 'src/api/article/content-types/article/schema.json',
      schema: contentType('article', 'articles', {
        views: { type: 'biginteger' },
        total: { type: 'biginteger', required: true },
        seo: { type: 'component', component: 'shared.seo', required: true },
        blocks: { type: 'dynamiczone', components: ['shared.seo'], required: true }
      })
    },
    {
      path: 'src/components/shared/seo.json',
      schema: {
        attributes: {
          image: { type: 'media', required: true },
          link: { type: 'relation', relation: 'oneToOne', target: 'api::article.article', required: true }
        }
      }
    }
  ]);

  it('types biginteger as string, as the REST API returns it', () => {
    expect(output).toContain('views?: string | null;');
    expect(output).toContain('total: string;');
  });

  it('makes fields that need populate optional, also when required', () => {
    expect(output).toContain('seo?: ComponentSharedSeo;');
    expect(output).toContain('blocks?: (ComponentSharedSeo & { __component: "shared.seo" })[];');
    expect(output).toContain('image?: UploadFile;');
    expect(output).toContain('link?: Article;');
  });
});

describe('collisions', () => {
  it('rejects two content types with the same key', () => {
    expect(() =>
      generateSchemaFromStrapiSchemas([
        { path: 'src/api/news/content-types/item/schema.json', schema: contentType('news-item', 'news-items') },
        { path: 'src/api/news/content-types/item2/schema.json', schema: contentType('news_item', 'news-items-2') }
      ])
    ).toThrow(/api::news\.item.*api::news\.item2|api::news\.item2.*api::news\.item/);
  });

  it('rejects two components with the same type name', () => {
    expect(() =>
      generateSchemaFromStrapiSchemas([
        { path: 'src/components/shared/seo-meta.json', schema: { attributes: {} } },
        { path: 'src/components/shared-seo/meta.json', schema: { attributes: {} } }
      ])
    ).toThrow(/ComponentSharedSeoMeta/);
  });
});

describe('generated module text', () => {
  const documents = [{ path: 'src/api/article/content-types/article/schema.json', schema: contentType('article', 'articles') }];

  it('comments every header line and escapes the import path', () => {
    const output = generateSchemaFromStrapiSchemas(documents, { header: 'Generated\nDo not edit', importFrom: "it's" });

    expect(output.startsWith('// Generated\n// Do not edit\n')).toBe(true);
    expect(output).toContain("from 'it\\'s';");
  });

  it('sorts resources with the en collation, independent of the machine locale', () => {
    const output = generateSchemaFromStrapiSchemas([
      { path: 'src/api/b/content-types/b/schema.json', schema: contentType('ab', 'abs') },
      { path: 'src/api/a/content-types/a/schema.json', schema: contentType('aB', 'aBs') }
    ]);

    expect(output.indexOf('ab: collection')).toBeLessThan(output.indexOf('aB: collection'));
  });
});

describe('findFirst', () => {
  const schema = defineSchema({ article: collection('articles', { entity: entity<{ id: number }>() }) });

  function clientWithUrls(urls: string[]) {
    return createStrapiClient({
      endpoint: 'https://cms.example.com',
      schema,
      fetch: (async (url: string) => {
        urls.push(decodeURIComponent(url));
        return new Response(JSON.stringify({ data: [], meta: {} }));
      }) as typeof fetch
    });
  }

  it('asks for one record', async () => {
    const urls: string[] = [];
    await clientWithUrls(urls).collection('article').findFirst();

    expect(urls[0]).toContain('pagination[pageSize]=1');
  });

  it('keeps the pagination that the caller gives', async () => {
    const urls: string[] = [];
    await clientWithUrls(urls).collection('article').findFirst({ pagination: { page: 3, pageSize: 10 } });

    expect(urls[0]).toContain('pagination[page]=3');
    expect(urls[0]).toContain('pagination[pageSize]=10');
  });
});
