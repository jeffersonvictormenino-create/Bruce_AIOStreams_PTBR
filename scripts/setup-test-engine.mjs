import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheRoot = path.join(root, 'node_modules', '.cache');
const engineDir = path.join(cacheRoot, 'aiostreams-v2.39.3');
const tag = 'v2.39.3';
const expectedCommit = '8b3ca2afeda1c77427ee762bcd2ac1df572a006d';
const expectedCommit = '8b3ca2afeda1c77427ee762bcd2ac1df572a006d';

function git(args, cwd = root) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr || `git ${args.join(' ')} failed`);
  }
  return result.stdout.trim();
}

fs.mkdirSync(cacheRoot, { recursive: true });
if (!fs.existsSync(engineDir)) {
  git(['clone', '--depth', '1', '--branch', tag, 'https://github.com/Viren070/AIOStreams.git', engineDir]);
}

const actualTag = git(['describe', '--tags', '--exact-match'], engineDir);
if (actualTag !== tag) {
  throw new Error(`Test engine mismatch: expected ${tag}, found ${actualTag}. The cached engine was left untouched.`);
}
const actualCommit = git(['rev-parse', 'HEAD'], engineDir);
if (actualCommit !== expectedCommit) {
  throw new Error(`Test engine commit mismatch: expected ${expectedCommit}, found ${actualCommit}. The cached engine was left untouched.`);
}
const actualCommit = git(['rev-parse', 'HEAD'], engineDir);
if (actualCommit !== expectedCommit) {
  throw new Error(`Test engine commit mismatch: expected ${expectedCommit}, found ${actualCommit}. The cached engine was left untouched.`);
}
const dirty = git(['status', '--porcelain'], engineDir);
if (dirty) {
  throw new Error('The cached official AIOStreams test engine has local changes. It was left untouched.');
}

console.log(`Official AIOStreams ${tag} test engine ready at ${path.relative(root, engineDir)}.`);
