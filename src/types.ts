export interface OneRelation<Target extends string = string> {
  kind: 'relation';
  cardinality: 'one';
  target: Target;
}

export interface ManyRelation<Target extends string = string> {
  kind: 'relation';
  cardinality: 'many';
  target: Target;
}

export type RelationDefinition = OneRelation | ManyRelation;
export type RelationDefinitions = Record<string, RelationDefinition>;

export interface ResourceDefinition<
  Entity,
  Relations extends RelationDefinitions,
  Kind extends 'collection' | 'single'
> {
  kind: Kind;
  path: string;
  relations: Relations;
  readonly __entity?: Entity;
}

export type CollectionResource<Entity, Relations extends RelationDefinitions = {}> =
  ResourceDefinition<Entity, Relations, 'collection'>;

export type SingleResource<Entity, Relations extends RelationDefinitions = {}> = ResourceDefinition<
  Entity,
  Relations,
  'single'
>;

export type AnyCollectionResource = CollectionResource<unknown, RelationDefinitions>;
export type AnySingleResource = SingleResource<unknown, RelationDefinitions>;
export type AnyResource = AnyCollectionResource | AnySingleResource;
export type SchemaDefinition = Record<string, AnyResource>;

type KeyOfKind<Schema extends SchemaDefinition, Kind extends AnyResource['kind']> = {
  [Key in keyof Schema]: Schema[Key]['kind'] extends Kind ? Key : never;
}[keyof Schema];

export type CollectionKey<Schema extends SchemaDefinition> = KeyOfKind<Schema, 'collection'>;
export type SingleKey<Schema extends SchemaDefinition> = KeyOfKind<Schema, 'single'>;

export type Entity<
	Schema extends SchemaDefinition,
	Key extends keyof Schema
> = Schema[Key] extends ResourceDefinition<
	infer ResourceEntity,
	RelationDefinitions,
	'collection' | 'single'
>
	? ResourceEntity
	: never;

export type Relations<
	Schema extends SchemaDefinition,
	Key extends keyof Schema
> = Schema[Key]['relations'];

type StringKeyOf<T> = Extract<keyof T, string>;
type Defined<T> = Exclude<T, undefined>;

type TargetKey<
	Schema extends SchemaDefinition,
	Relation extends RelationDefinition
> = Extract<Relation['target'], keyof Schema>;

type RelationValue<
  Schema extends SchemaDefinition,
  Relation extends RelationDefinition,
  PopulateValue
> =
  Relation extends OneRelation
    ? Populated<Schema, TargetKey<Schema, Relation>, NestedPopulate<PopulateValue>> | null
    : Relation extends ManyRelation
      ? Populated<Schema, TargetKey<Schema, Relation>, NestedPopulate<PopulateValue>>[]
      : never;

type NestedPopulate<PopulateValue> = PopulateValue extends { populate: infer Nested }
  ? Nested
  : never;

type ComponentPopulateTarget<Value> =
  NonNullable<Value> extends Primitive
    ? never
    : NonNullable<Value> extends readonly (infer Item)[]
      ? NonNullable<Item> extends Primitive
        ? never
        : NonNullable<Item> extends object
          ? NonNullable<Item>
          : never
      : NonNullable<Value> extends object
        ? NonNullable<Value>
        : never;

type ComponentKey<T> = {
  [Key in StringKeyOf<T>]: ComponentPopulateTarget<T[Key]> extends never ? never : Key;
}[StringKeyOf<T>];

/** Options that Strapi accepts on a populated relation, also for media inside a component. */
interface PopulateListOptions {
  count?: boolean;
  ordering?: unknown;
  _q?: string;
  limit?: number;
  start?: number;
  page?: number;
  pageSize?: number;
}

/** A dynamic zone member: a component with the `__component` UID that Strapi adds. */
interface DynamicZoneMember {
  __component: string;
}

type ComponentPopulateValue<Target> = [Target] extends [DynamicZoneMember]
  ? DynamicZonePopulateValue<Target>
  :
      | true
      | (PopulateListOptions & {
          fields?: FieldParam<Target>;
          populate?: ComponentPopulate<Target>;
        });

