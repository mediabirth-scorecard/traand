// デザインシステムの部品と版の一覧。倉庫（T16）は、プロダクトがどの部品のどの版を使っているかを、ここから記録する。
// ここにあるのは FORMA 4.0 の部品で、FORMA 本体の画面はもう読まない（PR-16。画面は components/fos）。プロダクトのひな形が forma/design-system の直下に
// 届け、ひな形の lint の棚（Button・Table）・AI への決まり・前に作ったプロダクトの画面（SALON など）が読むので残す。
// 帯（band）・承認パネル（approval-panel）・AI の顔（maker-face）・押すとの2行（action-note）はどこからも読まれなくなったので PR-16 で外した
// 部品の版は各部品のファイルの定数が正本。ここではそれを集めるだけ（版の数字をここに書かない）。

import { BUTTON_VERSION } from "./Button/version";
import { HELP_TIP_VERSION } from "./HelpTip/version";
import { LAMP_VERSION } from "./Lamp/version";
import { SERVICE_LOGO_VERSION } from "./ServiceLogo/version";
import { TABLE_VERSION } from "./Table/version";
import { TOKENS_VERSION } from "./tokens/tokens";
import { NOW_LINE_VERSION } from "./NowLine/version";
import { CHECK_ITEM_VERSION } from "./CheckItem/version";
import { CARD_VERSION } from "./Card/version";
import { CHIP_VERSION } from "./Chip/version";
import { EMPTY_VERSION } from "./Empty/version";
import { INLINE_ERROR_VERSION } from "./InlineError/version";
import { SKELETON_VERSION } from "./Skeleton/version";
import { STEPS_VERSION } from "./Steps/version";
import { FOS_TOKENS_VERSION } from "./fos/tokens/tokens";

export type DesignSystemPart = {
  /** 部品の名前（倉庫での名前。変えない） */
  name: string;
  /** 部品の版（semver） */
  version: string;
  /** 読み込む場所 */
  importPath: string;
};

export const DESIGN_SYSTEM_NAME = "forma-design-system";

export const designSystemParts: readonly DesignSystemPart[] = [
  { name: "tokens", version: TOKENS_VERSION, importPath: "@/components/tokens" },
  { name: "button", version: BUTTON_VERSION, importPath: "@/components/Button" },
  { name: "lamp", version: LAMP_VERSION, importPath: "@/components/Lamp" },
  { name: "table", version: TABLE_VERSION, importPath: "@/components/Table" },
  { name: "service-logo", version: SERVICE_LOGO_VERSION, importPath: "@/components/ServiceLogo" },
  { name: "help-tip", version: HELP_TIP_VERSION, importPath: "@/components/HelpTip" },
  // T66 部品の棚（docs/design/parts-inventory.md の重複の多い順）
  { name: "card", version: CARD_VERSION, importPath: "@/components/Card" },
  { name: "chip", version: CHIP_VERSION, importPath: "@/components/Chip" },
  { name: "empty", version: EMPTY_VERSION, importPath: "@/components/Empty" },
  { name: "skeleton", version: SKELETON_VERSION, importPath: "@/components/Skeleton" },
  { name: "inline-error", version: INLINE_ERROR_VERSION, importPath: "@/components/InlineError" },
  { name: "steps", version: STEPS_VERSION, importPath: "@/components/Steps" },
  // 最初の体験を1本道にする（10/15）：どの画面も一番上の1行
  { name: "now-line", version: NOW_LINE_VERSION, importPath: "@/components/NowLine" },
  // 対話の画面の見せ方を作り直す（10/16）：「まだ」→「OK」に静かに変わり、押すと開いて直せる項目
  { name: "check-item", version: CHECK_ITEM_VERSION, importPath: "@/components/CheckItem" },
  // FOS デザインシステム第18版のトークン（2026-10-22 の決め：プロダクトのひな形を先に FOS に切り替える）。ひな形の layout が読む。
  // 部品と画面はまだ FORMA 4.0 の物で、FOS の互換の別名で動く（部品を FOS に移すのは PR-2 以降）
  { name: "fos-tokens", version: FOS_TOKENS_VERSION, importPath: "@/components/fos/tokens" },
];

export const designSystemManifest = {
  name: DESIGN_SYSTEM_NAME,
  parts: designSystemParts,
} as const;
