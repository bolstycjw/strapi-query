import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import type { StrapiSchemaDocument } from './strapi-schema.js';

const IGNORED_DIRECTORIES = new Set(['.git', 'dist', 'node_modules']);

export async function readStrapiSchemaFiles(paths: readonly string[]): Promise<StrapiSchemaDocument[]> {
  const found = (await Promise.all(paths.map((path) => resolveSchemaFiles(path)))).flat();
  // Overlapping paths (for example src and src/api) find the same file more than once.
  const files = [...new Map(found.map((path) => [resolve(path), path])).values()].sort(compareNames);

  if (files.length === 0) {
    throw new Error('No Strapi schema files were found.');
  }

  return Promise.all(files.map(async (path) => ({ path, schema: parseJson(await readFile(path, 'utf8'), path) })));
}

function parseJson(text: string, path: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function resolveSchemaFiles(path: string): Promise<string[]> {
  const stats = await stat(path);
  if (stats.isFile()) {
    return [path];
  }

  if (!stats.isDirectory()) {
    return [];
  }

  // Match the Strapi layout on the path below the parent of the given directory only, so
  // that folder names above the project (for example ~/work/components) do not count.
  return collectSchemaFiles(path, dirname(path));
}

async function collectSchemaFiles(directory: string, base: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);

      if (entry.isDirectory()) {
        return IGNORED_DIRECTORIES.has(entry.name) ? [] : collectSchemaFiles(path, base);
      }

      return entry.isFile() && isStrapiSchemaFile(relative(base, path)) ? [path] : [];
    })
  );

  return nested.flat();
}

/**
 * True for `content-types/<name>/schema.json` (content types of APIs, plugins and
 * extensions) and `components/<category>/<name>.json`.
 */
function isStrapiSchemaFile(relativePath: string) {
  const segments = relativePath.split(/[\\/]+/);
  const fileName = segments.at(-1) ?? '';
  const parentOfParent = segments.at(-3);

  if (fileName === 'schema.json' && parentOfParent === 'content-types') {
    return true;
  }

  return fileName.endsWith('.json') && parentOfParent === 'components';
}

/** A fixed locale, so that the order does not depend on the locale of the machine. */
function compareNames(left: string, right: string) {
  return left.localeCompare(right, 'en');
}
