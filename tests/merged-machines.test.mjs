import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { runAgainstBase } from '../scripts/lib/against-base.mjs';
import { MERGED_MACHINES_PATH, parseMergedMachines } from '../scripts/lib/merged-machines.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const entry = (id) => ({
  id,
  name: id,
  type: 'AT',
  author: 'コミュニティ',
  version: '1.0',
  file: `test/${id}.json`,
});
const row = (from, to) => ({ from, to, mergedAt: '2026-12-24' });
const table = (...rows) => JSON.stringify({ machines: rows });

/** 指定した機種だけがあるリポジトリ。表を渡さなければ、表のファイルが無い */
const repo = (ids, merged) => {
  const files = {
    'machines/index.json': JSON.stringify({
      version: '1.0.0',
      updatedAt: '2026-12-24',
      machines: ids.map(entry),
    }),
  };
  for (const id of ids) {
    files[`machines/test/${id}.json`] = JSON.stringify({ name: id, type: 'AT', roles: [] });
  }
  if (merged !== undefined) files[MERGED_MACHINES_PATH] = merged;
  return files;
};
const reader = (map) => (path) => {
  if (!(path in map)) throw new Error(`no such file: ${path}`);
  return map[path];
};
const run = (base, head) =>
  runAgainstBase({
    base: 'origin/main',
    readBase: reader(base),
    readHead: reader(head),
    listBase: (dir) => Object.keys(base).filter((path) => path.startsWith(`${dir}/`)),
    loadProvenance: () => [],
    loadMerged: () => parseMergedMachines(reader(head)(MERGED_MACHINES_PATH)),
  });

describe('まとめた機種の表と main を比べる検査', () => {
  it('表にある機種は一覧から外せる（main に表がまだ無くてもよい）', () => {
    const result = run(repo(['old', 'kept']), repo(['kept'], table(row('old', 'kept'))));
    expect(result.code).toBe(0);
  });

  it('外した後の main と比べても問題なし', () => {
    const merged = repo(['kept'], table(row('old', 'kept')));
    expect(run(merged, merged).code).toBe(0);
  });

  it('表に無い機種を一覧から外すと止める', () => {
    const result = run(repo(['old', 'other', 'kept']), repo(['kept'], table(row('old', 'kept'))));
    expect(result).toEqual({
      code: 1,
      lines: ['問題: 1件', '  ERROR other: index.json から機種が消えた'],
    });
  });

  it('まとめた先が一覧に無ければ止める', () => {
    const result = run(repo(['old', 'kept']), repo(['kept'], table(row('old', 'missing'))));
    expect(result).toEqual({
      code: 1,
      lines: ['問題: 1件', '  ERROR old: まとめた先の missing が index.json に無い'],
    });
  });

  it('main にある表の行を消すと止める', () => {
    const result = run(repo(['kept'], table(row('old', 'kept'))), repo(['kept'], table()));
    expect(result).toEqual({
      code: 1,
      lines: ['問題: 1件', '  ERROR old: まとめた機種の表から行が消えた'],
    });
  });

  it('外した機種の ID を使い回すと止める', () => {
    const merged = table(row('old', 'kept'));
    const result = run(repo(['kept'], merged), repo(['old', 'kept'], merged));
    expect(result.code).toBe(1);
    expect(result.lines).toContain(
      '  ERROR old: まとめて外した機種の ID が index.json にある（使い回さない）'
    );
  });

  it('同じ旧 ID の行が複数あれば止める', () => {
    const merged = table(row('old', 'kept'), row('old', 'other'));
    const result = run(repo(['old', 'kept', 'other']), repo(['kept', 'other'], merged));
    expect(result.lines).toContain('  ERROR old: まとめた機種の表に同じ旧 ID の行が複数ある');
  });

  it('表の形が合わなければ、比べられないとして止める', () => {
    const result = run(repo(['old', 'kept']), repo(['kept'], '{"machines":[{"from":"old"}]}'));
    expect(result.code).toBe(2);
    expect(result.lines[0]).toContain(`${MERGED_MACHINES_PATH} がスキーマに合わない`);
  });
});

describe('config/merged-machines.json', () => {
  const read = (path) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf-8'));
  const merged = parseMergedMachines(readFileSync(resolve(ROOT, MERGED_MACHINES_PATH), 'utf-8'));
  const ids = read('machines/index.json').machines.map(({ id }) => id);

  it.each(merged)('$from は一覧に無く、まとめた先の $to は一覧にある', ({ from, to }) => {
    expect(ids).not.toContain(from);
    expect(ids).toContain(to);
  });

  it('攻殻機動隊の重複2件は koukaku-kidoutai にまとめてある', () => {
    expect(merged).toEqual([
      { from: 'koukaku-sac2045', to: 'koukaku-kidoutai' },
      { from: 'koukaku-sumaslo', to: 'koukaku-kidoutai' },
    ]);
  });
});
