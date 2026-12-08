// FOS デザインシステム第19版の部品（第18版から：表の列の決まり・Lamp の形と色・顔だけの部品の印・言葉の決まり・文字の段・会話などの部品）。FORMA 本体の画面とプロダクトのひな形が読む
// （FORMA 本体の画面は PR-0〜PR-16 で全て FOS に作り直し、components/ の FORMA 4.0 の部品は読まない）。
// トークンは ./tokens（tokens.css を FORMA 本体とひな形の layout が先に読む。FOS の名前だけで、FORMA 4.0 の互換の別名は持たない）。
// 部品の一覧・決まり・作り手への説明は ./manifest。画面は、これと画面の型（./layout）で組む。

// 業務の部品（PR-2a）
export * from "./Button";
export * from "./Table";
export * from "./Field";
export * from "./Choice";
export * from "./Switch";
export * from "./Tabs";
export * from "./Notice";
export * from "./EmptyState";
export * from "./ApprovalBar";
export * from "./Lamp";
export * from "./LineBadge";
export * from "./AiWorking";
export * from "./Sheet";
export * from "./ActionNote";

// 第19版で足した業務の部品（AI と話す・あなたの番の1件・証拠を見る）
export * from "./Conversation";
export * from "./TurnRow";
export * from "./Evidence";

// 顔の部品（PR-2b）
export * from "./BigNumber";
export * from "./Gauge";
export * from "./StatusBand";
export * from "./StopPanel";
export * from "./HeroHeadline";
export * from "./MetricTile";
export * from "./CardStack";
export * from "./ActionDisc";
export * from "./RadialMark";
export * from "./DotField";
export * from "./TactileToggle";
export * from "./TactileSlider";

// 面の塗り（画面の型の Tile・ヒーローも使う）と、1画面の決まりの検査
export { BLOCK_TONES, EARTH_TONES, SIGNAL_TONES, isSignalTone, toneClassName } from "./_internal/tone";
export type { BlockTone, EarthTone, SignalTone } from "./_internal/tone";
export { rovingIndex } from "./_internal/keys";
export type { Orientation } from "./_internal/keys";
export { auditFosMarkup, auditFosText, FACE_ONLY_PARTS } from "./rules";
export type { FosRuleProblem, FosTextProblem, ScreenKind } from "./rules";
export { FOS_BANNED_WORDS, FOS_GLOSSARY, FOS_SHORT_NAME, FOS_TEXT_BUDGET, FOS_WORD_RULES, textLength, visibleText } from "./words";
export type { FosTerm } from "./words";
export type { FaceScreen } from "./_internal/util";
export {
  FOS_CORE_VERSION,
  FOS_DESIGN_SYSTEM_NAME,
  FOS_EXCLUDED,
  FOS_PARTS_SOURCE,
  FORMA_PART_DESTINATIONS,
  fosDesignSystemManifest,
  fosMakerBrief,
  fosParts,
} from "./manifest";
export type { FosContrastPair, FosManifestPart, FosOrigin, FosPart, FosScreen } from "./manifest";
