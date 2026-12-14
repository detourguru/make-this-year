// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultDoc } from "@/lib/presets";
import { useDoc } from "@/lib/store";
import { PageCanvas } from "../PageCanvas";
import { PhotoToolbar } from "../PhotoToolbar";
import { Sidebar } from "../Sidebar";
import { HelpTip } from "../ui";

vi.mock("idb-keyval", () => ({ createStore: vi.fn(), get: vi.fn(), set: vi.fn(), del: vi.fn() }));

beforeAll(() => {
  // jsdom에 없는 브라우저 API
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
  if (!("PointerEvent" in globalThis)) {
    class PE extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    }
    globalThis.PointerEvent = PE as unknown as typeof PointerEvent;
  }
  HTMLElement.prototype.setPointerCapture ??= () => {};
});
afterEach(cleanup);
beforeEach(() => useDoc.setState({ doc: defaultDoc(), page: 1 }));

describe("접을 수 있는 사이드바", () => {
  it("펼쳐져 있으면 보이고 조작할 수 있다", () => {
    render(<Sidebar open onClose={vi.fn()} />);
    const aside = screen.getByRole("complementary", { name: "설정" });
    expect(aside).toHaveClass("translate-x-0");
    expect(aside).not.toHaveAttribute("inert");
  });

  it("접으면 모바일에선 화면 밖으로, 데스크톱에선 사라지고 조작되지 않는다", () => {
    render(<Sidebar open={false} onClose={vi.fn()} />);
    const aside = document.getElementById("settings-sidebar")!;
    expect(aside).toHaveClass("-translate-x-full", "md:hidden");
    expect(aside).toHaveAttribute("aria-hidden", "true");
    expect(aside).toHaveAttribute("inert");
    expect(screen.queryByTestId("sidebar-backdrop")).toBeNull();
  });

  it("모바일 서랍: 배경이나 ✕를 누르면 닫힌다", () => {
    const onClose = vi.fn();
    render(<Sidebar open onClose={onClose} />);
    fireEvent.click(screen.getByTestId("sidebar-backdrop"));
    fireEvent.click(screen.getByRole("button", { name: "설정 닫기" }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("sidebar-backdrop")).toHaveClass("md:hidden");
  });
});

describe("휴대폰에서 도움말 툴팁", () => {
  it("탭하면 열리고, 바깥을 탭하면 닫힌다", () => {
    render(
      <div>
        <HelpTip>설명</HelpTip>
        <p>바깥</p>
      </div>,
    );
    const tip = screen.getByRole("tooltip");
    fireEvent.click(screen.getByRole("button", { name: "도움말" }));
    expect(tip).not.toHaveClass("hidden");

    fireEvent.pointerDown(screen.getByRole("button", { name: "도움말" }));
    expect(tip).not.toHaveClass("hidden");

    fireEvent.pointerDown(screen.getByText("바깥"));
    expect(tip).toHaveClass("hidden");
  });
});

describe("좁은 화면의 사진 툴바", () => {
  it("줄바꿈 없이 가로로 스크롤하고, 오류 메시지는 스크롤 영역 밖에 뜬다", () => {
    render(<PhotoToolbar onUpload={vi.fn()} error="오류" />);
    const scroller = screen.getByTestId("toolbar-scroller");
    expect(scroller).toHaveClass("overflow-x-auto", "whitespace-nowrap");
    expect(scroller.contains(screen.getByRole("alert"))).toBe(false);
  });
});

describe("편집 캔버스 두 손가락 핀치", () => {
  const setup = () => {
    const doc = defaultDoc();
    doc.images = { img: { id: "img", name: "a.jpg", width: 6000, height: 4000 } };
    doc.photos[1] = { ...doc.photos[1], imageId: "img" };
    useDoc.setState({ doc });
    const { container } = render(<PageCanvas pageIndex={1} interactive />);
    const canvas = container.querySelector("canvas")!;
    // 화면 1px = 1mm (A4 210×297)
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 210, height: 297, right: 210, bottom: 297, x: 0, y: 0, toJSON: () => ({}) });
    return canvas;
  };
  const scale = () => useDoc.getState().doc.photos[1].scale;
  const offsetX = () => useDoc.getState().doc.photos[1].offsetX;

  it("두 손가락을 벌리면 확대, 오므리면 축소", () => {
    const canvas = setup();
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 80, clientY: 80 });
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 120, clientY: 80 });
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 160, clientY: 80 }); // 40 → 80
    expect(scale()).toBeCloseTo(2);
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 100, clientY: 80 }); // 40 → 20
    expect(scale()).toBeCloseTo(0.5);
  });

  it("핀치 중에는 사진이 옆으로 끌려가지 않는다", () => {
    const canvas = setup();
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 80, clientY: 80 });
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 120, clientY: 80 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 60, clientY: 80 });
    expect(offsetX()).toBe(0);
  });

  it("한 손가락은 기존처럼 드래그로 이동", () => {
    const canvas = setup();
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 80, clientY: 80 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 100, clientY: 80 });
    expect(offsetX()).toBeGreaterThan(0);
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    const after = offsetX();
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 80 });
    expect(offsetX()).toBe(after);
  });

  it("사진 밖에서 시작한 터치는 무시한다", () => {
    const canvas = setup();
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 250 }); // 달력 영역
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, clientY: 250 });
    expect(offsetX()).toBe(0);
  });
});

