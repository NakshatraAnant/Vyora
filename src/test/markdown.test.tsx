// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown, parseMarkdown } from "@/components/site/Markdown";
import { schemaFor } from "@/content/fields";
import { BLOCKS, BLOCK_KEYS } from "@/content/blocks";
import { decodeError, encodeClientError } from "@/lib/client-errors";
import { imageSrc } from "@/lib/media";
import { ALL_PERMISSIONS, DEFAULT_ROLES } from "@/lib/permissions";

describe("safe Markdown renderer", () => {
  it("renders the supported subset", () => {
    const { container } = render(
      <Markdown
        source={
          "## Heading\n\nSome **bold** and *em* with [a link](https://example.com).\n\n- one\n- two\n\n> quoted"
        }
      />,
    );
    expect(container.querySelector("h2")?.textContent).toBe("Heading");
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("a")?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(container.querySelectorAll("li").length).toBe(2);
    expect(container.querySelector("blockquote")).not.toBeNull();
  });

  it("never renders raw HTML or script URLs", () => {
    const { container } = render(
      <Markdown
        source={
          '<img src=x onerror="alert(1)"> <script>alert(1)</script>\n\n[click](javascript:alert(1))'
        }
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("<script>");
  });

  it("parses paragraphs from blank-line separated text (seeded article format)", () => {
    expect(parseMarkdown("One.\n\nTwo.").map((b) => b.kind)).toEqual(["p", "p"]);
  });
});

describe("content block registry", () => {
  it("every block's defaults satisfy its own schema", () => {
    for (const k of BLOCK_KEYS)
      expect(() => schemaFor(BLOCKS[k].spec.fields).parse(BLOCKS[k].defaults), k).not.toThrow();
  });
});

describe("shared helpers", () => {
  it("image refs resolve to bundled assets or the media route", () => {
    expect(imageSrc("media:00000000-0000-0000-0000-000000000000")).toBe(
      "/media/00000000-0000-0000-0000-000000000000",
    );
    expect(imageSrc("living")).toBeTruthy();
    expect(imageSrc("not-a-key")).toBe(imageSrc("living"));
  });

  it("client error encoding round-trips and hides unknown errors", () => {
    const e = new Error(encodeClientError({ code: "FORBIDDEN", message: "No." }));
    expect(decodeError(e)).toMatchObject({ code: "FORBIDDEN", message: "No." });
    expect(decodeError(new Error("SELECT * FROM users failed")).message).not.toContain("SELECT");
  });

  it("least privilege: only the top roles can manage users; the read-only role sees no leads", () => {
    const by = Object.fromEntries(DEFAULT_ROLES.map((r) => [r.key, r.permissions]));
    expect(by["super_admin"]).toEqual(ALL_PERMISSIONS);
    expect(by["admin"]).not.toContain("roles.manage");
    expect(by["viewer"]!.some((p) => p.startsWith("leads."))).toBe(false);
    expect(by["sales_executive"]).not.toContain("leads.read_all");
    expect(by["content_manager"]!.some((p) => p.startsWith("leads."))).toBe(false);
  });
});
