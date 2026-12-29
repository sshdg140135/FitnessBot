import {
  copyFile,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
} from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const output = resolve(root, 'cloud-functions');
const source = resolve(root, 'backend/fitnessbot');
const entryPattern =
  /\bapp\s*=\s*(?:FastAPI|Flask)\s*\(|\bclass\s+handler\s*\(|\bapplication\s*=\s*get_wsgi_application\s*\(/;

function assertInsideRoot(path) {
  const child = relative(root, path);
  if (!child || child.startsWith('..') || isAbsolute(child))
    throw new Error('Unsafe generated output path.');
}

async function pythonFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === '__pycache__') continue;
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink())
      throw new Error(
        'Symbolic links are not allowed in the deployment package.',
      );
    if (entry.isDirectory()) files.push(...(await pythonFiles(path)));
    else if (entry.isFile() && entry.name.endsWith('.py')) files.push(path);
  }
  return files.sort();
}

const helpers = await pythonFiles(source);
for (const file of helpers) {
  if (entryPattern.test(await readFile(file, 'utf8')))
    throw new Error(`Unexpected function entry in ${relative(root, file)}`);
}
if (!entryPattern.test(await readFile(join(root, 'backend/main.py'), 'utf8')))
  throw new Error('Missing direct FastAPI entry.');

// Resolve and validate the fixed workspace output before any recursive removal.
assertInsideRoot(output);
const existing = await lstat(output).catch((error) => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
if (existing) {
  if (existing.isSymbolicLink() || !existing.isDirectory())
    throw new Error('Unsafe generated output directory.');
  const resolvedOutput = await realpath(output);
  assertInsideRoot(resolvedOutput);
  if (resolvedOutput !== output)
    throw new Error('Generated output resolves to another directory.');
  await rm(output, { recursive: true, force: true });
}
const api = join(output, 'api');
await mkdir(api, { recursive: true });
await copyFile(join(root, 'backend/main.py'), join(api, 'index.py'));
await copyFile(
  join(root, 'backend/requirements.txt'),
  join(output, 'requirements.txt'),
);
for (const file of helpers) {
  const destination = join(api, 'fitnessbot', relative(source, file));
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(file, destination);
}
console.log(
  `Prepared /api/health with one Python entry and ${helpers.length} helper modules.`,
);
