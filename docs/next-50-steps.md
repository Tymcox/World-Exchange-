# WORLD OF EXCHANGE — další 50 kroků

Datum plánu: 2026-12-14

Tento plán navazuje na dokument `docs/next-20-steps.md`. Neznamená, že předchozích 20 kroků je hotových. Prioritou je nejprve srovnat dokumentaci a ověřit skutečný stav, potom dokončit bezpečný bezplatný katalog a teprve následně rozšiřovat funkce.

## Zásady
- Veřejné prohlížení nabídek zůstává zdarma.
- Žádné dobíjení TinyFish, placené scraping služby, proxy ani placené API.
- Neaktivovat placené Cloudflare produkty ani jiné služby bez výslovného souhlasu vlastníka.
- Respektovat podmínky každého zdroje. Bez povolení pouze odkazovat na původní nabídku.
- LIVE BIDDING, vlastní aukce s platbami a provize zůstávají vypnuté, dokud nejsou splněné právní, smluvní a technické podmínky.
- Každý krok se označí jako TODO / IN PROGRESS / VERIFIED / BLOCKED. VERIFIED vyžaduje důkaz a read-back.

## Fáze A — srovnání a stabilizace (1–10)
1. Porovnat skutečný obsah `data/sources.json`, D1 a veřejného API; odstranit rozpory v počtech.
2. Sjednotit roadmapy a opravit zastaralé zápisy, které tvrdí 285 i 335 zdrojů bez vysvětlení časového pořadí.
3. Udělat inventuru všech GitHub souborů, Workerů, Pages projektů a D1 migrací pouze pro WORLD OF EXCHANGE.
4. Ověřit aktuální produkční a preview URL a jasně je označit.
5. Zapsat jeden kanonický stavový dokument s datem, commitem, prostředím a důkazy.
6. Zkontrolovat, že žádný krok nezasahuje do Zakázkomatu.
7. Zkontrolovat veřejné stránky na rozbité odkazy, chyby konzole a chybějící soubory pomocí dostupných bezplatných nástrojů.
8. Přidat základní automatické kontroly JSON, odkazů a schématu do GitHub Actions.
9. Přidat kontrolu, která zabrání nechtěnému commitu tajných klíčů a tokenů.
10. Připravit jednoduchý rollback postup pro Pages a Worker a otestovat jej v testovacím prostředí.

## Fáze B — katalog 335 zdrojů a ověřování (11–20)
11. Zkontrolovat všech 335 záznamů proti oficiální domovské stránce.
12. Ověřit oficiální název provozovatele a zemi u každého zdroje.
13. Doplnit stabilní ISO kód země a region.
14. Doplnit jazyk webu a měnu pouze z ověřených údajů.
15. Najít oficiální obchodní podmínky a zásady ochrany údajů.
16. Najít oficiální API, open-data nebo partnerskou dokumentaci, pokud existuje.
17. Zaznamenat, zda automatizovaný import výslovně povolují, vyžadují souhlas, zakazují, nebo to není jasné.
18. Zaznamenat samostatně pravidla pro přímé přihazování a affiliate provize.
19. Každý záznam opatřit datem kontroly, URL důkazu a jménem/typem důkazu, nikoliv domněnkou.
20. Rozdělit zdroje na VERIFIED PUBLIC FEED, PARTNER PERMISSION REQUIRED, MANUAL LINK ONLY a UNKNOWN.

## Fáze C — právně bezpečný katalog nabídek (21–30)
21. Navrhnout jednotný datový model externí nabídky s původní URL, zdrojem, měnou, zemí a časem kontroly.
22. Přidat pole pro typ zdroje a kategorii nabídky.
23. Přidat pole pro oprávnění k importu a datum expirace oprávnění.
24. Umožnit ruční vložení odkazu na nabídku bez kopírování chráněného textu nebo fotografií.
25. Zobrazovat jasné označení „externí nabídka“ a jméno původního portálu.
26. Přidat tlačítko „Přejít na původní nabídku“ s bezpečným ověřením URL.
27. Přidat upozornění, že podmínky, cena a dostupnost se ověřují u původního prodejce.
28. Přidat deduplikaci podle zdroje a canonical URL.
29. Přidat stav nabídky: aktivní, expirovaná, nedostupná, čeká na kontrolu.
30. Umožnit uživateli nahlásit nefunkční nebo podezřelý odkaz.

## Fáze D — použitelnost a vícejazyčnost (31–38)
31. Dokončit mobilní responzivní rozhraní.
32. Dokončit češtinu, angličtinu a němčinu pro všechny statické obrazovky.
33. Přeložit dynamické štítky, chybová hlášení a filtry.
34. Přidat filtrování podle země, regionu, kategorie a typu tržiště.
35. Přidat vyhledávání podle názvu, klíčových slov a zdroje.
36. Přidat řazení podle data aktualizace a názvu.
37. Přidat stránku detailu každého zdroje s jeho pravidly a způsobem přístupu.
38. Přidat přístupnost: popisky formulářů, kontrast, ovládání klávesnicí a srozumitelné chybové stavy.

## Fáze E — uživatelské účty a důvěra (39–44)
39. Ověřit registraci, přihlášení, odhlášení a obnovu relace.
40. Přidat ověření e-mailu, pokud lze bezpečně použít bezplatnou a spolehlivou cestu; jinak tuto funkci odložit.
41. Přidat profil s minimem osobních údajů.
42. Přidat uložené zdroje a oblíbené nabídky.
43. Přidat uložená vyhledávání pouze po vyřešení souhlasů a bezpečného ukládání.
44. Přidat jednoduché oznámení o změně stavu uložené nabídky, nejprve pouze v aplikaci.

## Fáze F — pilot a provoz (45–50)
45. Vybrat 5–10 zdrojů s nejjasnějšími oficiálními podmínkami a nejvyšší užitnou hodnotou.
46. U zdrojů bez výslovného povolení spustit pouze katalog odkazů, nikoliv automatický import.
47. Otestovat výkon, limity bezplatného Cloudflare a chování při dosažení kvót.
48. Přidat provozní dashboard: počet zdrojů, ověřené zdroje, funkční odkazy, chyby a poslední kontrola.
49. Spustit omezený pilot jako preview nebo jasně označenou beta verzi a získat zpětnou vazbu.
50. Teprve po úspěšném pilotu rozhodnout o produkčním spuštění; placené funkce, provize a přímé přihazování řešit jako samostatné schvalované projekty.

## Co bude považováno za skutečný výsledek
- Každý dokončený krok má konkrétní commit, test nebo odkaz na oficiální důkaz.
- Samotné nalezení webu neznamená ověřený zdroj.
- Samotná existence API neznamená oprávnění k importu.
- Samotná registrace uživatele neznamená ověření identity.
- Samotné zobrazení aukce neznamená možnost přihazovat.
- Bezplatný provoz platí jen v mezích aktuálních bezplatných kvót. Při dosažení limitu se provoz omezí nebo pozastaví, ne automaticky zpoplatní.
