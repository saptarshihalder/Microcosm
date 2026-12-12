import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {resolve,sep} from "node:path";
import {chromium} from "playwright-core";
import worker,{cycle} from "./worker.js";
import {fixture} from "./test_db.mjs";

const env=Object.assign(fixture(),{REGION:"1",SCHEMA:"induced",NOISE:"0.15",FORGE_ROUNDS:"1"});
for(let i=1;i<=50;i++) await cycle(env,"h"+i);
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
      if(name==="town")for(const panel of ["District councils","Regional food market","Household decisions"])
        await page.getByText(panel,{exact:true}).waitFor();
      if(name==="brain")await page.getByText("Skill performance over time",{exact:true}).waitFor();
      if(name==="analysis")await page.getByText("Pay forecasts",{exact:true}).waitFor();
      assert(await page.locator("body").evaluate(b=>b.scrollWidth<=innerWidth),name+" overflow");
    }
    await page.locator("tr[data-home]").first().click();
    await page.getByText("Plans and memory",{exact:true}).waitFor();
    await page.getByText("Today's choice",{exact:true}).waitFor();
    assert(!/\bNaN\b|\bundefined\b/.test(await page.locator("#drawer").innerText()));
    await page.keyboard.press("Escape");
    console.log(width,"eight views and household detail passed");
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
