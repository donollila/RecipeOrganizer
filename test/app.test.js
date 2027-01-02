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
// diet rules: [ingredient lines, gf, veg, vegan, df, keto]
const J=await T.evaluate(()=>[
 ['2 cups flour|1 egg','no yes no yes no'],['1 cup almond flour|2 eggs|1/4 cup butter','yes yes no no yes'],['1 lb ground beef|1 tbsp soy sauce','no no no yes yes'],
 ['1 eggplant|2 tbsp olive oil|1 butternut squash','yes yes yes yes check'],['1 cup coconut milk|1 tbsp peanut butter|1 lb green beans','yes yes yes yes yes'],['2 cups chicken broth|1 cup rice','check no no yes no'],
 ['2 cups vegetable broth|1 cauliflower','check yes yes yes yes'],['1 cup oats|2 tbsp honey','check yes no yes no'],['6 corn tortillas|1 tsp sugar','yes yes yes yes no'],['1 tsp sugar|1 lb salmon','yes no no yes check'],
 ['1 cup buckwheat groats|1 cup gluten-free pasta','yes yes yes yes no'],['4 hamburger buns|4 veggie burgers','no yes check check no'],['1 cup [?]','check check check check check'],['1 stick butter|8 oz oyster mushrooms','yes yes no no yes']
].map(([l,w])=>{const r={serves:4,ings:l.split('|').map(__logic.parseIng)},g=['gf','veg','vegan','df','keto'].map(d=>__logic.diet(r,d).state).join(' ');return g===w?'':l+': got '+g+', want '+w}).filter(Boolean));
console.log(J);assert.equal(J.length,0);
const gf=await T.evaluate(()=>['flour','bread flour','panko breadcrumbs','soy sauce','spaghetti','egg noodles','couscous','pizza dough','beer','chicken broth','flour tortillas','hamburger buns','rolled oats','graham crackers'].flatMap(n=>__logic.swapsFor(n).map(s=>s[0])).filter(s=>__logic.judge('gf',s)!=='ok'));assert.deepEqual(gf,[],'a suggested swap still has gluten');
const diets=async()=>{const p=await mk(false);await p.click('text=Banana bread');assert.match(await p.textContent('.diets'),/Not gluten free/);await shot(p,'diet0');
 await p.click('.diets >> text=Not gluten free');await p.click('text=Swap them all');assert.match(await p.textContent('.list'),/gluten-free 1-to-1 flour/);assert.equal(await p.locator('.diets .d-yes:has-text("Gluten free")').count(),1);
 await p.click('[aria-label="Swap sugar"]');await p.fill('#swn','monk fruit sweetener');await p.press('#swn','Enter');assert.match(await p.textContent('.list'),/instead of sugar/);
 await p.click('[aria-label="Swap flour"]');await wide(p,'diet');await shot(p,'diet');
 await p.click('text=Groceries only');await p.click('text=Edit');await p.fill('#e-name','Banana loaf');await p.click('text=Save recipe');assert.match(await p.textContent('.list'),/gluten-free 1-to-1 flour/);
 await p.click('nav button >> nth=1');const g=await p.textContent('main');assert.match(g,/gluten-free 1-to-1 flour 1½ cups/);assert.match(g,/monk fruit/);
 await p.click('nav button >> nth=0');await p.selectOption('#fd','gf');assert(await p.locator('.card:has-text("Banana loaf")').count());await p.selectOption('#fd','keto');assert.equal(await p.locator('.card:has-text("Banana loaf")').count(),0);await p.selectOption('#fd','');
 const names=()=>p.locator('.card b').allTextContents(),back=()=>p.click('nav button >> nth=0');
 await p.click('text=Weeknight beef chili');await p.click('.seg >> text=Great');await p.click('.seg >> text=Hard');await p.selectOption('#rcat','+new');await p.fill('#ncat','Game day <b>');await p.press('#ncat','Enter');assert.equal(await p.inputValue('#rcat'),'Game day <b>');await shot(p,'about');
 await back();await p.click('text=Garlic mashed');await p.click('.seg >> text=Good');await back();
 await p.fill('#q','game');assert.deepEqual(await names(),['Weeknight beef chili']);await p.fill('#q','great hard beef');assert.equal((await names()).length,1);await p.fill('#q','zzz');await p.click('text=Clear search');assert.equal((await names()).length,5);
 await p.selectOption('#sort','rate');assert.deepEqual((await names()).slice(0,2),['Weeknight beef chili','Garlic mashed potatoes']);await p.selectOption('#fr','none');assert.equal((await names()).length,3);await p.selectOption('#fr','');await p.selectOption('#fl','Hard');assert.deepEqual(await names(),['Weeknight beef chili']);
 await p.click('text=Weeknight');await p.click('text=Edit');await p.fill('#e-name','Chili');await p.click('text=Save recipe');await p.reload();assert.match(await p.textContent('.card:has-text("Chili")'),/Great, Hard/);
 await wide(p,'list');await shot(p,'list');await p.click('text=Banana loaf');await p.click('.diets button >> nth=1');await p.click('text=Mark as not vegetarian');assert.match(await p.textContent('.note'),/yourself/);assert.deepEqual(p.errs,[])};
