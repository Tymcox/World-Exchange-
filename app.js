const demoListings = [
  {title:"Historická vila s rozlehlým pozemkem",category:"real-estate",place:"Toskánsko, Itálie",price:"Ukázková nabídka",mode:"external",symbol:"⌂",type:"Nemovitost",search:"vila dům nemovitost pozemek"},
  {title:"Klasický evropský sportovní vůz",category:"vehicles",place:"Mnichov, Německo",price:"Ukázková nabídka",mode:"external",symbol:"◇",type:"Vozidlo",search:"auto veterán sportovní vůz"},
  {title:"Signované dílo moderního umění",category:"art",place:"Paříž, Francie",price:"Ukázková nabídka",mode:"external",symbol:"◈",type:"Umění",search:"obraz umění starožitnosti"},
  {title:"Mechanické hodinky — limitovaná edice",category:"luxury",place:"Ženeva, Švýcarsko",price:"Ukázková nabídka",mode:"woe",symbol:"✧",type:"WOE aukce",search:"hodinky luxus šperky"},
  {title:"Sběratelská mince z historické série",category:"collectibles",place:"Praha, Česko",price:"Ukázková nabídka",mode:"woe",symbol:"◎",type:"WOE aukce",search:"mince sběratelství bankovky"},
  {title:"Průmyslový CNC obráběcí stroj",category:"industry",place:"Stuttgart, Německo",price:"Ukázková nabídka",mode:"external",symbol:"⚙",type:"Průmysl",search:"stroj cnc průmysl technika"}
];
const grid=document.querySelector("#listing-grid");
const searchInput=document.querySelector("#search-input");
const categoryFilter=document.querySelector("#category-filter");
const modeFilter=document.querySelector("#mode-filter");
const emptyState=document.querySelector("#empty-state");
function renderListings(){
  const query=searchInput.value.trim().toLocaleLowerCase("cs");
  const category=categoryFilter.value;
  const mode=modeFilter.value;
  const matches=demoListings.filter(item=>(category==="all"||item.category===category)&&(mode==="all"||item.mode===mode)&&(!query||[item.title,item.place,item.type,item.search].join(" ").toLocaleLowerCase("cs").includes(query)));
  grid.innerHTML=matches.map(item=>`<article class="listing-card"><div class="listing-image ${item.category}"><span aria-hidden="true">${item.symbol}</span><span class="listing-badge ${item.mode==="woe"?"woe":""}">${item.mode==="woe"?"WOE DEMO AUKCE":"EXTERNÍ ZDROJ · DEMO"}</span></div><div class="listing-body"><div class="listing-meta"><span>${item.type.toUpperCase()}</span><span>UKÁZKOVÝ OBSAH</span></div><h3>${item.title}</h3><div class="listing-place">⌖ ${item.place}</div><div class="listing-bottom"><div class="listing-price"><small>Orientační cena</small><b>${item.price}</b></div><span class="listing-link">${item.mode==="woe"?"Interní ukázka":"Zdroj partnera"} ↗</span></div></div></article>`).join("");
  emptyState.hidden=matches.length>0;
  if (window.applyWoeLanguage) window.applyWoeLanguage(document.documentElement.dataset.locale || "cs");
}
document.querySelector("#search-button").addEventListener("click",()=>{renderListings();document.querySelector("#listings").scrollIntoView({behavior:"smooth"});});
searchInput.addEventListener("keydown",event=>{if(event.key==="Enter"){renderListings();document.querySelector("#listings").scrollIntoView({behavior:"smooth"});}});
categoryFilter.addEventListener("change",renderListings);
modeFilter.addEventListener("change",renderListings);
document.querySelectorAll("[data-category]").forEach(button=>button.addEventListener("click",()=>{categoryFilter.value=button.dataset.category;renderListings();document.querySelector("#listings").scrollIntoView({behavior:"smooth"});}));
document.querySelectorAll("[data-search]").forEach(button=>button.addEventListener("click",()=>{searchInput.value=button.dataset.search;renderListings();document.querySelector("#listings").scrollIntoView({behavior:"smooth"});}));
let toastTimer;
function showToast(message){const toast=document.querySelector("#toast");toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),3200);}
document.querySelectorAll("[data-toast]").forEach(button=>button.addEventListener("click",()=>showToast(button.dataset.toast)));
const menuButton=document.querySelector(".menu-toggle");
menuButton.addEventListener("click",()=>{const header=document.querySelector(".site-header");const open=header.classList.toggle("menu-open");menuButton.setAttribute("aria-expanded",String(open));menuButton.textContent=open?"×":"☰";});
renderListings();
window.addEventListener("woe:language-change", renderListings);

