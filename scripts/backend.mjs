import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const directory = fileURLToPath(new URL('../backend/', import.meta.url));
const python =
  process.env.FITNESS_PYTHON ||
  resolve(
    directory,
    '.venv',
    process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
  );
const commands = {
  dev: [
    [
      '-m',
      'uvicorn',
      'main:app',
      '--host',
      '127.0.0.1',
      '--port',
      '8000',
      '--no-access-log',
    ],
  ],
  test: [['-m', 'pytest']],
  lint: [
    ['-m', 'ruff', 'check', '.'],
    ['-m', 'mypy'],
  ],
  format: [['-m', 'ruff', 'format', '.']],
  'format:check': [['-m', 'ruff', 'format', '--check', '.']],
};
const mode = process.argv[2];
if (!existsSync(python) || !(mode in commands)) {
  console.error(
    'Create backend/.venv with Python 3.10 and install requirements-dev.txt; choose dev/test/lint/format/format:check.',
  );
  process.exit(1);
}
const version = spawnSync(python, [
  '-c',
  'import sys; sys.exit(0 if sys.version_info[:2] == (3, 10) else 1)',
]);
if (version.status !== 0) {
  console.error('The backend requires a working Python 3.10 interpreter.');
  process.exit(1);
}
for (const args of commands[mode]) {
  const child = spawnSync(python, args, {
    cwd: directory,
    stdio: 'inherit',
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      ...(mode === 'dev' ? { FITNESS_ENV: 'development' } : {}),
    },
  });
  if (child.error) console.error(child.error.message);
  if (child.status !== 0) process.exit(child.status ?? 1);
}
