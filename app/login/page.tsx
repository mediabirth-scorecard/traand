import { AppShell, FaceHome } from "@/forma/design-system/fos/layout";
import { LoginErrorLine } from "./login-error-line";

// ログインの画面（顔の画面の入口）。形は FOS デザインシステム第18版の画面の型：AppShell public ＋ FaceHome gate（ヒーローだけ・主の操作1つ）。
// ボタンのすぐ上に、だれが入れるかの1行。入れなかったときは、その代わりに入れなかった理由の1行を出す（login-error.ts。FORMA の #1062。同じ文を2回出さない）。
// 「Googleでログインする」は窓口 /auth/login へ画面を丸ごと読み直して移る（reload。next/link の先読みで窓口を叩かない）。
// 色・文字・余白は FOS のトークン（app/theme.css で差しかえる色と書体）だけを使う
export default function LoginPage() {
  return (
    <AppShell variant="public" product={{ name: "試しの回 2026-12-08", href: "/" }}>
      <FaceHome
        variant="gate"
        hero={{
          tone: "sand",
          lead: "試しの回 2026-12-08",
          alert: <LoginErrorLine />,
          action: { label: "Googleでログインする", href: "/auth/login", reload: true, form: "button" },
        }}
      />
    </AppShell>
  );
}