// Live source directory: public, read-only API. No partner trading is initiated here.
const WOE_SOURCES_API = "https://world-exchange-api-test.safry-jan1986.workers.dev/api/sources";
const sourceGrid = document.querySelector("#source-grid");
const sourceSearch = document.querySelector("#source-search");
const sourceRegion = document.querySelector("#source-region");
const sourceType = document.querySelector("#source-type");
const sourceTotal = document.querySelector("#source-total");
const sourcePageLabel = document.querySelector("#source-page");
const sourcePrev = document.querySelector("#source-prev");
const sourceNext = document.querySelector("#source-next");
const sourceEmpty = document.querySelector("#source-empty");
const sourceError = document.querySelector("#source-error");
let sourcePage = 1;
let sourcePages = 1;
let sourceRequest = 0;

function sourceLabel(value) {
  const labels = {
    auction_house: "Aukční dům",
    marketplace: "Tržiště",
    marketplace_auction: "Aukční tržiště",
    vehicle_auction: "Aukce vozidel",
    stock_exchange: "Akciová burza",
    derivatives_exchange: "Derivátová burza",
    crypto_exchange: "Krypto burza"
  };
  return labels[value] || value.replaceAll("_", " ");
}

function sourceCard(source) {
  const card = document.createElement("article");
  card.className = "source-card";
  const top = document.createElement("div");
  top.className = "source-card-top";
  const kind = document.createElement("span");
  kind.className = "source-kind";
  kind.textContent = sourceLabel(source.source_type);
  const status = document.createElement("span");
  status.className = "source-status";
  status.textContent = source.access_status === "active" ? "Připojeno" : "Prověřuje se";
  top.append(kind, status);
  const title = document.createElement("h3");
  title.textContent = source.name;
  const region = document.createElement("p");
  region.className = "source-region";
  region.textContent = source.region + (source.country_code ? " · " + source.country_code : "");
  const details = document.createElement("dl");
  [["Import nabídek", source.listing_import], ["Přímé přihazování", source.direct_bidding], ["Provize", source.commission_status]].forEach(([label, value]) => {
    const wrap = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value || "neověřeno";
    wrap.append(dt, dd);
    details.append(wrap);
  });
  const footer = document.createElement("div");
  footer.className = "source-card-footer";
  if (source.public_url && /^https:\/\//i.test(source.public_url)) {
    const link = document.createElement("a");
    link.href = source.public_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Původní web ↗";
    footer.append(link);
  } else {
    const missing = document.createElement("span");
    missing.textContent = "Oficiální URL čeká na ověření";
    footer.append(missing);
  }
  card.append(top, title, region, details, footer);
  return card;
}