describe("화면 배경 크기 UI", () => {
  it("화면 배경을 고르면 px로 입력하고 재단 여백은 숨긴다", () => {
    render(<Sidebar />);
    expect(screen.getByText("재단 여백 (bleed)")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("크기"), { target: { value: "galaxy-s25" } });
    expect(useDoc.getState().doc.paper.pixels).toEqual({ width: 1080, height: 2340 });
    expect(screen.queryByText("재단 여백 (bleed)")).toBeNull();
    expect(screen.getAllByText("px")).toHaveLength(2);
    expect(screen.getByDisplayValue("1080")).toBeInTheDocument();
  });

  it("인쇄·화면 배경이 그룹으로 나뉜다", () => {
    render(<Sidebar />);
    const groups = [...screen.getByLabelText("크기").querySelectorAll("optgroup")].map((g) => g.label);
    expect(groups).toEqual(["인쇄", "화면 배경"]);
  });
});

describe("내보내기 창 (화면 배경)", () => {
  it("DPI 선택 대신 픽셀 크기를 보여주고 PNG만 기본 선택", async () => {
    const { ExportDialog } = await import("../ExportDialog");
    const { paperForPreset } = await import("@/lib/presets");
    useDoc.setState({ doc: { ...defaultDoc(), paper: paperForPreset("iphone-pro", defaultDoc().paper) } });
    render(<ExportDialog onClose={vi.fn()} />);
    expect(screen.getByText(/1206×2622px/)).toBeInTheDocument();
    expect(screen.queryByText("해상도")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "페이지별 PNG 이미지" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "합본 PDF" })).not.toBeChecked();
  });

  it("인쇄용은 DPI 선택이 있다", async () => {
    const { ExportDialog } = await import("../ExportDialog");
    render(<ExportDialog onClose={vi.fn()} />);
    expect(screen.getByText("해상도")).toBeInTheDocument();
    expect(screen.queryByText(/JPG/)).toBeNull();
  });
});

