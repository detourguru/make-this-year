// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultDoc } from "@/lib/presets";
import { useDoc } from "@/lib/store";
import { Sidebar } from "../Sidebar";
import { Field, HelpTip, Toggle } from "../ui";

vi.mock("idb-keyval", () => ({ createStore: vi.fn(), get: vi.fn(), set: vi.fn(), del: vi.fn() }));

afterEach(cleanup);

const rect = (left: number, top = 100) =>
  vi.fn(() => ({ left, top, right: left + 16, bottom: top + 16, width: 16, height: 16, x: left, y: top, toJSON: () => ({}) }));

describe("HelpTip", () => {
  it("평소엔 숨어 있고, 마우스를 올리면 아이콘 아래에 뜬다", () => {
    render(<HelpTip label="테스트 도움말">설명 글</HelpTip>);
    const button = screen.getByRole("button", { name: "테스트 도움말" });
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveTextContent("설명 글");
    expect(button).toHaveAttribute("aria-describedby", tip.id);
    expect(tip).toHaveClass("hidden");

    button.getBoundingClientRect = rect(100, 200);
    fireEvent.mouseEnter(button.parentElement!);
    expect(tip).not.toHaveClass("hidden");
    expect(tip.style.top).toBe("224px");

    fireEvent.mouseLeave(button.parentElement!);
    expect(tip).toHaveClass("hidden");
  });

  it("키보드 포커스로도 열린다", () => {
    render(<HelpTip>설명</HelpTip>);
    const button = screen.getByRole("button", { name: "도움말" });
    button.getBoundingClientRect = rect(100);
    fireEvent.focus(button);
    expect(screen.getByRole("tooltip")).not.toHaveClass("hidden");
    fireEvent.blur(button);
    expect(screen.getByRole("tooltip")).toHaveClass("hidden");
  });

  it("화면 오른쪽·왼쪽 끝에서 잘리지 않게 안으로 당긴다", () => {
    window.innerWidth = 400;
    render(<HelpTip>설명</HelpTip>);
    const button = screen.getByRole("button", { name: "도움말" });
    const tip = screen.getByRole("tooltip");

    button.getBoundingClientRect = rect(390);
    fireEvent.focus(button);
    expect(parseFloat(tip.style.left) + parseFloat(tip.style.width)).toBeLessThanOrEqual(400 - 8);

    button.getBoundingClientRect = rect(0);
    fireEvent.focus(button);
    expect(parseFloat(tip.style.left)).toBeGreaterThanOrEqual(8);
  });

  it("위쪽으로 띄울 수도 있다", () => {
    render(<HelpTip side="top">설명</HelpTip>);
    const button = screen.getByRole("button", { name: "도움말" });
    button.getBoundingClientRect = rect(100, 300);
    fireEvent.focus(button);
    expect(screen.getByRole("tooltip").style.transform).toBe("translateY(-100%)");
    expect(screen.getByRole("tooltip").style.top).toBe("292px");
  });
});

describe("Field / Toggle 도움말", () => {
  it("Field의 hint는 회색 글씨가 아니라 툴팁으로 들어간다", () => {
    render(
      <Field label="제목" hint="비워 두면 연도만 크게 들어가요.">
        <input />
      </Field>,
    );
    expect(screen.getByText("비워 두면 연도만 크게 들어가요.")).toHaveAttribute("role", "tooltip");
    expect(screen.getByRole("button", { name: "제목 도움말" })).toBeInTheDocument();
  });

  it("Toggle도 도움말을 붙일 수 있고, 라벨을 눌러도 켜고 끈다", () => {
    const onChange = vi.fn();
    render(<Toggle label="공휴일 이름 표시" checked={false} onChange={onChange} help="출처 설명" />);
    expect(screen.getByRole("tooltip")).toHaveTextContent("출처 설명");
    fireEvent.click(screen.getByText("공휴일 이름 표시"));
    expect(onChange).toHaveBeenCalledWith(true);
    // 도움말 아이콘을 눌러도 토글되지 않는다
    onChange.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "공휴일 이름 표시 도움말" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("사이드바에 회색 도움말 글씨가 남아 있지 않다", () => {
  beforeEach(() => useDoc.setState({ doc: defaultDoc(), page: 1 }));

  it("도움말 문구는 모두 툴팁 안에 있다", () => {
    render(<Sidebar />);
    for (const text of [
      "비워 두면 연도만 크게 들어가요.",
      "페이지마다 따로 바꿀 수도 있어요.",
      /인쇄소에서 요구할 때만/,
      /테마를 고르면 폰트와 색상이/,
      /공휴일 출처/,
      /음력으로 넣으면/,
    ]) {
      const el = screen.getByText(text);
      expect(el.closest('[role="tooltip"]'), String(text)).not.toBeNull();
    }
  });

  it("테마 설명은 카드에 글씨로 붙지 않는다", () => {
    render(<Sidebar />);
    const card = screen.getByRole("button", { name: /빈티지 저널/ });
    expect(card).not.toHaveTextContent("손그림 잉크 격자");
    expect(card).toHaveAttribute("title", expect.stringContaining("손그림"));
  });
});

describe("사이드바 섹션 순서", () => {
  beforeEach(() => useDoc.setState({ doc: defaultDoc(), page: 1 }));

  it("표지 섹션이 기본 바로 아래에 있다", () => {
    render(<Sidebar />);
    const titles = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titles.slice(0, 2)).toEqual(["기본", "표지"]);
    expect(titles).toEqual(["기본", "표지", "달력", "디자인", "기념일 · 커스텀 공휴일"]);
  });
});

describe("날짜 칸도 투명하게 토글", () => {
  it("'페이지 전체' 프레임을 쓸 때만 보인다", () => {
    useDoc.setState({ doc: { ...defaultDoc(), frame: "rect" }, page: 1 });
    render(<Sidebar />);
    expect(screen.queryByRole("switch", { name: "날짜 칸도 투명하게" })).toBeNull();
    cleanup();

    useDoc.setState({ doc: { ...defaultDoc(), frame: "page" }, page: 1 });
    render(<Sidebar />);
    const sw = screen.getByRole("switch", { name: "날짜 칸도 투명하게" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(useDoc.getState().doc.transparentCells).toBe(true);
  });
});

describe("사이드바에서 없앤 기능", () => {
  beforeEach(() => useDoc.setState({ doc: { ...defaultDoc(), theme: "vintage" }, page: 1 }));

  it("레이아웃 선택이 없다", () => {
    render(<Sidebar />);
    expect(screen.queryByText("레이아웃")).toBeNull();
    expect(screen.queryByText("좌우 분할")).toBeNull();
    expect(screen.queryByText("전면 사진")).toBeNull();
  });

  it("손그림 테마에서도 NOTES 라벨 토글이 없다", () => {
    render(<Sidebar />);
    expect(screen.queryByText(/NOTES/)).toBeNull();
  });
});
