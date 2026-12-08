import { Button } from "../Button/Button";
import { cx } from "../_internal/util";
import styles from "./Evidence.module.css";

export { FOS_EVIDENCE_VERSION } from "./version";

export type EvidenceItem = {
  id: string;
  /** 短い呼び名（「ホーム 1440」「事業定義 3章」） */
  title: string;
  /** どこから集めたか（「画面の写真」「事業定義の文書」） */
  source?: string;
} & (
  | {
      /** 画面の画像 */
      kind: "image";
      src: string;
      /** 何が写っているか（読み上げ。必ず書く） */
      alt: string;
    }
  | {
      /** 文書の該当箇所。hit が強調される所、前後は少しだけ */
      kind: "text";
      before?: string;
      hit: string;
      after?: string;
    }
);

export type EvidenceProps = {
  items: readonly EvidenceItem[];
  /** 並びの名前（既定「証拠」） */
  label?: string;
  /** 1件を大きく開く（使う側が Sheet などで出す）。無ければ押せない */
  onOpen?: (id: string) => void;
  className?: string;
};

/**
 * 証拠を見る（第19版）。AI が集めた証拠（画面の画像・文書の該当箇所）を並べて見せる。人は見て決めるだけで、確かめる作業はしない。
 * 画像は縦横比 16:10 の枠に収め、文書は該当の所を mark で強調し前後は2行まで
 */
export function Evidence({ items, label = "証拠", onOpen, className }: EvidenceProps) {
  return (
    <ul className={cx(styles.grid, className)} aria-label={label} data-fos="Evidence">
      {items.map((it) => (
        <li key={it.id} className={styles.item}>
          <figure className={styles.figure}>
            {it.kind === "image" ? (
              <div className={styles.frame}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 証拠の画像は集めた物をそのまま出す（最適化の対象外） */}
                <img src={it.src} alt={it.alt} loading="lazy" className={styles.image} />
              </div>
            ) : (
              <blockquote className={styles.quote}>
                {it.before ? <span className={styles.around}>{it.before}</span> : null}
                <mark className={styles.hit}>{it.hit}</mark>
                {it.after ? <span className={styles.around}>{it.after}</span> : null}
              </blockquote>
            )}
            <figcaption className={styles.caption}>
              <span className={styles.title}>{it.title}</span>
              {it.source ? <span className={styles.source}>{it.source}</span> : null}
            </figcaption>
          </figure>
          {onOpen ? (
            <Button variant="text" size="sm" onClick={() => onOpen(it.id)}>
              開く
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
