import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "postcss";
import { it, expect } from "vitest";

const read = (path: string): string => readFileSync(path, "utf8");

it("uses one theme, control layer and spacing scale across the app", () => {
  const failures: string[] = [];
  const tokens = read("src/ui/tokens.css");
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".css") || file === "ui/tokens.css") continue;
    const sheet = parse(read(join("src", file)));
    sheet.walkDecls(({ prop, value, source }) => {
      const flag = (problem: string): void => {
        failures.push(`${file}:${source?.start?.line} ${problem} in ${prop}: ${value}`);
      };
      if (
        /#[0-9a-f]{3,8}\b|\b(?:white|black|red|blue|green|(?:rgb|hsl|oklch)a?\()/i.test(
          value.replace(/var\([^)]+\)/g, ""),
        )
      )
        flag("literal color");
      if (prop.endsWith("radius") && /[\d.](?:px|%|rem|em)/.test(value)) flag("literal radius");
      if (/^(?:(?:column-|row-)?gap|margin|padding)(?:-|$)/.test(prop) && /\dpx/.test(value))
        flag("literal space");
      if (
        /^font(?:-size|-weight)?$/.test(prop) &&
        !/clamp\(|min\(|pt\b/.test(value) &&
        /\d(?:px|rem|em)|\b[1-9]00\b/.test(value)
      )
        flag("literal type");
      for (const [, key] of value.matchAll(
        /var\((--(?:color|font|text|radius|space|weight|motion|control)-[\w-]+)/g,
      )) {
        if (!tokens.includes(`${key}:`)) flag("unknown token");
      }
    });
  }
  expect(failures).toEqual([]);
});

it("keeps every page on the shared entry point without inline styles", () => {
  for (const name of ["style", "lab", "guide", "visual-review"]) {
    expect(read(`src/${name}.css`)).toContain('@import "./ui/system.css"');
    const html = read((name === "style" ? "index" : name) + ".html");
    expect(html).not.toMatch(/<style\b|\sstyle\s*=/i);
  }
});
