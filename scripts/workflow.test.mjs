import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const states = [
  'DISCUSSING',
  'APPROVED',
  'PLANNING',
  'IMPLEMENTING',
  'REVIEWING',
  'VERIFYING',
  'BLOCKED',
  'DONE',
  'CANCELLED',
];
const historical = new Set([
  'F-0001-engineering-bootstrap',
  'F-0002-makers-cloud-validation',
]);

// Inspect the project templates' pipe tables only. Never execute commands from Markdown.
function rows(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .map((line) =>
      line.startsWith('|') && line.endsWith('|')
        ? line
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim())
        : [''],
    );
}
function field(table, key) {
  const matches = table.filter((row) => row[0] === key);
  assert.equal(matches.length, 1, 'Expected one row for ' + key);
  assert.ok(matches[0][1], 'Empty ' + key);
  return matches[0][1];
}
function tableBelow(rows, header) {
  field(rows, header);
  const offset = rows.findIndex((row) => row[0] === header);
  assert.match(
    rows[offset + 1]?.[0] ?? '',
    /^:?-+:?$/,
    'Missing table separator ' + header,
  );
  const content = [];
  for (const row of rows.slice(offset + 2)) {
    if (row[0] === '') break;
    content.push(row);
  }
  return content;
}
function feature(path) {
  const documents = {};
  for (const name of ['spec', 'plan', 'tasks', 'verification']) {
    const text = read(path + '/' + name + '.md');
    assert.ok(text.trim(), name + ' is empty');
    documents[name] = rows(text);
  }
  return documents;
}
function validate({ spec, tasks, verification }, indexed) {
  const state = field(spec, '状态');
  assert.ok(states.includes(state), 'Unknown state ' + state);
  assert.equal(indexed, state, 'Index differs from spec');
  assert.equal(
    field(tasks, 'Feature 状态'),
    state,
    'Checkpoint differs from spec',
  );
  for (const key of [
    '当前阶段',
    '已确认决策',
    '阻塞与恢复条件',
    '测试结果',
    '下一步',
  ])
    field(tasks, key);
  if (state === 'BLOCKED')
    assert.doesNotMatch(
      field(tasks, '阻塞与恢复条件'),
      /^(无(?:$|，)|待填写)/,
      'Missing blocker',
    );
  if (!['DISCUSSING', 'BLOCKED', 'CANCELLED'].includes(state))
    assert.match(
      field(spec, '范围确认'),
      /^approved\b/,
      'Scope approval missing',
    );
  const work = tableBelow(tasks, 'ID');
  assert.equal(
    new Set(work.map((row) => row[0])).size,
    work.length,
    'Duplicate task ID',
  );
  assert.ok(work.length, 'Missing tasks');
  for (const [id, status, , , evidence] of work) {
    assert.match(id, /^T-\d+$/, 'Invalid task ID');
    assert.ok(
      ['todo', 'doing', 'done', 'blocked', 'cancelled'].includes(status),
      'Unknown status ' + id,
    );
    if (state === 'DONE') {
      assert.ok(['done', 'cancelled'].includes(status), 'Unfinished ' + id);
      assert.ok(
        evidence && !evidence.startsWith('待'),
        'Missing evidence ' + id,
      );
    }
  }
  if (state !== 'DONE') return;
  const criteria = tableBelow(spec, 'ID').map(([id]) => id);
  assert.equal(new Set(criteria).size, criteria.length, 'Duplicate AC');
  for (const id of criteria) assert.match(id, /^AC-\d+$/);
  assert.ok(criteria.length, 'Missing acceptance criteria');
  const verdicts = tableBelow(verification, 'AC');
  assert.deepEqual(
    verdicts.map(([id]) => id).sort(),
    [...criteria].sort(),
    'AC coverage differs',
  );
  for (const id of criteria) {
    assert.equal(field(verdicts, id), 'pass', id + ' not passed');
    const evidence = verdicts.find((row) => row[0] === id)[2];
    assert.ok(evidence && !evidence.startsWith('待'), 'Missing evidence ' + id);
  }
  assert.match(field(tasks, '测试结果'), /^pass\b/, 'Checkpoint test result');
  assert.equal(field(tasks, '阻塞与恢复条件'), '无', 'Open blocker');
  assert.equal(field(tasks, '下一步'), '无', 'Pending action');
  assert.equal(field(verification, '必需验证'), 'pass', 'Required checks');
  assert.equal(field(verification, '阻断问题'), 'clear', 'Review blockers');
  const log = tableBelow(verification, 'AC / 任务');
  assert.ok(
    log.some(
      ([, cmd, , actual, result]) =>
        result === 'pass' &&
        cmd &&
        actual &&
        !cmd.startsWith('待') &&
        !actual.startsWith('待'),
    ),
    'No successful execution evidence',
  );
  const matrix = tableBelow(verification, '必查项');
  for (const key of [
    'spec',
    'plan',
    'tasks',
    'verification',
    '架构',
    '相关测试',
    '产品领域',
    'docs 索引',
  ]) {
    const items = matrix.filter(([label]) => label.startsWith(key));
    assert.equal(items.length, 1, 'Missing or duplicate sync item ' + key);
    const [, status, reason] = items[0];
    assert.ok(
      ['已更新', '无需更新'].includes(status) &&
        reason &&
        !reason.startsWith('待'),
      'Open sync item ' + key,
    );
  }
}

