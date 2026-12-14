// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultDoc } from "@/lib/presets";
import { useDoc } from "@/lib/store";
import { PhotoToolbar } from "../PhotoToolbar";

vi.mock("idb-keyval", () => ({ createStore: vi.fn(), get: vi.fn(), set: vi.fn(), del: vi.fn() }));

afterEach(cleanup);
beforeEach(() => useDoc.setState({ doc: defaultDoc(), page: 1 }));

const withPhoto = () => {
  const doc = defaultDoc();
  doc.images = { img: { id: "img", name: "a.jpg", width: 6000, height: 4000 } };
  doc.photos[1] = { ...doc.photos[1], imageId: "img" };
  useDoc.setState({ doc });
};

describe("PhotoToolbar (높이가 바뀌지 않는 툴바)", () => {
  it("사진이 없어도 삭제·크기·DPI 자리가 있고 비활성화된다", () => {
    render(<PhotoToolbar onUpload={vi.fn()} error={null} />);
    expect(screen.getByRole("button", { name: "삭제" })).toBeDisabled();
    expect(screen.getByRole("slider")).toBeDisabled();
    expect(screen.getByText("— DPI")).toBeInTheDocument();
  });

  it("사진이 있으면 같은 컨트롤이 켜지고 DPI가 나온다", () => {
    withPhoto();
    render(<PhotoToolbar onUpload={vi.fn()} error={null} />);
    expect(screen.getByRole("button", { name: "삭제" })).toBeEnabled();
    expect(screen.getByRole("slider")).toBeEnabled();
    expect(screen.getByText(/\d+ DPI · /)).toBeInTheDocument();
  });

  it("도움말은 툴팁으로만 있고, 툴바는 고정 높이다", () => {
    const { container } = render(<PhotoToolbar onUpload={vi.fn()} error={null} />);
    expect(screen.getByRole("tooltip")).toHaveTextContent("드래그");
    expect(screen.getByLabelText("사진 편집 도움말")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("h-14");
  });

  it("오류는 툴바 밖에 떠서 높이에 영향을 주지 않는다", () => {
    render(<PhotoToolbar onUpload={vi.fn()} error="이미지 파일만 올릴 수 있어요." />);
    expect(screen.getByRole("alert")).toHaveClass("absolute");
  });

  it("이 페이지만 '페이지 전체' 프레임으로 바꿀 수 있다", () => {
    render(<PhotoToolbar onUpload={vi.fn()} error={null} />);
    fireEvent.click(screen.getByRole("button", { name: "페이지 전체" }));
    expect(useDoc.getState().doc.photos[1].frame).toBe("page");
    expect(useDoc.getState().doc.photos[2].frame).toBeNull();
  });

  it("'페이지 전체' 아이콘은 사각형 아이콘과 다르다", () => {
    render(<PhotoToolbar onUpload={vi.fn()} error={null} />);
    const page = screen.getByRole("button", { name: "페이지 전체" }).querySelector("svg")!;
    const rect = screen.getByRole("button", { name: "사각형" }).querySelector("svg")!;
    expect(page).toHaveAttribute("data-frame", "page");
    expect(page.innerHTML).not.toBe(rect.innerHTML);
  });
});