async function loadSourceDirectory() {
  const requestId = ++sourceRequest;
  sourceError.hidden = true;
  sourceEmpty.hidden = true;
  sourceGrid.replaceChildren();
  sourceTotal.textContent = "Načítám…";
  const params = new URLSearchParams({limit:"12", page:String(sourcePage)});
  if (sourceSearch.value.trim()) params.set("q", sourceSearch.value.trim());
  if (sourceRegion.value) params.set("region", sourceRegion.value);
  if (sourceType.value) params.set("type", sourceType.value);
  try {
    const response = await fetch(WOE_SOURCES_API + "?" + params.toString(), {
      headers: {Accept:"application/json"}
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    if (requestId !== sourceRequest) return;
    const items = Array.isArray(result.data) ? result.data : [];
    items.forEach(item => sourceGrid.append(sourceCard(item)));
    const page = result.pagination || {};
    sourcePages = page.totalPages || 1;
    sourcePage = page.page || sourcePage;
    const locale = document.documentElement.dataset.locale || "cs";
    const total = page.total ?? items.length;
    sourceTotal.textContent = locale === "en" ? total + " sources in directory" : locale === "de" ? total + " Quellen im Verzeichnis" : total + " zdrojů v katalogu";
    sourcePageLabel.textContent = locale === "en" ? "Page " + sourcePage + " / " + sourcePages : locale === "de" ? "Seite " + sourcePage + " / " + sourcePages : "Strana " + sourcePage + " / " + sourcePages;
    sourcePrev.disabled = !page.hasPreviousPage;
    sourceNext.disabled = !page.hasNextPage;
    sourceEmpty.hidden = items.length > 0;
    if (window.applyWoeLanguage) window.applyWoeLanguage(document.documentElement.dataset.locale || "cs");
  } catch (error) {
    if (requestId !== sourceRequest) return;
    sourceTotal.textContent = (document.documentElement.dataset.locale === "en" ? "Directory unavailable" : document.documentElement.dataset.locale === "de" ? "Verzeichnis nicht verfügbar" : "Katalog není dostupný");
    sourceError.hidden = false;
    sourcePrev.disabled = true;
    sourceNext.disabled = true;
    console.error("WOE source directory error", error);
  }
}
document.querySelector("#source-search-button").addEventListener("click", () => { sourcePage = 1; loadSourceDirectory(); });
sourceSearch.addEventListener("keydown", event => { if (event.key === "Enter") { sourcePage = 1; loadSourceDirectory(); } });
sourceRegion.addEventListener("change", () => { sourcePage = 1; loadSourceDirectory(); });
sourceType.addEventListener("change", () => { sourcePage = 1; loadSourceDirectory(); });
sourcePrev.addEventListener("click", () => { if (sourcePage > 1) { sourcePage--; loadSourceDirectory(); } });
sourceNext.addEventListener("click", () => { if (sourcePage < sourcePages) { sourcePage++; loadSourceDirectory(); } });
loadSourceDirectory();


/* Account UI: same-origin Pages gateway keeps the session cookie on the site origin. */
const authDialog = document.querySelector("#auth-dialog");
const authForm = document.querySelector("#auth-form");
const authTitle = document.querySelector("#auth-title");
const authIntro = document.querySelector("#auth-intro");
const authNameWrap = document.querySelector("#auth-name-wrap");
const authEmail = document.querySelector("#auth-email");
const authName = document.querySelector("#auth-name");
const authPassword = document.querySelector("#auth-password");
const authMessage = document.querySelector("#auth-message");
const authSubmit = document.querySelector("#auth-submit");
const authSwitch = document.querySelector("#auth-switch");
let authMode = "login";
let signedInUser = null;

function setAuthMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.hidden = !message;
  authMessage.classList.toggle("is-error", isError);
}
function renderAccountState() {
  const actions = document.querySelector(".header-actions");
  if (!actions) return;
  const existing = actions.querySelector("[data-auth-logout]");
  if (existing) existing.remove();
  if (!signedInUser) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button-quiet";
  button.dataset.authLogout = "true";
  button.textContent = "Odhlásit se";
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Odhlášení se nepodařilo.");
      signedInUser = null;
      renderAccountState();
      showToast("Byli jste odhlášeni.");
    } catch (error) {
      showToast(error.message || "Odhlášení se nepodařilo.");
      button.disabled = false;
    }
  });
  actions.append(button);
}
function openAuth(mode) {
  authMode = mode;
  const registering = mode === "register";
  authTitle.textContent = registering ? "Vytvořit účet" : "Přihlášení";
  authIntro.textContent = registering ? "Vytvořte si účet WORLD OF EXCHANGE." : "Vstupte do svého účtu WORLD OF EXCHANGE.";
  authNameWrap.hidden = !registering;
  authName.required = registering;
  authPassword.autocomplete = registering ? "new-password" : "current-password";
  authSubmit.textContent = registering ? "Vytvořit účet" : "Přihlásit se";
  authSwitch.textContent = registering ? "Už máte účet? Přihlásit se" : "Ještě nemáte účet? Vytvořit účet";
  authPassword.value = "";
  setAuthMessage("");
  if (!authDialog.open) authDialog.showModal();
  authEmail.focus();
}
document.querySelectorAll("[data-auth-open]").forEach(button => {
  button.addEventListener("click", () => openAuth(button.dataset.authOpen));
});
document.querySelector("#auth-close").addEventListener("click", () => authDialog.close());
authDialog.addEventListener("click", event => {
  if (event.target === authDialog) authDialog.close();
});
authSwitch.addEventListener("click", () => openAuth(authMode === "login" ? "register" : "login"));
authForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!authForm.reportValidity()) return;
  authSubmit.disabled = true;
  setAuthMessage("Zpracovávám požadavek…");
  const registering = authMode === "register";
  const payload = { email: authEmail.value.trim(), password: authPassword.value };
  if (registering) payload.displayName = authName.value.trim();
  try {
    const response = await fetch(registering ? "/api/auth/register" : "/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Požadavek se nepodařilo dokončit.");
    signedInUser = result.user || null;
    renderAccountState();
    authDialog.close();
    showToast(registering ? (result.notice || "Účet byl vytvořen.") : "Přihlášení proběhlo úspěšně.");
  } catch (error) {
    setAuthMessage(error.message || "Server není dostupný.", true);
  } finally {
    authSubmit.disabled = false;
  }
});
(async function restoreAccountSession() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const result = await response.json();
    signedInUser = result.user || null;
    renderAccountState();
  } catch (error) {
    console.warn("WOE account session could not be restored", error);
  }
})();
