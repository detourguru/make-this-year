// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomHolidayForm, CustomHolidayList, maxDayOf } from "../CustomHolidays";

afterEach(cleanup);

const dayOptions = () => within(screen.getByLabelText("일")).getAllByRole("option").length;

describe("maxDayOf", () => {
  it("양력은 그 달 길이(2월은 29일까지), 음력은 30일까지", () => {
    expect(maxDayOf("solar", 2)).toBe(29);
    expect(maxDayOf("solar", 4)).toBe(30);
    expect(maxDayOf("lunar", 2)).toBe(30);
  });
});

describe("CustomHolidayForm", () => {
  it("음력 라디오를 고르면 2월도 30일까지 고를 수 있다", () => {
    render(<CustomHolidayForm onAdd={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("월"), { target: { value: "2" } });
    expect(dayOptions()).toBe(29);
    fireEvent.click(screen.getByLabelText("음력"));
    expect(dayOptions()).toBe(30);
  });

  it("색 모드가 '없음'이면 컬러피커가 꺼지고 색을 저장하지 않는다", () => {
    const onAdd = vi.fn();
    render(<CustomHolidayForm onAdd={onAdd} />);
    expect(screen.getByLabelText("기념일 색")).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/이름/), { target: { value: "결혼기념일" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    expect(onAdd).toHaveBeenCalledWith({ month: 1, day: 1, name: "결혼기념일", isOff: false, calendar: "solar", colorMode: "none" });
  });

  it("음력 + 배경색으로 추가한다", () => {
    const onAdd = vi.fn();
    render(<CustomHolidayForm onAdd={onAdd} />);
    fireEvent.click(screen.getByLabelText("음력"));
    fireEvent.change(screen.getByLabelText("월"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("일"), { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText("배경색"));
    const picker = screen.getByLabelText("기념일 색");
    expect(picker).toBeEnabled();
    fireEvent.input(picker, { target: { value: "#aabbcc" } });
    fireEvent.change(screen.getByPlaceholderText(/이름/), { target: { value: " 할머니 생신 " } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    expect(onAdd).toHaveBeenCalledWith({
      month: 8,
      day: 15,
      name: "할머니 생신",
      isOff: false,
      calendar: "lunar",
      colorMode: "background",
      color: "#aabbcc",
    });
  });

  it("이름이 없으면 추가 버튼이 꺼져 있다", () => {
    render(<CustomHolidayForm onAdd={vi.fn()} />);
    expect(screen.getByRole("button", { name: "추가" })).toBeDisabled();
  });
});

describe("CustomHolidayList", () => {
  it("음력 표시와 색 견본을 보여 주고 삭제할 수 있다", () => {
    const onRemove = vi.fn();
    render(
      <CustomHolidayList
        items={[
          { id: "a", month: 8, day: 15, name: "생신", isOff: false, calendar: "lunar", colorMode: "background", color: "#aabbcc" },
          { id: "b", month: 3, day: 1, name: "기념", isOff: true, colorMode: "text", color: "#112233" },
        ]}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText("음")).toBeInTheDocument();
    expect(screen.getByTestId("swatch-a").style.background).toBe("rgb(170, 187, 204)");
    expect(screen.getByTestId("swatch-b").style.color).toBe("rgb(17, 34, 51)");
    fireEvent.click(screen.getByLabelText("생신 삭제"));
    expect(onRemove).toHaveBeenCalledWith("a");
  });
});
