import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {resolve,sep} from "node:path";
import {chromium} from "playwright-core";
import worker,{cycle,feed} from "./worker.js";
import {fixture} from "./test_db.mjs";

const env=Object.assign(fixture(),{REGION:"1",LOCAL_SKILLS:"1",SCHEMA:"induced",NOISE:"0.15",FORGE_ROUNDS:"1"});
for(let i=1;i<=50;i++) await cycle(env,"h"+i);
const day=await feed(env,20);
const older=day.items.find(it=>it.day<50 && it.citizen!=null);
const browser=await chromium.launch({channel:"chrome",args:["--use-angle=swiftshader"]});
try {
  const page=await browser.newPage({reducedMotion:"reduce"}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="http://town.test") return route.abort();
    if(url.pathname.startsWith("/api/"))return route.fulfill({json:await (await worker.fetch(new Request(url),env)).json()});
    const file=resolve("public",url.pathname==="/"?"index.html":url.pathname==="/scene"?"scene.html":url.pathname.slice(1));
    if(!file.startsWith(resolve("public")+sep)||!existsSync(file))return route.fulfill({status:404});
    return route.fulfill({path:file});
  });
  for(const width of [390,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto("http://town.test/");
    // A first visit opens the tour; it moves page by page and can be skipped at any stop.
    if(width===390){
      await page.locator("#tour").getByText("Tour, stop 1 of 8",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Next",exact:true}).click();
      await page.locator('#nav a[href="#town"][aria-current=page]').waitFor();
      await page.getByRole("button",{name:"Skip tour",exact:true}).click();
      assert(await page.locator("#tour").isHidden());
    }
    for(const name of ["overview","lab","brain","town","analysis","cases","ledger","people"]) {
      await page.locator('#nav a[href="#'+name+'"]').click();
      await page.locator('#nav a[href="#'+name+'"][aria-current=page]').waitFor();
      assert(!/\bNaN\b|\bundefined\b/.test(await page.locator("main").innerText()),name);
      if(name==="town")for(const panel of ["District councils","Regional food market","Household decisions"])
        await page.getByText(panel,{exact:true}).waitFor();
      if(name==="brain"){
        await page.getByText("Skill performance over time",{exact:true}).waitFor();
        await page.getByText("Checks before settlement",{exact:true}).waitFor();
      }
      if(name==="analysis")await page.getByText("Pay forecasts",{exact:true}).waitFor();
      assert(await page.locator("body").evaluate(b=>b.scrollWidth<=innerWidth),name+" overflow");
    }
    await page.locator("tr[data-home]").first().click();
    await page.getByText("Plans and memory",{exact:true}).waitFor();
    await page.getByText("Today's choice",{exact:true}).waitFor();
    await page.getByText("Free time",{exact:true}).waitFor();
    assert(!/\bNaN\b|\bundefined\b/.test(await page.locator("#drawer").innerText()));
    await page.keyboard.press("Escape");
    await page.locator('#nav a[href="#town"]').click();
    await page.getByRole("button",{name:"3D view",exact:true}).click();
    const scene=page.frameLocator("#three iframe");
    await scene.locator("#hud nav").waitFor();
    assert.equal(await scene.locator("#date").innerText(),"Day 50");
    assert.match(await scene.locator("#weather").innerText(),new RegExp(day.town.current.population+" people"));
    await scene.locator("#seek").fill("3600");
    await scene.getByText("22:00",{exact:true}).waitFor();
    assert.equal(await scene.locator("#clock").getAttribute("aria-description"),"0 residents walking");
    await scene.locator("#world").click({position:{x:Math.round(width*.47),y:460}});
    await scene.locator("#detail").filter({hasText:"Resting indoors"}).waitFor();
    await scene.locator("#dismiss").click();
    await scene.locator("#seek").fill("2975");
    await scene.getByText("19:13",{exact:true}).waitFor();
    assert.match(await scene.locator("#clock").getAttribute("aria-description"),/^[1-9]\d* residents? walking$/);
    await scene.locator("#seek").fill("900");
    await scene.getByText("10:00",{exact:true}).waitFor();
    await scene.locator("#speed").click();
    assert.equal(await scene.locator("#speed").innerText(),"8×");
    await scene.locator("#sync").click();
    assert.equal(await scene.locator("#speed").innerText(),"1×");
    await scene.locator("#pause").click();
    assert.equal(await scene.locator("#pause").getAttribute("aria-label"),"Resume animation");
    await scene.locator("#light").click();
    assert.equal(await scene.locator("#light").getAttribute("aria-label"),"Daylight");
    assert.equal(await scene.locator('[data-key="market"] + [data-key="ai"]').innerText(),"AI Desk");
    for(const key of ["market","ai","rail","all","home"]) {
      const button=scene.locator('[data-key="'+key+'"]');
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"),"true");
      if(key==="ai"){
        assert.equal(await scene.locator("#name").innerText(),env.MODEL);
        assert.match(await scene.locator("#detail").innerText(),/regular cases correct/);
        await scene.getByRole("button",{name:"Inside the AI"}).waitFor();
      } else if(key==="rail"&&day.town.departures.length) {
        await scene.getByRole("button",{name:"Watch departure"}).waitFor();
      } else await scene.locator("#card").waitFor({state:"hidden"});
    }
    await scene.locator("#world").click({position:{x:Math.round(width*.47),y:460}});
    await scene.locator("#inspect").waitFor();
    assert.match(await scene.locator("#kind").innerText(),/home 1 /i);
    assert(!/\bNaN\b|\bundefined\b/.test(await scene.locator("#card").innerText()));
    await scene.getByRole("button",{name:"Follow resident"}).click();
    assert.equal(await scene.locator("#pause").getAttribute("aria-label"),"Pause animation");
    await scene.locator("#replay").click();
    await scene.locator("#destination").waitFor();
    await scene.locator("#pause").click();
    await scene.locator("#inspect").click();
    await page.locator("#three").waitFor({state:"hidden"});
    await page.locator("#drawer").getByText("Plans and memory",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await page.locator('[data-site="hall"]').click();
    await page.getByRole("button",{name:"Visit the AI desk"}).click();
    await scene.locator('[data-key="ai"][aria-pressed="true"]').waitFor();
    await scene.getByRole("button",{name:"Inside the AI"}).click();
    await page.locator("#three").waitFor({state:"hidden"});
    await page.locator('#nav a[href="#brain"][aria-current=page]').waitFor();
    console.log(width,"eight views, 3D village, AI desk, replay and household detail passed");
  }
  await page.goto("http://town.test/?home=1#people");
  await page.locator("#drawer").getByText("Plans and memory",{exact:true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.has("home"),false);
  await page.addInitScript(()=>Object.defineProperty(window,"WebGL2RenderingContext",{value:undefined}));
  await page.goto("http://town.test/scene#ai");
  await page.locator("#hud nav").waitFor();
  assert.equal(await page.locator("#name").innerText(),env.MODEL);
  assert.ok(await page.locator("#world").evaluate(c=>c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255));
  await page.getByRole("button",{name:"Back to the map"}).click();
  await page.locator('#nav a[href="#town"][aria-current=page]').waitFor();
  await page.locator('[data-site="water"]').click();
  await page.getByText("Water board",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[data-site="ai"]').click();
  await page.getByRole("button",{name:"Visit the AI desk"}).waitFor();
  await page.keyboard.press("Escape");
  await page.locator('#nav a[href="#cases"]').click();
  await page.locator('[data-id="'+older.id+'"]').first().click();
  await page.getByRole("button",{name:"Replay in 3D"}).click();
  const historical=page.frameLocator("#three iframe");
  await historical.locator("#destination").waitFor();
  assert.match(await historical.locator("#kind").innerText(),new RegExp("day "+older.day+" .*home "+(older.citizen+1)+"$","i"));
  await historical.locator("#destination").filter({hasText:/At the AI desk/}).waitFor({timeout:35000});
  await historical.locator("#destination").filter({hasText:/Correct|Incorrect|No reply/}).waitFor();
  await page.getByRole("button",{name:"Close 3D"}).click();
  await page.route("**/api/feed?lite=1",async route=>{
    const stale=await feed(env,1,2147483647,true);
    stale.town.updated=new Date(Date.now()-90*60000).toISOString();
    await route.fulfill({json:stale});
  });
  await page.goto("http://town.test/scene");
  await page.getByText(/Update overdue/).waitFor();
  assert.equal(await page.locator("#seek").inputValue(),"3600");
  console.log("Software renderer, historical case replay, water board and stale clock passed");
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
