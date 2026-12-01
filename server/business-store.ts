import { randomUUID } from "node:crypto";
import type { CustomerStore } from "./customer-store";
import { DomainError } from "./store";
import { DEFAULT_STOREFRONT, type StorefrontSettings, type Announcement } from "../src/business-types";
const clean = (v: unknown, max: number) => {
  if (typeof v !== "string" || v.trim().length > max) throw new DomainError("Invalid business settings");
  return v.trim();
};
export class BusinessStore {
  constructor(private store: CustomerStore) {
    store.db.exec(`CREATE TABLE IF NOT EXISTS storefront_settings(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS announcements(id TEXT PRIMARY KEY,data TEXT NOT NULL,active INTEGER NOT NULL);`);
    store.db.prepare("INSERT OR IGNORE INTO storefront_settings VALUES(1,0,?)").run(JSON.stringify(DEFAULT_STOREFRONT));
  }
  settings(): StorefrontSettings {
    const row=this.store.db.prepare("SELECT revision,data FROM storefront_settings WHERE id=1").get()!;
    return { ...JSON.parse(String(row.data)), revision: Number(row.revision) };
  }
  private transaction<T>(fn: () => T) {
    this.store.db.exec("BEGIN IMMEDIATE");
    try { const result=fn();this.store.db.exec("COMMIT");return result; }
    catch(error) {this.store.db.exec("ROLLBACK");throw error;}
  }
  private audit(actor: string, action: string, id: string) {
    this.store.db.prepare("INSERT INTO audit VALUES(?,?,?,?,?)").run(randomUUID(),actor,action,id,new Date().toISOString());
  }
  saveSettings(actor: string, input: StorefrontSettings): StorefrontSettings {
    if (!input || !Number.isSafeInteger(input.revision) || typeof input.deliveryEnabled !== "boolean" || !Number.isSafeInteger(input.deliveryFeeMinor) || input.deliveryFeeMinor < 0 || input.deliveryFeeMinor > 100_000_000 || !input.homeTitle)
      throw new DomainError("Invalid business settings");
    const next: StorefrontSettings = {
      revision: input.revision+1, brandName: clean(input.brandName,60), sellerName: clean(input.sellerName,100),
      sellerPhone: clean(input.sellerPhone,40), paymentDetails: clean(input.paymentDetails,500), pickupAddress: clean(input.pickupAddress,300),
      deliveryEnabled: input.deliveryEnabled, deliveryFeeMinor: input.deliveryFeeMinor,
      homeTitle: {uz:clean(input.homeTitle.uz,100),ru:clean(input.homeTitle.ru,100),en:clean(input.homeTitle.en,100)},
    };
    if (!next.brandName || (next.sellerPhone && !/^\+?[\d ()-]{7,40}$/.test(next.sellerPhone))) throw new DomainError("Invalid business settings");
    return this.transaction(() => {
      const changed=this.store.db.prepare("UPDATE storefront_settings SET revision=?,data=? WHERE id=1 AND revision=?").run(next.revision,JSON.stringify(next),input.revision);
      if (!changed.changes) throw new DomainError("Settings changed in another window",409);
      this.audit(actor,"storefront.update","1"); return next;
    });
  }
  announcements(includeInactive=false, now=Date.now()): Announcement[] {
    const rows=this.store.db.prepare("SELECT data,active FROM announcements ORDER BY rowid DESC LIMIT 100").all();
    return rows.map(r=>({...JSON.parse(String(r.data)),active:Boolean(r.active)} as Announcement))
      .filter(a=>includeInactive || (a.active && a.startsAt<=now && a.endsAt>now));
  }
  publish(actor: string, input: Omit<Announcement,"id"|"active">) {
    if (!input || !["news","promotion"].includes(input.kind) || !Number.isSafeInteger(input.startsAt) || !Number.isSafeInteger(input.endsAt) || input.endsAt<=input.startsAt || input.endsAt<=Date.now() || input.endsAt-input.startsAt>90*86400000)
      throw new DomainError("Invalid announcement");
    const item: Announcement={id:randomUUID(),active:true,title:clean(input.title,120),body:clean(input.body,2000),kind:input.kind,startsAt:input.startsAt,endsAt:input.endsAt};
    if (!item.title || !item.body) throw new DomainError("Invalid announcement");
    return this.transaction(()=>{this.store.db.prepare("INSERT INTO announcements VALUES(?,?,1)").run(item.id,JSON.stringify(item));this.audit(actor,"announcement.publish",item.id);return item;});
  }
  revoke(actor: string, id: string) {
    return this.transaction(()=>{const r=this.store.db.prepare("UPDATE announcements SET active=0 WHERE id=?").run(id);if(!r.changes)throw new DomainError("Announcement not found",404);this.audit(actor,"announcement.revoke",id);return {revoked:true};});
  }
}
