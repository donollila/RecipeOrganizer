// node test/app.test.js  (needs playwright). Serves the folder and drives the app.
const{chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.env.SHOTS;
const PAGE=(h)=>`<body style="margin:0;background:#fbf8f0;width:900px;height:1150px;font:25px/1.5 Georgia"><div style="padding:60px;transform:rotate(.6deg)">${h}</div>`;
const P1=PAGE('<h1>Grandma\'s Beef Stew</h1><p>Serves 6</p><h2>Ingredients</h2>'+['2 lb beef chuck, cubed','1/4 cup flour','3 tablespoons olive oil','2 onions, chopped','4 cups beef broth','5 carrots, sliced','1 1/2 tsp salt'].join('<br>'));
const P2=PAGE('<h2>Directions</h2><p>1. Chop the onions and slice the carrots.</p><p>2. Toss the beef with flour. Brown in the oil for 10 minutes.</p><p>3. Add the broth and onions. Cover and simmer for 1 1/2 to 2 hours.</p><p>4. Add the carrots and salt. Simmer 30 minutes more.</p>');
(async()=>{
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':/js$/.test(f)?'text/javascript':/html$/.test(f)?'text/html':'application/octet-stream'});r.end(d||'')})}).listen(0);
const F='http://127.0.0.1:'+srv.address().port+'/',b=await chromium.launch();
const mk=async(claude,cap=2,o={})=>{const{defaultBrowserType,...ip}=devices['iPhone 14'];const c=await b.newContext({...ip,deviceScaleFactor:1,...o}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await c.route(/fonts\.g|cdnjs/,r=>/pdf/.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(root+'/lib/pdf/'+r.request().url().split('/').pop())}):r.continue());
 if(claude)await p.addInitScript(cap=>{const log=window.__log=[];const s=async(i,o)=>{log.push(['text',o.images.length]);return{text:'PAGETEXT'+log.length}};s.limits=async()=>({images:{maxCount:cap}});s.json=async(i,o)=>{log.push(['json',o.images?.length||0,(i.match(/PAGETEXT/g)||[]).length]);return{found:true,name:'Pancakes <img src=x onerror=alert(1)>',category:'Breakfast',serves:4,ingredients:['2 cups flour','1 egg'],steps:[{text:'Mix '+'very '.repeat(150)+'well',minutes:10,hands_on:true,estimated:true},{text:'Bake',minutes:20,hands_on:false,oven_f:350}]}};window.claude={use:async()=>s}},cap);
 await p.goto(F);return p};
const shot=(p,n)=>out&&p.screenshot({path:out+'/'+n+'.png',fullPage:true});
const wide=async(p,n)=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(w[0]<=w[1],'overflow '+n+w)};
const q=await mk(false);await q.setContent(P1);const im=async(h)=>{const c=await b.newPage({viewport:{width:900,height:1150}});await c.setContent(h);const x=await c.screenshot({type:'jpeg',quality:80});await c.close();return x};
const files=[{name:'1.jpg',mimeType:'image/jpeg',buffer:await im(P1)},{name:'2.jpg',mimeType:'image/jpeg',buffer:await im(P2)}];
const withClaude=async()=>{const p=await mk(true);
 await p.click('text=Add a recipe');
 for(let i=0;i<5;i++){await p.setInputFiles('#file',files[i%2]);await p.waitForSelector(`text=Page ${i+1} >> nth=0`);await p.waitForFunction(n=>document.querySelectorAll('.pages li').length===n,i+1)}
 await wide(p,'pages');await shot(p,'pages');
 await p.click('text=Move up >> nth=0');await p.click('.pages button:text("Remove") >> nth=4');assert.equal(await p.locator('.pages li').count(),4);
 await p.reload();await p.click('text=Add a recipe');await p.waitForFunction(()=>document.querySelectorAll('.pages li').length===4);
 await p.click('[data-a=readpages]');await p.waitForSelector('#e-name');
 assert.deepEqual(await p.evaluate(()=>__log),[['text',2],['text',2],['json',0,2]]);
 const clip=()=>p.evaluate(()=>[...document.querySelectorAll('textarea')].every(t=>t.scrollHeight<=t.clientHeight+1));assert(await clip(),'text clipped');
 await p.fill('#s-t1','Bake '.repeat(200));assert(await clip());await wide(p,'edit');await shot(p,'edit');
 await p.click('text=Save recipe');assert.equal(await p.locator('.orig img').count().then(async n=>n||(await p.waitForSelector('.orig img'),p.locator('.orig img').count())),4);
 assert.equal(await p.textContent('.amt'),'2 cups');for(let i=0;i<4;i++)await p.click('[aria-label="More servings"]');assert.equal(await p.textContent('.amt'),'4 cups');
 await p.fill('[data-serv]','6');await p.press('[data-serv]','Tab');assert.equal(await p.textContent('.amt'),'3 cups');await wide(p,'recipe');await shot(p,'servings');
 await p.click('text=Add to dinner');await p.click('nav button >> nth=1');assert.match(await p.textContent('main'),/flour 3 cups/);
 await p.click('nav button >> nth=2');assert.equal(await p.inputValue('[data-serv] >> nth=3'),'6');await wide(p,'dinner');await shot(p,'dinner');
 await p.click('nav button >> nth=0');await p.click('.card >> nth=0');await p.click('text=Back to 4');assert.equal(await p.textContent('.amt'),'2 cups');
 assert.deepEqual(p.errs,[])};
const without=async()=>{const p=await mk(false);await p.click('text=Add a recipe');await p.setInputFiles('#file',files);await p.waitForFunction(()=>document.querySelectorAll('.pages li').length===2);
 await p.click('[data-a=readpages]');await p.waitForSelector('#e-name',{timeout:50000});
 console.log(await p.evaluate(()=>{const d=JSON.parse(localStorage['recipe-organizer-1']).draft;return{name:d.name,serves:d.serves,ings:d.ings,steps:d.steps}}));await shot(p,'local');
 assert.match(await p.inputValue('#e-name'),/Stew/);assert.deepEqual(p.errs,[])};
const T=await mk(false);console.log(JSON.stringify(await T.evaluate(()=>[
 `Banana Muffins\nMakes 12\n3 ripe bananas\n1 1/2 cups flour\n1 egg\nPreheat oven to 350 degrees. Mash the bananas and stir in the rest. Bake for 20-25 minutes. Cool 10 minutes.`,
 `Slow Cooker Pork\n\nYou'll need:\n• 3 lb pork shoulder\n• Salt and pepper\n• 1 cup BBQ sauce\n\nMethod\nRub the pork with salt and pepper.\n\nCook on low for 8 hours.\n\nShred and toss with sauce.\n\nNotes\nFreezes well.`].map(__logic.parseText)),null,1));
const s=await mk(false,2,{viewport:{width:360,height:700}});for(const i of[0,1,2]){await s.click('nav button >> nth='+i);await wide(s,i)}
await Promise.all([withClaude(),without()]);
await b.close();srv.close();console.log('all passed')})().catch(e=>{console.error(e);process.exit(1)});
