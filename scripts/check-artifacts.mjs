import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'cloud-functions');
const entries = [];
let sourceBytes = 0;
async function check(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isSymbolicLink())
      throw new Error('Unexpected symbolic link in generated output.');
    if (item.isDirectory()) await check(path);
    else {
      const name = relative(output, path).replaceAll('\\', '/');
      if (name !== 'requirements.txt' && !name.endsWith('.py'))
        throw new Error(`Unexpected generated file: ${name}`);
      if (/(^|\/)(tests?|__pycache__|\.venv|\.env[^/]*)\//.test(name))
        throw new Error(`Sensitive/development artifact: ${name}`);
      sourceBytes += (await stat(path)).size;
      if (
        name.endsWith('.py') &&
        /\bapp\s*=\s*(?:FastAPI|Flask)\s*\(|\bclass\s+handler\s*\(|\bapplication\s*=\s*get_wsgi_application\s*\(/.test(
          await readFile(path, 'utf8'),
        )
      )
        entries.push(name);
    }
  }
}
await check(output);
if (entries.length !== 1 || entries[0] !== 'api/index.py')
  throw new Error('Expected exactly one generated Python entry.');
await stat(join(output, 'api/fitnessbot/bootstrap.py'));
await stat(join(root, 'frontend/dist/index.html'));
console.log(
  `Artifact check passed: one entry, complete helper package, ${sourceBytes} source bytes (dependencies/platform package size not measured).`,
);
