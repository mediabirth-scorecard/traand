// FOS デザインシステム（第19版。DS v18 から直した）の部品の一覧。名前・版・説明・使う所・決まり・してはいけないこと・読み上げ・動き・コントラストを1か所に持つ。
// 正本：Artifact https://claude.ai/artifact/RpgRK6ZgvPv6AxMnv8HN2b（第18版、読んだ版 1792541988-b715）の各部品の README と bundle.css・index.d.ts。
// 第18版に無い部品（Choice・SelectField・Switch・Sheet）は「画面の型の設計」（第19版に足す節の案）7章 D2・D3 の決め、
// FORMA 独自の ActionNote は D7 の決めで、FOS の見た目で作った。OS の印（OsMark・OsLevel・AiPresence・ロゴ）はプロダクトに入れない。
//
// ここから作る物：
// - 試験（tests/components/fos-*.test.ts）が README の決まりを確かめる（版の形・コントラスト・動き・読み上げ）
// - 作り手の AI に渡す部品の説明（fosMakerBrief）。データとして渡す（命令ではない。憲法5）
// - 倉庫の記録（PR-4 でひな形を FOS に切り替えるとき、components/manifest.ts と同じ形の fosDesignSystemManifest を使う）
//
// 版の数字は各部品の version.ts が正本。ここでは集めるだけ。

import { FOS_ACTION_DISC_VERSION } from "./ActionDisc/version";
import { FOS_ACTION_NOTE_VERSION } from "./ActionNote/version";
import { FOS_AI_WORKING_VERSION } from "./AiWorking/version";
import { FOS_APPROVAL_BAR_VERSION } from "./ApprovalBar/version";
import { FOS_BIG_NUMBER_VERSION } from "./BigNumber/version";
import { FOS_BUTTON_VERSION } from "./Button/version";
import { FOS_CARD_STACK_VERSION } from "./CardStack/version";
import { FOS_CHOICE_VERSION } from "./Choice/version";
import { FOS_CONVERSATION_VERSION } from "./Conversation/version";
import { FOS_DOT_FIELD_VERSION } from "./DotField/version";
import { FOS_EMPTY_STATE_VERSION } from "./EmptyState/version";
import { FOS_EVIDENCE_VERSION } from "./Evidence/version";
import { FOS_FIELD_VERSION } from "./Field/version";
import { FOS_GAUGE_VERSION } from "./Gauge/version";
import { FOS_HERO_HEADLINE_VERSION } from "./HeroHeadline/version";
import { FOS_LAMP_VERSION } from "./Lamp/version";
import { FOS_LINE_BADGE_VERSION } from "./LineBadge/version";
import { FOS_METRIC_TILE_VERSION } from "./MetricTile/version";
import { FOS_NOTICE_VERSION } from "./Notice/version";
import { FOS_RADIAL_MARK_VERSION } from "./RadialMark/version";
import { FOS_SHEET_VERSION } from "./Sheet/version";
import { FOS_STATUS_BAND_VERSION } from "./StatusBand/version";
import { FOS_STOP_PANEL_VERSION } from "./StopPanel/version";
import { FOS_SWITCH_VERSION } from "./Switch/version";
import { FOS_TABLE_VERSION } from "./Table/version";
import { FOS_TABS_VERSION } from "./Tabs/version";
import { FOS_TACTILE_SLIDER_VERSION } from "./TactileSlider/version";
import { FOS_TACTILE_TOGGLE_VERSION } from "./TactileToggle/version";
import { FOS_TURN_ROW_VERSION } from "./TurnRow/version";
import { FOS_TOKENS_VERSION } from "./tokens/tokens";
import { FOS_LAYOUT_VERSION } from "./layout/version";
import { FOS_GLOSSARY, FOS_WORD_RULES } from "./words";

export const FOS_DESIGN_SYSTEM_NAME = "fos-design-system";
/**
 * 部品の外の共通の物の版：fos/ の直下のファイル（index.ts・manifest.ts・rules.ts）と _internal/（面の塗り・キーの動き）。
 * 中身を変えたら上げる（部品の版とは別に数える。ひな形の forma.parts.json の fos-core・fos-internal の行）
 */
export const FOS_CORE_VERSION = "1.2.0";
/** DS の版（第19版。このリポジトリの components/fos が正本）と、第18版を読んだ Artifact の版 */
export const FOS_PARTS_SOURCE = { edition: 19, artifactVersion: "1792541988-b715" } as const;

/** work＝業務の画面（一覧・承認・設定）／face＝顔の画面（ホーム・ポータル・公開ページ）／both＝両方 */
export type FosScreen = "work" | "face" | "both";
/** ds-v18＝第18版の部品／edition-19＝第19版で足した部品（画面の型の設計 D2・D3 と FINIS 2026-10-27 の7）／forma＝FORMA 独自の部品を FOS の見た目で（D7） */
export type FosOrigin = "ds-v18" | "edition-19" | "forma";

/** コントラストを確かめる組（文字か印の色・下の面・最小の比）。light と dark の両方で確かめる */
export type FosContrastPair = readonly [fg: string, bg: string, min: 3 | 4.5];

export type FosPart = {
  /** 部品の名前（DS の名前。変えない） */
  name: string;
  /** 倉庫での名前（fos-…） */
  slug: string;
  version: string;
  importPath: string;
  /** 読み込める名前（部品と道具） */
  exports: readonly string[];
  screen: FosScreen;
  origin: FosOrigin;
  /** 1行の説明 */
  summary: string;
  /** 使う所 */
  use: string;
  /** 決まり（README の「決まり」から、画面を組む人が守る物） */
  rules: readonly string[];
  /** 渡す物 */
  props: string;
  /** してはいけないこと */
  donts: readonly string[];
  /** 読み上げとキーボード */
  a11y: readonly string[];
  /** 動き（prefers-reduced-motion で止める物を含む）。動かない部品は空 */
  motion: readonly string[];
  contrast: readonly FosContrastPair[];
};

const part = (p: Omit<FosPart, "slug" | "importPath"> & { dir?: string }): FosPart => {
  const { dir, ...rest } = p;
  const slug = `fos-${p.name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()}`;
  return { ...rest, slug, importPath: `@/components/fos/${dir ?? p.name}` };
};

