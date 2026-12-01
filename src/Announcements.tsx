import { useState, useEffect } from "react";
import type { Locale } from "./core/types";
import { useBusiness } from "./BusinessContext";
import { businessText } from "./business-i18n";
export function Announcements({locale}:{locale:Locale}) {
  const {announcements}=useBusiness();
  const [dismissed,setDismissed]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem("iprasm.dismissed-news")||"[]").filter((s:unknown)=>typeof s==="string").slice(-200);}catch{return [];}});
  const [promos,setPromos]=useState(()=>localStorage.getItem("iprasm.promotions")==="yes"),[now,setNow]=useState(Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);const event=()=>setPromos(localStorage.getItem("iprasm.promotions")==="yes");window.addEventListener("iprasm-promotions",event);return ()=>{clearInterval(timer);window.removeEventListener("iprasm-promotions",event);};},[]);
  return <div className="announcement-list" data-testid="announcements">{announcements.filter(a=>a.active&&a.startsAt<=now&&a.endsAt>now&&!dismissed.includes(a.id)&&(a.kind==="news"||promos)).map(a=><article key={a.id} className="announcement"><div><strong>{a.title}</strong><p>{a.body}</p></div><button aria-label={businessText(locale,"dismiss")} onClick={()=>setDismissed(old=>{const next=[...old,a.id].slice(-200);localStorage.setItem("iprasm.dismissed-news",JSON.stringify(next));return next;})}>×</button></article>)}</div>;
}
export function PromotionPreference({locale}:{locale:Locale}) {
  const [allowed,setAllowed]=useState(()=>localStorage.getItem("iprasm.promotions")==="yes");
  return <label className="promotion-preference"><input type="checkbox" checked={allowed} onChange={e=>{setAllowed(e.target.checked);localStorage.setItem("iprasm.promotions",e.target.checked?"yes":"no");window.dispatchEvent(new Event("iprasm-promotions"));}}/>{businessText(locale,"promotional")}</label>;
}
