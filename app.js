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
let authMode="login";
const authOverlay=document.querySelector("#auth-overlay");
const authForm=document.querySelector("#auth-form");
const authMessage=document.querySelector("#auth-message");
function setAuthMode(mode){
  authMode=mode;
  const registering=mode==="register";
  document.querySelector("#auth-title").textContent=registering?"Vytvořit účet.":"Vítejte zpět.";
  document.querySelector("#auth-description").textContent=registering?"Založte si účet WORLD OF EXCHANGE.":"Přihlaste se ke svému účtu.";
  document.querySelector("#display-name-field").hidden=!registering;
  authForm.elements.password.autocomplete=registering?"new-password":"current-password";
  document.querySelector("#auth-submit").textContent=registering?"Vytvořit účet →":"Přihlásit se →";
  document.querySelector("#auth-switch").textContent=registering?"Už máte účet? Přihlásit se":"Ještě nemáte účet? Vytvořit účet";
  authMessage.textContent="";
}
function openAuth(mode){setAuthMode(mode);authOverlay.hidden=false;document.body.style.overflow="hidden";}
function closeAuth(){authOverlay.hidden=true;document.body.style.overflow="";}
document.querySelectorAll("[data-auth]").forEach(button=>button.addEventListener("click",()=>openAuth(button.dataset.auth)));
document.querySelector("#auth-close").addEventListener("click",closeAuth);
authOverlay.addEventListener("click",event=>{if(event.target===authOverlay)closeAuth();});
document.querySelector("#auth-switch").addEventListener("click",()=>setAuthMode(authMode==="login"?"register":"login"));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!authOverlay.hidden)closeAuth();});
authForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const submit=document.querySelector("#auth-submit");
  const form=new FormData(authForm);
  const payload={email:form.get("email"),password:form.get("password")};
  if(authMode==="register")payload.displayName=form.get("displayName");
  submit.disabled=true;submit.textContent="Pracuji…";authMessage.textContent="";
  try{
    const response=await fetch("/api/auth/"+(authMode==="register"?"register":"login"),{
      method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(payload)
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Požadavek se nepodařilo dokončit.");
    authMessage.style.color="#347c58";
    authMessage.textContent=data.notice||"Přihlášení proběhlo úspěšně.";
    await refreshSession();
    setTimeout(closeAuth,900);
  }catch(error){authMessage.style.color="#9b563f";authMessage.textContent=error.message;}
  finally{submit.disabled=false;submit.textContent=authMode==="register"?"Vytvořit účet →":"Přihlásit se →";}
});
async function refreshSession(){
  try{
    const response=await fetch("/api/auth/me",{credentials:"same-origin"});
    const data=await response.json();
    const indicator=document.querySelector("#user-indicator");
    if(data.user){indicator.hidden=false;indicator.textContent=data.user.displayName||data.user.email;}
    else indicator.hidden=true;
  }catch{}
}
refreshSession();
