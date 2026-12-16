// Optional isolated browser smoke test. Requires Playwright installed in the
// caller's environment and a separately running local/test frontend URL.
// It deliberately blocks all remote requests and never performs writes.
const assert=require('node:assert/strict');
let playwright;
try{playwright=require('playwright');}catch{console.error('Playwright is not installed. Install it in a disposable test environment and provision its browser there.');process.exit(2);}
const baseURL=process.env.BADUMA_TEST_URL;
if(!baseURL){console.error('Set BADUMA_TEST_URL to an isolated local/test frontend URL (never production).');process.exit(2);}
(async()=>{
 const browser=await playwright.chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Keep the smoke test offline from live services and production data.
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===new URL(baseURL).origin)return route.continue();
  return route.abort('blockedbyclient');
 });
 const response=await page.goto(baseURL,{waitUntil:'domcontentloaded',timeout:20000});
 assert.ok(response&&response.ok(),`Frontend returned ${response?.status()}`);
 await page.locator('body').waitFor();
 assert.equal(await page.locator('body').innerText().then(t=>t.trim().length>0),true,'Page should render visible content');
 assert.deepEqual(errors,[],'No uncaught browser exceptions');
 await page.screenshot({path:process.env.BADUMA_SCREENSHOT||'browser-smoke.png',fullPage:true});
 await browser.close();
 console.log('Passed isolated offline browser smoke: HTTP response, visible content, no uncaught exceptions; screenshot saved. This does not test backend interactions.');
})().catch(error=>{console.error(error);process.exitCode=1;});
