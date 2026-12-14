// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultDoc } from "@/lib/presets";
import { useDoc } from "@/lib/store";

vi.mock("idb-keyval", () => ({ createStore: vi.fn(), get: vi.fn(async () => undefined), set: vi.fn(async () => {}), del: vi.fn(async () => {}) }));
vi.mock("../hooks", async (orig) => ({
  ...(await orig<typeof import("../hooks")>()),
  useHydrated: () => true,
  useAssetLoader: () => {},
}));

let desktop = false;
beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: desktop, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  window.requestAnimationFrame = () => 0;
});
beforeEach(() => useDoc.setState({ doc: defaultDoc(), page: 1 }));
afterEach(cleanup);

const load = async () => (await import("../Editor")).Editor;

describe("편집 화면 헤더", () => {
  it("크게 보기 버튼은 없고, 미리보기 버튼 하나만 있다", async () => {
    const Editor = await load();
    render(<Editor />);
    expect(screen.queryByText("크게 보기")).toBeNull();
    expect(screen.getAllByRole("button", { name: "미리보기" })).toHaveLength(1);
  });

  it("모바일 설정 버튼은 햄버거만: 텍스트는 md 이상에서만, 테두리도 md 이상에서만", async () => {
    desktop = false;
    const Editor = await load();
    render(<Editor />);
    const btn = screen.getByTestId("settings-toggle");
    expect(btn).toHaveAccessibleName("설정");
    expect(btn).toHaveAttribute("aria-expanded", "false"); // 모바일은 접힌 채 시작
    expect(btn.querySelector("[data-testid=hamburger-icon]")).toHaveAttribute("aria-hidden");
    expect(btn.textContent).toBe("설정"); // 글자는 md 이상에서만 보이는 "설정"뿐
    expect(btn.querySelector(".hidden.md\\:inline")?.textContent).toBe("설정");
    const cls = btn.className.split(/\s+/);
    // 기본(모바일) 클래스에는 테두리·배경이 없다
    expect(cls.filter((c) => /^(border|bg-)/.test(c))).toEqual([]);
    expect(cls).toContain("md:border");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
  });

  it("데스크톱은 설정을 펼친 채 시작", async () => {
    desktop = true;
    const Editor = await load();
    render(<Editor />);
    expect(screen.getByTestId("settings-toggle")).toHaveAttribute("aria-expanded", "true");
    desktop = false;
  });
});

describe("편집 화면 사진 올리기", () => {
  it("빈 프레임을 누르면 숨은 파일 입력을 클릭한다", async () => {
    const Editor = await load();
    const { container } = render(<Editor />);
    const input = screen.getByTestId("canvas-file-input") as HTMLInputElement;
    expect(input).toHaveAttribute("accept", "image/*");
    const clicked = vi.spyOn(input, "click").mockImplementation(() => {});
    const canvas = container.querySelector("main canvas") as HTMLCanvasElement;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 210, height: 297, right: 210, bottom: 297, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.click(canvas, { clientX: 105, clientY: 80 });
    expect(clicked).toHaveBeenCalledTimes(1);
  });
});
