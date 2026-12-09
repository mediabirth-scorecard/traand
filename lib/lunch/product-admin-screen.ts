// プロダクトの管理者（倉庫の product-admin。FORMA の責任者と、検証の試しの人 inviter）だけが入れる最小の画面の判定と言葉。
// 判定はサーバーと DB（productAdminOf が app.product_admins を読む）で行い、画面で隠すだけにしない。
// この画面は社員の識別子・役割・アクセス記録・投票の中身を出さない（TRAAND-DL-007 ⑥ 権限表：それらは総務部長だけ、投票の中身はだれも見られない）。
// 運営用の管理画面の中身（総務部長の /admin）は別の画面に置く。

export const PRODUCT_ADMIN_PATH = "/product-admin";

export const PRODUCT_ADMIN_TEXT = {
  title: "プロダクトの管理者の画面",
  lead: "この画面は、このプロダクトの管理者だけが開けます。社員の識別子・役割・投票の中身はここには出しません。",
} as const;

export type ProductAdminScreen = "unauthenticated" | "not_admin" | "admin";

type User = { id: string; email: string };

type Deps<U extends User> = {
  currentUser: () => Promise<U | null>;
  productAdminOf: (user: U) => Promise<boolean>;
};

/** ログインした人が、この画面に入れるか（ログインしていない・管理者でない・管理者）。DB の判定に失敗したら入れない（閉じる側） */
export async function productAdminScreenFor<U extends User>(deps: Deps<U>): Promise<ProductAdminScreen> {
  const user = await deps.currentUser();
  if (!user) return "unauthenticated";
  const admin = await deps.productAdminOf(user).catch(() => false);
  return admin ? "admin" : "not_admin";
}
