import { readFileSync } from "node:fs";
import type { Router } from "express";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { apiRouters } from "../app.ts";

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

type RouteLayer = {
  route?: { path: string; methods: Record<string, boolean> };
};

// "GET /media/{id}" for every route of every mounted router.
function routesInCode(): string[] {
  const found: string[] = [];
  for (const [prefix, router] of Object.entries(apiRouters)) {
    const layers = (router as Router & { stack: RouteLayer[] }).stack;
    for (const { route } of layers) {
      if (route === undefined) continue;
      const path = (prefix + route.path)
        .replace(/\/$/, "")
        .replace(/:(\w+)/g, "{$1}");
      for (const method of Object.keys(route.methods)) {
        found.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return found.sort();
}

function routesInDescription(): string[] {
  const text = readFileSync(
    new URL("../../docs/openapi.yaml", import.meta.url),
    "utf8",
  );
  const doc = parse(text) as { paths: Record<string, Record<string, unknown>> };
  const found: string[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of Object.keys(item)) {
      if (HTTP_METHODS.includes(method)) {
        found.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return found.sort();
}

describe("docs/openapi.yaml", () => {
  const code = routesInCode();
  const description = routesInDescription();

  it("describes every route of the API", () => {
    const missing = code.filter((route) => !description.includes(route));
    expect(missing, `Routes missing in docs/openapi.yaml`).toEqual([]);
  });

  it("describes only routes that exist in the API", () => {
    const extra = description.filter((route) => !code.includes(route));
    expect(extra, `Routes in docs/openapi.yaml but not in code`).toEqual([]);
  });

  it("finds routes in the code", () => {
    expect(code).toHaveLength(9);
  });
});
