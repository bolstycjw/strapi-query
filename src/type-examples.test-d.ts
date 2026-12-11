import { collection, createStrapiClient, defineSchema, entity, many, one, single } from './index.js';
import type { Entity, Populate, Populated, Query } from './index.js';
import type { Relations } from './types.js';

interface Article {
  id: number;
  documentId: string;
  title: string;
  slug: string;
  metadata: unknown;
  cta: ComponentContentCta | null;
}

interface Theme {
  id: number;
  documentId: string;
  uid: string;
  name: string;
}

interface UploadFile {
  id: number;
  documentId: string;
  url: string;
}

interface HomePage {
  id: number;
  documentId: string;
}

interface ComponentContentCta {
  label: string;
  icon: UploadFile | null;
  buttons: ComponentSharedButton[];
}

interface ComponentSharedButton {
  label: string;
  url: string;
}

const schema = defineSchema({
	article: collection('articles', {
		entity: entity<Article>(),
		relations: {
			cover: one('uploadFile'),
			themes: many('theme')
		}
	}),
	theme: collection('themes', { entity: entity<Theme>() }),
	uploadFile: collection('upload-files', { entity: entity<UploadFile>() }),
	homePage: single('home-page', {
		entity: entity<HomePage>(),
		relations: {
			featuredArticle: one('article')
		}
  })
});

type PlainArticle = Entity<typeof schema, 'article'>;
type PlainUpload = Entity<typeof schema, 'uploadFile'>;
type ArticleCard = Populated<typeof schema, 'article', { cover: true; themes: true }>;
type ArticleWithCta = Populated<
  typeof schema,
  'article',
  { cta: { populate: { icon: true; buttons: true } } }
>;
type ArticleRelations = Relations<typeof schema, 'article'>;
type ArticleQuery = Query<typeof schema, 'article'>;
type ArticlePopulate = Populate<typeof schema, 'article'>;

declare const plainArticle: PlainArticle;
declare const plainUpload: PlainUpload;
declare const articleCard: ArticleCard;
declare const articleWithCta: ArticleWithCta;
declare const coverRelation: ArticleRelations['cover'];

plainArticle.slug satisfies string;
plainUpload.url satisfies string;
coverRelation.target satisfies 'uploadFile';
articleCard.cover?.url satisfies string | undefined;
articleCard.themes[0]?.uid satisfies string | undefined;
articleWithCta.cta?.icon?.url satisfies string | undefined;
articleWithCta.cta?.buttons[0]?.label satisfies string | undefined;

const publicationFilterQuery = {
  publicationFilter: 'has-published-version'
} satisfies ArticleQuery;

publicationFilterQuery.publicationFilter satisfies 'has-published-version';

const restShapeQuery = {
  _q: 'reit',
  fields: 'title,slug',
  populate: ['cover', 'themes'],
  sort: { title: 'asc' },
  pagination: { start: 0, limit: 10 }
} satisfies ArticleQuery;

restShapeQuery._q satisfies string;
restShapeQuery.fields satisfies 'title,slug';
restShapeQuery.populate[0] satisfies 'cover' | 'themes' | undefined;
restShapeQuery.sort.title satisfies 'asc';

const wildcardRestShapeQuery = {
  fields: '*',
  populate: '*',
  sort: 'title:desc'
} satisfies ArticleQuery;

wildcardRestShapeQuery.populate satisfies '*';

const filtersQuery = {
  filters: {
    slug: { $eqi: 'best-reits', $nei: 'draft-slug' },
    cta: {
      label: { $startsWithi: 'Read' },
      buttons: {
        url: { $contains: '/learn' }
      }
    },
    $or: [
      { title: { $containsi: 'reit' } },
      { themes: { uid: { $in: ['reits', 'etfs'] } } }
    ],
    $not: {
      slug: { $endsWithi: '-archive' }
    },
    metadata: {
      nested: 'value'
    }
  }
} satisfies ArticleQuery;

filtersQuery.filters.slug.$eqi satisfies string;
filtersQuery.filters.cta.label.$startsWithi satisfies string;
filtersQuery.filters.$or[1]?.themes?.uid?.$in?.[0] satisfies string | undefined;

const invalidFilterQuery = {
  filters: {
    // @ts-expect-error string-only operators are not available on number fields.
    id: {
      $containsi: '1'
    }
  }
} satisfies ArticleQuery;

const componentPopulate = {
  cta: {
    populate: {
      icon: {
        fields: ['url']
      },
      buttons: true
    }
  }
} satisfies ArticlePopulate;

componentPopulate.cta.populate.icon.fields[0] satisfies 'url' | undefined;

const strapi = createStrapiClient({
  endpoint: 'https://cms.example.com',
  fetch: undefined as never,
  schema
});

strapi.collection('article').findMany({
  populate: {
    cta: {
      populate: {
        icon: {
          count: true,
          page: 1,
          pageSize: 5,
          _q: 'icon'
        }
      }
    }
  }
});

strapi.single('homePage').find({
  publicationFilter: 'has-published-version',
  populate: {
    featuredArticle: {
      sort: { title: 'asc' },
      populate: {
        themes: true
      }
    }
  }
});

