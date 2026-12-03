import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("apps/shared/skeleton-key.css", "utf8");
const pages = {
  medicaid: readFileSync("apps/medicaid-work/public/index.html", "utf8"),
  snap: readFileSync("apps/snap-abawd/public/index.html", "utf8"),
};

describe("shared design system", () => {
  it("defines the approved tokens", () => {
    for (const v of ["#191F28", "#4E5968", "#E5E8EB", "#F2F4F6", "#3182F6", "#E8F3FF", "#0B8A5A", "#E6F6EF"]) {
      expect(css).toContain(v);
    }
    expect(css).toContain("--r: 18px");
    expect(css).toContain("max-width: 420px");
  });

  it("has no gradients and no side-stripe borders", () => {
    expect(css).not.toMatch(/gradient/i);
    expect(css).not.toMatch(/border-(left|right)\s*:/i);
  });

  for (const [name, html] of Object.entries(pages)) {
    it(`${name} page uses the shared CSS, no inline styles, no emoji`, () => {
      expect(html).toContain('href="/assets/skeleton-key.css"');
      expect(html).not.toContain("<style");
      expect(html).not.toMatch(/\sstyle=/);
      expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(html).toContain("Skeleton Key");
      expect(html).toContain("Sample demo · not an official decision");
      expect(html).toContain("Try a sample letter");
    });
  }
});
