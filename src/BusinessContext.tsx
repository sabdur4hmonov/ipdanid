import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { App as NativeApp } from "@capacitor/app";
import { Preferences } from "@capacitor/preferences";
import { customerApi } from "./customer-api";
import { DEFAULT_STOREFRONT, type StorefrontSettings, type Announcement } from "./business-types";
const KEY="iprasm.storefront.v1";
type Snapshot={ settings:StorefrontSettings;announcements:Announcement[] };
const BusinessContext=createContext({settings:DEFAULT_STOREFRONT,announcements:[] as Announcement[],refresh:async()=>{}});
export const useBusiness=()=>useContext(BusinessContext);
const valid=(value:unknown):value is Snapshot=>{
  const v=value as Snapshot;
  return Boolean(v && v.settings && typeof v.settings.brandName==="string" && v.settings.homeTitle && Number.isSafeInteger(v.settings.revision) && Array.isArray(v.announcements) && v.announcements.length<=100 && v.announcements.every(a=>typeof a.id==="string"&&typeof a.title==="string"&&typeof a.body==="string"&&Number.isFinite(a.endsAt)&&Number.isFinite(a.startsAt)&&["news","promotion"].includes(a.kind)));
};
export function BusinessProvider({children}:{children:ReactNode}) {
  const [snapshot,setSnapshot]=useState<Snapshot>({settings:DEFAULT_STOREFRONT,announcements:[]});
  const refresh=useCallback(async()=>{
    if (!navigator.onLine) return;
    try {
      const next=await customerApi.request<Snapshot>("/storefront",undefined,"");
      if(!valid(next))return;
      setSnapshot(next);
      const value=JSON.stringify(next);
      if(Capacitor.isNativePlatform())await Preferences.set({key:KEY,value});else localStorage.setItem(KEY,value);
    }catch{/* Core offline artwork must not be interrupted by commerce connectivity. */}
  },[]);
  useEffect(()=>{
    let alive=true;
    void (async()=>{
      try {
        const value=Capacitor.isNativePlatform() ? (await Preferences.get({key:KEY})).value : localStorage.getItem(KEY);
        if(value){const cached=JSON.parse(value);if(alive&&valid(cached))setSnapshot(cached);}
      }catch{/* Defaults remain usable when optional cache is missing. */}
      if(alive)await refresh();
    })();
    const visible=()=>{if(document.visibilityState==="visible")void refresh();};
    window.addEventListener("online",visible);document.addEventListener("visibilitychange",visible);
    const timer=window.setInterval(visible,60000);
    const resume=Capacitor.isNativePlatform()?NativeApp.addListener("appStateChange",state=>{if(state.isActive)void refresh();}):undefined;
    return ()=>{alive=false;window.clearInterval(timer);window.removeEventListener("online",visible);document.removeEventListener("visibilitychange",visible);void resume?.then(h=>h.remove());};
  },[refresh]);
  return <BusinessContext.Provider value={{...snapshot,refresh}}>{children}</BusinessContext.Provider>;
}
