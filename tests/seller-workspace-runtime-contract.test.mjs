import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const worker = await readFile(new URL("../workers/world-exchange-api.js", import.meta.url), "utf8");
const proxy = await readFile(new URL("../functions/api/listings/[[path]].js", import.meta.url), "utf8");
const listings = await readFile(new URL("../workers/listings-api.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("seller workspace is hidden until an active account is confirmed", () => {
  assert.match(html, /id="seller-workspace" hidden/);
  assert.match(app, /currentAuthUser\?\.status === "active"/);
  assert.match(app, /sellerWorkspace\.hidden = !activeSeller/);
  assert.match(app, /sellerLoginHint\.hidden = activeSeller/);
});

test("seller UI creates drafts and refreshes the private seller list", () => {
  assert.match(app, /fetch\(editingDraftId \?/);
  assert.match(app, /method:editingDraftId \? "PUT" : "POST"/);
  assert.match(app, /method:"DELETE"/);
  assert.match(app, /fetch\("\/api\/listings\/mine"/);
  assert.match(app, /sellerForm\.addEventListener\("submit"/);
  assert.match(html, /id="seller-listing-form"/);
  assert.match(html, /id="seller-drafts-grid"/);
  assert.match(worker, /path === "\/api\/listings\/drafts"/);
  assert.match(worker, /path === "\/api\/listings\/mine"/);
  assert.ok(worker.includes("u.email_verified_at"));
  assert.ok(listings.includes("email_verified_at IS NOT NULL"));
  assert.match(proxy, /ALLOWED_LISTING_ROUTES/);
  assert.ok(proxy.includes("/api/listings/drafts"));
  assert.ok(proxy.includes("/api/listings/mine"));
});

test("seller edit state is cleared when the signed-in account changes", () => {
  assert.match(app, /previousSellerId && previousSellerId !== currentAuthUser\?\.id/);
  assert.match(app, /sellerCancelEdit\.hidden = true/);
});


test("cross-tab revalidation hides the previous seller drafts before checking the shared session", () => {
  const start = app.indexOf("function prepareForSessionRevalidation()");
  const end = app.indexOf("async function refreshAuthState()", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const revalidation = app.slice(start, end);
  assert.match(revalidation, /authStateRequestId\+\+/);
  assert.match(revalidation, /sellerDraftRequestId\+\+/);
  assert.match(revalidation, /sellerDraftsGrid\.replaceChildren\(\)/);
  assert.match(revalidation, /sellerWorkspace\.hidden = true/);
  assert.match(revalidation, /refreshAuthState\(\)/);
  assert.ok(revalidation.indexOf("sellerWorkspace.hidden = true") < revalidation.indexOf("refreshAuthState()"));
  assert.match(app, /if \(requestId !== authStateRequestId\) return;/);
  assert.match(app, /window\.addEventListener\("focus", prepareForSessionRevalidation\)/);
});

test("seller-provided text is rendered as text and not injected as HTML", () => {
  assert.match(app, /title\.textContent = draft\.title/);
  assert.match(app, /description\.textContent = draft\.description/);
  assert.doesNotMatch(app, /sellerDraftsGrid\.innerHTML/);
});

test("draft reads are scoped to the current seller and status", () => {
  assert.match(listings, /WHERE seller_id = \? AND status = 'draft'/);
  assert.match(listings, /LIMIT 50/);
});

test("seller workspace has responsive layout rules", () => {
  assert.match(styles, /\.seller-form-grid/);
  assert.match(styles, /@media\(max-width:560px\)\{\.seller-workspace/);
});
