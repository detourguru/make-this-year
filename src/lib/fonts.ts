import { FONTS } from "./presets";

const linked = new Map<string, Promise<void>>();

function cssUrl(family: string) {
  const info = FONTS.find((f) => f.family === family);
  const name = family.replace(/ /g, "+");
  const weights = info?.weights ?? [400];
  const spec = weights.length > 1 ? `:wght@${weights.join(";")}` : "";
  return `https://fonts.googleapis.com/css2?family=${name}${spec}&display=swap`;
}

function linkFont(family: string) {
  let p = linked.get(family);
  if (!p) {
    p = new Promise<void>((resolve) => {
      const el = document.createElement("link");
      el.rel = "stylesheet";
      el.href = cssUrl(family);
      el.onload = () => resolve();
      el.onerror = () => resolve();
      document.head.appendChild(el);
    });
    linked.set(family, p);
  }
  return p;
}

/**
 * 폰트 CSS를 붙이고, text에 쓰인 글자 범위(unicode-range)까지 실제로 내려받는다.
 * 캔버스는 아직 받지 않은 웹폰트를 대체 폰트로 그리기 때문에 렌더 전에 꼭 기다려야 한다.
 */
export async function ensureFonts(families: string[], text: string) {
  const unique = [...new Set(families)];
  await Promise.all(unique.map(linkFont));
  await Promise.all(
    unique.flatMap((f) =>
      [400, 700].map((w) => document.fonts.load(`${w} 32px "${f}"`, text).catch(() => [])),
    ),
  );
}
