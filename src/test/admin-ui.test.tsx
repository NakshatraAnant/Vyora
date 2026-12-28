// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ListInput } from "@/components/admin/ui";

function Harness() {
  const [v, setV] = useState(["Oak"]);
  return <ListInput label="Palette" value={v} onChange={setV} />;
}

describe("ListInput", () => {
  it("keeps the same input element while typing (no remount, so focus is kept)", () => {
    render(<Harness />);
    const before = screen.getByLabelText("Palette 1");
    before.focus();
    fireEvent.change(before, { target: { value: "Oak veneer" } });
    const after = screen.getByLabelText("Palette 1");
    expect(after).toBe(before);
    expect(document.activeElement).toBe(after);
    expect((after as HTMLInputElement).value).toBe("Oak veneer");
  });
});