const ready=async()=>{const p=await mk(false),day=n=>p.evaluate(n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},n),set=async(i,v)=>{await p.fill(i,v);await p.dispatchEvent(i,'change')};
 await p.click('text=Banana bread');await set('#rd',await day(2));await set('#rt','17:00');assert.equal(await p.textContent('#rstart'),'3:25 PM');
 const steps=await p.locator('ol.list li').allTextContents();assert.match(steps[1],/3:40 PM/);assert.match(steps[2],/4:40 PM/);await wide(p,'ready');await shot(p,'ready');
 await p.reload();await p.click('text=Weeknight beef chili');assert.notEqual(await p.inputValue('#rd'),await day(2));
 await p.click('nav button >> nth=0');await p.click('text=Banana bread');assert.equal(await p.inputValue('#rt'),'17:00');
 await set('#rt','00:30');assert.equal(await p.textContent('#rstart'),'10:55 PM');
 await set('#rd',await day(0));await p.click('text=/^Ready at \\d/');assert.equal(await p.locator('header .note').count(),0);
 await set('#rd',await day(2));await set('#rt','17:00');
 const B='[aria-label="Change time for step 1 of Banana bread"]';await p.click(B);await p.click('[aria-label="More time"]');assert.equal(await p.textContent('#rstart'),'3:24 PM');
 await p.fill('#stm','40');await p.press('#stm','Tab');assert.equal(await p.textContent('#rstart'),'3:00 PM');await p.click('[aria-label="More time"]');assert.equal(await p.inputValue('#stm'),'45');await p.click('[aria-label="Less time"]');assert.equal(await p.inputValue('#stm'),'40');await wide(p,'time');await shot(p,'time');
 assert.match(await p.textContent('ol.list'),/The recipe says 15 min/);await p.reload();await p.click('text=Banana bread');assert.equal(await p.textContent('#rstart'),'3:00 PM');
 await p.click(B);await p.click('text=Use 15 min');assert.equal(await p.textContent('#rstart'),'3:25 PM');
 await p.click('nav button >> nth=2');assert.equal(await p.inputValue('#mt'),'18:30');
 const C='[aria-label="Change time for step 1 of Lemon roast chicken"]';await p.click(C);await p.fill('#stm','25');await p.press('#stm','Tab');assert.equal(await p.textContent('.big'),'4:30 PM');
 await p.selectOption('#pace','1.5');assert.match(await p.textContent(C),/^25 min/);await wide(p,'dtime');await shot(p,'dtime');assert.deepEqual(p.errs,[])};
const share=async()=>{const p=await mk(false);
 await p.click('text=Weeknight beef chili');await p.fill('#rnote','Needs more heat 🌶 <b>x</b>');
 await p.click('[aria-label="Edit step 2"]');await p.fill('#se-t','Brown the beef well.');await p.fill('#se-n','Use the big pot');await p.click('text=Move up');await p.click('.main:text("Done")');
 let st=await p.locator('ol.list li').allTextContents();assert.match(st[0],/Brown the beef well\..*Use the big pot/s);assert.match(st[1],/Dice the onion/);
 await p.click('text=Add a step');await p.click('.main:text("Done")');assert.equal(await p.locator('ol.list li').count(),3);
 await p.click('text=Add a step');await p.fill('#se-t','Top with cheese.');await shot(p,'stepedit');await wide(p,'stepedit');await p.click('.main:text("Done")');assert.equal(await p.locator('ol.list li').count(),4);
 await p.click('[aria-label="Edit step 2"]');await p.click('.del:text("Remove")');assert.equal(await p.locator('ol.list li').count(),3);await p.click('text=Undo');assert.equal(await p.locator('ol.list li').count(),4);
 await p.click('[aria-label="More servings"]');
 await p.click('text=Share');await p.waitForSelector('#pdfa');await shot(p,'share');await wide(p,'share');
 const[dn]=await Promise.all([p.waitForEvent('download'),p.click('#pdfa')]);assert.equal(dn.suggestedFilename(),'Weeknight-beef-chili.pdf');const f=await dn.path();assert.equal(fs.readFileSync(f).subarray(0,5).toString(),'%PDF-');if(out)fs.copyFileSync(f,out+'/r.pdf');
 const link=n=>p.evaluate(n=>{const d=JSON.parse(localStorage['recipe-organizer-1']).recipes.find(r=>r.name==='Weeknight beef chili');return __logic.makeLink(d,n)},n),l=await link(true);console.log('link length',l.length);
 const g=await mk(false);await g.goto(l);await g.waitForSelector('text=Save to my recipes');const body=await g.textContent('main');assert.match(body,/Needs more heat 🌶 <b>x<\/b>/);assert.match(body,/Serves 7/);await wide(g,'incoming');await shot(g,'incoming');
 await g.click('text=Save to my recipes');assert.equal(await g.inputValue('#rnote'),'Needs more heat 🌶 <b>x</b>');assert.equal(await g.inputValue('[data-serv]'),'7');
 await g.goto(l);await g.click('text=Save to my recipes');assert.equal(await g.evaluate(()=>JSON.parse(localStorage['recipe-organizer-1']).recipes.length),6);
 const h=await mk(false);await h.goto(await link(false));await h.waitForSelector('text=Save to my recipes');assert(!/big pot|more heat/.test(await h.textContent('main')));
 await h.goto(l.slice(0,-40));await h.waitForSelector("text=This recipe link doesn't work");await h.click('text=Go to my recipes');
 const bad=await h.evaluate(async()=>{const e=o=>'#r=j.'+btoa(JSON.stringify(o));const x=await __logic.readLink(e({v:1,n:'X',c:5,s:'9e9',p:'constructor',i:[['a','<b>','n',{}],5],t:[['t','x',1,9999,7]]}));return[x.cat,x.serves,x.pic??null,x.ings.length,x.ings[0].u,x.steps[0].min,x.steps[0].oven,await __logic.readLink('#r=z.AAAA'),await __logic.readLink('#r=')]});assert.deepEqual(bad,['Other',100,null,1,'',5,600,null,null]);
 // the PDF can be added back in as a recipe
 await h.click('text=Add a recipe');await h.setInputFiles('#file',{name:'r.pdf',mimeType:'application/pdf',buffer:fs.readFileSync(f)});await h.waitForSelector('.pages li');
 await p.click('[aria-label="More servings"]');assert.equal(await p.locator('#sharebox').count(),0);
 for(const x of[p,g,h])assert.deepEqual(x.errs,[])};
