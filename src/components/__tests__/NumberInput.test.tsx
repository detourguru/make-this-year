// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NumberInput } from "../ui";

afterEach(cleanup);

function Harness({ onCommit }: { onCommit: (v: number) => void }) {
  const [value, setValue] = useState(2027);
  return (
    <NumberInput
      value={value}
      min={1950}
      max={2050}
      onChange={(v) => {
        setValue(v);
        onCommit(v);
      }}
    />
  );
}

const typeSequence = (input: HTMLElement, steps: string[]) => steps.forEach((v) => fireEvent.change(input, { target: { value: v } }));

describe("NumberInput (연도 입력)", () => {
  it("입력하는 중간값(2, 20, 202)을 최소값으로 바꾸지 않는다", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;

    typeSequence(input, ["", "2", "20", "202"]);
    expect(input.value).toBe("202");
    expect(onCommit).not.toHaveBeenCalled();

    typeSequence(input, ["2030"]);
    expect(onCommit).toHaveBeenLastCalledWith(2030);
    expect(input.value).toBe("2030");
  });

  it("범위를 벗어난 값은 포커스가 빠질 때 범위 안으로 맞춘다", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;

    typeSequence(input, ["3000"]);
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenLastCalledWith(2050);
    expect(input.value).toBe("2050");
  });

  it("비운 채로 나가면 이전 값으로 돌아간다", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;

    typeSequence(input, [""]);
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe("2027");
  });
});
