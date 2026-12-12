import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {resolve,sep} from "node:path";
import {chromium} from "playwright-core";
import worker,{cycle} from "./worker.js";
import {fixture} from "./test_db.mjs";

const env=Object.assign(fixture(),{SCHEMA:"induced",NOISE:"0.15",FORGE_ROUNDS:"1"});
for(let i=1;i<=31;i++) await cycle(env,"h"+i);
const browser=await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="http://town.test") return route.abort();
    if(url.pathname.startsWith("/api/"))return route.fulfill({json:await (await worker.fetch(new Request(url),env)).json()});
    const file=resolve("public",url.pathname==="/"?"index.html":url.pathname.slice(1));
    if(!file.startsWith(resolve("public")+sep)||!existsSync(file))return route.fulfill({status:404});
    return route.fulfill({path:file});
  });
  for(const width of [390,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto("http://town.test/");
    for(const name of ["overview","lab","brain","town","analysis","cases","ledger","people"]) {
      await page.locator('#nav a[href="#'+name+'"]').click();
      await page.locator('#nav a[href="#'+name+'"][aria-current=page]').waitFor();
      assert(!/\bNaN\b|\bundefined\b/.test(await page.locator("main").innerText()),name);
      if(name==="town")await page.getByText("District councils",{exact:true}).waitFor();
    }
    await page.locator("tr[data-home]").first().click();
    await page.getByText("Plans and memory",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
    console.log(width,"eight views and household detail passed");
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