// String and array forms of populate give the same populated fields as the object form.
type ArrayPopulated = Populated<typeof schema, 'article', readonly ['cover', 'themes']>;
type StringPopulated = Populated<typeof schema, 'article', 'cover'>;
type CommaPopulated = Populated<typeof schema, 'article', 'cover,themes'>;
type WildcardPopulated = Populated<typeof schema, 'article', '*'>;
type DottedPopulated = Populated<typeof schema, 'homePage', 'featuredArticle.themes'>;

declare const arrayPopulated: ArrayPopulated;
declare const stringPopulated: StringPopulated;
declare const commaPopulated: CommaPopulated;
declare const wildcardPopulated: WildcardPopulated;
declare const dottedPopulated: DottedPopulated;

arrayPopulated.cover?.url satisfies string | undefined;
arrayPopulated.themes[0]?.uid satisfies string | undefined;
stringPopulated.cover?.url satisfies string | undefined;
// @ts-expect-error themes is not populated.
stringPopulated.themes;
commaPopulated.themes[0]?.uid satisfies string | undefined;
wildcardPopulated.cover?.url satisfies string | undefined;
wildcardPopulated.themes[0]?.uid satisfies string | undefined;
dottedPopulated.featuredArticle?.themes[0]?.uid satisfies string | undefined;

async function populateFormsThroughClient() {
  const response = await strapi.collection('article').findMany({ populate: ['cover', 'themes'] });
  response.data[0]?.themes[0]?.uid satisfies string | undefined;
}
void populateFormsThroughClient;

// Dynamic zones: Strapi 5 populates inside a dynamic zone only through `on` fragments.
interface ComponentPeoplePerson {
  id: number;
  name: string;
  photo?: UploadFile;
}

interface ComponentContentQuote {
  id: number;
  text: string;
}

interface AboutPage {
  id: number;
  documentId: string;
  teamMembers?: (
    | (ComponentPeoplePerson & { __component: 'people.person' })
    | (ComponentContentQuote & { __component: 'content.quote' })
  )[];
}

const zoneSchema = defineSchema({
  about: single('about', { entity: entity<AboutPage>() }),
  uploadFile: collection('upload/files', { entity: entity<UploadFile>() })
});

const zonePopulate = {
  teamMembers: {
    on: {
      'people.person': { populate: { photo: true } }
    }
  }
} satisfies Populate<typeof zoneSchema, 'about'>;

void zonePopulate;

const wholeZonePopulate = { teamMembers: true } satisfies Populate<typeof zoneSchema, 'about'>;
void wholeZonePopulate;

const sharedZonePopulate = {
  teamMembers: {
    // @ts-expect-error Strapi 5 rejects a shared populate on a dynamic zone; use `on`.
    populate: { photo: true }
  }
} satisfies Populate<typeof zoneSchema, 'about'>;
void sharedZonePopulate;

const unknownFragment = {
  teamMembers: {
    on: {
      // @ts-expect-error only the components of the dynamic zone are valid `on` keys.
      'people.unknown': true
    }
  }
} satisfies Populate<typeof zoneSchema, 'about'>;
void unknownFragment;

type AboutWithTeam = Populated<
  typeof zoneSchema,
  'about',
  { teamMembers: { on: { 'people.person': { populate: { photo: true } } } } }
>;
declare const aboutWithTeam: AboutWithTeam;

const member = aboutWithTeam.teamMembers[0];
if (member?.__component === 'people.person') {
  member.photo.url satisfies string;
}
if (member?.__component === 'content.quote') {
  member.text satisfies string;
}

const zoneClient = createStrapiClient({ endpoint: 'https://cms.example.com', fetch: undefined as never, schema: zoneSchema });

async function populateZoneThroughClient() {
  const { data } = await zoneClient.single('about').find({
    populate: { teamMembers: { on: { 'people.person': { populate: { photo: true } } } } }
  });
  const first = data.teamMembers[0];
  if (first?.__component === 'people.person') first.photo.url satisfies string;
}
void populateZoneThroughClient;

// Populated replaces the populated fields, so array methods keep the populated element type.
interface ComponentContentPressRelease {
  id: number;
  title: string;
  cover?: UploadFile;
}

interface NewsPage {
  id: number;
  documentId: string;
  pressReleases?: ComponentContentPressRelease[];
  cta?: ComponentContentCta | null;
}

const newsSchema = defineSchema({
  newsPage: single('news-page', { entity: entity<NewsPage>() }),
  article: collection('articles', { entity: entity<Article>(), relations: { themes: many('theme') } }),
  theme: collection('themes', { entity: entity<Theme>() }),
  uploadFile: collection('upload/files', { entity: entity<UploadFile>() })
});

declare const newsPage: Populated<
  typeof newsSchema,
  'newsPage',
  { pressReleases: { populate: { cover: true } }; cta: { populate: { buttons: true; icon: true } } }
>;

newsPage.pressReleases.slice(0, 3).map((release) => release.cover.url) satisfies string[];
newsPage.pressReleases.filter((release) => release.title).map((release) => release.cover.url) satisfies string[];
newsPage.cta?.buttons.slice(0, 1).map((button) => button.label) satisfies string[] | undefined;

declare const articleWithThemes: Populated<typeof newsSchema, 'article', { themes: true }>;
articleWithThemes.themes.slice(0, 2).map((theme) => theme.uid) satisfies string[];

// A field that is not populated keeps its declared type.
declare const plainNewsPage: Populated<typeof newsSchema, 'newsPage', { cta: true }>;
plainNewsPage.pressReleases?.map((release) => release.cover) satisfies (UploadFile | undefined)[] | undefined;
