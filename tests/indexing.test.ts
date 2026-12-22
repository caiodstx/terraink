import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const nginx = readFileSync("nginx.conf", "utf8");

test("nginx serves the app for every route in App.tsx, and only for those", () => {
  const routes = [...readFileSync("src/App.tsx", "utf8").matchAll(/<Route path="\/([^"]+)"/g)].map((m) => m[1]);
  const served = nginx.match(/location ~ "\^\/\((crear[^)]*)\)/)?.[1].split("|");
  expect(served?.sort()).toEqual(routes.sort());
});

test("the canonical that nginx removes is the one in the page", () => {
  const canonical = readFileSync("index.html", "utf8").match(/<link rel="canonical"[^>]*>/)?.[0];
  expect(nginx).toContain(`sub_filter '${canonical}'`);
});

test("the sitemap leaves out the editor, whose canonical is the landing", () => {
  expect(readFileSync("public/sitemap.xml", "utf8")).not.toContain("/crear");
});
