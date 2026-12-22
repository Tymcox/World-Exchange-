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
const WOE_SOURCES_API = "/api/sources";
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
    government_auction: "Vládní aukce",
    government_procurement: "Veřejné zakázky",
    real_estate_marketplace: "Realitní tržiště",
    vehicle_auction: "Aukce vozidel",
    vehicle_marketplace: "Tržiště vozidel",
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


// Account access uses same-origin Pages Functions proxy; session cookies stay on this site.
const authDialog = document.querySelector("#auth-dialog");
const authForm = document.querySelector("#auth-form");
const authMessage = document.querySelector("#auth-message");
const authNameWrap = document.querySelector("#auth-name-wrap");
const authTitle = document.querySelector("#auth-title");
const authSubmit = document.querySelector("#auth-submit");
const authHelp = document.querySelector("#auth-help");
const authAccount = document.querySelector("#auth-account");
const authAccountLabel = document.querySelector("#auth-account-label");
const sellerWorkspace = document.querySelector("#seller-workspace");
const sellerLoginHint = document.querySelector("#seller-login-hint");
const sellerForm = document.querySelector("#seller-listing-form");
const sellerFormMessage = document.querySelector("#seller-form-message");
const sellerSubmit = document.querySelector("#seller-submit");
const sellerDraftsGrid = document.querySelector("#seller-drafts-grid");
const sellerDraftsEmpty = document.querySelector("#seller-drafts-empty");
const sellerCancelEdit = document.querySelector("#seller-cancel-edit");
let currentAuthUser = null;
let authStateRequestId = 0;
let sellerDraftRequestId = 0;
let sellerBusy = false;
let editingDraftId = null;
let authMode = "login";
let authBusy = false;


const authCopy = {
  cs: {
    loginTitle:"Přihlášení", registerTitle:"Vytvořit účet", loginTab:"Přihlásit se", registerTab:"Vytvořit účet",
    name:"Jméno nebo název firmy", email:"E-mail", password:"Heslo", close:"Zavřít",
    loginHelp:"Použijte e-mail a heslo ke svému účtu.",
    registerHelp:"Nejprve ověřte svou e-mailovou adresu. Vlastní heslo si nastavíte bezpečně až po kliknutí na ověřovací odkaz.",
    footnote:"Nové účty čekají na ověření e-mailu. Obchodování a přihazování není povoleno, dokud účet nebude aktivován.",
    submitting:"Odesílám…", loginSubmit:"Přihlásit se", registerSubmit:"Vytvořit účet",
    passwordShort:"Heslo musí mít alespoň 12 znaků.",
    registrationSent:"Pokud lze účet vytvořit, pošleme instrukce k ověření na uvedenou adresu. ",
    resend:"Znovu poslat ověřovací e-mail", loginRecovery:"Pokud potřebujete ověřit e-mail, můžete si poslat nový odkaz: ",
    loginInvalidCredentials:"E-mail nebo heslo nejsou správné. Zkontrolujte přihlašovací údaje. Pokud jste ještě neověřili e-mail, můžete požádat o nový ověřovací odkaz.",
    loginSuccess:"Přihlášení proběhlo úspěšně.", pendingLogin:"Přihlášení proběhlo. Účet čeká na ověření a obchodování není povoleno.",
    pending:" · čeká na ověření", loggedOut:"Byli jste odhlášeni."
  },
  en: {
    loginTitle:"Log in", registerTitle:"Create account", loginTab:"Log in", registerTab:"Create account",
    name:"Name or company", email:"Email", password:"Password", close:"Close",
    loginHelp:"Use your account email and password.",
    registerHelp:"First verify your email address. You will create your own password securely after opening the verification link.",
    footnote:"New accounts must verify their email. Trading and bidding stay disabled until the account is activated.",
    submitting:"Sending…", loginSubmit:"Log in", registerSubmit:"Create account",
    passwordShort:"Your password must contain at least 12 characters.",
    registrationSent:"If an account can be created, verification instructions will be sent to this address. ",
    resend:"Send verification email again", loginRecovery:"If you need to verify your email, you can request a new link: ",
    loginInvalidCredentials:"Email or password is incorrect. Check your credentials. If you have not verified your email yet, you can request a new verification link.",
    loginSuccess:"You are now signed in.", pendingLogin:"You are signed in, but the account must be verified before trading.",
    pending:" · awaiting verification", loggedOut:"You have been signed out."
  },
  de: {
    loginTitle:"Anmelden", registerTitle:"Konto erstellen", loginTab:"Anmelden", registerTab:"Konto erstellen",
    name:"Name oder Firmenname", email:"E-Mail", password:"Passwort", close:"Schließen",
    loginHelp:"Verwenden Sie Ihre Konto-E-Mail-Adresse und Ihr Passwort.",
    registerHelp:"Bestätigen Sie zuerst Ihre E-Mail-Adresse. Ihr eigenes Passwort legen Sie sicher erst nach dem Öffnen des Bestätigungslinks fest.",
    footnote:"Neue Konten müssen ihre E-Mail-Adresse bestätigen. Handel und Gebote bleiben bis zur Aktivierung gesperrt.",
    submitting:"Wird gesendet…", loginSubmit:"Anmelden", registerSubmit:"Konto erstellen",
    passwordShort:"Das Passwort muss mindestens 12 Zeichen enthalten.",
    registrationSent:"Wenn ein Konto erstellt werden kann, senden wir die Bestätigungsanweisungen an diese Adresse. ",
    resend:"Bestätigungs-E-Mail erneut senden", loginRecovery:"Wenn Sie Ihre E-Mail bestätigen müssen, können Sie einen neuen Link anfordern: ",
    loginInvalidCredentials:"E-Mail-Adresse oder Passwort ist falsch. Bitte überprüfen Sie Ihre Anmeldedaten. Falls Ihre E-Mail noch nicht bestätigt wurde, können Sie einen neuen Bestätigungslink anfordern.",
    loginSuccess:"Sie sind angemeldet.", pendingLogin:"Sie sind angemeldet, aber das Konto muss vor dem Handel bestätigt werden.",
    pending:" · Bestätigung ausstehend", loggedOut:"Sie wurden abgemeldet."
  }
};