/**
 * Strapi 5 populates inside a dynamic zone only through `on` fragments, one for each
 * component UID. A shared `populate` on a dynamic zone is rejected with a 400 error.
 */
type DynamicZonePopulateValue<Member extends DynamicZoneMember> =
  | true
  | {
      on: {
        [Uid in Member['__component']]?: ComponentPopulateValue<
          Omit<Extract<Member, { __component: Uid }>, '__component'>
        >;
      };
    };

type ComponentPopulate<Target> = {
  [Key in ComponentKey<Target>]?: ComponentPopulateValue<ComponentPopulateTarget<Target[Key]>>;
};

export type Populated<
	Schema extends SchemaDefinition,
	Key extends keyof Schema,
	PopulateShape = never
> = PopulatedFromMap<Schema, Key, PopulateMap<Schema, Key, PopulateShape>>;

/**
 * Converts the string and array forms of populate ('*', 'author', 'author,cover',
 * 'author.avatar', ['author', 'cover']) to the object form.
 */
type PopulateMap<Schema extends SchemaDefinition, Key extends keyof Schema, Shape> =
  Shape extends '*'
    ? { [PopulateKey in StringKeyOf<Relations<Schema, Key>> | ComponentKey<Entity<Schema, Key>>]: true }
    : Shape extends string
      ? PopulateFromPaths<SplitList<Shape>>
      : Shape extends readonly (infer Item)[]
        ? PopulateFromPaths<SplitList<Extract<Item, string>>>
        : Shape;

type SplitList<Value extends string> = Value extends `${infer Head},${infer Rest}`
  ? Head | SplitList<Rest>
  : Value;

type PathHead<Path extends string> = Path extends `${infer Head}.${string}` ? Head : Path;
type PathTail<Path extends string, Head extends string> = Path extends `${Head}.${infer Tail}` ? Tail : never;

type PopulateFromPaths<Paths extends string> = {
  [Head in PathHead<Paths>]: [PathTail<Paths, Head>] extends [never]
    ? true
    : { populate: PopulateFromPaths<PathTail<Paths, Head>> };
};

type PopulatedFromMap<
	Schema extends SchemaDefinition,
	Key extends keyof Schema,
	PopulateShape
> = [PopulateShape] extends [object]
	? ReplaceFields<
			Entity<Schema, Key>,
			{
				[RelationKey in Extract<keyof PopulateShape, keyof Relations<Schema, Key>>]: RelationValue<
					Schema,
					Relations<Schema, Key>[RelationKey],
					PopulateShape[RelationKey]
				>;
			} & PopulatedComponentFields<Entity<Schema, Key>, PopulateShape>
		>
	: Entity<Schema, Key>;

/**
 * Replaces the fields of Base that Fields gives. An intersection (Base & Fields) does not
 * work for arrays: `C[] & D[]` takes its methods (slice, map, filter) from `C[]`, so the
 * result loses the populated fields.
 */
type ReplaceFields<Base, Fields> = [keyof Fields] extends [never] ? Base : Omit<Base, keyof Fields> & Fields;

type PopulatedComponentFields<EntityShape, PopulateShape> = {
  [Key in Extract<keyof PopulateShape, ComponentKey<EntityShape>>]-?: PopulatedComponentValue<
    EntityShape[Key],
    PopulateShape[Key]
  >;
};

type PopulatedComponentValue<Value, PopulateValue> =
  Defined<Value> extends readonly (infer Item)[]
    ? PopulatedComponentObject<NonNullable<Item>, PopulateValue>[]
    : null extends Defined<Value>
      ? PopulatedComponentObject<NonNullable<Defined<Value>>, PopulateValue> | null
      : PopulatedComponentObject<Defined<Value>, PopulateValue>;

type PopulatedComponentObject<Value, PopulateValue> =
  Value extends Primitive
    ? Value
    : Value extends object
      ? ReplaceFields<
          Value,
          PopulateValue extends { on: infer Fragments }
            ? Value extends { __component: infer Uid }
              ? Uid extends keyof Fragments
                ? PopulatedNestedFields<Value, Fragments[Uid]>
                : {}
              : {}
            : PopulatedNestedFields<Value, PopulateValue>
        >
      : Value;

