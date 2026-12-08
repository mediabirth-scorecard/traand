import { z } from "zod";

// サーバーだけが読む設定。値は FORMA が Vercel の環境変数に置く（検証＝Preview、本番＝Production）
const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  DATABASE_URL: z.string().startsWith("postgres"),
  // ログインできるメールのドメイン（社内は mediabirth.co.jp）
  ALLOWED_EMAIL_DOMAIN: z.string().min(3).default("mediabirth.co.jp"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`サーバーの設定が足りません: ${names}`);
  }
  cached = parsed.data;
  return cached;
}
