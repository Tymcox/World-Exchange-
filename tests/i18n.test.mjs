import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("German locale covers the source directory interface", async () => {
  const source = await readFile(new URL("../i18n.js", import.meta.url), "utf8");
  const start = source.indexOf("de: {");
  const end = source.indexOf("\n    }\n  };", start);
  assert.notEqual(start, -1, "German dictionary must exist");
  assert.notEqual(end, -1, "German dictionary must be closed");
  const german = source.slice(start, end);
  const requiredKeys = [
    "Katalog zdrojů ",
    "z celého světa.",
    "Prohlížejte ověřitelný seznam aukčních domů, tržišť a burz. Záznam v katalogu neznamená aktivní propojení ani oprávnění obchodovat.",
    "Hledat zdroj",
    "Všechny oblasti",
    "Všechny typy",
    "Aukční domy",
    "Tržiště",
    "Aukční tržiště",
    "Aukce vozidel",
    "Akciové burzy",
    "Derivátové burzy",
    "Krypto burzy",
    "Hledat zdroje",
    "Načítám katalog…",
    "Předchozí",
    "Další",
    "Katalog je zdarma. Import nabídek, přímé přihazování a provize se aktivují pouze na základě příslušných oprávnění a smluv. Burzovní záznamy jsou pouze informační, nejde o obchodní příkaz.",
    "Žádné zdroje neodpovídají zadaným filtrům.",
    "Oficiální URL čeká na ověření",
    "Připojeno",
    "Prověřuje se",
    "Import nabídek",
    "Přímé přihazování",
    "Provize",
    "Původní web ↗",
    "Aukční dům",
    "Akciová burza",
    "Derivátová burza",
    "Krypto burza",
    "Katalog není dostupný",
    "zdrojů v katalogu",
    "Strana ",
  ];
  for (const key of requiredKeys) {
    assert.ok(german.includes(JSON.stringify(key) + ":"), "Missing German translation for: " + key);
  }
});

test("catalog filters include every registered region and source type", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const expectedRegions = [
    "Australia/New Zealand", "Bangladesh", "Cambodia", "China", "East Asia",
    "Hong Kong", "India", "Indonesia", "Japan", "Malaysia", "Nepal", "Pakistan",
    "Philippines", "Singapore", "South Korea", "Southeast Asia", "Sri Lanka",
    "Taiwan", "Thailand", "Vietnam", "global",
  ];
  const expectedTypes = [
    "auction_house", "marketplace", "marketplace_auction", "government_auction",
    "government_procurement", "real_estate_marketplace", "vehicle_auction",
    "vehicle_marketplace", "stock_exchange", "derivatives_exchange", "crypto_exchange",
  ];
  for (const region of expectedRegions) {
    assert.ok(html.includes(`<option value="${region}">`), "Missing region filter: " + region);
  }
  for (const type of expectedTypes) {
    assert.ok(html.includes(`value="${type}"`), "Missing source type filter: " + type);
  }
});
