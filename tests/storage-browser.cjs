const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.FORGE_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=path.join(root,url.pathname==='/'?'index.html':url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader("Cache-Control","no-store");
 res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':'text/html');
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.FORGE_CHROME,args:['--no-sandbox']});
 const errors=[];
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,timezoneId:'Europe/London'});
  const page=await context.newPage(),url='http://127.0.0.1:'+server.address().port;
  page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.evaluate(()=>{generate();navigate('Shopping')});
  const saved=await page.evaluate(()=>localStorage.getItem(KEY));
  assert.equal(JSON.parse(saved).week.l.length,3);
  const verify=async(name,test)=>{
   try{assert.equal(await page.evaluate(test,saved),true);console.log('PASS',name)}
   catch(e){console.error('FAIL',name,e.message.slice(0,100));process.exitCode=1}
   await page.evaluate(data=>localStorage.setItem(KEY,data),saved);await page.reload();
  };
  await verify('shopping ticks, meal changes, favourite and reset roll back on storage failure',async saved=>{
   const old=Storage.prototype.setItem;
   try{
    Storage.prototype.setItem=()=>{throw Error('storage')};
    const same=()=>JSON.stringify(state)===saved&&localStorage.getItem(KEY)===saved;
    check('banana',true);if(!same())return false;
    openMeal(0);toggleFavourite();if(!same())return false;
    changeMeal(0);if(!same()||detail.r.id!==state.week.b.id)return false;
    closeDetail();reset();return same()&&/could not save/i.test(message);
   }finally{Storage.prototype.setItem=old}
  });
  await verify('restore reports storage failure without replacing the plan',async saved=>{
   const old=Storage.prototype.setItem,s={...state,cal:1900};
   try{
    Storage.prototype.setItem=()=>{throw Error('quota')};
    await restore({text:async()=>JSON.stringify({schema:1,state:s})});
   }finally{Storage.prototype.setItem=old}
   return /could not save/i.test(message)&&JSON.stringify(state)===saved&&localStorage.getItem(KEY)===saved;
  });
  await verify('empty meals, mismatched categories and excluded ingredients cannot replace data',async saved=>{
   for(const alter of [s=>s.week.b.ingredients={},s=>s.week.b=s.week.d,s=>s.excluded=[Object.keys(s.week.d.ingredients)[0]]]){
    const input=JSON.parse(saved);alter(input);
    await restore({text:async()=>JSON.stringify({schema:1,state:input})});
    if(localStorage.getItem(KEY)!==saved||JSON.stringify(state)!==saved)return false;
   }
   return true;
  });
  const other=await context.newPage();await other.goto(url);
  await other.evaluate(()=>check('banana',true));
  await page.evaluate(()=>check('oats',true));
  const kept=await page.evaluate(()=>JSON.parse(localStorage.getItem(KEY)).checked);
  if(kept.join()!=='banana'){process.exitCode=1;console.error('FAIL stale tab overwrote newer ticks')}
  else console.log('PASS simultaneous tabs preserve the newer shopping list');
  await other.close();await page.reload();
  await page.evaluate(()=>{localStorage.setItem(KEY,'{"week":{"l":null}}')});await page.reload();
  if(!await page.evaluate(()=>localStorage.getItem(KEY)==='{"week":{"l":null}}'&&document.body.innerText.includes('Export original data'))){
   console.error('FAIL unreadable data changed or not available');process.exitCode=1
  }else console.log('PASS unreadable plan preserved for recovery');
  await page.evaluate(data=>restore({text:async()=>JSON.stringify({schema:1,state:JSON.parse(data)})}),saved);
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await context.setOffline(true);await page.reload();
  assert.equal(await page.evaluate(()=>JSON.stringify(state)),saved);
  assert.deepEqual(errors,[]);console.log('PASS valid recovery followed by offline reload');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
