# Changelog

## 0.6.0

### Breaking changes

- Removed the GraphQL schema generator. Generate the schema from Strapi schema files
  with `strapi-query generate --strapi-schema <path>`.
  - Removed the exports `generateSchemaFromGraphQl`, `graphQlIntrospectionQuery`,
    `GenerateSchemaFromGraphQlOptions` and `GenerateSchemaNullability`.
  - Removed the CLI flags `--graphql`, `--graphql-url`, `--token`, `--header` and
    `--nullability`.
- The package now needs Node.js 22 or later.

### Fixes

- When the input includes the upload plugin schema (`plugin::upload.file`), the
  generator now names its type `UploadFile`, its key `uploadFile` and its path
  `upload/files`. Before, it emitted a `File` interface and the path `files`, and
  media fields used an `UploadFile` type that was not defined.

### Other changes

- The CLI parses its arguments with `node:util`. The error messages for an unknown flag
  or a missing flag value now come from Node.js.
- The schema file reader reads directories in parallel.
- Simpler internal types for filters, keys and relations. The public types do not
  change.

## 0.5.6 and earlier

See the git history.
