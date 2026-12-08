import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import forma from "./scripts/eslint/forma-tokens.mjs";

// cacheComponents と合わない route segment config の名前（Next.js 16 の docs：route-segment-config の dynamic・dynamicParams・revalidate・fetchCache、
// runtime（'nodejs' でも消す）、v16 で外れた experimental_ppr）
const SEGMENT_CONFIG = "/^(dynamic|dynamicParams|revalidate|fetchCache|runtime|experimental_ppr)$/";
const SEGMENT_CONFIG_MESSAGE =
  "cacheComponents では route segment config（dynamic・dynamicParams・revalidate・fetchCache・runtime・experimental_ppr）を書けません（組み立てが落ちます）。毎回その時に答える物は消すだけ（要るなら先に await connection()）、置いておく物は \"use cache\" の別の関数と cacheLife で書いてください。runtime は 'nodejs' でも消し、端で動かしたい物は proxy に置いてください";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 見た目と間の lint（FORMA の T66・T69「世界基準の関所」）。どこを見るかは scripts/eslint/lint-config.json
  // 文字の大きさ・色・余白はトークンだけ／くるくる回る印を使わない／棚（forma/design-system）にある部品を直に作らない／router.refresh で描き直さない
  {
    files: ["app/**/*.css", "components/**/*.css"],
    plugins: { forma },
    processor: "forma/css",
  },
  {
    files: ["app/**/*.css/*.js", "components/**/*.css/*.js", "app/**/*.tsx", "components/**/*.tsx"],
    plugins: { forma },
    rules: { "forma/no-raw-style": "error", "forma/no-spinner": "error", "forma/use-shelf": "error" },
  },
  {
    files: ["app/**/*.ts", "app/**/*.tsx", "components/**/*.ts", "components/**/*.tsx", "lib/**/*.ts", "lib/**/*.tsx"],
    plugins: { forma },
    rules: { "forma/no-router-refresh": "error" },
  },
  // 組み立ての決まり（cacheComponents）：next.config.ts は cacheComponents を使うので、画面と窓口に route segment config
  // （export const dynamic・dynamicParams・revalidate・fetchCache・runtime・experimental_ppr）を書くと組み立て（next build）が落ちる。書いた所で止める（FORMA のカード CACHECOMPONENTS-RULE）
  {
    files: ["app/**/{page,layout,route,template,default}.{ts,tsx,js,jsx,mjs}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > Identifier.id[name=${SEGMENT_CONFIG}]`,
          message: SEGMENT_CONFIG_MESSAGE,
        },
        { selector: `ExportSpecifier > Identifier.exported[name=${SEGMENT_CONFIG}]`, message: SEGMENT_CONFIG_MESSAGE },
        { selector: `ExportSpecifier > Literal.exported[value=${SEGMENT_CONFIG}]`, message: SEGMENT_CONFIG_MESSAGE },
        // 分割代入で書き出す名前（export const { dynamic } = cfg・{ a: dynamic }・{ dynamic = "force-dynamic" }・[dynamic]）
        {
          selector: `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ObjectPattern > Property > Identifier.value[name=${SEGMENT_CONFIG}]`,
          message: SEGMENT_CONFIG_MESSAGE,
        },
        {
          selector: `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ObjectPattern > Property > AssignmentPattern > Identifier.left[name=${SEGMENT_CONFIG}]`,
          message: SEGMENT_CONFIG_MESSAGE,
        },
        { selector: `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrayPattern > Identifier[name=${SEGMENT_CONFIG}]`, message: SEGMENT_CONFIG_MESSAGE },
      ],
    },
  },
  // 画面のファイルに eslint-disable を書いて規則を止められないようにする（止めるのは CODEOWNERS の設定と基準だけ）。
  // FORMA から届く部品（forma/）は FORMA の側で確かめた物なので、そのままにする
  { ignores: ["forma/**"], linterOptions: { noInlineConfig: true } },
  // スマホのアプリ（mobile/）は自分の lint を持つ（FORMA の T62）
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "mobile/**"]),
]);

export default eslintConfig;