export const fosParts: readonly FosPart[] = [
  // ---------------- 業務の部品（PR-2a） ----------------
  part({
    name: "Button",
    version: FOS_BUTTON_VERSION,
    exports: ["Button", "buttonClassName", "fosPrimaryProps"],
    screen: "both",
    origin: "ds-v18",
    summary: "押す物の3つの形（主＝長丸の ink の塗り・弱い＝線・文字だけ）と、次へ進む丸い矢印。",
    use: "押して何かを始める・決める所すべて。画面を移る物はリンクにし、見た目だけ buttonClassName() で揃える。",
    rules: [
      "ラベルは動詞で終える（承認する・差し戻す・開く・送る）",
      "主ボタンは1画面（1つの帯・1つのタイル）に1つ。並べるときは右端に主、その左に弱い",
      "主の塗りは ink、文字は on-ink。色の付いた主ボタンは作らない",
      "高さ 44px（sm 32px）、角は radius-full、左右の内側は space-6",
      "押せないときは disabled（surface-sunk の面、ink-muted の文字）。返事待ちは busy",
      "丸い矢印（round）は「次へ進む」だけ。文字が無いので aria-label が要る（型で必須）",
    ],
    props: "variant（primary・quiet・text・round。既定 quiet）、size（md・sm）、block、busy、button の属性",
    donts: ["色の付いた主ボタン", "2つ以上の主ボタンを1つのタイル・1画面に並べる", "「OK」「はい」など動詞でないラベル、感嘆符、絵文字"],
    a11y: ["button 要素（type=button が既定）", "焦点は focus-ring", "busy のときは disabled にせず aria-disabled と aria-busy（焦点がボタンから外れない。押しても何もしない）", "指で押す画面では sm でも押せる高さを 44px に広げる"],
    motion: ["色の切り替えだけ（dur-fast）。prefers-reduced-motion では切り替えの動きも止める"],
    contrast: [
      ["on-ink", "ink", 4.5],
      ["on-ink", "ink-muted", 4.5],
      ["ink", "surface", 4.5],
      ["ink", "ground", 4.5],
      ["line-strong", "surface", 3],
      ["line-strong", "ground", 3],
      ["ink-muted", "surface-sunk", 4.5],
    ],
  }),
  part({
    name: "Table",
    version: FOS_TABLE_VERSION,
    exports: ["Table", "tableCell", "tableColumnClass", "tableDate"],
    screen: "work",
    origin: "ds-v18",
    summary: "業務の一覧の表。縮まない列（記号・日時・数字・状態）と、伸びて1行で「…」と省く列。控えめな線。",
    use: "業務の一覧（関所・費用・記録・成果物・予約）。行が無いときは使う側が EmptyState の1行を出す。",
    rules: [
      "行の高さは 48px 前後（上下 space-3）。セルは body-sm（14px）",
      "見出しは label（12px・ink-muted）、その下に line-strong の線を1本、行の間は line（surface の上で 2.18:1）",
      "列は2つの形：縮まない列（fit: 'fixed'。code・num・date・status の既定）と伸びる列（fit: 'grow'。text の既定。1行で「…」と省き、全文は開いた時だけ）。文字が1字ずつ縦に折れる表は作らない",
      "数字・金額は type: 'num'（右寄せ）、記号は type: 'code'、日時は type: 'date'（表では短い形：今日なら 21:40、今年なら 10/18 21:40）。どれも IBM Plex Sans JP の等幅数字（tabular-nums）",
      "状態の列は type: 'status'（Lamp sm＋1語。{ status, label } を渡す）。文字の色で分けない。印＋1語の幅を持ち、絶対に折らない",
      "本文を全部読ませる表だけ wrap: true（一番狭い幅 12em を持って折り返す）",
      "金額は円の整数・税抜。列の名前に「円・税抜」と書く（お客様に見せる値段だけは税込と書いて出す：画面の型の設計 D5）",
      "狭い画面では表の枠の中だけ横に送る（ページは横に送らない）",
    ],
    props: "columns（key・label・type・fit・wrap・minWidth・width・render）、rows、caption（必須）、captionHidden、rowKey、rowHeader、now",
    donts: ["縦の線・しま模様の行・色の付いた行", "14px 未満の本文のセル、比例幅の数字", "日時を 2026-10-18 21:40 の長い形で出す、記号・状態の列を折る", "Martian Mono で表の記号・日時を組む（字幅が広く列を押しつぶす）"],
    a11y: ["caption で表の名前（見せないときは captionHidden）", "列の見出しは th scope=col、rowHeader の列は th scope=row", "横に送る枠は role=region・名前（caption）・tabIndex=0（押せる物の無い表もキーボードで横に送れる）"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink", "surface-sunk", 4.5],
    ],
  }),
  part({
    name: "Field",
    version: FOS_FIELD_VERSION,
    exports: ["Field", "SelectField", "TextareaField"],
    screen: "work",
    origin: "ds-v18",
    summary: "入力欄（1行・選ぶ欄・数行）。名前は上、誤りは下。",
    use: "業務の画面の入力（設定・差し戻しの理由・上限・予約のメモ）。選ぶ欄（SelectField）は選ぶ物が 7 を超えるときだけ（7 以下は Choice）。",
    rules: [
      "名前は label（12px・ink）。欄の中に説明の文や長い補足を置かない",
      "欄は高さ 44px、surface の面、line-strong の枠（3:1 以上）、角は radius-sm。焦点で枠が ink になり focus-ring",
      "金額は numeric（等幅・右寄せ）、suffix に単位（円）。値は円の整数・税抜",
      "誤りは枠を stop-ink の 2px にし、下に小さい Lamp（stop）と文。文は「何が起きたか＋どうすればよいか」",
      "形の確かめはサーバーの zod と同じ型で行う（画面だけで確かめたことにしない）",
      "変えられない値は disabled（surface-sunk の面）",
    ],
    props: "label、error、suffix、numeric、input の属性／SelectField：options・placeholder／TextareaField：rows",
    donts: ["欄の中に説明の文、名前を欄の中だけに置く（placeholder を名前にしない）", "画面だけで形を確かめて済ませる", "「選んでください」を選ぶ欄の1行目にする（名詞で「指名なし」など）"],
    a11y: ["label と欄を htmlFor でつなぐ", "誤りのとき aria-invalid と aria-describedby（誤りの文）", "単位（suffix）も aria-describedby で読む", "SelectField は select 要素（キーボードと読み上げはブラウザのまま）"],
    motion: ["枠の色だけ（dur-fast）。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["line-strong", "surface", 3],
      ["stop-ink", "surface", 4.5],
      ["stop-ink", "ground", 4.5],
      ["ink-muted", "surface-sunk", 4.5],
    ],
  }),
  part({
    name: "Choice",
    version: FOS_CHOICE_VERSION,
    exports: ["ChoiceGroup", "choiceItems", "choiceTabStop", "toggleValue"],
    screen: "work",
    origin: "edition-19",
    summary: "選ぶ物を押せるタイルで並べる（radio＝1つ・check＝いくつでも）。",
    use: "メニュー・時間・日にち・担当の選択（予約の段）、絞り込み。選ぶ物が 7 を超えて並べると読みにくいときは SelectField。",
    rules: [
      "タイルは surface・radius-sm・高さ 44px 以上。名前（body 500）・付けたり（body-sm・ink-muted）・数字（num-md の等幅）",
      "選んだ物は ink の 2px の枠と Lamp done（色ではなく線と形で）",
      "選べない物は出さない（灰色で並べない）",
      "数が多いとき（時間が 20 を超える）は sections で午前・午後に分ける",
      "段で進む画面で「選ぶと次へ」にするときは、onChange の via が pointer か key のときだけ進める（矢印で移っただけでは進めない）",
    ],
    props: "type（radio・check）、label、labelHidden、items か sections、value・defaultValue・onChange(value, via)、layout（list・grid・strip）、columns、name、error",
    donts: ["選べない物を灰色で並べる", "1つの段で2つのことを選ばせる", "色の面で選んだ物を示す"],
    a11y: [
      "radio：role=radiogroup の中の role=radio。Tab で入るのは選んだ物（無ければ最初）、矢印で移ると選ぶ、Home・End で端",
      "check：role=group の中の role=checkbox。Tab で1つずつ、Space で入れ切り",
      "name を渡すと隠しの input で値をフォームに送る",
    ],
    motion: ["面と枠の色だけ（dur-fast）。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink", "surface-sunk", 4.5],
      ["ink", "ground", 3],
    ],
  }),
  part({
    name: "Switch",
    version: FOS_SWITCH_VERSION,
    exports: ["Switch"],
    screen: "work",
    origin: "edition-19",
    summary: "業務用の小さな入れ切り（設定の行）。",
    use: "設定の画面の行（メールで受け取る・予約を受け付ける）。保存して効く設定にも使える（name で隠しの input）。顔の画面・手で触る画面のすぐ効く入れ切りは TactileToggle。",
    rules: [
      "名前は左に名詞で（「メールで受け取る」）。名前を押しても入れ切りできる",
      "入りは ink の溝に on-ink のつまみ、切りは surface-sunk の溝に line-strong の縁。色の付いた「入り」は作らない",
      "入り・切りの言葉を右に出す（色だけで違いを出さない）",
      "押せる高さは 44px",
    ],
    props: "label、checked・defaultChecked・onChange、state（[入り, 切り] の言葉）、disabled、name",
    donts: ["確かめの窓を出す操作に使う", "状態の色や OS の色で「入り」を塗る", "フォームの同意（チェックの欄）に使う"],
    a11y: ["button の role=switch と aria-checked", "名前は label 要素（押すと切り替わる）と aria-labelledby"],
    motion: ["つまみが dur-move・ease-instrument で動く。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "surface", 4.5],
      ["line-strong", "surface", 3],
      ["ink-muted", "surface-sunk", 3],
      ["on-ink", "ink", 3],
    ],
  }),
  part({
    name: "Tabs",
    version: FOS_TABS_VERSION,
    exports: ["Tabs", "TabPanel", "tabIds"],
    screen: "work",
    origin: "ds-v18",
    summary: "同じ場所の中身を切り替える見出しの並び。選んだ物に ink の下線。",
    use: "業務の画面の記録（出来事・決めたこと・変更要求・監査ログ）、成果物の種類の切り替え。",
    rules: [
      "ラベルは名詞で短く（用語集の言葉）。件数は font-mono の丸い印で右に",
      "選んだタブは ink の文字と 2px の下線、他は ink-muted。色の面は使わない",
      "1列に 2〜6 個。それより多いときは画面を分ける",
      "中身は TabPanel で描き、Tabs と同じ idPrefix でつなぐ",
    ],
    props: "items（id・label・count）、value か defaultValue、onChange、ariaLabel、idPrefix（必須。TabPanel にも同じ物）",
    donts: ["長丸の塗りのタブ、色の付いた下線", "タブの中で別の画面へ飛ばす（画面を移るならリンクの並び）"],
    a11y: ["role=tablist・tab・tabpanel、aria-selected・aria-controls・aria-labelledby", "左右の矢印で隣へ（端から端へ回る）、Home・End で端。Tab で入るのは選んだタブだけ"],
    motion: ["文字の色だけ（dur-fast）。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "ground", 4.5],
      ["ink-muted", "ground", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink", "surface-sunk", 4.5],
      ["on-ink", "ink", 4.5],
    ],
  }),
  part({
    name: "Notice",
    version: FOS_NOTICE_VERSION,
    exports: ["Notice"],
    screen: "both",
    origin: "ds-v18",
    summary: "画面の中のお知らせの帯と、下に一時だけ出すトースト。頭にランプ、1行。",
    use: "送った・承認した後の知らせ（トースト）、上限に近い・送れなかったなど画面全体に関わる知らせ（帯）。",
    rules: [
      "状態は色の面ではなく頭の Lamp で見せる（帯は surface）",
      "文はです・ます調の1文。誤りは「何が起きたか＋どうすればよいか」",
      "次にできることが1つあるときだけ action（文字だけのボタン、動詞）",
      "トーストは画面の下の中央に1つだけ。閉じる印を付ける",
    ],
    props: "status、children（文）、action（label・onClick）、onClose、toast",
    donts: ["トーストを2つ以上重ねる、自動で消える止まりの知らせ", "「成功しました」だけの中身の無い文、感嘆符"],
    a11y: [
      "stop は role=alert（割り込む）、他は role=status",
      "閉じる印は aria-label「閉じる」",
      "role=status の要素を中身ごと新しく差し込むと読まれないことがある。帯は置いたまま中身の文だけを替え、トーストは置き場（空の Notice の場所）を画面に先に置いて中身を入れる",
    ],
    motion: ["トーストだけ dur-move で現れる。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
    ],
  }),
  part({
    name: "EmptyState",
    version: FOS_EMPTY_STATE_VERSION,
    exports: ["EmptyState", "emptyStateText"],
    screen: "both",
    origin: "ds-v18",
    summary: "空の状態を Lamp と1行（「変更要請 なし」）で見せる。大きな数字・枠・文を置かない。",
    use: "一覧・区画が空のとき（止まっている物・承認待ち・変更要請が 0 件）。0件はどの画面でもこれだけ。",
    rules: [
      "Lamp（xs）と1行。名詞のラベルには「なし」を添え、「〜はありません」の文はそのまま",
      "大きな数字の 0・件数カード・枠は出さない（第19版）",
      "良い空（止まりが 0）は status=done、ただの空は idle",
      "次にすることがあるときだけ、文字だけのボタン1つ（動詞）",
    ],
    props: "label、status、action（label・onClick）。value・unit は第19版から描かない（前の呼び方のまま動く）",
    donts: ["「まだ何もありません。〜してみましょう」などの文、絵や絵文字", "0 件の StopPanel（赤い面）を出す", "0 を BigNumber で大きく出す"],
    a11y: ["1行の文字がそのまま読まれる。Lamp は状態の名前"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
    ],
  }),
  part({
    name: "ApprovalBar",
    version: FOS_APPROVAL_BAR_VERSION,
    exports: ["ApprovalBar"],
    screen: "work",
    origin: "ds-v18",
    summary: "関所で人が決めるための並び。左に何を決めるかと AI の要約1文・証拠を開く、右に「差し戻す」「承認する」。",
    use: "関所の承認・差し戻しの所（関所はこの承認の要約の形を使う。人が確かめる作業をさせない）。スマホの承認では画面の下に固定（float）。",
    rules: [
      "左から：記号（Plex の等幅数字・ink-muted）、関所の名前（太字）、審判の結果の Lamp",
      "その下に AI の要約1文（summary。何を確かめて、どうだったか）と「証拠を見る」（evidence。文字だけのボタン。Evidence を開く）",
      "右端に主「承認する」、その左に弱い「差し戻す」。決めるボタンはこの2つだけ（証拠を開くは文字だけ）",
      "審判が不合格のときは approveDisabled（画面で止めるだけでなく、窓口でも必ず判定する）",
      "押した後に待つ間は busy で両方を押せなくする",
      "人が決める物（決まった答え・名前と記号など）は pick の「選ぶ」の区画に置く（別の箱にしない）。残りが 1 以上の間は「承認する」を押せない。理由は Lamp と数字「あと n」だけ（1.2.0）",
    ],
    props: "code、title、verdict（status・label）、summary、evidence（label・count・onOpen）、onApprove、onReturn、busy、approveDisabled、approveLabel、returnLabel、float、pick（remaining・total・label・children）",
    donts: ["3つ目の決めるボタンを足す", "AI に押させる（押すのは人だけ）", "審判が不合格でも承認を押せるままにする", "要約の代わりに確かめる項目の全文を並べる", "選ぶ物を ApprovalBar の外の箱に置き、選ばずに承認できる形にする", "選び終わっていない理由を文で書く（Lamp と「あと n」だけ）"],
    a11y: ["role=group、名前は title", "選ぶの区画は role=group、名前は「選ぶ あと n」（選び終わると「選ぶ 済み」）。承認するは選び終わるまで disabled"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["on-ink", "ink", 4.5],
    ],
  }),
  part({
    name: "Lamp",
    version: FOS_LAMP_VERSION,
    exports: ["Lamp", "LAMP_FLOW", "LAMP_PATTERN", "LAMP_STATUSES", "STATUS_NAME"],
    screen: "both",
    origin: "ds-v18",
    summary: "状態を 5×5 の点のマス目の形と色で見せるランプ。点は必ず黒い台（lamp-well）の上。",
    use: "表の状態の列、入力の誤り、帯・お知らせの頭、顔のタイル。",
    rules: [
      "状態は5つ：stop（×・lamp-stop）・caution（△・caution）・done（レ点・lamp-done の明るい青）・idle（中央の1点・lamp-idle）・ai（作業中：真ん中の段を明るい黄 lamp-ai の点が流れる）",
      "色だけに頼らず形でも見分ける。注意と作業中は ΔE 37（2型 26）、済みと待ちは ΔE 31（2型 32）離した（decisions.md「FOS 第19版」）",
      "緑のランプは作らない",
      "label は状態の1語（「承認待ち」「止まっている」「済み」）。理由は開いた時だけ",
      "大きさは xs（16px。表の行の中）・sm（24px。表の状態の列・誤り）・md（既定）・lg（顔のタイル）。16〜24px でも形と色で見分けられることを見本の写真で確かめた",
    ],
    props: "status、label、size（xs・sm・md・lg）、ariaLabel",
    donts: ["白い地の上に点だけを置く（必ず台の上）", "緑のランプ、色だけで違いを出したランプ", "「考えています」などの文を横に添える"],
    a11y: ["role=img、名前は label か状態の名前"],
    motion: ["ai だけ真ん中の段の点が dur-matrix で左から右へ流れる（回らない）。prefers-reduced-motion では止めて「…」の3点で光る"],
    contrast: [
      ["lamp-stop", "lamp-well", 3],
      ["caution", "lamp-well", 3],
      ["lamp-done", "lamp-well", 3],
      ["lamp-idle", "lamp-well", 3],
      ["lamp-ai", "lamp-well", 3],
      ["ink", "surface", 4.5],
    ],
  }),
  part({
    name: "LineBadge",
    version: FOS_LINE_BADGE_VERSION,
    exports: ["LineBadge", "LineBadgeTrack", "LINE_NAMES", "LINE_BADGE_STATE_NAME", "lineBadgeSpoken", "lineName"],
    screen: "both",
    origin: "ds-v18",
    summary: "FORMA の7つのラインと関所の番号の丸い印。",
    use: "FORMA のラインと関所の進み具合（ライン・ホーム・資料）。プロダクトの画面では使う所が無ければ使わない。",
    rules: [
      "ラインの名前は用語集のとおり（1 事業定義〜7 FOF接続。受託の7本目は lineName(7, \"contract\") の納品）",
      "状態は5つ：done（ink の塗り）・current（ink の太い輪）・wait（caution の面）・stop（stop の面）・todo（line-strong の細い輪）",
      "関所は gate で外側にもう1本の輪",
      "1つの並びで色の面を使うのは1つか2つまで",
    ],
    props: "n（1〜7）、name、state、gate、size（md・sm）／LineBadgeTrack で細い線の上に並べる",
    donts: ["用語集に無いラインの名前、8 以上の番号", "全ての印に色の面を付ける"],
    a11y: ["role=img、「ライン3 体験設計 作業中」と読む", "LineBadgeTrack は role=list"],
    motion: [],
    contrast: [
      ["on-ink", "ink", 4.5],
      ["on-caution", "caution", 4.5],
      ["on-stop", "stop", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink-muted", "ground", 4.5],
    ],
  }),
  part({
    name: "AiWorking",
    version: FOS_AI_WORKING_VERSION,
    exports: ["AiWorking", "AI_WORK_STATE_NAME", "aiSteps", "aiMainText", "aiSpoken", "aiEtaText", "aiQueueText"],
    screen: "both",
    origin: "ds-v18",
    summary: "AI（作り手・審判）が動いている間の表示。作業中・答え待ち・済み・止まり。",
    use: "工程・関所の判定を待つ所、成果物を作っている間（row）、表の行（inline）、顔の画面の AI の札（card）。数秒以上の待ちに使う（300ms 未満は何も出さない、300ms 以上は骨組み）。",
    rules: [
      "「考えています」「お待ちください」と書かない。誰が（who）・何を（task）・記号・経った時間（mm:ss）",
      "人が止められるときだけ「止める」（弱いボタン）",
      "wait・stop は reason に理由を名詞句で、done は result に結果を",
      "黄（ai-ink）で作業中、杏（caution-ink）で人の番",
      "AI の窓（window）は AiPresence を使うので、プロダクトの部品には入れない",
      "進めている物には、いつ終わるかを付ける：row の eta（時刻は日本時間の「目安 14:20」、または「約 n 分」）と queue（「順番 n 番目」）。AI でない待ち（自動の検査・自動準備）も who を変えて同じ row で出す（1.2.0）",
    ],
    props: "who、task、code、elapsed（秒）、onStop、stopLabel、state、size（inline・row・card）、stages、at、result、reason、action、outputs、outputsLabel、eta（at・minutes）、queue",
    donts: ["回る輪・進み具合の分からない棒・光の筋", "緑で作業中を示す", "AI に一人称で話させる・問いかけさせる", "AI の札に「承認する」を置く（決めるのは人の ApprovalBar）"],
    a11y: [
      "role=status の中に、見えない読み上げの1文を文字で置く（「作り手 作業中 … 書く 3/5」）。aria-label ではなく中の文字なので、状態が変わると読む",
      "経った時間は読み上げの文に入れない（毎秒読ませない）。見える文字・段の棒・印は aria-hidden",
      "row の目安と順番は読み上げの文に入れる（「… 順番 2 番目 目安 14:20」）",
    ],
    motion: [
      "ランプは dur-matrix で組み替わり、段の棒は「いまの段」だけが dur-breathe で明るさを上下（回る物は無い）",
      "card のできた物は新しい物だけ 16px 上から dur-stack で着く",
      "prefers-reduced-motion では息も着く動きもなく、形と言葉だけが切り替わる",
    ],
    contrast: [
      ["ai-ink", "surface", 4.5],
      ["caution-ink", "surface", 4.5],
      ["done-ink", "surface", 4.5],
      ["stop-ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink-muted", "surface-sunk", 4.5],
      ["ink", "surface-sunk", 4.5],
    ],
  }),
  part({
    name: "Sheet",
    version: FOS_SHEET_VERSION,
    exports: ["Sheet", "trapTarget"],
    screen: "both",
    origin: "edition-19",
    summary: "下から出る面（その他・絞り込み・390 の補足）。",
    use: "その他の操作・絞り込み・狭い画面で横に置けない補足。確かめ（「本当に〜しますか」）には使わない（確かめはその場の2段）。",
    rules: [
      "surface の面、上の角だけ radius-lg、shadow-float。幅は 640px まで、広い画面でも下から出す",
      "一覧の1件の詳細は side（第19版）：広い画面では右から出る縦長の面（幅 --layout-panel）、狭い画面は下から",
      "題は heading（名詞：「絞り込み」）",
      "下の操作は主1つ＋弱い1つまで",
    ],
    props: "open、onClose、title、children、footer、side",
    donts: ["確かめの窓・ダイアログとして使う", "面の中で別の画面へ移る", "2枚以上重ねる"],
    a11y: ["role=dialog・aria-modal・aria-labelledby（題）", "開くと題に焦点（キーボードなら焦点の輪）、Tab は面の中を回る、Esc・閉じる印・外の暗い所で閉じ、閉じると開いたボタンに焦点が戻る", "外の暗い所は Tab と読み上げから外した button"],
    motion: ["下から dur-settle・ease-settle で上がる（行き過ぎない）。prefers-reduced-motion では止める"],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
    ],
  }),
  part({
    name: "ActionNote",
    version: FOS_ACTION_NOTE_VERSION,
    exports: ["ActionNote"],
    screen: "work",
    origin: "forma",
    summary: "主の操作のそばの1文（何が起きるか＋元に戻せるか）。",
    use: "元に戻せない操作・お金や予約が動く操作のボタンの左（390 では上）。ボタンの aria-describedby からこの id を指す。",
    rules: [
      "1文、です・ます調、感嘆符なし。ボタンの名前（動詞＋結果）だけで伝わらない「戻せるか」だけを書く",
      "元に戻せない操作は irreversible（頭に Lamp caution。赤い文字にしない）",
      "390 の下の固定の帯では clamp（1行で切り、押すと全文）",
    ],
    props: "children（1文）、irreversible、clamp、id（必須。ボタンの aria-describedby に同じ物）",
    donts: ["説明の文を増やす（2文以上・操作の手順）", "押す前に見えない所（ホバー・読み上げだけ）に隠す"],
    a11y: ["clamp のときは押せる行（aria-expanded）"],
    motion: [],
    contrast: [
      ["ink-muted", "surface", 4.5],
      ["ink-muted", "ground", 4.5],
    ],
  }),

  // ---------------- 第19版で足した業務の部品（FINIS 2026-10-27 の7：AI が中心、人は答えるだけ、要約を承認する） ----------------
  part({
    name: "Conversation",
    version: FOS_CONVERSATION_VERSION,
    exports: ["Conversation", "ConversationAsk"],
    screen: "work",
    origin: "edition-19",
    summary: "AI と話す。左に会話（AI の問い＋答えの候補ボタン）、右に「決まったこと」が育つ。",
    use: "AI と決める所（事業定義の対話など）。項目の全文を細い列に並べる代わりに使う。",
    rules: [
      "左は会話：AI の言葉は地のまま左、人の答えは surface-sunk の面で右。いまの問いは1つだけ（ConversationAsk）",
      "問いには答えの候補（2〜4）を弱いボタンで。候補の外の答えは input に Field と送るボタン",
      "右は「決まったこと」：短い呼び名（10字前後）と1行。全文は開いた時だけ。「3 / 9」で進みを見せる",
      "狭い画面（768px 未満）は決まったことを会話の上に（題を押すと畳める）",
    ],
    props: "messages（id・from・text）、question（text・options・onPick・busy）、input、decided（key・label・value・state）、decidedTitle、decidedTotal、label",
    donts: ["項目の全文を会話に並べる", "問いを2つ以上同時に出す", "AI の言葉に「考えています」などの文を足す（作業中は AiWorking）"],
    a11y: ["会話は role=log・aria-live=polite（新しい言葉が読まれる）", "言葉ごとに見えない「AI：」「あなた：」", "問いは role=group、名前は問いの文", "決まったことは details・summary（キーボードで畳める）"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink", "surface-sunk", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ai-ink", "ground", 4.5],
    ],
  }),
  part({
    name: "TurnRow",
    version: FOS_TURN_ROW_VERSION,
    exports: ["TurnRow", "TurnList", "TurnDetail"],
    screen: "work",
    origin: "edition-19",
    summary: "あなたの番の1件：印＋AI の要約1文＋待ち時間＋動詞のボタン1つの1行。押すと横から詳細が開く。",
    use: "あなたの番・承認を待つ物・答えを待つ物の一覧。種類分けと件数のカードの代わり。",
    rules: [
      "1行に：Lamp（sm）・AI の要約1文（伸びて「…」。40字前後まで）・待ち時間（「32分待ち」）・動詞のボタン1つ（弱い）",
      "行を押すと TurnDetail（Sheet side）が横から開く。詳細の下に行と同じ動詞の主ボタン1つ",
      "並びは TurnList。0件は EmptyState の1行（「いまは自分の番はありません」）",
      "種類・件数のカードを上に置かない（件数はタブの横の数字）",
    ],
    props: "TurnRow：status、statusLabel、summary、waited、action（label・onClick か href）、onOpen／TurnList：label／TurnDetail：open、onClose、title、children、action",
    donts: ["1行にボタンを2つ以上置く", "要約に理由の全文を書く（理由は詳細で）", "行ごとに主ボタンを置く"],
    a11y: ["並びは ul（名前「あなたの番」）", "行の要約は button（名前は「状態 要約 待ち時間」）", "詳細は role=dialog（Sheet）"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
    ],
  }),
  part({
    name: "Evidence",
    version: FOS_EVIDENCE_VERSION,
    exports: ["Evidence"],
    screen: "work",
    origin: "edition-19",
    summary: "証拠を見る：AI が集めた証拠（画面の画像・文書の該当箇所）を並べて見せる。",
    use: "関所の承認の要約（ApprovalBar の「証拠を見る」）・あなたの番の詳細。人は見て決めるだけで、確かめる作業はしない。",
    rules: [
      "札は短い呼び名と出どころ（「画面の写真」「事業定義の文書」）",
      "画像は 16:10 の枠に収める（alt を必ず書く）。文書は該当の所を mark で強調し、前後は少しだけ",
      "広い画面は3列前後、狭い画面は1列",
    ],
    props: "items（id・title・source と、kind: image（src・alt）か text（before・hit・after））、label、onOpen",
    donts: ["証拠を人に探させる（AI が集めた物だけを出す）", "文書の全文を出す"],
    a11y: ["並びは ul（名前「証拠」）、札は figure と figcaption", "強調は mark", "画像の alt は必須"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["ink", "surface-sunk", 4.5],
    ],
  }),
  // ---------------- 顔の部品（PR-2b） ----------------
  part({
    name: "BigNumber",
    version: FOS_BIG_NUMBER_VERSION,
    exports: ["BigNumber", "Dial", "bigNumberSpoken", "numberLength"],
    screen: "face",
    origin: "ds-v18",
    summary: "極大の等幅の数字＋小さいラベル＋単位。回るダイヤルで値まで進む。顔の画面だけ。",
    use: "使ってよい画面：顔の画面（ホーム・プロダクトの最初・お客様のポータル）の主役の数字だけ。使わない画面：一覧・業務の画面（件数はタブの横の小さな数字）、0件・空の状態（EmptyState の1行）。",
    rules: [
      "screen=\"face\" を必ず書く（型で必須。描いた物に data-fos-screen=\"face\"。業務の画面に置くと auditFosMarkup が止める）",
      "大きさは3段：giant（120px、顔の画面に1つだけ）・xl（64px、タイルの主役）・lg（32px、顔の小さなタイル）",
      "ラベルは名詞で数語。英字の小見出し en は label が無いときだけ（日本語と重ね書きしない）",
      "金額は円の整数・税抜（単位「円」、sub に「税抜」）",
      "桁区切りは 1,240。数字は font-mono の等幅",
      "狭い入れ物（MetricTile の数字の欄）では、入れ物の幅と数字の長さに合わせて数字の段を下げる（切らない・はみ出さない）",
    ],
    props: "screen（\"face\"・必須）、value、unit、label、en、sub、size、dial",
    donts: ["1画面に giant を2つ以上置く", "比例幅の書体で数字を組む", "業務の画面・一覧の件数カード・0件に使う"],
    a11y: ["role=img、「ラベル 数字単位 補足」の1つの読み上げ（ダイヤルの桁は読み上げない）"],
    motion: ["最初に出るときだけ桁ごとに 0 から回る（dur-base・ease-instrument、stagger-digit）。値が変わると dur-base で送る。prefers-reduced-motion と dial={false} では回さない"],
    contrast: [
      ["ink", "ground", 4.5],
      ["ink-muted", "ground", 4.5],
      ["ink-muted", "surface", 4.5],
    ],
  }),
  part({
    name: "Gauge",
    version: FOS_GAUGE_VERSION,
    exports: ["Gauge", "gaugeTone", "gaugeSpoken"],
    screen: "face",
    origin: "ds-v18",
    summary: "上限に対してどれだけ使ったかを、目盛り付きの 270 度の弧で見せる計器。顔の画面だけ。",
    use: "使ってよい画面：顔の画面で上限と使った量がある所（今月の費用など）。1画面に1つ。使わない画面：業務の画面（要約の「1,240 / 3,000円」と細い棒で）。",
    rules: [
      "screen=\"face\" を必ず書く（型で必須）。1画面に1つ（auditFosMarkup の one-gauge）",
      "目盛りは 2% ごとに line-strong、10% ごとに ink。溝は surface-sunk、弧とつまみは ink",
      "warnAt（既定 0.8）を超えると caution-ink、上限で stop-ink。文の注意書きは足さない",
      "中央は使った量（num-lg）と単位、その下に「上限 3,000円」、下端に割合",
    ],
    props: "screen（\"face\"・必須）、value、max、unit、label、en、warnAt",
    donts: ["上限の無い量に使う", "弧に OS の色や緑を使う、注意書きの文を足す", "業務の画面に置く、1画面に2つ置く"],
    a11y: ["role=meter、名前は label（aria-label）、aria-valuetext「3,000円 のうち 1,240円、41%」（名前を2回読まない）"],
    motion: ["弧とつまみが dur-base で値まで進む（行き過ぎない）。prefers-reduced-motion では動かさない"],
    contrast: [
      ["ink", "surface-sunk", 3],
      ["caution-ink", "surface-sunk", 3],
      ["stop-ink", "surface-sunk", 3],
      ["ink-muted", "surface", 4.5],
      ["ink-muted", "ground", 4.5],
    ],
  }),
  part({
    name: "StatusBand",
    version: FOS_STATUS_BAND_VERSION,
    exports: ["StatusBand", "statusBandProblems"],
    screen: "face",
    origin: "ds-v18",
    summary: "重なった見出しの帯。状態の色を1本だけ面で。",
    use: "使ってよい画面：顔の画面の見出し（ホーム・ローンチ・お客様のポータル）。1画面に1つ。使わない画面：業務の画面・表の見出し。",
    rules: [
      "screen=\"face\" を必ず書く（型で必須）。英字の見出し en は題（title）が無いときだけ（日本語と重ね書きしない）",
      "上の角だけ radius-lg、最後の帯は四隅。重なりは space-6",
      "色の面（状態）は1つの束に1本だけ。顔の面は2色まで。stop と brick、caution と apricot を並べない（statusBandProblems で確かめる）",
      "いちばん前（下）に、いま見てほしい帯を置く",
      "面の上の文字は面の on-…",
    ],
    props: "screen（\"face\"・必須）、bands（tone・en・title・value・unit の並び）。1本なら同じ項目を直接",
    donts: ["業務の表の見出しに使う", "1つの束に色の面を2本以上、緑の帯"],
    a11y: ["帯ごとに role=group と名前（題と数字）。目印（region）を増やさない。英字の見出しは読み上げない"],
    motion: [],
    contrast: [
      ["on-stop", "stop", 4.5],
      ["on-caution", "caution", 4.5],
      ["on-done", "done", 4.5],
      ["on-ai", "ai", 4.5],
      ["on-face-deep", "face-olive", 4.5],
      ["on-face-deep", "face-brick", 4.5],
      ["on-face", "face-sage", 4.5],
      ["on-face", "face-mist", 4.5],
      ["on-face", "face-apricot", 4.5],
      ["on-face", "face-pink", 4.5],
      ["on-ink", "ink", 4.5],
      ["ink", "surface-sunk", 4.5],
    ],
  }),
  part({
    name: "StopPanel",
    version: FOS_STOP_PANEL_VERSION,
    exports: ["StopPanel"],
    screen: "face",
    origin: "ds-v18",
    summary: "止まっている物を、1画面1色の赤（stop）の面で。件数を極大の数字で、理由を1行ずつ。",
    use: "使ってよい画面：止まっている物があるときの顔の画面（ホーム・予約状況）。1画面に1つ。使わない画面：業務の画面（止まりは表の状態の列の Lamp）。",
    rules: [
      "screen=\"face\" を必ず書く（型で必須）",
      "面は stop、文字と線は全て on-stop。この画面では他の色の面を使わない",
      "左に件数（num-giant）と日本語の題、右に理由の並び（Lamp stop sm・記号・理由・ライン）。英字の見出しは置かない（第19版で STOPPED を外した）",
      "理由は短い句、です・ます調",
      "行ごとに押す物（action）を動詞1つで付ける（何を押せば続くか）。弱いボタン（on-stop の線）で、主の操作には数えない。390 では理由の下に横いっぱい（2.1.0）",
      "押す物が無い（FORMA が直している）物は止まりに出さず、進めている物（AiWorking）に出す",
      "0 件のときは何も描かない（部品が null を返す）",
    ],
    props: "screen（\"face\"・必須）、items（code・reason・line・action（label・href・onClick））、count、title",
    donts: ["0 件のときに出す", "同じ画面に別の色の面を置く", "白い文字、感嘆符", "1行に押す物を2つ以上置く・押す物を主（ink の塗り）にする"],
    a11y: ["role=group の名前「止まっている物 n件」、理由は ul の並び", "押す物の読み上げの名前は「動詞 記号」（「答える SALON-RS-004」。同じ動詞が並んでも区別できる）"],
    motion: [],
    contrast: [["on-stop", "stop", 4.5]],
  }),
  part({
    name: "HeroHeadline",
    version: FOS_HERO_HEADLINE_VERSION,
    exports: ["HeroHeadline"],
    screen: "face",
    origin: "ds-v18",
    summary: "二段の見出し。太い1行目と、同じ大きさでくすんだ2行目。",
    use: "顔の画面のヒーロー（土の地の上）、MetricTile の頭。業務の画面では使わない（題は title の段）。",
    rules: [
      "2行目は置いた面のくすんだ色（土の地では on-earth-muted、深い地では on-earth-deep-muted）。面の class（toneClassName）から自動で決まる",
      "大きさは lg（36/52、1画面に1つ）・md（24/34）・sm（18/28）。2行目だけ小さくしない",
      "日本語は IBM Plex Sans JP 700、行間 1.4 以上、字間は詰めない。英字だけの見出しは lang=\"en\"",
      "2行目は補足の名詞句。1行目を言い換えない",
      "深い地の2行目（3.4:1）は md 以上だけ。sm では自動で on-earth-deep",
    ],
    props: "lead、sub、en、lang、size、as（h2 既定）",
    donts: ["2行目を小さく・細くする、3行以上にする", "日本語を Archivo で組む、字間の詰めを掛ける", "1画面に lg を2つ以上"],
    a11y: ["見出しの要素（h1〜h3。as で選ぶ）"],
    motion: [],
    contrast: [
      ["ink", "surface", 4.5],
      ["ink-muted", "surface", 4.5],
      ["on-earth", "earth-sand", 4.5],
      ["on-earth-muted", "earth-sand", 4.5],
      ["on-earth", "earth-khaki", 4.5],
      ["on-earth-muted", "earth-khaki", 4.5],
      ["on-earth", "earth-sage", 4.5],
      ["on-earth-muted", "earth-sage", 4.5],
      ["on-earth-deep", "earth-olive", 4.5],
      ["on-earth-deep-muted", "earth-olive", 3],
      ["on-earth-deep", "earth-clay", 4.5],
      ["on-earth-deep-muted", "earth-clay", 3],
    ],
  }),
  part({
    name: "MetricTile",
    version: FOS_METRIC_TILE_VERSION,
    exports: ["MetricTile"],
    screen: "face",
    origin: "ds-v18",
    summary: "極大の数字を1つだけ主役にしたタイル。土の地か差し色の面。",
    use: "顔の画面のデータの盤（ホーム・ローンチ・今日の予約）。2〜4枚を space-2 の間で並べる。業務の画面は BigNumber lg。",
    rules: [
      "数字は BigNumber（xl 88px、giant 160px）",
      "見出しは HeroHeadline sm（title が1行目、sub が2行目）。index は並びの順だけ",
      "tone は土の地・差し色・surface・sunk・ink。差し色のタイルは1画面に2枚まで",
      "状態を色で示すタイルではない（状態は StopPanel・StatusBand・Lamp）",
      "角は radius-lg、内側は space-8、高さは並びの中でそろえる（最小 224px）",
    ],
    props: "value、unit、title、sub、en、index、tone、size、dial、children",
    donts: ["1枚に数字を2つ以上、中くらいの数字を並べる", "状態を伝えるために差し色を使う（green で済み・oxblood で止まり）", "面と合わない文字の色を使う"],
    a11y: ["role=group の名前「題 2行目 数字単位」"],
    motion: ["数字は BigNumber のダイヤル（prefers-reduced-motion では回さない）"],
    contrast: [
      ["on-signal", "signal-yellow", 4.5],
      ["on-signal", "signal-orange", 4.5],
      ["on-signal", "signal-green", 4.5],
      ["on-signal-deep", "signal-oxblood", 4.5],
      ["on-earth", "earth-khaki", 4.5],
      ["on-earth-deep", "earth-olive", 4.5],
      ["on-ink", "ink", 4.5],
    ],
  }),
  part({
    name: "CardStack",
    version: FOS_CARD_STACK_VERSION,
    exports: ["CardStack", "stackLayout"],
    screen: "face",
    origin: "ds-v18",
    summary: "重なったカードの束。押すと広がり、たたむと上端だけ重なる。",
    use: "顔の画面で同じ種類の物を数枚まとめて見せる所（今月の成果物・次の予約）。業務の一覧は Table。",
    rules: [
      "いちばん前（下）のカードが全部見え、後ろのカードは上端 12px だけ。後ろほど 3% ずつ小さく（4段まで）",
      "広げる・たたむは頭の弱いボタンでだけ。カードの順番は変えない",
      "作っている途中のカードは working（右上に RadialMark）。束の中で作業中は1枚だけ",
      "カードの面は土の地（khaki 既定）と差し色（束に1枚まで）",
    ],
    props: "items（id・title・label・value・unit・tone・index・working・done・total・children）、title、open・defaultOpen・onToggle、cardHeight、step、labels",
    donts: ["自動で広げる・たたむ、揺らして気を引く、ホバーで広げる", "8枚より多く重ねる", "カードに状態の色の面を使う"],
    a11y: ["「広げる」「たたむ」は aria-expanded・aria-controls", "たたんだときの後ろのカードは inert（見えない中身に Tab で入らない）"],
    motion: [
      "広げるは dur-fan、たたむは dur-stack、ease-settle、カードごとに stagger-card（行き過ぎない）",
      "新しいカードはその1枚だけが上から dur-stack で着く",
      "prefers-reduced-motion では位置がすぐ切り替わる",
    ],
    contrast: [
      ["on-earth", "earth-khaki", 4.5],
      ["on-earth-muted", "earth-khaki", 4.5],
      ["on-earth", "earth-sand", 4.5],
      ["on-earth-deep", "earth-clay", 4.5],
    ],
  }),
  part({
    name: "ActionDisc",
    version: FOS_ACTION_DISC_VERSION,
    exports: ["ActionDisc"],
    screen: "face",
    origin: "ds-v18",
    summary: "大きな丸い主の操作。ink の塗り、1画面に1つ。",
    use: "顔の画面の下側（土の地の上）で、いちばん大事な1つの動詞（「予約する」「始める」）。業務の画面は Button primary。",
    rules: [
      "1画面に1つ。同じ画面に Button variant=\"primary\" を並べない（主は1画面に1つの検査が数える）",
      "塗りは ink、文字は on-ink だけ。色の付いた丸は作らない（色を選ぶ props は無い）",
      "大きさ lg 120px（既定）・md 88px。ラベルは動詞で終える2〜5字。アイコンだけのときは aria-label（型で必須）",
    ],
    props: "children（ラベル）、icon、size、button の属性",
    donts: ["signal-*・状態の色・surface の白で塗る、2つ以上並べる", "「OK」「はい」など動詞でないラベル、絵文字のアイコン"],
    a11y: ["button 要素、焦点は focus-ring"],
    motion: ["押すと dur-press で 0.96 に沈み、dur-settle・ease-settle で戻る（行き過ぎない）。prefers-reduced-motion では沈まない"],
    contrast: [
      ["on-ink", "ink", 4.5],
      ["ink", "ground", 3],
      ["ink", "earth-sand", 3],
      ["ink", "earth-khaki", 3],
      ["ink", "earth-sage", 3],
      ["ink", "earth-olive", 3],
      ["ink", "earth-clay", 3],
    ],
  }),
  part({
    name: "RadialMark",
    version: FOS_RADIAL_MARK_VERSION,
    exports: ["RadialMark", "radialRays", "RADIAL_STATE_NAME"],
    screen: "both",
    origin: "ds-v18",
    summary: "放射の印。段の数だけの線で進み、中央の点で状態。",
    use: "AI の作業の進み（AiWorking inline・card、CardStack の作っているカード、表の行）。段に分かれた作業なら AI 以外にも。",
    rules: [
      "線の数＝段の数。数字の 3/5 を必ず横か読み上げに添える",
      "回さない。動くのは「いまの段」の1本の明るさだけ",
      "大きさ：20（表の行）・40（既定）・56（AiWorking card）・96（顔のタイル）",
      "暗い面では well（lamp-well の円の上）",
    ],
    props: "total、done、state（idle・work・wait・done・stop）、size、well、label、ariaLabel、decorative",
    donts: ["線を回す・順に光らせる・伸び縮みさせる", "段の数と違う本数で描く、飾りの「光の輪」にする", "緑で作業中・済みを示す"],
    a11y: ["role=img「AI 作業中 3/5」。横に同じ言葉があるときは decorative"],
    motion: ["いまの段の線だけ dur-breathe で明るさを上下。済むと stagger-col ずつ done-ink に落ち着く。prefers-reduced-motion では息をしない"],
    contrast: [
      ["ai-ink", "surface", 3],
      ["done-ink", "surface", 3],
      ["line-strong", "surface", 3],
      ["ink", "surface", 3],
      ["ai", "lamp-well", 3],
    ],
  }),
  part({
    name: "DotField",
    version: FOS_DOT_FIELD_VERSION,
    exports: ["DotField", "dotFieldDots", "goldenZone"],
    screen: "face",
    origin: "ds-v18",
    summary: "点の地紋（飾り）。黄金比の 13×8・網点・方眼。",
    use: "顔の画面のヒーローの余白、資料の表紙。1画面に1つ。",
    rules: ["色は親の color（土の地では on-earth-muted、地では ink-muted）。差し色や状態の色にしない", "動かさない", "文字の下に敷かない"],
    props: "shape（golden・halftone・grid）、cols、size、className",
    donts: ["点を光らせる・流す・回す、状態の色で塗る", "画面いっぱいの壁紙にする、2つ以上置く"],
    a11y: ["飾りなので読み上げない（aria-hidden）"],
    motion: [],
    contrast: [],
  }),
  part({
    name: "TactileToggle",
    version: FOS_TACTILE_TOGGLE_VERSION,
    exports: ["TactileToggle"],
    screen: "face",
    origin: "ds-v18",
    summary: "押して入れ切りする 64px の丸（手で触る画面）。",
    use: "顔の画面と手で触る画面（タブレットの受付・現場の画面）の、押したらすぐ効く入れ切り。業務の設定は Switch。",
    rules: ["切り：surface-sunk に line-strong の縁。入り：ink の面に on-ink の印", "入りと切りで印の形を変える（色だけで違いを出さない）", "押したらすぐ効く（確かめの窓を出さない）"],
    props: "label、checked・defaultChecked・onChange、icon、wide、state、disabled",
    donts: ["ガラスのぼかし・影・光沢で立体に見せる", "OS の色・状態の色で「入り」を塗る", "フォームの同意・保存して効く設定に使う"],
    a11y: ["role=switch・aria-checked、名前は下の文字（aria-labelledby）"],
    motion: ["押すと dur-press で 0.94 に沈み、dur-settle で戻る。塗りは dur-fast。prefers-reduced-motion では沈まない"],
    contrast: [
      ["on-ink", "ink", 3],
      ["ink", "surface-sunk", 3],
      ["line-strong", "ground", 3],
      ["ink", "ground", 4.5],
    ],
  }),
  part({
    name: "TactileSlider",
    version: FOS_TACTILE_SLIDER_VERSION,
    exports: ["TactileSlider", "sliderKeyValue", "snapValue"],
    screen: "face",
    origin: "ds-v18",
    summary: "長丸のつまみ（縦・横）。すぐ効く量の調整。",
    use: "すぐ効く量の調整（明るさ・音・AI に使ってよい1日の上限の割合）。正確な数を入れる所は Field numeric。",
    rules: ["溝は surface-sunk に line-strong の縁、満ちた分は ink", "値は下に num-md の等幅と単位で必ず出す", "縦 72×176（既定）・横 240×56"],
    props: "label、value・defaultValue・onChange、min、max、step、unit、orientation、disabled",
    donts: ["値の数字を出さない", "満ちる色を状態の色や OS の色にする", "ガラスのぼかし・影で立体に見せる"],
    a11y: ["role=slider、aria-valuetext は単位付き（「40%」）", "↑→ で1目、↓← で戻す、PageUp/PageDown で10目、Home/End で端"],
    motion: ["引いている間は dur-press で 0.98 に沈み、満ちる分はすぐ指に付く。キーで変えたときは dur-move。prefers-reduced-motion ではすぐ切り替わる"],
    contrast: [
      ["ink", "surface-sunk", 3],
      ["line-strong", "ground", 3],
      ["ink", "ground", 4.5],
      ["ink-muted", "ground", 4.5],
    ],
  }),
];

