import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import type { StrapiSchemaDocument } from './strapi-schema.js';

const IGNORED_DIRECTORIES = new Set(['.git', 'dist', 'node_modules']);

export async function readStrapiSchemaFiles(paths: readonly string[]): Promise<StrapiSchemaDocument[]> {
  const files = (await Promise.all(paths.map((path) => resolveSchemaFiles(path))))
    .flat()
    .sort((left, right) => left.localeCompare(right));

  if (files.length === 0) {
    throw new Error('No Strapi schema files were found.');
  }

  return Promise.all(
    files.map(async (path) => ({
      path,
      schema: JSON.parse(await readFile(path, 'utf8')) as unknown
    }))
  );
}

async function resolveSchemaFiles(path: string): Promise<string[]> {
  const stats = await stat(path);
  if (stats.isFile()) {
    return [path];
  }

  if (!stats.isDirectory()) {
    return [];
  }

  return collectSchemaFiles(path);
}

async function collectSchemaFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);

      if (entry.isDirectory()) {
        return IGNORED_DIRECTORIES.has(entry.name) ? [] : collectSchemaFiles(path);
      }

      return entry.isFile() && isStrapiSchemaFile(path) ? [path] : [];
    })
  );

  return nested.flat();
}

function isStrapiSchemaFile(path: string) {
  const segments = path.split(/[\\/]+/);
  const fileName = basename(path);

  if (fileName === 'schema.json' && segments.includes('content-types')) {
    return true;
  }

  return extname(fileName) === '.json' && segments.includes('components');
}