type PopulatedNestedFields<Value, PopulateValue> = [NestedPopulate<PopulateValue>] extends [object]
  ? PopulatedComponentFields<Value, NestedPopulate<PopulateValue>>
  : {};

type FieldParam<Target> =
  | '*'
  | StringKeyOf<Target>
  | `${string},${string}`
  | readonly Exclude<StringKeyOf<Target> | `${string},${string}`, '*'>[];

export type FieldSelection<Schema extends SchemaDefinition, Key extends keyof Schema> = FieldParam<
  Entity<Schema, Key>
>;

export type SortOrder = 'asc' | 'desc';

export type SortObject<Schema extends SchemaDefinition, Key extends keyof Schema> = {
  [Field in StringKeyOf<Entity<Schema, Key>>]?: SortOrder;
} & {
  [RelationKey in StringKeyOf<Relations<Schema, Key>>]?: SortObject<
    Schema,
    TargetKey<Schema, Relations<Schema, Key>[RelationKey]>
  >;
};

export type Sort<Schema extends SchemaDefinition, Key extends keyof Schema> =
  | StringKeyOf<Entity<Schema, Key>>
  | `${StringKeyOf<Entity<Schema, Key>>}:${SortOrder}`
  | `${string},${string}`
  | SortObject<Schema, Key>;

type SortParam<Schema extends SchemaDefinition, Key extends keyof Schema> =
  | Sort<Schema, Key>
  | readonly Sort<Schema, Key>[];

type Primitive = string | number | boolean | null | Date;

type StringOperand<Value> = Value extends string ? string : never;

type FieldOperators<Value> = {
  $eq?: Value;
  $eqi?: StringOperand<Value>;
  $ne?: Value;
  $nei?: StringOperand<Value>;
  $lt?: Value;
  $lte?: Value;
  $gt?: Value;
  $gte?: Value;
  $in?: readonly Value[];
  $notIn?: readonly Value[];
  $contains?: StringOperand<Value>;
  $notContains?: StringOperand<Value>;
  $containsi?: StringOperand<Value>;
  $notContainsi?: StringOperand<Value>;
  $startsWith?: StringOperand<Value>;
  $startsWithi?: StringOperand<Value>;
  $endsWith?: StringOperand<Value>;
  $endsWithi?: StringOperand<Value>;
  $null?: boolean;
  $notNull?: boolean;
  $between?: readonly [Value, Value];
  $not?: Value | FieldOperators<Value>;
};

type FilterFieldValue<Value> =
  NonNullable<Value> extends readonly (infer Item)[]
    ? NonNullable<Item>
    : NonNullable<Value>;

type KnownFilterValue<Value> =
  | Extract<Value, null>
  | (FilterFieldValue<Value> extends Primitive
      ? FilterFieldValue<Value> | readonly FilterFieldValue<Value>[] | FieldOperators<FilterFieldValue<Value>>
      : FilterFieldValue<Value> extends object
        ? NestedFieldFilters<FilterFieldValue<Value>> | FieldOperators<FilterFieldValue<Value>>
        : FilterFieldValue<Value> | FieldOperators<FilterFieldValue<Value>>);

type FilterValue<Value> = unknown extends Value
  ? Value | FieldOperators<Value>
  : KnownFilterValue<Value>;

type NestedFieldFilters<Value extends object> = {
  [Field in StringKeyOf<Value>]?: FilterValue<Value[Field]>;
} & LogicalOperators<NestedFieldFilters<Value>>;

interface LogicalOperators<Filter> {
  $and?: Filter[];
  $or?: Filter[];
  $not?: Filter;
}

type FieldFilters<Schema extends SchemaDefinition, Key extends keyof Schema> = {
  [Field in StringKeyOf<Entity<Schema, Key>>]?: FilterValue<Entity<Schema, Key>[Field]>;
};

type RelationFilters<Schema extends SchemaDefinition, Key extends keyof Schema> = {
  [RelationKey in StringKeyOf<Relations<Schema, Key>>]?: Filters<
    Schema,
    TargetKey<Schema, Relations<Schema, Key>[RelationKey]>
  >;
};

export type Filters<Schema extends SchemaDefinition, Key extends keyof Schema> = FieldFilters<
  Schema,
  Key
