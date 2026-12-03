// data/local-food.csv(都道府県の名物の一覧。表計算ソフトで編集する元の表)を、
// アプリが読む data/local-food.json に変換する。表を直したら、このフォルダ(my-app)で次を実行する:
//   node scripts/build-local-food.mjs
//
// 変換のきまり:
//   県内の地域・検索キーワード・旬(月)は「・」区切り → 配列
//     (ただし「京都市(嵯峨野・南禅寺)」のように、かっこの中の「・」では区切らない)
//   旬が「通年」→ null
//   店での食べやすさ 高/中/低 → high/medium/low
//   要確認 に何か書いてある → needsReview: true(アプリでは使わない。確認できたら空にして変換し直す)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const csv = readFileSync(join(root, "data/local-food.csv"), "utf-8").replace(/^﻿/, "");

const AVAILABILITY = { 高: "high", 中: "medium", 低: "low" };

/** 「・」で区切る。かっこ(半角・全角)の中の「・」では区切らない。 */
function split(s) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of s) {
    if (ch === "(" || ch === "（") depth++;
    if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    if (ch === "・" && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((x) => x.trim()).filter(Boolean);
}

const [header, ...lines] = csv.split(/\r?\n/).filter((l) => l.trim());
const expected =
  "ID,都道府県,料理名,カテゴリ,県内の地域,店での食べやすさ,検索キーワード,旬（月）,要確認";
if (!header.startsWith(expected)) {
  throw new Error(`見出しの行が想定と違います:\n${header}\n想定: ${expected},...`);
}

const prefectures = [];
for (const [i, line] of lines.entries()) {
  // 料理名などに「,」は使っていない前提(使うなら CSV の引用符に対応させる)
  const [id, pref, name, category, areas, avail, keywords, season, needsReview] = line.split(",");
  const availability = AVAILABILITY[avail];
  if (!id || !pref || !name || !availability || !keywords) {
    throw new Error(`${i + 2}行目の形が想定と違います: ${line}`);
  }
  const seasonMonths =
    season === "通年"
      ? null
      : split(season).map((m) => {
          const n = Number(m);
          if (!Number.isInteger(n) || n < 1 || n > 12)
            throw new Error(`${i + 2}行目の旬が数字ではありません: ${season}`);
          return n;
        });
  const code = id.split("-")[0];
  let entry = prefectures.find((p) => p.name === pref);
  if (!entry) {
    entry = { code, name: pref, dishes: [] };
    prefectures.push(entry);
  }
  entry.dishes.push({
    id,
    name,
    category,
    areas: split(areas),
    availability,
    searchKeywords: split(keywords),
    seasonMonths,
    needsReview: Boolean(needsReview?.trim()),
  });
}

const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
const out = {
  version: today,
  description: "直観メシ 地元タグ用 都道府県別名物マスタ",
  availabilityLegend: {
    high: "専門店や多くの店で食べられる",
    medium: "一部の店で食べられる",
    low: "家庭料理中心で店は少ない（初期設定では検索対象外を推奨）",
  },
  prefectures,
};
writeFileSync(join(root, "data/local-food.json"), JSON.stringify(out, null, 2) + "\n", "utf-8");
const count = prefectures.reduce((n, p) => n + p.dishes.length, 0);
console.log(`${prefectures.length}都道府県・${count}品 → data/local-food.json`);
