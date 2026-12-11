import { expect, it } from 'vitest';
import { generateSchemaFromStrapiSchemas } from './strapi-schema.js';

// One fixture with every attribute type the generator handles. Review changes to the
// snapshot file: each difference is a change to the generated output.
it('generates the expected output for every attribute type', async () => {
  const output = generateSchemaFromStrapiSchemas(fixture(), {
    importFrom: '@acme/strapi',
    schemaExportName: 'cms',
    header: 'Test header'
  });

  await expect(output).toMatchFileSnapshot('./__snapshots__/full-schema.ts.snap');
});

function contentType(
  kind: 'collectionType' | 'singleType',
  singularName: string,
  pluralName: string,
  attributes: Record<string, unknown>,
  extra: Record<string, unknown> = {}
) {
  return {
    kind,
    collectionName: pluralName,
    info: { singularName, pluralName, displayName: singularName },
    options: { draftAndPublish: true },
    attributes,
    ...extra
  };
}

function fixture() {
  return [
    {
      path: 'src/api/article/content-types/article/schema.json',
      schema: contentType('collectionType', 'article', 'articles', {
        title: { type: 'string', required: true },
        'kebab-key': { type: 'text' },
        body: { type: 'customField', customField: 'plugin::ckeditor5.CKEditor' },
        colour: { type: 'customField', customField: 'plugin::color-picker.color' },
        tier: { type: 'enumeration', enum: ['free', 'pro'], required: true },
        emptyEnum: { type: 'enumeration', enum: [] },
        cover: { type: 'media', multiple: false },
        gallery: { type: 'media', multiple: true, required: true },
        seo: { type: 'component', component: 'shared.seo' },
        ctas: { type: 'component', component: 'shared.cta', repeatable: true },
        missingComponent: { type: 'component', component: 'shared.missing' },
        blocks: { type: 'dynamiczone', components: ['shared.cta', 'shared.hero', 'shared.missing'] },
        emptyZone: { type: 'dynamiczone', components: [] },
        themes: { type: 'relation', relation: 'manyToMany', target: 'api::theme.theme' },
        author: { type: 'relation', relation: 'manyToOne', target: 'api::author.author', required: true },
        mentions: { type: 'relation', relation: 'morphToMany', target: 'api::author.author' },
        ghost: { type: 'relation', relation: 'oneToOne', target: 'api::ghost.ghost' },
        secret: { type: 'string', private: true },
        privateRelation: { type: 'relation', relation: 'oneToOne', target: 'api::theme.theme', private: true },
        views: { type: 'biginteger' },
        featured: { type: 'boolean', required: true },
        metadata: { type: 'json' },
        content: { type: 'blocks' },
        unknownType: { type: 'something-new' },
        createdAt: { type: 'datetime' }
      })
    },
    {
      path: 'src/api/theme/content-types/theme/schema.json',
      schema: contentType('collectionType', 'theme', 'themes', { name: { type: 'string' } }, { options: {} })
    },
    {
      schema: contentType('collectionType', 'author', 'authors', { name: { type: 'string' } }, {
        uid: 'api::author.author'
      })
    },
    {
      path: 'src/api/home-page/content-types/home-page/schema.json',
      schema: contentType('singleType', 'home-page', 'home-pages', {
        featuredArticle: { type: 'relation', relation: 'oneToOne', target: 'api::article.article' }
      })
    },
    {
      path: 'src/components/shared/seo.json',
      schema: {
        info: { displayName: 'Seo' },
        attributes: {
          metaTitle: { type: 'string' },
          image: { type: 'media' },
          hidden: { type: 'string', private: true }
        }
      }
    },
    {
      path: 'src/components/shared/cta.json',
      schema: { attributes: { label: { type: 'string', required: true } } }
    },
    {
      path: 'C:\\project\\src\\components\\shared\\hero.json',
      schema: { attributes: { heading: { type: 'string' } } }
    },
    {
      schema: { info: { displayName: 'Empty Thing' }, attributes: {} }
    }
  ];
}
