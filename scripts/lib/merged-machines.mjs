import { compileSchema } from './compile-schema.mjs';

/** まとめて一覧から外した機種の表（旧 ID → 残した ID）。アプリの記録とのつながりを残すため、行は足すだけ */
export const MERGED_MACHINES_PATH = 'config/merged-machines.json';

/**
 * 表の中身を読む。形が合わなければ例外を投げる（空の表として続けない）
 * @param {string} text config/merged-machines.json の中身
 * @returns {Array<{ from: string, to: string }>}
 */
export function parseMergedMachines(text) {
  const table = JSON.parse(text);
  const validateSchema = compileSchema('merged-machines.schema.json');
  if (!validateSchema(table)) {
    const [{ instancePath, message }] = validateSchema.errors;
    throw new Error(`${MERGED_MACHINES_PATH} がスキーマに合わない: ${instancePath} ${message}`);
  }
  return table.machines.map(({ from, to }) => ({ from, to }));
}

/**
 * まとめた機種の表が、比べる側の index.json と基準の表に照らして正しいかを確かめる。
 * 旧 ID を別の機種に使い回すと、旧機種の記録やお気に入りが別の機種に付く。
 *
 * @param {{ merged: Array<{ from: string, to: string }>, readBase: (path: string) => string,
 *   readHead: (path: string) => string, listBase: (dir: string) => string[] }} io
 * @returns {string[]} 問題の説明。空なら問題なし
 */
export function checkMergedMachines({ merged, readBase, readHead, listBase }) {
  const problems = [];
  const headIds = new Set(
    JSON.parse(readHead('machines/index.json')).machines.map((entry) => entry.id)
  );
  const mergedIds = new Set();
  for (const { from, to } of merged) {
    if (mergedIds.has(from)) problems.push(`${from}: まとめた機種の表に同じ旧 ID の行が複数ある`);
    mergedIds.add(from);
    if (headIds.has(from)) {
      problems.push(`${from}: まとめて外した機種の ID が index.json にある（使い回さない）`);
    }
    if (!headIds.has(to)) {
      problems.push(`${from}: まとめた先の ${to} が index.json に無い`);
    }
  }
  // 表ができる前の基準には、ファイルが無い
  const hasBaseTable = listBase('config').includes(MERGED_MACHINES_PATH);
  const baseRows = hasBaseTable ? parseMergedMachines(readBase(MERGED_MACHINES_PATH)) : [];
  for (const { from } of baseRows) {
    if (!mergedIds.has(from)) problems.push(`${from}: まとめた機種の表から行が消えた`);
  }
  return problems;
}
