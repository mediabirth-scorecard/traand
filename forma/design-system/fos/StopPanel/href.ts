// StopPanel の行の押す物の住所の決まり（UXP-0 の点検 低。カード UXP-1）。画面や DB に依存しない（lib からも読む）

/** ASCII の制御文字（U+0000〜U+001F・U+007F）。ブラウザは URL を読むときにタブ・改行を落とすので、"/\t/evil.example" が "//evil.example" になる */
function hasControlChar(href: string): boolean {
  for (let i = 0; i < href.length; i += 1) {
    const c = href.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f) return true;
  }
  return false;
}

/**
 * 同じ画面の中の相対の住所か："/" で始まり、別のホストへ行く "//"・"/\\" で始まらず、制御文字を含まない（PR-1311 の点検 低2）。
 * 外れた住所にはボタンを出さない
 */
export function isRelativeHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\") && !hasControlChar(href);
}