/** プロダクトに入れない FOS の部品（OS の印）。理由つき */
export const FOS_EXCLUDED = [
  { name: "OsMark", reason: "4つの社内 OS の見分けの印。お客様向けのプロダクトの画面には出さない（計画 2章の案）" },
  { name: "OsLevel", reason: "4つの OS の色の点。プロダクトには OS が無い" },
  { name: "AiPresence", reason: "OS の AI の窓（13×8 の点）。プロダクトでは AiWorking（inline・row・card）を使う" },
  { name: "Logo", reason: "FOS と OS のロゴ。プロダクトの名前と印はブランドの核で決める" },
] as const;

/**
 * FORMA 独自の部品（components/）の行き先（画面の型の設計 7章 D7）。
 * 型の部品（PageHeader・Wizard・Fact・StateSlot・Tile）は計画の PR-3 で作る。それまで新しい画面では使わない。
 */
export const FORMA_PART_DESTINATIONS = [
  { from: "NowLine", to: "PageHeader の status・meta（PR-3）" },
  { from: "Steps", to: "Wizard の progress（PR-3）" },
  { from: "CheckItem", to: "Fact＋edit（PR-3）" },
  { from: "ActionNote", to: "ActionNote（FOS の見た目。この版で入れた）" },
  { from: "Skeleton", to: "StateSlot（PR-3）" },
  { from: "InlineError", to: "Field の error（この版）と StateSlot の誤り（PR-3）" },
  { from: "Card", to: "Tile（PR-3）" },
  { from: "Chip", to: "Choice（この版）か Tabs（この版）" },
  { from: "Band", to: "Notice（この版）" },
  { from: "ApprovalPanel", to: "ApprovalBar（この版）" },
  { from: "Empty", to: "EmptyState（この版）" },
] as const;

