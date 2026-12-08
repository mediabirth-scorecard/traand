// FOS の言葉の決まり（第19版。FINIS 2026-10-27 の4・5）。部品の見本・既定の言葉・画面の文言はここの言葉だけを使う。
// 用語集（FOS_GLOSSARY）・文字の量の目安（FOS_TEXT_BUDGET）・出さない言葉（FOS_BANNED_WORDS）・状態の1語（STATUS_NAME）を1か所に持ち、
// 画面の HTML を確かめる auditFosText（rules.ts）と、作り手の AI に渡す説明（manifest.ts の fosMakerBrief）が同じ物を読む。
// ここは画面の外の道具なので、React も DOM も使わない（文字列だけ）。

/** 用語集の1行。use が使う言葉、avoid が使わない言葉（見本・画面に出さない） */
export type FosTerm = { use: string; avoid: readonly string[]; note: string };

/** 用語集（FOS の中の1つだけの表）。持ち主の決め：AI は全部「AI」、変更は FOF に合わせて「変更要請」、7本目は自社「FOF接続」・受託「納品」 */
export const FOS_GLOSSARY: readonly FosTerm[] = [
  { use: "AI", avoid: ["作り手", "エージェント", "審判役"], note: "作る・確かめる・候補を出す AI は全部「AI」と呼ぶ（持ち主の決め 10/16「全ての呼び名を AI に」）" },
  { use: "変更要請", avoid: ["変更要求", "変更依頼"], note: "決まった物を変えたいときの申し出（FOF と同じ言葉）" },
  { use: "FOF接続", avoid: ["引き渡し", "ハンドオフ"], note: "自社のプロダクトのライン7（FOF へつなぐ）" },
  { use: "納品", avoid: ["引き渡し"], note: "受託のプロダクトのライン7（お客様へ納める）" },
  { use: "承認する", avoid: ["OK", "はい", "許可"], note: "関所で人が決めるボタン。対は「差し戻す」" },
  { use: "止まっている", avoid: ["STOPPED", "エラー中"], note: "状態の1語。理由は開いた時だけ" },
  { use: "済み", avoid: ["DONE", "完了済み"], note: "状態の1語" },
  { use: "待ち", avoid: ["待機", "待機中"], note: "状態の1語（承認待ち・関所待ちのように前に何を待つかを付けてよい）" },
];

/** 1画面の見えている文字の目安（空白を除く）。超えたら「消す・畳む・AI の要約1文」にする */
export const FOS_TEXT_BUDGET = { work: 300, face: 150 } as const;

/** 1つの項目の短い呼び名の目安（字）。全文は開いた時だけ出す */
export const FOS_SHORT_NAME = 10;

/**
 * 出さない言葉（開発の言葉と、業務の画面の英語の見出し）。画面の文言・部品の見本・AI の要約に出さない。
 * 正規表現は全て決まった形（入力から作らない）
 */
export const FOS_BANNED_WORDS: readonly { name: string; re: RegExp }[] = [
  { name: "PR の番号", re: /\bPR\s?#?\d+/ },
  { name: "pooler・接続の住所", re: /pooler|supabase\.co\b|postgres(?:ql)?:\/\//i },
  { name: "ファイル名", re: /\b[\w-]+\.(?:tsx?|mjs|sql|json|ya?ml|md)\b/ },
  { name: "Phase 番号", re: /\bPhase\s?\d+/i },
  { name: "英語の見出し", re: /\b(?:STOPPED|DONE|COST|BUDGET|WAITING|WORKING)\b/ },
];

/** 用語集で使わない言葉の一覧（auditFosText が数える） */
export const FOS_AVOIDED_WORDS: readonly string[] = [...new Set(FOS_GLOSSARY.flatMap((t) => t.avoid))];

/** 言葉の決まり（manifest の説明と docs が読む文） */
export const FOS_WORD_RULES: readonly string[] = [
  "です・ます調。ボタンは動詞（承認する・差し戻す・開く）。感嘆符と絵文字は使わない",
  "用語集の言葉だけを使う（AI・変更要請・FOF接続／納品）",
  `1画面の文字の目安：業務の画面 ${FOS_TEXT_BUDGET.work}字、顔の画面 ${FOS_TEXT_BUDGET.face}字。超えたら消す・畳む・AI の要約1文にする`,
  `1つの項目は短い呼び名（${FOS_SHORT_NAME}字前後）を持ち、全文は開いた時だけ出す`,
  "状態の文は1語（承認待ち・止まっている・済み）。理由は開いた時だけ",
  "出さない言葉：開発の言葉（PR・pooler・Supabase の住所・ファイル名・Phase 番号）、同じことの2回目、全行同じ値",
  "業務の画面は日本語だけ。英語の見出しは顔の画面の飾り（英字だけの見出し）に限り、日本語と重ね書きしない",
];

/** HTML から文字だけを取り出す（タグ・script・style・空白を除く。aria-hidden の文字も目には見えるので数える） */
export function visibleText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;|&#\d+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 空白を除いた文字の数 */
export const textLength = (text: string) => [...text.replace(/\s+/g, "")].length;
