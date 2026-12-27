import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readStyle = (filename: string) => readFileSync(resolve(process.cwd(), "client/src/pages", filename), "utf8");

describe("performance-first motion system", () => {
  it("uses reduced-motion fallbacks and only composites transform and opacity for shared entrance motion", () => {
    const motion = readStyle("Motion.css");
    const carousel = readStyle("CarouselMotion.css");

    expect(motion).toContain("@media(prefers-reduced-motion:reduce)");
    expect(carousel).toContain("@media(prefers-reduced-motion:reduce)");
    expect(motion).toContain("transform:translate3d");
    expect(motion).toContain("opacity:0");
    expect(carousel).toContain("transform:translate3d");
    const transitionDeclarations = [...`${motion};${carousel}`.matchAll(/\btransition(?:-property)?:([^;}]+)/g)].map((match) => match[1]).join(";");
    expect(transitionDeclarations).not.toMatch(/\b(width|height|top|left|margin|padding)\b/);
  });

  it("keeps autoplay-free carousel transitions and preserves immediate button press feedback", () => {
    const carousel = readStyle("CarouselMotion.css");
    const platform = readFileSync(resolve(process.cwd(), "client/src/pages/Platform.tsx"), "utf8");

    expect(platform).not.toContain("setInterval(");
    expect(carousel).toContain(".intro-controls button:active");
    expect(carousel).toContain("transform:scale(.95)");
  });
});
