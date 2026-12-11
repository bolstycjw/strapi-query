# Changelog

## 0.6.2

### Fixes

- `Populated` now replaces each populated field instead of intersecting it with the
  entity's own field. For a repeatable component or a many-relation, the intersection
  `C[] & (C & populated)[]` took its array methods from `C[]`, so `slice`, `map` and
  `filter` lost the populated fields. Nested components are fixed in the same way.

## 0.6.1

### Fixes

- `populate` now accepts `on` fragments for dynamic zones, for example
  `{ teamMembers: { on: { 'people.person': { populate: { photo: true } } } } }`. Only
  the component UIDs of the dynamic zone are valid keys. Strapi 5 rejects a shared
  `populate` on a dynamic zone with a 400 error, so the types no longer allow it.
- `Populated` applies each `on` fragment to its component. After a check of
  `__component`, the populated fields are required.

## 0.6.0

### Breaking changes

- Removed the GraphQL schema generator. Generate the schema from Strapi schema files
  with `strapi-query generate --strapi-schema <path>`.
  - Removed the exports `generateSchemaFromGraphQl`, `graphQlIntrospectionQuery`,
    `GenerateSchemaFromGraphQlOptions` and `GenerateSchemaNullability`.
  - Removed the CLI flags `--graphql`, `--graphql-url`, `--token`, `--header` and
    `--nullability`.
- The package now needs Node.js 22 or later.
- Generated `biginteger` fields are now `string`, because the Strapi REST API returns
  big integers as strings.
- Generated component, dynamic zone, media and relation fields are now optional, also
  when they are required in Strapi. The REST API returns them only when the request
  populates them. `Populated` still makes the populated fields required.
- The generator now stops with an error when two content types or components get the
  same UID, schema key or type name. Before, it emitted duplicate declarations.

### Fixes

- When the input includes the upload plugin schema (`plugin::upload.file`), the
  generator now names its type `UploadFile`, its key `uploadFile` and its path
  `upload/files`. Before, it emitted a `File` interface and the path `files`, and
  media fields used an `UploadFile` type that was not defined.
- `collection(path, { entity })` and `single(path, { entity })` without `relations`
  now have no relations. Before, TypeScript inferred an index signature, so filters,
  populate and sort on those resources accepted any key, and nested filters into them
  failed.
- `Populated` now supports the string and array forms of `populate`: `'*'`,
  `'author'`, `'author,cover'`, `'author.avatar'` and `['author', 'cover']`. Before,
  those forms gave the entity with no populated fields.
- `Query<Schema, Key>` without a third type argument now accepts `populate`.
- Populate options for a relation (`count`, `page`, `pageSize`, `limit`, `start`,
  `_q`, `ordering`) are now accepted for media and relations inside components.
- Content types in `src/extensions/<plugin>/` and `src/plugins/<plugin>/` now get
  `plugin::` UIDs, so relations to them (for example to
  `plugin::users-permissions.user`) resolve.
- The schema file reader matches the Strapi folder layout below the given directory
  only. Folder names above the project, and other JSON files under a `components`
  folder, no longer count as schemas.
- A file that more than one given path finds is read only once.
- A JSON parse error now names the file.
- `findFirst` asks for one record (`pagination[pageSize]=1`), unless the query gives
  its own pagination.
- A multi-line `header` is now commented on each line, and quotes in `importFrom` are
  escaped.
- The output order uses the `en` collation, so it is the same on every machine.

### Other changes

- The CLI parses its arguments with `node:util`. The error messages for an unknown flag
  or a missing flag value now come from Node.js.
- The schema file reader reads directories in parallel.
- Simpler internal types for filters, keys and relations.

## 0.5.6 and earlier

See the git history.
