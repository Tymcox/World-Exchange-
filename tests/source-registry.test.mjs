import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../data/sources.json", import.meta.url), "utf8"));

test("source registry count and identifiers are internally consistent", () => {
  assert.equal(manifest.schema_version, "1.0.0");
  assert.equal(manifest.total_sources, manifest.sources.length);
  assert.equal(manifest.sources.length, 335);
  const ids = manifest.sources.map((source) => source.id);
  assert.ok(ids.every((id) => typeof id === "string" && id.length > 0));
  assert.equal(new Set(ids).size, ids.length, "source IDs must be unique");
});

test("every research candidate remains non-authorized by default", () => {
  for (const source of manifest.sources) {
    assert.equal(source.access_status, "research", source.id);
    assert.equal(source.listing_import, "not_authorized", source.id);
    assert.equal(source.direct_bidding, "not_authorized", source.id);
    assert.equal(source.commission_status, "not_agreed", source.id);
  }
});

test("registry policy requires official access, source links and written approvals", () => {
  assert.equal(manifest.default_user_access, "free");
  assert.equal(manifest.integration_policy.only_official_or_licensed_access, true);
  assert.equal(manifest.integration_policy.external_listings_require_original_source_link, true);
  assert.equal(manifest.integration_policy.direct_bidding_requires_written_authorization, true);
  assert.equal(manifest.integration_policy.commission_requires_signed_agreement, true);
  assert.equal(manifest.integration_policy.financial_execution_requires_regulatory_review, true);
});

test("source records have required identity fields and safe URL schemes", () => {
  for (const source of manifest.sources) {
    assert.ok(source.name && source.name.trim(), source.id + " has no name");
    assert.ok(source.region && source.region.trim(), source.id + " has no region");
    assert.ok(source.source_type && source.source_type.trim(), source.id + " has no source type");
    assert.ok(source.public_url === null || /^https:\/\//i.test(source.public_url), source.id + " has a non-HTTPS URL");
  }
});