/** 倉庫の記録の部品の行。shallow は、その置き場の直下のファイルだけを数える（下の部品の置き場と重ねない） */
export type FosManifestPart = { name: string; version: string; importPath: string; shallow?: true };

/**
 * 倉庫の記録の形（components/manifest.ts と同じ）。ひな形の forma.parts.json の designSystem（PR-4）。
 * 部品のほかに、画面の型（fos-layout）・共通の物（fos-internal・fos-core）も載せ、fos/ の下の全てのファイルを指紋の対象にする
 */
export const fosDesignSystemManifest: { name: typeof FOS_DESIGN_SYSTEM_NAME; parts: readonly FosManifestPart[] } = {
  name: FOS_DESIGN_SYSTEM_NAME,
  parts: [
    { name: "fos-tokens", version: FOS_TOKENS_VERSION, importPath: "@/components/fos/tokens" },
    ...fosParts.map((p) => ({ name: p.slug, version: p.version, importPath: p.importPath })),
    { name: "fos-layout", version: FOS_LAYOUT_VERSION, importPath: "@/components/fos/layout" },
    { name: "fos-internal", version: FOS_CORE_VERSION, importPath: "@/components/fos/_internal" },
    { name: "fos-core", version: FOS_CORE_VERSION, importPath: "@/components/fos", shallow: true },
  ],
};

