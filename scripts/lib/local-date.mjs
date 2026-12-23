/** 実行した環境の日付（YYYY-MM-DD）。toISOString は UTC なので、日本では朝9時まで前日になる */
export function localDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