const index = rows(read('docs/README.md'));
for (const folder of readdirSync(join(root, 'docs/features'), {
  withFileTypes: true,
})) {
  if (!folder.isDirectory() || !folder.name.startsWith('F-')) continue;
  test(folder.name, () => {
    const path = 'features/' + folder.name;
    const docs = feature('docs/' + path);
    const entries = index.filter(([label]) =>
      label.includes('](' + path + '/spec.md)'),
    );
    assert.equal(entries.length, 1, 'Missing or duplicate feature index entry');
    const status = entries[0][1];
    if (historical.has(folder.name) && field(docs.spec, '状态') === 'completed')
      assert.equal(status, 'completed');
    else validate(docs, status);
  });
}
test('New feature starts in discussion and needs approval before planning', () => {
  const docs = feature('docs/templates/feature');
  validate(docs, 'DISCUSSING');
  for (const table of [docs.spec, docs.tasks])
    table.find((row) => row[1] === 'DISCUSSING')[1] = 'PLANNING';
  assert.throws(() => validate(docs, 'PLANNING'), /approval/);
});
test('Recovery detects divergent checkpoints and missing blockers', () => {
  const docs = feature('docs/templates/feature');
  docs.spec.find((row) => row[0] === '状态')[1] = 'BLOCKED';
  assert.throws(() => validate(docs, 'BLOCKED'), /Checkpoint/);
  docs.tasks.find((row) => row[0] === 'Feature 状态')[1] = 'BLOCKED';

  assert.throws(() => validate(docs, 'BLOCKED'), /blocker/);
  docs.tasks.find((row) => row[0] === '阻塞与恢复条件')[1] =
    'T-03 requires test credentials';
  validate(docs, 'BLOCKED');
});
test('Invalid task IDs cannot hide unfinished work', () => {
  const docs = feature('docs/templates/feature');
  const last = docs.tasks.find((row) => row[0] === 'T-02');
  last[0] = 'T-001a';
  assert.throws(() => validate(docs, 'DISCUSSING'), /Invalid task/);
  last[0] = 'T-01';
  assert.throws(() => validate(docs, 'DISCUSSING'), /Duplicate task/);
});
test('DONE rejects failed or unverified AC, unfinished tasks and incomplete sync', () => {
  const docs = feature('docs/templates/feature');
  docs.spec.find((row) => row[0] === '状态')[1] = 'DONE';
  docs.spec.find((row) => row[0] === '范围确认')[1] = 'approved (fixture)';
  docs.tasks.find((row) => row[0] === 'Feature 状态')[1] = 'DONE';
  const work = docs.tasks.filter(([id]) => id.startsWith('T-'));
  assert.throws(() => validate(docs, 'DONE'), /Unfinished/);
  for (const row of work) row[1] = 'done';
  const verdict = docs.verification.find((row) => row[0] === 'AC-01');
  for (const result of ['fail', 'not-run', 'blocked']) {
    verdict[1] = result;
    assert.throws(() => validate(docs, 'DONE'), /not passed/);
  }
  verdict.splice(1, 2, 'pass', 'fixture evidence');
  const set = (table, key, value) =>
    (table.find((row) => row[0] === key)[1] = value);
  for (const result of ['not-run', 'fail']) {
    set(docs.tasks, '测试结果', result);
    assert.throws(() => validate(docs, 'DONE'), /Checkpoint test/);
  }
  set(docs.tasks, '测试结果', 'pass');
  set(docs.tasks, '阻塞与恢复条件', '无');
  set(docs.tasks, '下一步', '无');
  assert.throws(() => validate(docs, 'DONE'), /Required checks/);
  set(docs.verification, '必需验证', 'pass');
  assert.throws(() => validate(docs, 'DONE'), /Review blockers/);
  set(docs.verification, '阻断问题', 'clear');
  assert.throws(() => validate(docs, 'DONE'), /execution evidence/);
  const log = tableBelow(docs.verification, 'AC / 任务');
  log[0].splice(1, 4, 'fixture command', 'expected', 'observed', 'pass');
  assert.throws(() => validate(docs, 'DONE'), /Open sync/);
  for (const row of docs.verification)
    if (row[1] === '待更新') row.splice(1, 2, '已更新', 'fixture');
  validate(docs, 'DONE');
  const header = docs.verification.find((row) => row[0] === '必查项');
  header[0] = '';
  assert.throws(() => validate(docs, 'DONE'), /必查项/);
  header[0] = '必查项';
  docs.spec.splice(
    docs.spec.findIndex((row) => row[0] === 'AC-01'),
    0,
    ['AC-02', 'additional criterion'],
  );
  assert.throws(() => validate(docs, 'DONE'), /coverage/);
});
