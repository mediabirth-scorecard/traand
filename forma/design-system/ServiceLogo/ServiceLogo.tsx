import styles from "./ServiceLogo.module.css";
import { drawsInInk, SERVICE_LOGOS, serviceInitial, serviceLogoSlug } from "./logos";

export { SERVICE_LOGO_VERSION, SERVICE_LOGOS_SOURCE } from "./version";
export { SERVICE_LOGO_SLUGS, SERVICE_LOGOS, serviceInitial, serviceLogoSlug, type ServiceLogoData } from "./logos";

export const SERVICE_LOGO_SIZES = [16, 20, 24, 32] as const;
export type ServiceLogoSize = (typeof SERVICE_LOGO_SIZES)[number];

export type ServiceMarkProps = {
  /** サービスや技術の名前（「Google Meet」「Next.js」）。ロゴを引くのにも使う */
  name: string;
  /** 名前と slug が合わないときだけ渡す（例：name「Supabase の置き場」slug「supabase」） */
  slug?: string;
  /** 台の大きさ（px）。既定 20 */
  size?: ServiceLogoSize;
  className?: string;
};

/**
 * ロゴの台だけ（白い四角・線 1px の上に公式の色で描く）。名前の文字はすぐ横に必ず出すので、台は読み上げない。
 * 素材集にないサービスは、頭文字の灰色の仮の印。
 */
export function ServiceMark({ name, slug, size = 20, className }: ServiceMarkProps) {
  const key = slug ?? serviceLogoSlug(name);
  const logo = key ? SERVICE_LOGOS[key] : undefined;
  const cls = [styles.tile, className].filter(Boolean).join(" ");
  if (!logo) {
    return (
      <span className={cls} data-size={size} data-fallback="" aria-hidden="true">
        {serviceInitial(name)}
      </span>
    );
  }
  return (
    <span className={cls} data-size={size} data-slug={logo.slug} aria-hidden="true">
      <svg className={styles.svg} viewBox="0 0 24 24" focusable="false">
        <path d={logo.path} fill={drawsInInk(logo.slug) ? "var(--ink)" : `#${logo.hex}`} />
      </svg>
    </span>
  );
}

export type ServiceLogoProps = ServiceMarkProps & {
  /** 名前の文字の見せ方。既定 body（本文の大きさ）、small は表の中など */
  text?: "body" | "small" | "label";
};

/** サービスや技術のロゴと名前。名前を必ず一緒に出す（ロゴだけにしない。読み上げも名前で）。 */
export function ServiceLogo({ name, slug, size = 20, text = "body", className }: ServiceLogoProps) {
  const cls = [styles.logo, className].filter(Boolean).join(" ");
  return (
    <span className={cls} data-text={text}>
      <ServiceMark name={name} slug={slug} size={size} />
      <span className={styles.name}>{name}</span>
    </span>
  );
}