const list=async()=>{const p=await mk(false),has=n=>p.locator(`main li:has(b:text-is("${n}"))`).count(),nav=i=>p.click('nav button >> nth='+i),count=()=>p.locator('main li').count();
 await nav(1);const full=await count();assert.equal(await p.locator('text=Clear all').count(),2);
 await p.click('[aria-label="Got milk"]');assert.equal(await has('milk'),1);await p.check('#autoclear');assert.equal(await has('milk'),0);await shot(p,'list1');await wide(p,'groc');
 await p.click('[aria-label="Got butter"]');assert.equal(await has('butter'),0);await p.click('text=Undo');assert.equal(await has('butter'),1);
 await p.click('[aria-label="Remove garlic"]');assert.equal(await has('garlic'),0);await p.reload();assert.equal(await count(),full-2);
 await p.fill('#xn','napkins');await p.press('#xn','Enter');await p.click('[aria-label="Got napkins"]');assert.equal(await has('napkins'),0);
 // a new recipe brings back only what it needs
 await nav(0);await p.click('text=Weeknight beef chili');await p.click('text=Add to dinner');await nav(1);assert.match(await p.textContent('main li:has(b:text-is("garlic"))'),/garlic 3 cloves/);assert.equal(await has('milk'),0);
 await p.click('text=Clear all >> nth=1');assert.equal(await count(),0);await shot(p,'list2');await p.click('text=Undo');assert.equal(await has('garlic'),1);
 await p.click('text=Clear all >> nth=0');await nav(2);assert.equal(await p.locator('.dish').count(),4);
 await nav(0);await p.click('text=Banana bread');await p.click('text=Groceries only');await nav(1);assert.equal(await count(),8);await p.click('text=Clear all >> nth=0');assert.equal(await count(),0);
 await p.click('text=Bring back cleared items');assert(await count()>full);
 await nav(2);const st=()=>p.locator('ol.list li').count(),n=await st();await p.click('ol.list .tick >> nth=0');assert.equal(await st(),n);await p.check('#hidedone');assert.equal(await st(),n-1);await p.click('ol.list .tick >> nth=0');assert.equal(await st(),n-2);await p.click('text=Undo');assert.equal(await st(),n-1);await wide(p,'dinnerclear');await shot(p,'dclear');
 assert.equal(await p.locator('text=Clear all').count(),2);await p.click('text=Clear all >> nth=1');assert.equal(await p.locator('.dish').count(),0);await p.click('text=Undo');assert.equal(await p.locator('.dish').count(),4);assert.equal(await st(),n-1);
 await p.click('text=Clear all >> nth=0');await nav(1);assert.equal(await count(),0);assert.deepEqual(p.errs,[])};
await Promise.all([withClaude(),without(),diets(),ready(),share(),list()]);
await b.close();srv.close();console.log('all passed')})().catch(e=>{console.error(e);process.exit(1)});