const sellerCopy = {
  cs: {
    loginTitle:"Nejprve se přihlaste a ověřte e-mail.", loginText:"Koncepty mohou vytvářet pouze aktivní ověřené účty.",
    pendingTitle:"Ještě je potřeba ověřit e-mail.", pendingText:"Po ověření e-mailu se zde zpřístupní vaše soukromé koncepty.",
    formTitle:"Vytvořit koncept nabídky", editingFormTitle:"Upravit koncept nabídky", update:"Uložit změny", edit:"Upravit", remove:"Smazat", cancelEdit:"Zrušit úpravy", deleteConfirm:"Opravdu chcete tento soukromý koncept odstranit?", updated:"Změny byly uloženy.", removed:"Koncept byl odstraněn.", formHelp:"Vyplňte údaje. Koncept zůstane soukromý a nebude zveřejněn.",
    privateBadge:"SOUKROMÝ KONCEPT", title:"Název nabídky", description:"Popis nabídky", category:"Kategorie",
    saleType:"Typ nabídky", price:"Cena", currency:"Měna", country:"Země (kód)", region:"Region / kraj", city:"Město",
    submit:"Uložit soukromý koncept", submitting:"Ukládám…", draftsTitle:"Moje koncepty", refresh:"Obnovit",
    empty:"Zatím nemáte žádné uložené koncepty.", saved:"Koncept byl bezpečně uložen. Zůstává soukromý.",
    saveError:"Koncept se nepodařilo uložit.", loadError:"Koncepty se nepodařilo načíst.",
    categories:["Sběratelství","Drahokamy","Průmyslové vybavení","Luxusní zboží","Minerály a vzorky","Vozidla"],
    saleTypes:["Pevná cena","Aukce (zatím pouze koncept)","Nabídka kupujícího"], draftStatus:"SOUKROMÝ KONCEPT",
    locationFallback:"Místo neuvedeno", created:"Vytvořeno"
  },
  en: {
    loginTitle:"Please sign in and verify your email first.", loginText:"Only active, verified accounts can create drafts.",
    pendingTitle:"Email verification is still required.", pendingText:"Your private drafts will be available here after email verification.",
    formTitle:"Create a listing draft", editingFormTitle:"Edit listing draft", update:"Save changes", edit:"Edit", remove:"Delete", cancelEdit:"Cancel editing", deleteConfirm:"Are you sure you want to remove this private draft?", updated:"Changes saved.", removed:"Draft removed.", formHelp:"Enter the details. Your draft stays private and will not be published.",
    privateBadge:"PRIVATE DRAFT", title:"Listing title", description:"Description", category:"Category",
    saleType:"Listing type", price:"Price", currency:"Currency", country:"Country (code)", region:"Region / state", city:"City",
    submit:"Save private draft", submitting:"Saving…", draftsTitle:"My drafts", refresh:"Refresh",
    empty:"You do not have any saved drafts yet.", saved:"Draft saved securely. It remains private.",
    saveError:"The draft could not be saved.", loadError:"Drafts could not be loaded.",
    categories:["Collectibles","Gemstones","Industrial equipment","Luxury goods","Minerals & specimens","Vehicles"],
    saleTypes:["Fixed price","Auction (draft only for now)","Buyer makes an offer"], draftStatus:"PRIVATE DRAFT",
    locationFallback:"Location not provided", created:"Created"
  },
  de: {
    loginTitle:"Bitte melden Sie sich an und bestätigen Sie Ihre E-Mail.", loginText:"Nur aktive, bestätigte Konten können Entwürfe erstellen.",
    pendingTitle:"Die E-Mail-Bestätigung steht noch aus.", pendingText:"Nach der Bestätigung Ihrer E-Mail werden Ihre privaten Entwürfe hier angezeigt.",
    formTitle:"Angebotsentwurf erstellen", editingFormTitle:"Entwurf bearbeiten", update:"Änderungen speichern", edit:"Bearbeiten", remove:"Löschen", cancelEdit:"Bearbeitung abbrechen", deleteConfirm:"Möchten Sie diesen privaten Entwurf wirklich entfernen?", updated:"Änderungen gespeichert.", removed:"Entwurf entfernt.", formHelp:"Geben Sie die Angaben ein. Der Entwurf bleibt privat und wird nicht veröffentlicht.",
    privateBadge:"PRIVATER ENTWURF", title:"Angebotstitel", description:"Beschreibung", category:"Kategorie",
    saleType:"Angebotstyp", price:"Preis", currency:"Währung", country:"Land (Code)", region:"Region / Bundesland", city:"Stadt",
    submit:"Privaten Entwurf speichern", submitting:"Wird gespeichert…", draftsTitle:"Meine Entwürfe", refresh:"Aktualisieren",
    empty:"Sie haben noch keine Entwürfe gespeichert.", saved:"Der Entwurf wurde sicher gespeichert und bleibt privat.",
    saveError:"Der Entwurf konnte nicht gespeichert werden.", loadError:"Entwürfe konnten nicht geladen werden.",
    categories:["Sammlerstücke","Edelsteine","Industrieausrüstung","Luxusgüter","Mineralien & Proben","Fahrzeuge"],
    saleTypes:["Festpreis","Auktion (vorerst nur Entwurf)","Käufer macht ein Angebot"], draftStatus:"PRIVATER ENTWURF",
    locationFallback:"Kein Standort angegeben", created:"Erstellt"
  }
};
function currentSellerCopy() {
  const locale = document.documentElement.dataset.locale || "cs";
  return sellerCopy[locale] || sellerCopy.cs;
}
function applySellerLanguage() {
  const t = currentSellerCopy();
  const values = {
    "seller-login-title": currentAuthUser?.status === "pending" ? t.pendingTitle : t.loginTitle,
    "seller-login-text": currentAuthUser?.status === "pending" ? t.pendingText : t.loginText,
    "seller-form-title":editingDraftId?t.editingFormTitle:t.formTitle, "seller-form-help":t.formHelp, "seller-private-badge":t.privateBadge,
    "seller-label-title":t.title, "seller-label-description":t.description, "seller-label-category":t.category,
    "seller-label-sale-type":t.saleType, "seller-label-price":t.price, "seller-label-currency":t.currency,
    "seller-label-country":t.country, "seller-label-region":t.region, "seller-label-city":t.city,
    "seller-submit":sellerBusy?t.submitting:(editingDraftId?t.update:t.submit), "seller-cancel-edit":t.cancelEdit, "seller-drafts-title":t.draftsTitle,
    "seller-refresh":t.refresh, "seller-drafts-empty":t.empty
  };
  Object.entries(values).forEach(([id,value]) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  });
  const categories = document.querySelector("#seller-category");
  if (categories) [...categories.options].forEach((option,index) => { if (t.categories[index]) option.textContent = t.categories[index]; });
  const saleTypes = document.querySelector("#seller-sale-type");
  if (saleTypes) [...saleTypes.options].forEach((option,index) => { if (t.saleTypes[index]) option.textContent = t.saleTypes[index]; });
}
function renderSellerDrafts(drafts) {
  const t = currentSellerCopy();
  sellerDraftsGrid.replaceChildren();
  drafts.forEach(draft => {
    const card = document.createElement("article");
    card.className = "seller-draft-card";
    const top = document.createElement("div");
    top.className = "seller-draft-top";
    const status = document.createElement("span");
    status.className = "seller-draft-status";
    status.textContent = t.draftStatus;
    const date = document.createElement("time");
    date.textContent = draft.createdAt ? new Intl.DateTimeFormat(document.documentElement.dataset.locale || "cs", {dateStyle:"medium"}).format(new Date(draft.createdAt)) : "";
    top.append(status,date);
    const title = document.createElement("h4");
    title.textContent = draft.title;
    const description = document.createElement("p");
    description.textContent = draft.description;
    const meta = document.createElement("div");
    meta.className = "seller-draft-meta";
    meta.textContent = [draft.countryCode, draft.region, draft.city].filter(Boolean).join(" · ") || t.locationFallback;
    const price = document.createElement("strong");
    try {
      price.textContent = new Intl.NumberFormat(document.documentElement.dataset.locale || "cs", {style:"currency",currency:draft.currency}).format(Number(draft.priceMinor) / 100);
    } catch {
      price.textContent = (Number(draft.priceMinor) / 100).toFixed(2) + " " + draft.currency;
    }
    card.append(top,title,description,meta,price);
    const actions = document.createElement("div");
    actions.className = "seller-draft-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "button button-quiet seller-draft-action";
    edit.textContent = t.edit;
    edit.addEventListener("click", () => {
      editingDraftId = draft.id;
      sellerForm.elements.title.value = draft.title || "";
      sellerForm.elements.description.value = draft.description || "";
      sellerForm.elements.categoryId.value = draft.categoryId || "";
      sellerForm.elements.saleType.value = draft.saleType || "fixed_price";
      sellerForm.elements.price.value = (Number(draft.priceMinor) / 100).toFixed(2);
      sellerForm.elements.currency.value = draft.currency || "CZK";
      sellerForm.elements.countryCode.value = draft.countryCode || "CZ";
      sellerForm.elements.region.value = draft.region || "";
      sellerForm.elements.city.value = draft.city || "";
      sellerCancelEdit.hidden = false;
      sellerFormMessage.textContent = "";
      applySellerLanguage();
      sellerForm.scrollIntoView({behavior:"smooth",block:"center"});
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-quiet seller-draft-action";
    remove.textContent = t.remove;
    remove.addEventListener("click", async () => {
      if (!window.confirm(t.deleteConfirm)) return;
      remove.disabled = true;
      try {
        const response = await fetch("/api/listings/drafts/" + encodeURIComponent(draft.id), {
          method:"DELETE", credentials:"same-origin", headers:{Accept:"application/json"}
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || currentSellerCopy().saveError);
        if (editingDraftId === draft.id) {
          editingDraftId = null;
          sellerForm.reset();
          sellerCancelEdit.hidden = true;
          applySellerLanguage();
        }
        sellerFormMessage.textContent = currentSellerCopy().removed;
        await loadSellerDrafts();
      } catch (error) {
        remove.disabled = false;
        sellerFormMessage.textContent = error.message || currentSellerCopy().saveError;
      }
    });
    actions.append(edit,remove);
    card.append(actions);
    sellerDraftsGrid.append(card);
  });
  sellerDraftsEmpty.hidden = drafts.length > 0;
}
async function loadSellerDrafts() {
  const sellerId = currentAuthUser?.id || null;
  if (!sellerId || currentAuthUser.status !== "active") {
    sellerDraftRequestId++;
    sellerDraftsGrid.replaceChildren();
    sellerDraftsEmpty.hidden = false;
    return;
  }
  const requestId = ++sellerDraftRequestId;
  try {
    const response = await fetch("/api/listings/mine", {credentials:"same-origin",headers:{Accept:"application/json"}});
    const result = await response.json().catch(() => ({}));
    // A response belongs only to the account and request that initiated it.
    // Discard stale results after logout, account switching, or a newer refresh.
    if (requestId !== sellerDraftRequestId || sellerId !== (currentAuthUser?.id || null)) return;
    if (!response.ok) throw new Error(result.error || currentSellerCopy().loadError);
    // The cookie is shared across tabs. Confirm the live session after the
    // private-list request, and require the API's authenticated seller id.
    const sessionResponse = await fetch("/api/auth/me", {credentials:"same-origin",headers:{Accept:"application/json"},cache:"no-store"});
    const sessionResult = sessionResponse.ok ? await sessionResponse.json().catch(() => ({})) : {};
    if (requestId !== sellerDraftRequestId ||
        sellerId !== (currentAuthUser?.id || null) ||
        sessionResult.user?.id !== sellerId ||
        result.sellerId !== sellerId) {
      if (sessionResult.user?.id !== sellerId) await refreshAuthState();
      return;
    }
    renderSellerDrafts(Array.isArray(result.drafts) ? result.drafts : []);
  } catch (error) {
    if (requestId !== sellerDraftRequestId || sellerId !== (currentAuthUser?.id || null)) return;
    sellerDraftsGrid.replaceChildren();
    sellerDraftsEmpty.hidden = false;
    sellerDraftsEmpty.textContent = currentSellerCopy().loadError;
    console.warn("WOE seller drafts unavailable", error);
  }
}

function currentAuthCopy() {
  const locale = document.documentElement.dataset.locale || "cs";
  return authCopy[locale] || authCopy.cs;
}
function applyAuthLanguage() {
  const t = currentAuthCopy();
  const registering = authMode === "register";
  authTitle.textContent = registering ? t.registerTitle : t.loginTitle;
  document.querySelector("#auth-tab-login").textContent = t.loginTab;
  document.querySelector("#auth-tab-register").textContent = t.registerTab;
  authNameWrap.firstChild.nodeValue = t.name;
  document.querySelector("#auth-email-wrap").firstChild.nodeValue = t.email;
  document.querySelector("#auth-password-wrap").firstChild.nodeValue = t.password;
  document.querySelector("#auth-close").setAttribute("aria-label", t.close);
  authHelp.textContent = registering ? t.registerHelp : t.loginHelp;
  document.querySelector("#auth-footnote").textContent = t.footnote;
  authSubmit.textContent = authBusy ? t.submitting : (registering ? t.registerSubmit : t.loginSubmit);
}

function setAuthMode(mode) {
  authMode = mode === "register" ? "register" : "login";
  const registering = authMode === "register";
  applyAuthLanguage();
  authNameWrap.hidden = !registering;
  document.querySelector("#auth-password-wrap").hidden = registering;
  document.querySelector("#auth-password").required = !registering;
  document.querySelector("#auth-password").autocomplete = registering ? "off" : "current-password";
  document.querySelector("#auth-password").minLength = 1;
  applyAuthLanguage();
  document.querySelector("#auth-tab-login").classList.toggle("is-active", !registering);
  document.querySelector("#auth-tab-register").classList.toggle("is-active", registering);
  authMessage.textContent = "";
}

function openAuth(mode) {
  setAuthMode(mode);
  authForm.reset();
  authDialog.showModal();
  document.querySelector("#auth-email").focus();
}

document.querySelector("#auth-login-open").addEventListener("click", () => openAuth("login"));
document.querySelector("#auth-register-open").addEventListener("click", () => openAuth("register"));
document.querySelector("#auth-tab-login").addEventListener("click", () => setAuthMode("login"));
document.querySelector("#auth-tab-register").addEventListener("click", () => setAuthMode("register"));
document.querySelector("#auth-close").addEventListener("click", () => authDialog.close());
authDialog.addEventListener("click", event => {
  if (event.target === authDialog) authDialog.close();
});

function prepareForSessionRevalidation() {
  // A different tab may have changed the shared session cookie. Hide the old
  // seller's private data synchronously, before the session request can yield.
  authStateRequestId++;
  sellerDraftRequestId++;
  currentAuthUser = null;
  editingDraftId = null;
  sellerForm.reset();
  sellerCancelEdit.hidden = true;
  sellerFormMessage.textContent = "";
  sellerDraftsGrid.replaceChildren();
  sellerDraftsEmpty.hidden = false;
  sellerWorkspace.hidden = true;
  sellerLoginHint.hidden = false;
  authAccount.hidden = true;
  document.querySelector("#auth-login-open").hidden = false;
  document.querySelector("#auth-register-open").hidden = false;
  applySellerLanguage();
  refreshAuthState();
}

async function refreshAuthState() {
  const requestId = ++authStateRequestId;
  try {
    const response = await fetch("/api/auth/me", {credentials:"same-origin", headers:{Accept:"application/json"}});
    if (!response.ok) throw new Error("Session lookup failed");
    const result = await response.json();
    if (requestId !== authStateRequestId) return;
    const previousSellerId = currentAuthUser?.id || null;
    currentAuthUser = result.user || null;
    if (previousSellerId !== (currentAuthUser?.id || null)) {
      sellerDraftRequestId++;
      sellerDraftsGrid.replaceChildren();
      sellerDraftsEmpty.hidden = false;
    }
    if (previousSellerId && previousSellerId !== currentAuthUser?.id) {
      editingDraftId = null;
      sellerForm.reset();
      sellerCancelEdit.hidden = true;
      sellerFormMessage.textContent = "";
    }
    if (currentAuthUser) {
      const label = currentAuthUser.displayName || currentAuthUser.email;
      authAccountLabel.textContent = currentAuthUser.status === "active" ? label : label + currentAuthCopy().pending;
      authAccount.hidden = false;
      document.querySelector("#auth-login-open").hidden = true;
      document.querySelector("#auth-register-open").hidden = true;
    } else {
      authAccount.hidden = true;
      document.querySelector("#auth-login-open").hidden = false;
      document.querySelector("#auth-register-open").hidden = false;
    }
    const activeSeller = currentAuthUser?.status === "active";
    sellerWorkspace.hidden = !activeSeller;
    sellerLoginHint.hidden = activeSeller;
    applySellerLanguage();
    if (activeSeller) await loadSellerDrafts();
    else {
      sellerDraftsGrid.replaceChildren();
      sellerDraftsEmpty.hidden = false;
    }
  } catch (error) {
    if (requestId !== authStateRequestId) return;
    console.warn("WOE session check unavailable", error);
    currentAuthUser = null;
    editingDraftId = null;
    sellerForm.reset();
    sellerCancelEdit.hidden = true;
    sellerFormMessage.textContent = "";
    sellerWorkspace.hidden = true;
    sellerLoginHint.hidden = false;
    applySellerLanguage();
  }
}

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (authBusy) return;
  const email = document.querySelector("#auth-email").value.trim();
  const password = document.querySelector("#auth-password").value;
  const displayName = document.querySelector("#auth-name").value.trim();
  authBusy = true;
  authSubmit.disabled = true;
  applyAuthLanguage();
  authMessage.textContent = "";
  try {
    const response = await fetch("/api/auth/" + authMode, {
      method:"POST",
      credentials:"same-origin",
      headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify(authMode === "register" ? {email,displayName} : {email,password})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.error || "Požadavek se nepodařilo dokončit."); error.status = response.status; throw error; }
    if (authMode === "register") {
      authMessage.replaceChildren(document.createTextNode(currentAuthCopy().registrationSent));
      const resendLink = document.createElement("a");
      resendLink.href = "/verify-email.html?email=" + encodeURIComponent(email);
      resendLink.textContent = currentAuthCopy().resend;
      authMessage.append(resendLink);
    } else {
      authMessage.textContent = result.user?.status === "active"
        ? currentAuthCopy().loginSuccess
        : currentAuthCopy().pendingLogin;
    }
    await refreshAuthState();
  } catch (error) {
    if (authMode === "login" && error.status === 401) {
      authMessage.replaceChildren(document.createTextNode(currentAuthCopy().loginInvalidCredentials + " "));
      const resendLink = document.createElement("a");
      resendLink.href = "/verify-email.html?email=" + encodeURIComponent(email);
      resendLink.textContent = currentAuthCopy().resend;
      authMessage.append(resendLink);
    } else {
      authMessage.textContent = error.message || "Nepodařilo se spojit se serverem.";
    }
  } finally {
    authBusy = false;
    authSubmit.disabled = false;
    applyAuthLanguage();
  }
});

document.querySelector("#auth-logout").addEventListener("click", async () => {
  // Invalidate pending session and private-draft requests before logout yields.
  authStateRequestId++;
  sellerDraftRequestId++;
  currentAuthUser = null;
  sellerDraftsGrid.replaceChildren();
  sellerDraftsEmpty.hidden = false;
  sellerWorkspace.hidden = true;
  sellerLoginHint.hidden = false;
  editingDraftId = null;
  sellerForm.reset();
  sellerCancelEdit.hidden = true;
  sellerFormMessage.textContent = "";
  try {
    const response = await fetch("/api/auth/logout", {method:"POST",credentials:"same-origin",headers:{Accept:"application/json"}});
    if (!response.ok) throw new Error("Odhlášení se nepodařilo.");
    await refreshAuthState();
    showToast(currentAuthCopy().loggedOut);
  } catch (error) {
    showToast(error.message || "Odhlášení se nepodařilo.");
  }
});


sellerForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (sellerBusy) return;
  if (!currentAuthUser || currentAuthUser.status !== "active") {
    sellerFormMessage.textContent = currentSellerCopy().loginTitle;
    return;
  }
  const form = new FormData(sellerForm);
  const price = Number(form.get("price"));
  const priceMinor = Math.round(price * 100);
  if (!Number.isFinite(price) || !Number.isSafeInteger(priceMinor) || priceMinor < 0) {
    sellerFormMessage.textContent = currentSellerCopy().saveError;
    return;
  }
  const wasEditing = Boolean(editingDraftId);
  sellerBusy = true;
  sellerSubmit.disabled = true;
  applySellerLanguage();
  sellerFormMessage.textContent = "";
  const payload = {
    title: String(form.get("title") || "").trim(),
    description: String(form.get("description") || "").trim(),
    categoryId: String(form.get("categoryId") || ""),
    countryCode: String(form.get("countryCode") || "").trim().toUpperCase(),
    currency: String(form.get("currency") || "").trim().toUpperCase(),
    priceMinor,
    saleType: String(form.get("saleType") || ""),
    locale: document.documentElement.dataset.locale || "cs",
    region: String(form.get("region") || "").trim(),
    city: String(form.get("city") || "").trim()
  };
  try {
    const response = await fetch(editingDraftId ? "/api/listings/drafts/" + encodeURIComponent(editingDraftId) : "/api/listings/drafts", {
      method:editingDraftId ? "PUT" : "POST",
      credentials:"same-origin",
      headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || currentSellerCopy().saveError);
    editingDraftId = null;
    sellerCancelEdit.hidden = true;
    sellerForm.reset();
    document.querySelector("#seller-country").value = "CZ";
    document.querySelector("#seller-currency").value = "CZK";
    sellerFormMessage.textContent = currentSellerCopy()[wasEditing ? "updated" : "saved"];
    await loadSellerDrafts();
  } catch (error) {
    sellerFormMessage.textContent = error.message || currentSellerCopy().saveError;
  } finally {
    sellerBusy = false;
    sellerSubmit.disabled = false;
    applySellerLanguage();
  }
});
sellerCancelEdit.addEventListener("click", () => {
  editingDraftId = null;
  sellerForm.reset();
  document.querySelector("#seller-country").value = "CZ";
  document.querySelector("#seller-currency").value = "CZK";
  sellerCancelEdit.hidden = true;
  sellerFormMessage.textContent = "";
  applySellerLanguage();
});
document.querySelector("#seller-refresh").addEventListener("click", loadSellerDrafts);
window.addEventListener("woe:language-change", applySellerLanguage);
// Cookies are shared between tabs. Hide prior-session data before revalidation.
window.addEventListener("focus", prepareForSessionRevalidation);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") prepareForSessionRevalidation();
});
applySellerLanguage();

window.addEventListener("woe:language-change", applyAuthLanguage);
applyAuthLanguage();
refreshAuthState();
