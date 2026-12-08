// ロゴの絵の正本は docs/design/brand/（simple-icons 15.0.0 の元のファイルそのまま）。部品はその写し（brand-logos.ts）を読む。
// 形・比率・色を変えない、描き直さない（docs/decisions.md「外のサービスと技術のロゴを入れる」2026-10-12）。
import { BRAND_LOGOS } from "./brand-logos";

export type ServiceLogoData = { slug: string; title: string; hex: string; path: string };

/** 黒か白がブランドの色のもの。白い台の上では濃い墨色（--ink）で描く（docs/design/brand/README.md） */
const INK_SLUGS = new Set(["github", "vercel", "nextdotjs", "apple", "notion", "anthropic", "resend", "expo"]);

export const SERVICE_LOGOS: Readonly<Record<string, ServiceLogoData>> = Object.fromEntries(
  Object.entries(BRAND_LOGOS).map(([slug, v]) => [
    slug,
    { slug, title: v.title, hex: v.hex, path: v.path },
  ]),
);

export const SERVICE_LOGO_SLUGS = Object.keys(SERVICE_LOGOS);

/** 墨色で描くロゴか */
export function drawsInInk(slug: string): boolean {
  return INK_SLUGS.has(slug);
}

function normalize(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[\s.\-_·・]/g, "");
}

const BY_NAME = new Map<string, string>();
for (const logo of Object.values(SERVICE_LOGOS)) {
  BY_NAME.set(normalize(logo.slug), logo.slug);
  BY_NAME.set(normalize(logo.title), logo.slug);
}

/** 名前（「Google Meet」「Next.js」など）か slug から、ロゴの slug を引く。素材集にない物は null（頭文字の灰色の仮の印） */
export function serviceLogoSlug(nameOrSlug: string): string | null {
  return BY_NAME.get(normalize(nameOrSlug)) ?? null;
}

/** 頭文字の仮の印（英字の名前は最初の英字、ほかは最初の1字）。素材集にないサービス（Chatwork・Microsoft Teams など）に使う */
export function serviceInitial(name: string): string {
  const latin = name.match(/[A-Za-z]/);
  return (latin ? latin[0] : name.trim().slice(0, 1)).toUpperCase();
}