describe("빈 프레임을 눌러 사진 올리기", () => {
  const rect = { left: 0, top: 0, width: 210, height: 297, right: 210, bottom: 297, x: 0, y: 0, toJSON: () => ({}) };
  const setup = (withImage: boolean, frame?: "page") => {
    const doc = defaultDoc();
    if (frame) doc.frame = frame;
    if (withImage) {
      doc.images = { img: { id: "img", name: "a.jpg", width: 6000, height: 4000 } };
      doc.photos[1] = { ...doc.photos[1], imageId: "img" };
    }
    useDoc.setState({ doc });
    const pick = vi.fn();
    const { container } = render(<PageCanvas pageIndex={1} interactive onPickPhoto={pick} />);
    const canvas = container.querySelector("canvas")!;
    canvas.getBoundingClientRect = () => rect; // 화면 1px = 1mm (A4)
    return { canvas, pick };
  };

  it("사진이 없는 프레임을 누르면 파일 선택을 연다", () => {
    const { canvas, pick } = setup(false);
    fireEvent.click(canvas, { clientX: 105, clientY: 80 });
    expect(pick).toHaveBeenCalledTimes(1);
  });

  it("달력 부분을 누르면 열지 않는다", () => {
    const { canvas, pick } = setup(false);
    fireEvent.click(canvas, { clientX: 105, clientY: 250 });
    expect(pick).not.toHaveBeenCalled();
  });

  it("사진이 이미 있으면 열지 않는다 (드래그와 겹치지 않게)", () => {
    const { canvas, pick } = setup(true);
    fireEvent.click(canvas, { clientX: 105, clientY: 80 });
    expect(pick).not.toHaveBeenCalled();
  });

  it("페이지 전체 프레임이면 어디를 눌러도 연다", () => {
    const { canvas, pick } = setup(false, "page");
    fireEvent.click(canvas, { clientX: 105, clientY: 250 });
    expect(pick).toHaveBeenCalledTimes(1);
  });
});

describe("요일 표기 설정", () => {
  it("한글/영어를 고를 수 있다", () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "일 월 화" }));
    expect(useDoc.getState().doc.weekdayLabel).toBe("ko");
    fireEvent.click(screen.getByRole("button", { name: "SUN MON" }));
    expect(useDoc.getState().doc.weekdayLabel).toBe("en");
  });
});

describe("내보내기 창: 고른 페이지만", () => {
  it("'고른 페이지만'을 누르면 지금 보는 달이 골라지고, 파일 하나면 바로 받는 버튼", async () => {
    const { ExportDialog } = await import("../ExportDialog");
    const { paperForPreset } = await import("@/lib/presets");
    useDoc.setState({ doc: { ...defaultDoc(), paper: paperForPreset("iphone-pro", defaultDoc().paper) }, page: 3 });
    render(<ExportDialog onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "ZIP 다운로드" })).toBeEnabled();

    fireEvent.click(screen.getByRole("radio", { name: "고른 페이지만" }));
    expect(screen.getByRole("button", { name: "3월" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1월" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "PNG 다운로드" })).toBeEnabled();
    expect(screen.getByText(/^1페이지/)).toBeInTheDocument();

    // 한 달 더 고르면 ZIP
    fireEvent.click(screen.getByRole("button", { name: "4월" }));
    expect(screen.getByRole("button", { name: "ZIP 다운로드" })).toBeEnabled();

    // 다 끄면 받을 수 없다
    fireEvent.click(screen.getByRole("button", { name: "3월" }));
    fireEvent.click(screen.getByRole("button", { name: "4월" }));
    expect(screen.getByRole("button", { name: "ZIP 다운로드" })).toBeDisabled();

    // 전체로 돌아가기
    fireEvent.click(screen.getByRole("radio", { name: "전체 페이지" }));
    expect(screen.queryByRole("group", { name: "고른 페이지" })).toBeNull();
    expect(screen.getByText(/^13페이지/)).toBeInTheDocument();
  });

  it("한 달 PDF만 고르면 PDF 다운로드", async () => {
    const { ExportDialog } = await import("../ExportDialog");
    useDoc.setState({ doc: defaultDoc(), page: 1 });
    render(<ExportDialog onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("radio", { name: "고른 페이지만" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "페이지별 PNG 이미지" }));
    // 기본 인쇄용은 합본 PDF가 켜져 있다 → 파일 하나(합본)
    expect(screen.getByRole("button", { name: "PDF 다운로드" })).toBeEnabled();
  });
});