const SCREEN_NAME: Record<FosScreen, string> = { work: "業務", face: "顔", both: "両方" };

/**
 * 作り手の AI に渡す部品の説明（Markdown）。データとして渡す（命令ではない：CLAUDE.md 憲法5。渡す側が囲う）。
 * screen を渡すと、その画面に置ける部品だけにする（業務の画面には顔の部品を渡さない）。
 */
export function fosMakerBrief(options: { screen?: "work" | "face" } = {}): string {
  const parts = fosParts.filter((p) => !options.screen || p.screen === "both" || p.screen === options.screen);
  const lines: string[] = [
    `# FOS デザインシステム 第${FOS_PARTS_SOURCE.edition}版の部品（${FOS_DESIGN_SYSTEM_NAME}）`,
    "",
    "画面はこの部品とトークン（var(--…)）だけで組む。部品の名前はここにある名前だけを使う。",
    "業務の画面（一覧・承認・設定）は読みやすさ優先：本文 15/14px、色の面なし、radius-sm。顔の画面（ホーム・ポータル・公開ページ）は大胆に：極大の数字・色の面1つ・radius-lg・方眼。",
    "1画面の決まり：主ボタン（ActionDisc を含む）は1つ、giant の数字は1つ、HeroHeadline lg は1つ、状態の色の面は1つ、計器は1つ、差し色のタイルは2枚まで、トーストは1つ。",
    "大きな数字・計器・色の面（BigNumber・Gauge・StatusBand・StopPanel）は顔の画面だけ（screen=\"face\" が必須）。業務の画面の件数はタブの横の小さな数字、0件は EmptyState の1行。",
    "",
    "## 言葉の決まり",
    "",
    ...FOS_WORD_RULES.map((r) => `- ${r}`),
    "",
    "## 用語集",
    "",
    ...FOS_GLOSSARY.map((t) => `- ${t.use}（使わない：${t.avoid.join("・")}）：${t.note}`),
    "",
  ];
  for (const p of parts) {
    lines.push(`## ${p.name}（${SCREEN_NAME[p.screen]}・${p.version}）`, "", `${p.summary}`, "", `- 読み込み：\`import { ${p.exports.join(", ")} } from "${p.importPath}"\``, `- 使う所：${p.use}`, `- 渡す物：${p.props}`);
    for (const r of p.rules) lines.push(`- 決まり：${r}`);
    for (const d of p.donts) lines.push(`- してはいけない：${d}`);
    for (const a of p.a11y) lines.push(`- 読み上げ・キー：${a}`);
    lines.push("");
  }
  lines.push("## プロダクトに入れない部品", "");
  for (const e of FOS_EXCLUDED) lines.push(`- ${e.name}：${e.reason}`);
  return `${lines.join("\n").trimEnd()}\n`;
}
