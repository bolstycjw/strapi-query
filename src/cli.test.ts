import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { runCli } from './cli.js';

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'strapi-query-cli-'));
  await mkdir(join(root, 'src/api/article/content-types/article'), { recursive: true });
  await writeFile(
    join(root, 'src/api/article/content-types/article/schema.json'),
    JSON.stringify({
      kind: 'collectionType',
      info: { singularName: 'article', pluralName: 'articles' },
      attributes: { title: { type: 'string', required: true } }
    })
  );
});

async function run(args: string[]) {
  let stdout = '';
  await runCli(args, { stdout: (text) => { stdout += text; } });
  return stdout;
}

describe('runCli', () => {
  it('writes the generated schema to stdout', async () => {
    const output = await run(['generate', '--strapi-schema', join(root, 'src')]);

    expect(output).toContain('export interface Article {');
    expect(output).toContain("from 'strapi-query';");
    expect(output).toContain('export const schema = defineSchema({');
  });

  it('applies --import-from and --schema-name', async () => {
    const output = await run([
      '--strapi-schema', join(root, 'src'), '--import-from', '@acme/strapi', '--schema-name', 'cms'
    ]);

    expect(output).toContain("from '@acme/strapi';");
    expect(output).toContain('export const cms = defineSchema({');
  });

  it('writes to the --out file and not to stdout', async () => {
    const out = join(root, 'schema.ts');
    const stdout = await run(['generate', '--strapi-schema', join(root, 'src'), '--out', out]);

    expect(stdout).toBe('');
    expect(await readFile(out, 'utf8')).toContain('export interface Article {');
  });

  it('prints usage for --help and -h', async () => {
    expect(await run(['--help'])).toContain('Usage:');
    expect(await run(['-h'])).toContain('--strapi-schema <path>');
  });

  it('rejects a missing source, unknown flags, and unknown positionals', async () => {
    await expect(run(['generate'])).rejects.toThrow('Pass --strapi-schema <file-or-directory>.');
    await expect(run(['--graphql', 'x.json'])).rejects.toThrow("Unknown option '--graphql'");
    await expect(run(['build'])).rejects.toThrow('Unknown argument: build');
    await expect(run(['--out'])).rejects.toThrow("argument missing");
  });
});
