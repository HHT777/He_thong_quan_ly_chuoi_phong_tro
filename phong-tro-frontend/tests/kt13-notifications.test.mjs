import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { mountInbox, inboxMeta, notificationTime, verifiedTarget } from "../src/modules/notifications/inbox-view.mjs";
import { mountNotificationBell } from "../src/layout/notification-bell.mjs";
import { tabForRoute } from "../src/core/route-policy.mjs";
const tenant={vai_tro:"KHACH_THUE"},owner={vai_tro:"CHU_TRO"};
const tabs=[inboxMeta,{route:"/tenant/incidents",roles:["KHACH_THUE"]},{route:"/operations/incidents",roles:["CHU_TRO"]}];
const allowed=(route,user)=>Boolean(tabForRoute(tabs,route,user));
const row=(id="TEST")=>({ma_thong_bao:id,loai_thong_bao:"TEST",noi_dung:"TEST CONTENT",thoi_diem_tao:"2026-10-31T05:06:00Z",da_doc:false,target:null});
const settle=()=>new Promise(resolve=>setTimeout(resolve,10));
function dom(t){
 const d=new JSDOM("<main></main>",{url:"http://localhost/#/notifications/inbox"}),old=globalThis.window;globalThis.window=d.window;t.after(()=>{d.window.close();globalThis.window=old;});return d.window;
}
function harness(t,options={}){
 const w=dom(t),main=w.document.querySelector("main");let unread=options.rows?.length??1,calls=[],navigations=[],offline=options.offline||false;
 const entries=options.rows||[row()];const api={get:async path=>{calls.push(["GET",path]);if(offline)throw Error("TEST NETWORK");if(path.includes("unread-count"))return{data:{unreadCount:unread}};const page=Number(new URL(path,"http://localhost").searchParams.get("page"));const data=options.pages?options.pages[page-1]||[]:entries;return{data:data.map(x=>({...x})),pagination:{total:options.pages?options.pages.flat().length:entries.length,hasNext:options.pages?page<options.pages.length:false}};},patch:async path=>{calls.push(["PATCH",path]);const result=options.patch?await options.patch(path):null;unread=path.endsWith("read-all")?0:Math.max(0,unread-1);return result||{data:{unreadCount:unread}};}};
 const render=()=>mountInbox({main,api,user:options.user||tenant},{routeAllowed:allowed,navigate:r=>navigations.push(r)});
 return{w,main,api,calls,navigations,render,find:s=>main.querySelector(s),online:()=>{offline=false;}};
}
test("KT13 actual inbox and role policy expose the same shared route to both roles",()=>{
 for(const user of [tenant,owner])assert.equal(tabForRoute(tabs,"/notifications/inbox",user)?.id,"inbox");
 assert.equal(tabForRoute(tabs,"/operations/incidents",tenant),undefined);
 const tab=readFileSync(new URL("../src/modules/notifications/inbox.tab.js",import.meta.url),"utf8");assert.match(tab,/\.\.\.inboxMeta/);assert.match(tab,/mountInbox\(context, \{ navigate: go, routeAllowed \}\)/);
});
test("KT13 DOM renders padded dates unread state and escapes XSS without browser storage",async t=>{
 const h=harness(t,{rows:[{...row(),noi_dung:'<img src=x onerror="bad">',ma_thong_bao:'"><script>bad</script>'}]});
 h.w.Storage.prototype.setItem=()=>assert.fail("No browser storage");await h.render();
 assert.equal(h.find("script"),null);assert.equal(h.find("img"),null);assert.match(h.find("[data-list]").textContent,/<img/);assert.match(h.find("time").textContent,/31\/10\/2026 12:06/);
 assert.match(h.find("[data-count]").textContent,/1 chưa đọc/);assert.equal(h.find("[data-count]").getAttribute("aria-live"),"polite");
 assert.equal(h.w.document.querySelectorAll("label[for]").length,2);assert.equal(notificationTime(null),"—");
});
test("KT13 DOM loading empty network error retry and pagination use real APIs",async t=>{
 const h=harness(t,{offline:true,pages:[[row("ONE")],[row("TWO")]]});await h.render();assert.match(h.find("[data-message]").textContent,/TEST NETWORK/);assert.equal(h.find(".inbox-empty"),null);
 h.online();h.find("[data-refresh]").click();await settle();assert.equal(h.main.querySelectorAll("[data-notification]").length,1);h.find("[data-more]").click();h.find("[data-more]").click();await settle();
 assert.equal(h.main.querySelectorAll("[data-notification]").length,2);assert.equal(h.calls.filter(([method,path])=>method==="GET"&&path.includes("page=2")).length,1);
});
test("KT13 DOM empty inbox and owner regression use the same implementation",async t=>{
 const h=harness(t,{rows:[],user:owner});await h.render();assert.match(h.find(".inbox-empty").textContent,/Hộp thư đang trống/);assert.equal(h.find("[data-read-all]").disabled,true);
});
test("KT13 DOM mark-read updates server unread and blocks double click",async t=>{
 let resolve;const h=harness(t,{rows:[row("ONE"),row("TWO")],patch:()=>new Promise(r=>resolve=r)});await h.render();const button=h.find("[data-open]");button.click();button.click();h.main.querySelector('[data-notification="TWO"] p').click();
 assert.equal(h.calls.filter(([m])=>m==="PATCH").length,1);assert.equal(h.find("[data-open]").disabled,true);
 resolve({data:{}});await settle();assert.match(h.find("[data-list]").textContent,/Đã đọc/);assert.match(h.find("[data-count]").textContent,/1 chưa đọc/);assert.equal(h.calls.some(([m,p])=>m==="GET"&&p.includes("unread-count")),true);
});
test("KT13 DOM optimistic read and mark-all rollback on error without navigating",async t=>{
 const h=harness(t,{patch:async()=>{throw Error("TEST PATCH FAILURE");}});await h.render();h.find("[data-open]").click();await settle();
 assert.match(h.find("[data-list]").textContent,/Chưa đọc/);assert.match(h.find("[data-count]").textContent,/1 chưa đọc/);assert.match(h.find("[data-message]").textContent,/TEST PATCH FAILURE/);
 h.find("[data-read-all]").click();await settle();assert.match(h.find("[data-list]").textContent,/Chưa đọc/);assert.equal(h.navigations.length,0);
});
test("KT13 DOM only follows server ownership-verified incident destinations and role-allowed tabs",async t=>{
 const target={route:"/tenant/incidents",resourceType:"incident",verified:true};
 const h=harness(t,{rows:[{...row("GOOD"),target},{...row("BAD"),target:{route:"/finance/bills",verified:true}}]});await h.render();
 h.main.querySelector('[data-notification="BAD"] [data-open]').click();await settle();assert.equal(h.navigations.length,0);
 h.main.querySelector('[data-notification="GOOD"] [data-open]').click();await settle();assert.deepEqual(h.navigations,["/tenant/incidents"]);
 for(const bad of [{route:"javascript:bad",verified:true},{...target,verified:false},{...target,route:"/operations/incidents"}])assert.equal(verifiedTarget({target:bad},tenant,allowed),null);
});
test("KT13 DOM owner mark-all updates the mounted bell using the server count",async t=>{
 const h=harness(t,{rows:[row("ONE"),row("TWO")],user:owner});await h.render();
 const root=h.w.document.createElement("div");root.innerHTML='<button id="headerNotificationBtn"><span id="unreadNotificationDot" hidden></span><span data-unread-count aria-live="polite"></span></button>';h.w.document.body.append(root);
 const events=new h.w.AbortController();mountNotificationBell({root,api:h.api,navigate:()=>{},signal:events.signal});await settle();assert.equal(root.querySelector("[data-unread-count]").textContent,"2");
 h.find("[data-read-all]").click();h.find("[data-read-all]").click();await settle();assert.equal(root.querySelector("[data-unread-count]").textContent,"0");assert.match(h.find("[data-count]").textContent,/0 chưa đọc/);assert.equal(h.calls.filter(([m,p])=>m==="PATCH"&&p.endsWith("read-all")).length,1);events.abort();
});
test("KT13 DOM 401 follows session disposal without navigating or displaying a session error",async t=>{
 let finish;const h=harness(t,{patch:()=>new Promise((_,reject)=>{finish=()=>{h.w.dispatchEvent(new h.w.Event("isk19:session-expired"));reject(Object.assign(Error("EXPIRED"),{status:401}));};})});await h.render();h.find("[data-open]").click();finish();await settle();assert.equal(h.navigations.length,0);assert.doesNotMatch(h.find("[data-message]").textContent,/EXPIRED/);
});
test("KT13 DOM bell for both roles uses server count, routes to inbox and refreshes after read",async t=>{
 const w=dom(t);for(const user of [tenant,owner]){
  const root=w.document.createElement("div");root.innerHTML='<button id="headerNotificationBtn"><span id="unreadNotificationDot" hidden></span><span data-unread-count aria-live="polite"></span></button>';w.document.body.append(root);
  let count=3,calls=0,navigated;const events=new w.AbortController();
  const refresh=mountNotificationBell({root,signal:events.signal,navigate:r=>{assert.equal(allowed(r,user),true);navigated=r;},api:{get:async p=>{assert.equal(p,"/v1/notifications/unread-count");calls++;return{data:{unreadCount:count}};}}});
  await settle();assert.equal(root.querySelector("[data-unread-count]").textContent,"3");root.querySelector("button").click();assert.equal(navigated,"/notifications/inbox");
  count=0;w.dispatchEvent(new w.Event("isk19:notifications-changed"));await settle();assert.equal(root.querySelector("[data-unread-count]").textContent,"0");assert.equal(root.querySelector("#unreadNotificationDot").hidden,true);
  events.abort();const before=calls;w.dispatchEvent(new w.Event("focus"));await settle();assert.equal(calls,before);await refresh();root.remove();
 }
});
