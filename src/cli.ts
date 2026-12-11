import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { readStrapiSchemaFiles } from './strapi-schema-files.js';
import { generateSchemaFromStrapiSchemas } from './strapi-schema.js';

export interface CliIo {
  stdout: (text: string) => void;
}

const defaultIo: CliIo = {
  stdout: (text) => {
    process.stdout.write(text);
  }
};

export async function runCli(args: readonly string[], io: CliIo = defaultIo) {
  const { values: options, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      'strapi-schema': { type: 'string', multiple: true, default: [] },
      out: { type: 'string' },
      'import-from': { type: 'string' },
      'schema-name': { type: 'string' },
      help: { type: 'boolean', short: 'h' }
    }
  });

  const unknownPositional = positionals.find((positional) => positional !== 'generate');
  if (unknownPositional) {
    throw new Error(`Unknown argument: ${unknownPositional}`);
  }

  if (options.help) {
    io.stdout(`${usage()}\n`);
    return;
  }

  if (options['strapi-schema'].length === 0) {
    throw new Error('Pass --strapi-schema <file-or-directory>.');
  }

  const output = generateSchemaFromStrapiSchemas(await readStrapiSchemaFiles(options['strapi-schema']), {
    ...(options['import-from'] ? { importFrom: options['import-from'] } : {}),
    ...(options['schema-name'] ? { schemaExportName: options['schema-name'] } : {})
  });

  if (options.out) {
    await writeFile(options.out, output);
    return;
  }

  io.stdout(output);
}

function usage() {
  return `Usage:
  strapi-query generate --strapi-schema ./src --out ./src/strapi-schema.ts

Options:
  --strapi-schema <path> Read Strapi schema JSON files from a file or directory. May be repeated.
  --out <file>           Write generated TypeScript to a file. Defaults to stdout.
  --import-from <name>   Import helpers from this module. Defaults to strapi-query.
  --schema-name <name>   Exported schema constant name. Defaults to schema.
`;
}