> & RelationFilters<Schema, Key> & LogicalOperators<Filters<Schema, Key>>;

type PopulateRelationValue<Schema extends SchemaDefinition, Relation extends RelationDefinition> =
  | true
  | (PopulateListOptions & {
      fields?: FieldSelection<Schema, TargetKey<Schema, Relation>>;
      filters?: Filters<Schema, TargetKey<Schema, Relation>>;
      populate?: PopulateParam<Schema, TargetKey<Schema, Relation>>;
      sort?: SortParam<Schema, TargetKey<Schema, Relation>>;
    });

export type Populate<Schema extends SchemaDefinition, Key extends keyof Schema> = {
  [RelationKey in StringKeyOf<Relations<Schema, Key>>]?: PopulateRelationValue<
    Schema,
    Relations<Schema, Key>[RelationKey]
  >;
} & ComponentPopulate<Entity<Schema, Key>>;

type PopulateString<Schema extends SchemaDefinition, Key extends keyof Schema> =
  | '*'
  | StringKeyOf<Relations<Schema, Key>>
  | `${string},${string}`
  | `${string}.${string}`;

type PopulateParam<Schema extends SchemaDefinition, Key extends keyof Schema> =
  | Populate<Schema, Key>
  | PopulateString<Schema, Key>
  | readonly Exclude<PopulateString<Schema, Key>, '*'>[];

export interface Pagination {
  page?: number;
  pageSize?: number;
  withCount?: boolean;
  limit?: number;
  start?: number;
}

export type PublicationFilter =
  | 'never-published'
  | 'has-published-version'
  | 'modified'
  | 'unmodified'
  | 'never-published-document'
  | 'has-published-version-document'
  | 'published-without-draft'
  | 'published-with-draft';

export interface Query<
  Schema extends SchemaDefinition,
  Key extends keyof Schema,
  PopulateShape extends PopulateParam<Schema, Key> | undefined = PopulateParam<Schema, Key> | undefined
> {
  filters?: Filters<Schema, Key>;
  fields?: FieldSelection<Schema, Key>;
  populate?: PopulateShape;
  sort?: SortParam<Schema, Key>;
  pagination?: Pagination;
  status?: 'draft' | 'published';
  publicationFilter?: PublicationFilter;
  locale?: string | string[];
  _q?: string;
}

export interface StrapiMeta {
  pagination?: {
    page: number;
    pageSize: number;
    pageCount: number;
    total: number;
  };
  [key: string]: unknown;
}

export interface StrapiCollectionResponse<Data> {
  data: Data[];
  meta: StrapiMeta;
}

export interface StrapiSingleResponse<Data> {
  data: Data;
  meta: StrapiMeta;
}

export interface CreateStrapiClientOptions<Schema extends SchemaDefinition> {
  endpoint: string;
  token?: string;
  headers?: HeadersInit;
  fetch?: typeof fetch;
  schema: Schema;
}

export interface StrapiCollectionClient<
  Schema extends SchemaDefinition,
  Key extends CollectionKey<Schema>
> {
  findMany<const PopulateShape extends PopulateParam<Schema, Key> | undefined = undefined>(
    query?: Query<Schema, Key, PopulateShape>
  ): Promise<StrapiCollectionResponse<Populated<Schema, Key, NonNullable<PopulateShape>>>>;

  findFirst<const PopulateShape extends PopulateParam<Schema, Key> | undefined = undefined>(
    query?: Query<Schema, Key, PopulateShape>
  ): Promise<Populated<Schema, Key, NonNullable<PopulateShape>> | null>;
}

export interface StrapiSingleClient<
  Schema extends SchemaDefinition,
  Key extends SingleKey<Schema>
> {
  find<const PopulateShape extends PopulateParam<Schema, Key> | undefined = undefined>(
    query?: Query<Schema, Key, PopulateShape>
  ): Promise<StrapiSingleResponse<Populated<Schema, Key, NonNullable<PopulateShape>>>>;
}

export interface StrapiClient<Schema extends SchemaDefinition> {
  collection<Key extends CollectionKey<Schema>>(key: Key): StrapiCollectionClient<Schema, Key>;
  single<Key extends SingleKey<Schema>>(key: Key): StrapiSingleClient<Schema, Key>;
}
