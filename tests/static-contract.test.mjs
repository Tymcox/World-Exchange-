import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("project JavaScript files parse without syntax errors", async () => {
  const files = [
    "../app.js",
    "../i18n.js",
    "../workers/sources-api.js",
    "../workers/auction-core.js",
  ];
  for (const file of files) {
    const result = spawnSync(process.execPath, ["--check", new URL(file, import.meta.url).pathname], {
      encoding: "utf8",
    });
    assert.equal(result.status, 0, `${file}: ${result.stderr || result.stdout}`);
  }
});

test("prototype listings are explicitly identified as demonstrations", async () => {
  const [html, app] = await Promise.all([read("../index.html"), read("../app.js")]);
  assert.match(html, /demonstrační ukázky|demonstration/i);
  assert.match(app, /Ukázková nabídka/);
  assert.match(app, /UKÁZKOVÝ OBSAH/);
  assert.match(app, /EXTERNÍ ZDROJ/);
});

test("external source directory is read-only and bounded", async () => {
  const source = await read("../workers/sources-api.js");
  assert.match(source, /request\.method !== "GET"/);
  assert.match(source, /"OPTIONS"/);
  assert.match(source, /MAX_LIMIT = 100/);
  assert.match(source, /MAX_QUERY_LENGTH = 120/);
  assert.match(source, /SELECT COUNT\(\*\)/);
  assert.doesNotMatch(source, /\b(?:INSERT INTO|UPDATE\s+sources|DELETE FROM)\b/i);
});

test("auction core rejects unverified users and third-party lots", async () => {
  const auction = await read("../workers/auction-core.js");
  assert.match(auction, /user\.status !== "active"/);
  assert.match(auction, /listing\.source_kind !== "woe"/);
  assert.match(auction, /listing\.sale_type !== "auction"/);
  assert.match(auction, /idempotencyKey/);
  assert.match(auction, /env\.DB\.batch\(\[update, insert, audit\]\)/);
});

test("language selector exposes the three planned locales", async () => {
  const html = await read("../index.html");
  const i18n = await read("../i18n.js");
  for (const locale of ["cs", "en", "de"]) {
    assert.match(html, new RegExp(`value=["']${locale}["']`));
  }
  assert.match(i18n, /en:\s*\{/);
  assert.match(i18n, /de:\s*\{/);
});
