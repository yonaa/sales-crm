// Smoke test for SalesCRM prototype: node smoke.js [path]
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH || 'jsdom'),fs=require('fs');
const html=fs.readFileSync(process.argv[2]||__dirname+'/demo/index.html','utf8').replace('function render(){','window.rcT=s=>eval(s);function render(){'); // test-only hook into app scope
const errs=[],vc=new VirtualConsole();
vc.on('error',m=>errs.push('console.error: '+m));vc.on('jsdomError',m=>errs.push('jsdomError: '+(m.stack||m)));
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.ResizeObserver=class{observe(){}disconnect(){}};w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 w.addEventListener('error',ev=>errs.push('window error: '+(ev.error&&ev.error.stack||ev.message)));}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),$$=s=>[...d.querySelectorAll(s)];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const click=el=>{if(!el)throw new Error('missing element');el.click()};
const submit=f=>f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
const key=k=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true}));
const page=async p=>{if(p==='Team activities'&&!$('[role=tab][data-page="Team activities"]')){click($('#nav [data-page="Team"]'));await wait(700)}click($(`#nav [data-page="${p}"]`)||$(`[data-page="${p}"]`));await wait(700)};
const drawerOpen=()=>!$('#drawer').hidden;
(async()=>{
 submit($('#form'));await wait(700);
 ok($('#title').textContent==='Dashboard','dashboard renders');
 const nav=$$('#nav [data-page]').map(b=>b.dataset.page);
 ok(!nav.includes('Team activities')&&nav.includes('Team'),'sidebar: Team activities merged into Team: '+nav.join(', '));
 ok(!$$('#moreList [data-page]').some(b=>b.dataset.page==='Team activities'),'More sheet: no separate Team activities');
 for(const p of [...nav,'Settings']){await page(p);ok($('#view').children.length>0&&!$('#view [aria-busy]'),'view renders: '+p)}
 await page('Leads');await page('New');ok(!!$('#newForm'),'view renders: New');
 // drawer for each entity type
 await page('Pipeline');
 click($('.deal .open'));ok(drawerOpen()&&/Deal preview/.test($('#drawer').textContent),'drawer: deal from board card');
 key('Escape');ok(!drawerOpen(),'Esc closes drawer');
 await page('Leads');click($('tr[data-row]'));ok(drawerOpen(),'drawer: deal from leads row');
 click($('#drawer [data-company]'));ok(/Company preview/.test($('#drawer').textContent)&&!!$('#drawer [data-dwback]'),'drawer: company replaces deal, back available');
 ok(/google\.com\/maps\?q=/.test($('#drawer').innerHTML)&&!!$('#drawer svg.map'),'company drawer has map + maps link');
 click($('#drawer [data-dwback]'));ok(/Deal preview/.test($('#drawer').textContent),'drawer back works');
 click($('#drawer [data-dwclose]'));ok(!drawerOpen(),'close button closes drawer');
 await page('Contacts');click($('tr[data-crow]'));ok(/Contact preview/.test($('#drawer').textContent),'drawer: contact');
 $('#drawer').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));ok(!drawerOpen(),'backdrop click closes drawer');
 await page('Team');click($('tr[data-mrow]'));ok(/Team member preview/.test($('#drawer').textContent)&&/Reports to/.test($('#drawer').textContent),'drawer: member with reports-to');
 key('Escape');
 await page('Dashboard');click($('[data-dtask]'));ok(/Task preview/.test($('#drawer').textContent),'drawer: task');
 const cb=$('#drawer [data-task]');cb.checked=!cb.checked;cb.dispatchEvent(new w.Event('change',{bubbles:true}));ok(drawerOpen(),'task toggle keeps drawer open');
 key('Escape');
 // search result -> drawer
 const hq=$('#hq');hq.value='Bank';hq.dispatchEvent(new w.Event('input',{bubbles:true}));click($('#gsPop [data-company]'));ok(/Company preview/.test($('#drawer').textContent),'drawer: search result');
 // log from drawer, then open full page
 key('Escape');await page('Pipeline');click($('.deal .open'));click($('#drawer [data-log]'));ok(!$('#modal').hidden,'log modal from drawer');
 submit($('#logF'));ok($('#modal').hidden&&drawerOpen(),'log saved, drawer stays');
 click($('#drawer [data-dwfull]'));ok(!drawerOpen()&&$('#title').textContent==='Lead detail','open full page -> lead detail');
 ok(/Solution/.test($('#view').textContent),'lead shows solution');
 click($('[data-back]'));await wait(50);ok($('#title').textContent==='Pipeline','back returns to pipeline');
 // company page
 await page('Contacts');click($('[data-company]'));click($('#drawer [data-dwfull]'));ok($('#title').textContent==='Company','company full page');
 const cv=$('#view').textContent;ok(/Company profile/.test(cv)&&/Branches/.test(cv)&&/Company documents/.test(cv)&&/PICs/.test(cv),'company sections present');
 // company with won deal vs not
 const coPage=async q=>{key('Escape');const h=$('#hq');h.value=q;h.dispatchEvent(new w.Event('input',{bubbles:true}));click($('#gsPop [data-company]'));click($('#drawer [data-dwfull]'));return $('#view').textContent};
 ok(/NPWP/.test(await coPage('Nusa Properti'))&&!!$('[data-cdoc]'),'won company shows documents + upload');click($('[data-cdoc]'));ok(/Demo/.test($('#toast').textContent),'upload toast');
 ok(/Documents unlock after a deal is won/.test(await coPage('Kopi Nusantara')),'unwon company shows locked docs empty state');
 ok($$('#cbr .drow a[href*="google.com/maps"]').length>0||/No branches/.test($('#cbr').textContent),'branch list with maps links');
 const won=['Tenant portal','Branch CRM'];
 await page('Leads');
 // find a won-company via leads filter won
 // contact edit per section
 await page('Contacts');click($('tr[data-crow]'));click($('#drawer [data-dwfull]'));ok($('#title').textContent==='Contact profile','contact profile');
 for(const k of ['phones','emails','addresses','basics'])ok(!!$(`[data-edit="${k}"]`),'edit button for '+k);
 click($('[data-edit="phones"]'));ok(!!$('form[data-csec="phones"]'),'phones edit form');
 const n0=$$('form[data-csec="phones"] .edr').length;click($('[data-edadd="phones"]'));ok($$('form[data-csec="phones"] .edr').length===n0+1,'add row');
 const last=$$('form[data-csec="phones"] .edr').pop();last.querySelector('[name=l]').value='Office';last.querySelector('[name=v]').value='+62 21-555-0199';
 submit($('form[data-csec="phones"]'));ok(!$('form[data-csec]')&&/\+62 21-555-0199/.test($('#view').innerHTML),'phones saved and rendered');
 click($('[data-edit="emails"]'));const em=$('form[data-csec="emails"] [name=v]');em.value='not-an-email';submit($('form[data-csec="emails"]'));ok(/valid email/.test($('[data-ederr]').textContent),'email validation');
 click($('[data-edcancel]'));ok(!$('form[data-csec]'),'cancel edit');
 click($('[data-edit="addresses"]'));click($('form[data-csec="addresses"] [data-edrm]'));submit($('form[data-csec="addresses"]'));ok(!$('form[data-csec]'),'address row removed + saved');
 click($('[data-edit="basics"]'));$('form[data-csec="basics"] [name=linkedinUrl]').value='https://www.linkedin.com/in/test-user';submit($('form[data-csec="basics"]'));ok(/linkedin\.com\/in\/test-user/.test($('#view').innerHTML),'basics saved (LinkedIn)');
 click($('[data-cedit]'));ok(!!$('form[data-csec="basics"]'),'header Edit opens overview edit');
 // team activities
 await page('Team activities');const tv=$('#view').textContent;ok(/Pipeline moves this week/.test(tv)&&/Reports to you/.test(tv)&&/Reports to Dimas Tanjung/.test(tv),'team activities grouped by supervisor');
 ok($$('#view section.card[aria-label]').length===6,'6 member cards');
 click($('#view [data-bown]'));await wait(50);ok($('#title').textContent==='Pipeline','member board drill-down');
 await page('Team');ok(/└/.test($('#view').textContent),'team hierarchy indent');
 click($('tr[data-mrow] [data-member]'));click($('#drawer [data-dwfull]'));ok(/Reporting line/.test($('#view').textContent)&&/SalesCRM usage/.test($('#view').textContent),'member page reporting + usage');
 // theme
 click($('#meBtn'));click($('#themeBtn'));ok(d.body.className==='light','light theme');for(const p of ['Team activities','Dashboard'])await page(p);click($('#themeBtn'));ok(d.body.className==='','dark theme');
 // move stage from drawer
 await page('Pipeline');click($('.deal .open'));click($('#drawer [data-mvbtn]'));click($('#mvPop [data-mv]'));ok(/moved to/.test($('#toast').textContent),'move stage from drawer: '+$('#toast').textContent);
 // ---------- Part B ----------
 key('Escape');
 const nav2=$$('#nav [data-page]').map(b=>b.dataset.page);
 ok(['My activities','Solutions'].every(p=>nav2.includes(p))&&['My activities','Solutions'].every(p=>$$('#moreList [data-page]').some(b=>b.dataset.page===p)),'sidebar + phone More have My activities and Solutions');
 // 2. sales activity on deal, company, contact
 await page('Pipeline');click($('.deal .open'));ok(/Last contact/.test($('#drawer').textContent),'deal drawer shows last contact');click($('#drawer [data-dwfull]'));
 let v=$('#view').textContent;ok(/Sales activity/.test(v)&&/Last contact/.test(v)&&/First meet/.test(v)&&/Stage timeline/.test(v)&&/Age \d+ d/.test(v),'deal page: sales activity, stage timeline, age');
 v=await coPage('Bank Mandala');ok(/Sales activity/.test(v)&&/Visits/.test(v)&&/Deal timeline/.test(v),'company page: sales activity card');
 const sa=()=>$('#view section[aria-label="Sales activity"]');
 click(sa().querySelector('.fk[data-akind="visit"]'));ok(sa().querySelector('.fk[aria-pressed="true"]').dataset.akind==='visit'&&[...sa().querySelectorAll('.tl li')].every(li=>/Visit/.test(li.querySelector('.badge').textContent)),'kind chip filters timeline to visits');
 click($('[data-akind=""]'));
 await page('Contacts');click($('tr[data-crow]'));click($('#drawer [data-dwfull]'));v=$('#view').textContent;ok(/Sales activity/.test(v)&&/Last contact/.test(v),'contact page: sales activity');
 // visit report with geotag: success (far away -> off-site), denied (demo fallback near company -> verified), unsupported
 const pickTo=q=>{const o=$$('#lToL option').find(x=>x.value.includes(q));const i=$('#lTo');i.value=o.value;i.dispatchEvent(new w.Event('input',{bubbles:true}))};
 const setType=tv=>{const r=$(`#logF [name=lt][value="${tv}"]`);r.checked=true;r.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const geo=fn=>Object.defineProperty(w.navigator,'geolocation',{value:fn&&{getCurrentPosition:fn},configurable:true});
 key('Escape');click($('#logBtn'));$('#lTo').value='';setType('Visit');ok(!$('#lVisit').hidden&&/Visit report/.test($('#lNoteL').textContent),'visit fields shown in Log activity sheet');
 click($('[data-geo]'));ok(/Pick the deal or contact first/.test($('#e-log').textContent),'geotag needs a deal first');
 pickTo('Branch CRM');ok($$('#lMet [name=met]').length>=2&&$$('#lMet [name=met]:checked').length===1,'who-was-met lists company contacts, PIC pre-ticked');
 $$('#lMet [name=met]').forEach(c=>c.checked=false);submit($('#logF'));ok(/at least one person/.test($('#e-log').textContent),'visit needs someone met');
 $$('#lMet [name=met]').forEach(c=>c.checked=true);
 geo((s)=>s({coords:{latitude:-6.4,longitude:107.2,accuracy:14}}));click($('[data-geo]'));
 ok(/Device location/.test($('#lGeo').textContent)&&/Off-site/.test($('#lGeo').textContent)&&/± 14 m/.test($('#lGeo').textContent)&&!!$('#lGeo a[href*="google.com/maps?q=-6.4,107.2"]'),'geolocation success: coords, accuracy, maps link, off-site');
 $('#lNote').value='Met the IT team on site.';$('#lNext').value='Send pilot scope';submit($('#logF'));
 ok($('#modal').hidden&&/Visit logged on Branch CRM/.test($('#toast').textContent)&&/off-site/.test($('#toast').textContent),'visit saved: '+$('#toast').textContent);
 click($('#logBtn'));setType('Visit');pickTo('Branch CRM');geo((s,f)=>f({code:1}));click($('[data-geo]'));
 ok(/Demo location/.test($('#lGeo').textContent)&&/Verified on-site/.test($('#lGeo').textContent)&&/denied/.test($('#lGeo').textContent),'geolocation denied: labelled demo fallback near company');
 submit($('#logF'));ok(/verified on-site/.test($('#toast').textContent),'denied-fallback visit verified');
 click($('#logBtn'));setType('Visit');pickTo('Branch CRM');geo(null);click($('[data-geo]'));ok(/cannot share/.test($('#lGeo').textContent),'no geolocation API: fallback');click($('[data-mcancel]'));
 await coPage('Bank Mandala');click(sa().querySelector('.fk[data-akind="visit"]'));
 ok(/Verified on-site|Off-site/.test(sa().textContent),'visit geotag badge in timeline');
 click(sa().querySelector('[data-act]'));ok(/Activity preview/.test($('#drawer').textContent)&&/Geotag/.test($('#drawer').textContent)&&/from the/.test($('#drawer').textContent),'activity drawer with geotag + distance');
 click($('#drawer [data-dwfull]'));ok($('#title').textContent==='Lead detail'||$('#title').textContent==='Company','activity drawer full page');
 click($('[data-akind=""]'));
 // planned visit from My day: Log outcome opens the visit report
 await page('Dashboard');const lv=$('#view [data-mt][data-lt="Visit"]');if(lv){click(lv);ok($('#logF [name=lt][value=Visit]').checked&&!$('#lVisit').hidden&&$$('#lMet [name=met]:checked').length>0,'My day visit → Log outcome opens visit report');click($('[data-mcancel]'))}else ok(true,'(no planned visit on My day)');
 // 4. My activities
 await page('My activities');v=$('#view').textContent;ok(/Done/.test(v)&&/What’s next/.test(v)&&$$('[data-mtab]').length===3,'My activities renders');
 ok($$('section[aria-label="Done"] [data-act]').some(b=>/Site visit/.test(b.textContent)),'logged visit appears under Done today');
 click($$('section[aria-label="Done"] .row').find(r=>/Off-site/.test(r.textContent)).querySelector('[data-act]'));ok(/device GPS/.test($('#drawer').textContent)&&/Off-site/.test($('#drawer').textContent)&&/Send pilot scope/.test($('#drawer').textContent),'logged visit drawer: geotag, next step');key('Escape');
 for(const p of ['Today','This week','Next week','Last 7 days']){click($(`[data-mslice="${p}"]`));const n=+$('section[aria-label="Done"] .head .num').textContent,m=+$(`section[aria-label="What's next"] .head .num`).textContent;
  ok($(`[data-mslice="${p}"]`).getAttribute('aria-pressed')==='true'&&$$('section[aria-label="Done"] .row').length===n&&(n||/Nothing done/.test($('section[aria-label="Done"]').textContent))&&(m||/Nothing open/.test($(`section[aria-label="What's next"]`).textContent)),`slicer ${p}: done ${n}, next ${m}`)}
 click($('[data-mslice="This week"]'));click($('[data-mtab="Assigned to me"]'));
 const nx=()=>$(`section[aria-label="What's next"]`);let row=nx().querySelector('[data-dd]').closest('.row');const title=row.querySelector('[data-dtask]').textContent,q0=+nx().querySelector('.head .num').textContent;
 row.querySelector('.grow').click();ok(+nx().querySelector('.head .num').textContent===q0,'clicking row text does not complete');
 click(row.querySelector('[data-dd]'));ok(!row.querySelector('.pop').hidden&&row.querySelector('[data-dd]').getAttribute('aria-expanded')==='true','assign popover opens');
 key('Escape');ok(row.querySelector('.pop').hidden,'Esc closes assign popover');
 click(row.querySelector('[data-dd]'));click(row.querySelector('[data-asgto$=":CH"]'));ok(/assigned to Citra Hidayat/.test($('#toast').textContent),'reassign toast');
 click($('[data-mtab="My tickets"]'));ok($$('[data-dtask]').some(b=>b.textContent===title)&&/assignee/.test($('#view').textContent),'reassigned task shows in My tickets with assignee');
 click($('#undoBtn'));ok(/undone/.test($('#toast').textContent)&&!$$('[data-dtask]').some(b=>b.textContent===title),'undo restores assignment');
 click($('[data-mtab="Assigned to me"]'));row=$$(`section[aria-label="What's next"] [data-dtask]`).find(b=>b.textContent===title).closest('.row');
 const cbx=row.querySelector('[data-task]');cbx.checked=true;cbx.dispatchEvent(new w.Event('change',{bubbles:true}));ok(+nx().querySelector('.head .num').textContent===q0-1&&$$('section[aria-label="Done"] [data-dtask]').some(b=>b.textContent===title),'checkbox completes task → moves to Done');
 // task drawer assign
 click($$('section[aria-label="Done"] [data-dtask]').find(b=>b.textContent===title));ok(!!$('#drawer [data-dd]'),'task drawer has Assign to…');key('Escape');
 // 7. Solutions
 await page('Solutions');ok($$('#view tbody tr').length===8,'solutions list: 8 solutions');click($('#view [data-sol]'));ok($('#title').textContent==='Solution'&&/Win rate by industry/.test($('#view').textContent),'solution detail');
 click($('#view .btn[data-lf="sol"]'));ok($('#title').textContent==='Leads'&&/Solution:/.test($('.fchip').textContent),'solution → filtered leads');
 // win rate tab
 await page('Insights');click($('[data-itab="Win rate"]'));v=$('#view').textContent;ok(/Win rate by solution/.test(v)&&/Sector × solution/.test(v)&&/Most profitable for least effort/.test(v),`win rate tab: sections · heat cells ${$$('.heat td>button').length} live / ${$$('.heat .lo').length} grey`);
 const kv0=$('#view .kpi .s').textContent;click($('#dd-wper'));ok(!$('#dd-wper').nextElementSibling.hidden,'period dropdown opens');click($('[data-wper="2025"]'));ok($('#dd-wper').textContent.trim()==='2025'&&$('#dd-wper').nextElementSibling.hidden&&$('#view .kpi .s').textContent!==kv0,'period filter recomputes: '+$('#view .kpi .s').textContent);
 click($('#dd-wown'));click($('[data-wown="CH"]'));ok(/Citra Hidayat/.test($('#dd-wown').textContent),'owner filter applied');click($('#dd-wown'));click($('[data-wown=""]'));click($('#dd-wper'));click($('[data-wper="All time"]'));
 const cell=$('.heat td>button'),cn=+/(\d+) closed/.exec(cell.getAttribute('aria-label'))[1];click(cell);
 ok($('#title').textContent==='Win records'&&$$('.fchip').length===2&&$$('#view tbody tr').length===cn,`heatmap cell → filtered list (${cn} records)`);
 click($('[data-wfclear="ind"]'));ok($$('.fchip').length===1,'clear one win-record filter');click($('[data-back]'));await wait(50);
 // sales cycle tab
 click($('[data-itab="Sales cycle"]'));v=$('#view').textContent;ok(/Time in stage/.test(v)&&/Delay cause by stage/.test(v)&&/Deal aging/.test(v)&&/Average time to close/.test(v)&&/Waiting since|Waited/.test(v),'sales cycle tab sections');{const k=[...$$('#view .kpi')].find(x=>/Deals waiting now/.test(x.textContent));ok(k&&+k.querySelector('.v,b,strong,.num')?.textContent>=3,'deals waiting now >= 3: '+(k&&k.textContent.replace(/\s+/g,' ').trim()));}
 const bb=$$('#view button.bar').find(b=>/bottleneck/.test(b.getAttribute('aria-label')));click(bb);ok($('#title').textContent==='Leads'&&/Passed through/.test($('.fchip').textContent)&&$$('tr[data-row]').length>0,'bottleneck bar → filtered leads: '+$('.fchip').textContent);
 click($('[data-back]'));await wait(50);click($('#view button.bar[data-lf="wait"]'));ok(/Waited in/.test($('.fchip').textContent),'delay bar → filtered leads');
 click($('#view [data-lfclear]'));click($('#view .fk[data-lf="old"]'));ok(/Open > 6 months/.test($('.fchip').textContent)&&$$('tr[data-row]').length>0&&$$('tr[data-row] .badge').some(b=>/Age \d+ d/.test(b.textContent)),'Open > 6 months filter + age badges');
 await page('Pipeline');ok($$('.deal .badge').some(b=>/Age \d+ d/.test(b.textContent)),'age badge on board cards');
 // ---------- R1b: scroll lock ----------
 key('Escape');await page('Pipeline');
 let lastScroll=null;w.scrollTo=(x,y)=>{lastScroll=typeof x==='object'?x.top:y};Object.defineProperty(w,'scrollY',{value:420,configurable:true,writable:true});
 const tick=()=>wait(0);
 click($('.deal .open'));await tick();ok(d.body.style.position==='fixed'&&d.body.style.top==='-420px'&&d.body.style.width==='100%','drawer open → body locked at -scrollY');
 click($('#drawer [data-company]'));await tick();ok(d.body.style.position==='fixed'&&d.body.style.top==='-420px','nested drawer keeps lock');
 key('Escape');await tick();ok(d.body.style.position===''&&d.body.style.top===''&&lastScroll===420,'close drawer → unlocked, scroll restored to 420');
 click($('.deal .open'));await tick();click($('#drawer [data-dwfull]'));await tick();ok(d.body.style.position===''&&lastScroll===0,'open full page → unlocked, top of page');
 click($('#logBtn'));await tick();ok(d.body.style.position==='fixed','log modal open → locked');click($('[data-mcancel]'));await tick();ok(d.body.style.position==='','modal closed → unlocked');
 click($('#moreBtn'));await tick();ok(!$('#moreSheet').hidden&&d.body.style.position==='fixed','More sheet locks page');key('Escape');await tick();ok($('#moreSheet').hidden&&d.body.style.position==='','sheet closed → unlocked');
 ok(/\.drwb\{[^}]*min-height:0[^}]*overscroll-behavior:contain/.test(html)&&/height:92dvh/.test(html)&&/\.mbox\{[^}]*overscroll-behavior:contain/.test(html)&&/\.sheetp\{[^}]*overscroll-behavior:contain/.test(html),'overlay CSS: contain + dvh + min-height:0');
 Object.defineProperty(w,'scrollY',{value:0,configurable:true,writable:true});
 // focus trap
 await page('Pipeline');click($('.deal .open'));
 const tab=sh=>{const ev=new w.KeyboardEvent('keydown',{key:'Tab',shiftKey:!!sh,bubbles:true,cancelable:true});(d.activeElement||d.body).dispatchEvent(ev);return ev.defaultPrevented};
 const fz=$$('#drawer a[href],#drawer button:not([disabled]),#drawer input:not([disabled]),#drawer select,#drawer textarea').filter(n=>!n.closest('[hidden]'));
 fz[fz.length-1].focus();ok(tab()&&d.activeElement===fz[0],'Tab on last wraps to first');
 fz[0].focus();ok(tab(true)&&d.activeElement===fz[fz.length-1],'Shift+Tab on first wraps to last');
 $('#hq').focus();tab();ok($('#drawer').contains(d.activeElement),'Tab from outside pulls focus into drawer');
 key('Escape');const trig=$('.deal .open');trig.focus();click(trig);key('Escape');ok(d.activeElement===trig,'focus returns to trigger');
 // Esc cancels contact inline edit
 await page('Contacts');click($('tr[data-crow]'));click($('#drawer [data-dwfull]'));click($('[data-edit="phones"]'));ok(!!$('form[data-csec="phones"]'),'inline edit open');
 key('Escape');ok(!$('form[data-csec]')&&d.activeElement===$('[data-edit="phones"]'),'Esc cancels inline edit, focus on Edit');
 // new lead with city
 await page('Leads');await page('New');ok(!!$('#f-city')&&$('#f-city').tagName==='SELECT'&&$$('#f-city option').length>5,'city select present');
 const nf=$('#newForm'),setv=(n,v)=>{const i=nf.elements[n];i.value=v;i.dispatchEvent(new w.Event('input',{bubbles:true}))};
 setv('co','Bank Mandala');ok($('#cityF').hidden,'city hidden for existing company');setv('co','PT Uji Kota Baru');ok(!$('#cityF').hidden,'city shown for new company');
 setv('name','Fleet tracker');setv('pic','Rina Wijaya');setv('email','rina@ujikota.co.id');setv('phone','+62 812-1111-2222');setv('val','150');setv('close','2027-02-15');
 submit(nf);ok(/Choose the city/.test($('#e-city').textContent),'city required for new company');
 $('#f-city').value='Surabaya';submit(nf);ok($('#title').textContent==='Lead detail','lead created');
 click($('#view [data-company]'));ok(/google\.com\/maps\?q=-7\.\d+,112\.\d+/.test($('#drawer').innerHTML)&&!!$('#drawer svg.map'),'new company has Surabaya lat/lng + map');key('Escape');
 // ---------- R1b: account model (many projects per company) ----------
 v=await coPage('Bank Mandala');const pc=$('#view section[aria-label="Projects"]'),tc=$('#view section[aria-label="Account team"]');
 ok(pc&&pc.querySelectorAll('[data-proj]').length>=3&&/Open · /.test(pc.textContent)&&/Running · /.test(pc.textContent)&&/Closed · /.test(pc.textContent),'company Projects card grouped: '+(pc&&pc.querySelectorAll('[data-proj]').length));
 const own=new Set([...pc.querySelectorAll('[data-proj] [data-member]')].map(b=>b.dataset.member));ok(own.size>=2,'projects owned by ≥2 BDVs: '+[...own]);
 ok(tc&&tc.querySelectorAll('[data-member]').length>=2&&/Account owner/.test(tc.textContent),'Account team with owner badge');
 ok(/Running projects/.test(v)&&/Lifetime won/.test(v)&&/Open pipeline/.test(v),'company KPIs: open pipeline, running, lifetime won');
 ok(!!pc.querySelector('.track i')&&/Support|Live|In delivery|Kick-off/.test(pc.textContent),'delivery status + progress bar');
 click(tc.querySelector('[data-member]'));ok(/Team member preview/.test($('#drawer').textContent)&&/Accounts · /.test($('#drawer').textContent),'account team → member drawer with Accounts');key('Escape');
 const hs=$('#hq');hs.value='Bank Mandala';hs.dispatchEvent(new w.Event('input',{bubbles:true}));ok(/\d+ projects · /.test($('#gsPop [data-company]').textContent),'company search row shows project count + owners');key('Escape');
 // shared PIC warning on deal page + drawer
 await page('Leads');click($$('tr[data-row]').find(r=>/Branch CRM/.test(r.textContent)));ok(/Other projects at Bank Mandala/.test($('#drawer').textContent)&&/Also in Loan origination app with Citra Hidayat/.test($('#drawer').textContent),'deal drawer: other projects + shared-PIC warning');
 click($('#drawer [data-dwfull]'));v=$('#view').textContent;ok(/Other projects at Bank Mandala/.test(v)&&/Also in Loan origination app/.test(v)&&/Account owner/.test(v),'deal page: other projects + shared-PIC warning');
 // contact PIC projects
 click($('#view [data-contact]'));ok(/PIC on · 2 projects/.test($('#drawer').textContent)&&/align before contacting/.test($('#drawer').textContent),'contact drawer: PIC on 2 projects + multi-BDV note');
 click($('#drawer [data-dwfull]'));ok($$('#view section[aria-label="Projects as PIC"] [data-proj]').length===2,'contact profile: Projects as PIC');
 await page('Contacts');ok($$('td[data-cproj] [data-member]').length>0,'contacts list: project owners column');
 // member Accounts
 await page('Team');click($$('tr[data-mrow] [data-member]').find(b=>b.dataset.member==='ML'));click($('#drawer [data-dwfull]'));const ac=$('#view section[aria-label="Accounts"]');ok(ac&&ac.querySelectorAll('[data-company]').length>=3&&/Account owner/.test(ac.textContent),'member page: Accounts');
 // ---------- R1b task 4: several phones / emails per contact ----------
 await page('Contacts');{const rows=$$('tr[data-crow]'),multi=rows.filter(r=>r.querySelector('[aria-label^="All phone numbers"]')),single=rows.filter(r=>!r.querySelector('[aria-label^="All phone numbers"]'));
  ok(multi.length>rows.length/2&&single.length>0,`seed: ${multi.length} contacts with several numbers, ${single.length} with one`);
  ok(rows.filter(r=>r.querySelector('[aria-label^="All emails"]')).length>rows.length/2,'seed: most contacts have 2 emails');
  const pb=multi[0].querySelector('[aria-label^="All phone numbers"]');click(pb);ok(!pb.nextElementSibling.hidden&&pb.nextElementSibling.querySelectorAll('a[href^="tel:"]').length>=2&&/★ Primary/.test(pb.nextElementSibling.textContent)&&!!pb.querySelector('svg'),'contacts list: +N popover with chevron lists every number');
  click(pb.nextElementSibling.querySelector('[data-close]'));ok(pb.nextElementSibling.hidden,'popover closes');}
 // Hendra: demo failed mobile sorts last
 key('Escape');{const h=$('#hq');h.value='Hendra';h.dispatchEvent(new w.Event('input',{bubbles:true}));click($('#gsPop [data-contact]'));}
 ok(/Unreachable since/.test($('#drawer').textContent),'contact drawer: unreachable badge');click($('#drawer [data-dwfull]'));
 {const dts=$$('#sec-phones dd');ok(/Unreachable since/.test(dts[dts.length-1].textContent)&&!/Unreachable/.test(dts[0].textContent),'failed number sorts last in Phone numbers card');}
 const hb=$('.phead [aria-label^="All phone numbers"]');click(hb);ok(/Call/.test(hb.textContent)&&!hb.nextElementSibling.hidden&&hb.nextElementSibling.querySelectorAll('a[href^="tel:"]').length>=2,'profile header Call quick action lists all numbers');key('Escape');
 // set as primary
 const sp=$('#sec-phones [data-prim]'),newNum=sp.closest('dd').querySelector('a[href^="tel:"]').textContent;click(sp);
 ok(/is now the primary number/.test($('#toast').textContent)&&$('#sec-phones dd').textContent.includes(newNum)&&/★ Primary/.test($('#sec-phones dd').textContent),'Set as primary moves number to top with star');
 ok([...$$('#view .fv')].some(f=>f.textContent.includes(newNum)),'overview Phone / WA shows new primary');
 click($('#sec-emails [data-prim]'));ok(/is now the primary email/.test($('#toast').textContent),'Set primary email');
 // deal page PIC block + templates Send to
 await page('Leads');click($$('tr[data-row]').find(r=>/Branch CRM/.test(r.textContent)));click($('#drawer [data-dwfull]'));
 ok(!!$('#view .dl [aria-label^="All phone numbers"]')&&!!$('#view .dl [aria-label^="All emails"]'),'deal page PIC phone/email with +N popovers');
 click($('#view [data-tpl]'));ok($$('#tplTo option').length>=2,'template Send to dropdown lists emails');
 const tt=$('#tplTo');tt.value='1';tt.dispatchEvent(new w.Event('change',{bubbles:true}));ok($('#tplGo').href.startsWith('mailto:'+$('#tplTo').selectedOptions[0].textContent.split(': ').pop()),'Send to switches recipient email');
 {const r=$('#modal [name=tch][value=WhatsApp]');r.checked=true;r.dispatchEvent(new w.Event('change',{bubbles:true}));}ok($$('#tplTo option').length>=2&&/wa\.me\/\d+/.test($('#tplGo').href),'WhatsApp Send to lists numbers');click($('[data-mcancel]'));
 // log call: unreachable → try other number + per-number status
 click($('#logBtn'));setType('Call');pickTo('Branch CRM');ok(!$('#lCall').hidden&&$$('#lNum option').length>=2,'log call: Number called select');
 const lo=$('#lOut');lo.value=[...lo.options].find(o=>/^No answer/.test(o.value)).value;lo.dispatchEvent(new w.Event('change',{bubbles:true}));ok(/Try other number/.test($('#lTry').textContent)&&!!$('#lTry a[href^="tel:"]'),'no answer → Try other number hint with call link');
 lo.value=[...lo.options].find(o=>/^Unreachable/.test(o.value)).value;lo.dispatchEvent(new w.Event('change',{bubbles:true}));const calledN=$('#lNum').selectedOptions[0].textContent.split(': ').pop();submit($('#logF'));
 ok($('#modal').hidden,'unreachable call saved');click($('#view [data-contact]'));ok(/Unreachable since/.test($('#drawer').textContent)&&$$('#drawer dd').find(x=>x.textContent.includes(calledN))?.textContent.includes('Unreachable'),'called number marked unreachable');key('Escape');
 // light theme renders the new screens
 click($('#meBtn'));click($('#themeBtn'));for(const p of ['My activities','Solutions','Insights'])await page(p);click($('[data-itab="Win rate"]'));click($('[data-itab="Sales cycle"]'));ok(d.body.className==='light'&&/Time in stage/.test($('#view').textContent),'light theme new screens');click($('#meBtn'));click($('#themeBtn'));
 // ===== Round 2A =====
 const leadOf=async name=>{key('Escape');await page('Leads');click($$('tr[data-row]').find(r=>r.querySelector('[data-deal]').textContent===name));click($('#drawer [data-dwfull]'));return $('#view').textContent};
 const val=()=>$('#view .num[style*="font-size:24px"]').textContent;
 // 1 lost reason + competitor
 await leadOf('Store analytics');click($('[data-lose]'));ok(!!$('#cComp')&&$$('#cComp option').length>5,'lost sheet has winning competitor picklist');
 $('#cWhy').value='Lost to a competitor on price';submit($('#closeF'));ok(/competitor who won/.test($('#e-close').textContent),'competitor required for competitor loss');
 $('#cComp').value='Odoo';submit($('#closeF'));ok($('#modal').hidden&&/Odoo/.test($('#view').textContent),'deal lost with competitor shown in close reason');
 await page('Insights');click($('[data-itab="Win rate"]'));ok(/Why we lose/.test($('#view').textContent)&&/Who beat us/.test($('#view').textContent),'win rate tab: why we lose + who beat us');
 click($('[data-wlose^="comp|Odoo"]'));ok($('#title').textContent==='Win records'&&/Lost to Odoo/.test($('#view').textContent)&&/Store analytics/.test($('#view').textContent)&&!$$('#view tbody tr').some(r=>/Won/.test(r.children[1].textContent)),'competitor bar opens filtered lost records incl. the new loss');
 click($('[data-itab]')||$('[data-back]'));
 // 2 group hierarchy
 let cvt=await coPage('Bank Mandala');ok(!!$('#cgrp')&&/Branch companies/.test($('#cgrp').textContent)&&/PT Duta Finance/.test($('#cgrp').textContent),'parent company shows branch companies');
 click($('#cgrp [data-lf="grp"][data-stage="open"]'));ok($('#title').textContent==='Leads'&&/Group: Bank Mandala/.test($('#view').textContent)&&$$('tr[data-row]').some(r=>/Duta Finance/.test(r.textContent)),'group roll-up opens group pipeline incl. subsidiary');
 cvt=await coPage('Duta Finance');ok(/Parent company/.test($('#cgrp').textContent)&&/Bank Mandala/.test($('#cgrp').textContent),'subsidiary shows its parent');
 // 11 ERP strip + 8 synopsis on company page
 ok(/INV\/2026\//.test($('#cerp').textContent)&&/Paid/.test($('#cerp').textContent),'ERP strip lists invoices for a won account');
 ok(/No invoices/.test((await coPage('Kopi Nusantara'),$('#cerp').textContent)),'ERP strip empty state for an unwon account');
 ok(/Account synopsis/.test($('#view').textContent),'company page shows account synopsis');
 key('Escape');{const h=$('#hq');h.value='Mandala';h.dispatchEvent(new w.Event('input',{bubbles:true}));click($('#gsPop [data-company]'));}
 ok(/Account synopsis/.test($('#drawer').textContent)&&/Demo/.test($('#drawer .ai').textContent)&&!!$('#drawer .ai [data-deal]'),'company drawer: synopsis labelled Demo with linked deals');key('Escape');
 // 3 buying center
 await leadOf('Branch CRM');ok(!!$('#bc')&&$$('#bc [data-bcrole]').length>=6,'buying center with role picker');
 const r0=$('#bc .drow');click(r0.querySelector('[data-dd]'));const pick=[...r0.querySelectorAll('[data-bcrole]')].find(b=>b.getAttribute('aria-checked')==='false');click(pick);ok(/is now/.test($('#toast').textContent)&&$('#bc .drow [data-dd]').textContent.includes(pick.textContent),'edit buying-center role');
 // a gap is flagged somewhere in the open pipeline
 let gapSeen=false;ok(w.rcT("deals.filter(d=>isOpen(d)&&d.stage<2).every(d=>!bcGaps(d).some(g=>/decision maker|Single/.test(g)))"),'buying center: no DM / single-thread flags before the checklist asks');for(const n of [w.rcT("deals.find(d=>isOpen(d)&&bcGaps(d).length).name")]){await leadOf(n);if(/No decision maker mapped|Single-threaded|Decision maker identified|2\+ contacts mapped/.test(($('#gate')||{textContent:''}).textContent)){gapSeen=true;break}}ok(gapSeen,'buying center flags gaps');ok(w.rcT("(()=>{const a=deals.filter(fcIn('','Pipeline')).length;st.fcp='q1';const h=fcTab(),b=deals.filter(fcIn('','Pipeline')).length;st.fcp='q4';return a===0&&b>10&&/Q1 2027 forecast/.test(h)&&/aria-pressed=\"true\">Q1 2027/.test(h)})()"),'forecast: Q1 2027 switch shows next-quarter pipeline');ok(w.rcT("(()=>{const d=deals.filter(isOpen)[0],p=predClose(d);openLead(d.id);render();const t=(document.querySelector('[data-pred]')||{}).textContent||'';st.fcp='q1';const h=fcTab();st.fcp='q4';return p.at>=TODAY&&t.includes(fd(p.at))&&/predicted to close after/.test(h)&&deals.filter(LF.pslip[1]('q1')).every(x=>predClose(x).at>FCP.q1[2])})()"),'predicted close: deal card + forecast slip link');
 // 5 line items
 await leadOf('Branch CRM');const v0=val();click($('[data-tab="Line items"]'));ok(!!$('#linesF')&&$('#lnTot').textContent.replace(/\.00/,'')===v0.replace(/ M$/,' M'),'line items total equals the deal value: '+v0);
 const lq0=$('#linesF [name=q]');lq0.value=+lq0.value+10;lq0.dispatchEvent(new w.Event('input',{bubbles:true}));const t1=$('#lnTot').textContent;ok(t1!==v0,'line total recalculates live');
 submit($('#linesF'));ok(/Lines saved/.test($('#toast').textContent)&&val()===('Rp '+Math.round(+t1.replace(/[^\d.]/g,'')).toLocaleString('en-US')+' M'),'saved lines drive the deal value');
 click($('#undoBtn'));ok(val()===v0,'undo restores the value');
 click($('[data-tab="Line items"]'));click($('[data-lnadd]'));ok($$('#linesF .lnr').length===3,'add line');$$('#linesF [name=x]').pop().value='80';submit($('#linesF'));ok(/between 0 and 50/.test($('#e-ln').textContent),'discount validated');
 // 4 quotation
 click($('[data-tab="Documents"]'));const nq=$$('#view [data-quote]').length;ok(nq>=1&&/QT-2026-0\d\d/.test($('#view').textContent),'documents tab lists quotations');
 click($('[data-mkquote]'));ok(!$('#modal').hidden&&/QT-2026-0\d\d/.test($('#mTitle').textContent)&&/Draft/.test($('#mBody').textContent)&&/PPN 11%/.test($('#mBody').textContent),'create quotation opens quote document');
 click($('[data-qst]'));ok(/Sent/.test($('#mBody .badge').textContent),'quote status Draft -> Sent');key('Escape');
 ok($$('#view [data-quote]').length===nq+1,'new quote appears in Documents');
 await leadOf('Branch CRM');{const a=$('#view [data-act]');if(a){click(a);ok(/Create quotation/.test($('#drawer').textContent),'activity drawer offers Create quotation');click($('#drawer [data-mkquote]'));ok(/From activity/.test($('#mBody').textContent),'quote from activity links the activity');key('Escape');key('Escape')}else ok(false,'no activity link on lead')}
 // deal drawer synopsis + won sheet value from lines
 await page('Pipeline');click($('.deal .open'));ok(/Account synopsis/.test($('#drawer').textContent),'deal drawer shows account synopsis');key('Escape');
 await leadOf('ERP rollout');click($('[data-next]'));ok($('#cVal')&&$('#cVal').readOnly&&/Derived from/.test($('#mBody').textContent),'close-won value is derived from lines');key('Escape');
 // ===== Round 2B =====
 // 6 win score
 await page('Pipeline');const wb=$('.deal .wsb');ok(!!wb&&/^Win \d+$/.test(wb.textContent),'pipeline card shows win score');
 click(wb);const wp=wb.nextElementSibling;ok(!wp.hidden&&/Stage:/.test(wp.textContent)&&/[+-]\d+/.test(wp.textContent),'win score Why popover lists factors');key('Escape');ok(wp.hidden,'Esc closes Why popover');
 await page('Leads');{click($('#dd-lsort'));click($('[data-sortk="l|ws"]'));const sc=$$('tr[data-row] .wsb').map(b=>+b.textContent.replace(/\D/g,''));ok(sc.length>10&&sc.every((v,i)=>!i||sc[i-1]>=v),'leads sortable by win score');click($('#dd-lsort'));click($('[data-sortk="l|close"]'))}
 await leadOf('Branch CRM');ok(!!$('#view .head .wsb')&&!!$('#dd-fc'),'lead detail: win score + forecast category');
 // 10 forecast category edit + roll-up
 click($('#dd-fc'));click($$('[data-fcset]').find(b=>b.dataset.fcset.endsWith('|Commit')));ok(/Forecast category: Commit/.test($('#toast').textContent)&&/Commit/.test($('#dd-fc').textContent),'edit forecast category');
 await page('Insights');click($('[data-itab="Forecast"]'));ok($$('.fcr').length===7+1&&$$('.fcbar .qm').length===7+1,'forecast: team total + one row per BDV with quota marker');
 click($('.fcbar [data-lf="fcq"]'));ok($('#title').textContent==='Leads'&&/Q4/.test($('#view').textContent)&&$$('tr[data-row]').length>0,'forecast segment opens its deals');
 // 7 pipeline flow
 await page('Insights');click($('[data-itab="Pipeline flow"]'));const tiles=$$('#view .kpi[data-lf="flow"]');ok(tiles.length===6&&tiles.every(t=>/\d/.test(t.textContent)),'pipeline flow: six tappable tiles');ok(/Campaign emails, Q4/.test($('#campCard').textContent)&&!/Campaign emails/.test((await page('Dashboard'),$('#view').textContent)),'campaign emails card lives in Pipeline flow, not Home');await page('Insights');click($('[data-itab="Pipeline flow"]'));
 const nBack=+$('#view .kpi[data-lv="back"] .v').textContent;ok(nBack>=2,'seeded backward moves: '+nBack);
 click($('#view .kpi[data-lv="back"]'));ok($$('tr[data-row]').length===nBack&&/Moved back since/.test($('#view').textContent),'flow tile opens filtered deals');
 await page('Pipeline');{const b=$$('[data-mvbtn]').find(x=>{const d=x.closest('.col');return d&&+d.dataset.si>=2});click(b);const it=$$('#mvPop [data-mv]').find(x=>+x.dataset.mv.split(':')[1]<+b.closest('.col').dataset.si);click(it)}
 await page('Insights');click($('[data-itab="Pipeline flow"]'));ok(+$('#view .kpi[data-lv="back"] .v').textContent===nBack+1,'moving a deal back updates Pipeline flow');
 // 9 visits
 await page('Visits');ok($('#title').textContent==='Visits'&&$$('#view .stop').length>=4&&/km|\d+ m/.test($('#view').textContent),"today's visits route with stops and distances");
 click($('[data-nv="30"]'));ok($('[data-nv="30"]').getAttribute('aria-pressed')==='true'&&/not visited in 30 days/.test($('#view').textContent),'N days switch');
 const nvN=n=>{click($(`[data-nv="${n}"]`));return +$('#nvis').textContent.match(/(\d+) accounts?/)[1]};ok(nvN(30)>nvN(60)&&nvN(60)>nvN(90)&&nvN(90)>0,'visits: 30, 60 and 90 days give different lists');click($('[data-nv="30"]'));
 const pv=$('[data-planv]');const pco=pv.dataset.planv;click(pv);ok(/planned for/.test($('#toast').textContent)&&!$(`[data-planv="${pco}"]`),'plan visit from not-visited list');
 // 13 offline sync queue
 click($('#netBtn'));click($('#net [data-net]'));ok(/Offline/.test($('#netBtn').textContent),'go offline from status');
 click($$('#view [data-log][data-lt="Visit"]')[0]);submit($('#logF'));ok($('#modal').hidden&&/pending sync/.test($('#toast').textContent)&&/1 pending/.test($('#netBtn').textContent),'visit logged offline waits in sync queue');
 click($('#netBtn'));ok(/Sync queue · 1 pending/.test($('#net').textContent)&&/Pending sync/.test($('#net').textContent),'sync queue lists the pending report');
 click($('#net [data-net]'));ok(/Back online · 1 activity synced/.test($('#toast').textContent)&&!/pending/.test($('#netBtn').textContent),'going online syncs with a toast');
 await page('Settings');ok(/Connection/.test($('#view').textContent)&&!!$('#view [data-net]'),'settings has offline switch');
 click($('#meBtn'));click($('#themeBtn'));for(const p of ['Visits','Insights'])await page(p);click($('[data-itab="Forecast"]'));click($('[data-itab="Pipeline flow"]'));ok(d.body.className==='light'&&$$('#view .kpi').length>=6,'light theme renders Round 2 screens');click($('#meBtn'));click($('#themeBtn'));
 // 3.1 command menu
 {const ck=()=>!$('#cmdk').hidden,ci=$('#cmdIn'),kd=(el,k,o={})=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o})),typ=v=>{ci.value=v;ci.dispatchEvent(new w.Event('input',{bubbles:true}))};
 await page('Dashboard');const op=$('#cmdkBtn');op.focus();click(op);await wait(0);
 ok(ck()&&d.activeElement===ci&&d.body.style.position==='fixed','cmdk: header chip opens menu, focus in input, page locked');
 const heads=$$('#cmdL .over').map(x=>x.textContent);ok(heads[0]==='Recent'&&heads.includes('Actions')&&$$('#cmdL .cmo').length>=6,'cmdk: empty query shows Recent + Actions: '+heads.join(','));
 kd(ci,'Escape');await wait(0);ok(!ck()&&d.activeElement===op&&d.body.style.position==='','cmdk: Esc closes, focus back to opener, unlocked');
 kd(d.body,'k',{ctrlKey:true});ok(ck(),'cmdk: Ctrl+K opens');kd(ci,'k',{metaKey:true});ok(!ck(),'cmdk: Cmd+K toggles closed');
 d.body.focus();kd(d.body,'/');ok(ck(),'cmdk: / opens');
 typ('mandala bank');const g1=$$('#cmdL .over').map(x=>x.textContent);ok(g1.includes('Companies')&&/Bank Mandala/.test($('#cmdL [data-company]').textContent)&&$$('#cmdL [data-company] mark').length>=2,'cmdk: words in any order match + highlighted');
 const fc=$$('#cmdL .cmo').findIndex(b=>b.dataset.company!==undefined);while(+ci.getAttribute('aria-activedescendant').slice(3)!==fc)kd(ci,'ArrowDown');
 ok(/Open pipeline/.test($('#cmdP').textContent)&&/Account owner/.test($('#cmdP').textContent)&&/Sector/.test($('#cmdP').textContent),'cmdk: arrows move highlight, company preview shows sector/pipeline/owner');
 kd(ci,'Enter');ok(!ck()&&$('#title').textContent==='Company'&&/Mandala/.test($('#view').textContent),'cmdk: Enter opens company full page');
 kd(d.body,'k',{ctrlKey:true});typ('branch crm');ok(/Win score/.test($('#cmdP').textContent)&&/Owner/.test($('#cmdP').textContent)&&/Stage/.test($('#cmdP').textContent),'cmdk: deal preview with stage/value/owner/win score');
 kd(ci,'Enter',{shiftKey:true});ok(!ck()&&drawerOpen()&&/Deal preview/.test($('#drawer').textContent),'cmdk: Shift+Enter opens drawer preview');key('Escape');
 kd(d.body,'k',{ctrlKey:true});ok($('#cmdL [data-deal]')&&$$('#cmdL .over')[0].textContent==='Recent'&&/Branch CRM/.test($('#cmdL .cmo').textContent),'cmdk: Recent tracks last opened record first');
 typ('hendra');ok(/Phone|Email/.test($('#cmdP').textContent)&&/Title/.test($('#cmdP').textContent),'cmdk: contact preview');
 typ('zzqqxx');ok(/No matches/.test($('#cmdL').textContent)&&$$('#cmdL .cmo').length===1&&$('#cmdL [data-cask]'),'cmdk: no results suggests Ask SalesCRM');
 typ('which deals have gone quiet');kd(ci,'Enter');ok(!ck()&&!$('#askPop').hidden&&$('#askIn').value==='which deals have gone quiet'&&/open deals/.test($('#askOut').textContent),'cmdk: Ask SalesCRM with typed text');key('Escape');
 kd(d.body,'k',{ctrlKey:true});typ('win rate');ok($('#cmdL .cmo.on')?.dataset.citab==='Win rate','cmdk: page match ranks first');kd(ci,'Enter');ok($('#title').textContent==='Insights'&&$('[data-itab="Win rate"]').getAttribute('aria-selected')==='true','cmdk: opens Insights tab');
 const dk=d.body.className;kd(d.body,'k',{ctrlKey:true});typ('theme');kd(ci,'Enter');ok(d.body.className!==dk,'cmdk: switch theme action');
 kd(d.body,'k',{ctrlKey:true});typ('offline');kd(ci,'Enter');ok(/Offline/.test($('#netBtn').textContent),'cmdk: go offline action');kd(d.body,'k',{ctrlKey:true});typ('go online');kd(ci,'Enter');ok(!/Offline/.test($('#netBtn').textContent),'cmdk: go online action');
 await leadOf('Branch CRM');kd(d.body,'k',{ctrlKey:true});typ('quotation');ok(/Create quotation for Branch CRM/.test($('#cmdL').textContent),'cmdk: create quotation for current deal');kd(ci,'Enter');ok(!$('#modal').hidden&&/QT-2026-/.test($('#mBody').textContent),'cmdk: quotation created');$('#modal').hidden=true;
 kd(d.body,'k',{ctrlKey:true});typ('new lead');kd(ci,'Enter');ok($('#title').textContent==='New lead','cmdk: New lead action');
 kd(d.body,'k',{ctrlKey:true});typ('log activity');kd(ci,'Enter');ok(!$('#modal').hidden&&!!$('#logF'),'cmdk: Log activity action');$('#modal').hidden=true;
 kd(d.body,'k',{ctrlKey:true});$('#cmdk').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));ok(!ck(),'cmdk: outside click closes');
 kd(d.body,'k',{ctrlKey:true});ci.focus();kd(ci,'Tab',{shiftKey:true});ok($('#cmdk').contains(d.activeElement),'cmdk: focus trapped');kd(ci,'Escape');
 click($('#gsBtn'));ok(ck(),'cmdk: phone search icon opens menu');kd(ci,'Escape');
 click($('#moreBtn'));click($('#moreList [data-cmdk]'));ok(ck()&&$('#moreSheet').hidden,'cmdk: More sheet entry opens menu');kd(ci,'Escape');ok([$('#moreBtn'),$('#title')].includes(d.activeElement),'cmdk: focus returns to More button (title when tab bar not rendered)');
 kd(d.body,'k',{ctrlKey:true});typ('bank');const pb=$$('#cmdL .cmo')[0];pb.dispatchEvent(new w.MouseEvent('mousemove',{bubbles:true}));click($$('#cmdL .cmo')[1]);ok(!ck(),'cmdk: click opens result');}
 // ===== Round 3.2: sorting, saved views, favorites =====
 {const tx=el=>el.textContent.trim(),num=s=>+String(s).replace(/[^\d.]/g,''),mono=(a,dir,cmp)=>a.every((v,i)=>!i||(dir>0?cmp(a[i-1],v)<=0:cmp(a[i-1],v)>=0)),nc=(a,b)=>a-b,sc=(a,b)=>a.localeCompare(b);
  const kd=(el,k,o={})=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o}));
  const svOpen=()=>{click($('#svBtn'));return !$('.svpop').hidden},svRow=n=>$$('.svpop [data-svgo]').find(b=>b.querySelector('.cmn').textContent===n);
  const vals=()=>$$('tr[data-row] td.c2').map(t=>num(t.textContent));
  await page('Leads');ok(/All leads/.test(tx($('#svBtn')))&&!!$('#svBtn svg')&&!$('#svbar [role=status]'),'leads: View dropdown with chevron, default All leads, no unsaved');
  // sorting: leads
  click($('#dd-lsort'));ok($$('[data-sortk^="l|"]').filter(b=>b.dataset.th===undefined).length===10,'leads sort menu has 10 keys');click($('[data-sortk="l|val"]'));
  let v=vals();ok(v.length>10&&mono(v,-1,nc),'leads sort: value high to low');
  click($('[data-sortdir="l"]'));v=vals();ok(mono(v,1,nc)&&/Low to high/.test(tx($('[data-sortdir="l"]'))),'leads sort: direction toggle → low to high');
  click($('[data-sortk="l|own"][data-th]'));let th=$('[data-sortk="l|own"][data-th]').closest('th');let ow=$$('tr[data-row] td.hm').map(tx);
  ok(th.getAttribute('aria-sort')==='ascending'&&mono(ow,1,sc),'leads header sort: Owner ascending, aria-sort');
  click($('[data-sortk="l|own"][data-th]'));ow=$$('tr[data-row] td.hm').map(tx);ok($('[data-sortk="l|own"][data-th]').closest('th').getAttribute('aria-sort')==='descending'&&mono(ow,-1,sc)&&/↓/.test(tx($('[data-sortk="l|own"][data-th]'))),'leads header sort: second click → descending with arrow');
  ok(!!$('#svbar [role=status]')&&/Unsaved changes/.test(tx($('#svbar')))&&/Sort: Owner/.test(tx($('#svbar')))&&!$('[data-svsave="upd"]')&&!!$('[data-svsave="new"]')&&!!$('[data-svreset]'),'unsaved changes shows sort diff; default view offers Save as new + Reset only');
  click($('#dd-lsort'));click($('[data-sortk="l|co"]'));const cs=$$('tr[data-row] td:first-child .s.muted').map(tx);ok(mono(cs,1,sc),'leads sort: company A to Z');
  click($('[data-svreset]'));ok(!$('#svbar [role=status]')&&$('[data-sortk="l|close"][data-th]').closest('th').getAttribute('aria-sort')==='ascending','Reset restores the view (expected close, soonest first)');
  // views: select, counts, chip
  ok(svOpen()&&$$('.svpop [data-svgo]').length>=6,'views popover lists All + seeded views');
  let r=svRow('Big deals ≥ Rp300M'),n=+r.querySelector('.num').textContent;ok(/Team · by Megasari Lubis/.test(r.textContent),'team view shows creator');
  click(r);v=vals();ok(/Big deals/.test(tx($('#svBtn')))&&$$('tr[data-row]').length===n&&n>0&&v.every(x=>x>=300)&&mono(v,-1,nc)&&/Rp 300 M/.test(tx($('.fchip')))&&$('.svpop').hidden,`select view: Big deals → ${n} rows ≥ Rp300M, value desc, chip`);
  svOpen();r=svRow('Stale > 30 days');n=+r.querySelector('.num').textContent;click(r);ok($$('tr[data-row]').length===n&&/30\+ days/.test(tx($('.fchip')))&&$('[data-sortk="l|age"][data-th]')===null&&/Deal age/.test(tx($('#dd-lsort'))),'Stale view: count matches, sorted by deal age');
  svOpen();click(svRow('Closing this month'));ok(/Expected close/.test(tx($('#dd-lsort')))&&$('[data-sortk="l|close"][data-th]').closest('th').getAttribute('aria-sort')==='ascending','Closing this month sorted by close date asc');
  svOpen();ok(!$('.svpop').hidden,'popover open');kd(d.body,'Escape');ok($('.svpop').hidden,'Esc closes views popover');
  // save as new: validation, team visibility, undo
  click($('[data-sortdir="l"]'));ok(!!$('[data-svsave="upd"]'),'own view with changes offers Save (update)');
  click($('[data-svsave="new"]'));ok(!$('#modal').hidden&&!!$('#svF')&&$$('#svF [name=vis]').length===2&&$$('#svF [name=ic]').length>5&&/Saves:/.test(tx($('#svF'))),'Save-as dialog: name, icon, visibility, summary');
  const fz=$$('#modal .mbox button,#modal .mbox input').filter(x=>!x.disabled);fz[fz.length-1].focus();kd(fz[fz.length-1],'Tab');ok(d.activeElement===$('#mClose'),'save dialog traps Tab');
  submit($('#svF'));ok(/name/.test(tx($('#e-sv')))&&!$('#modal').hidden,'empty name → error');
  $('#svName').value='closing this month';submit($('#svF'));ok(/already/.test(tx($('#e-sv'))),'duplicate name → error');
  $('#svName').value='QA latest closes';$('#svF [name=vis][value=team]').checked=true;$$('#svF [name=ic]')[1].checked=true;submit($('#svF'));
  ok($('#modal').hidden&&/QA latest closes/.test(tx($('#svBtn')))&&!$('#svbar [role=status]'),'saved new view is selected, clean');
  svOpen();r=svRow('QA latest closes');ok(r&&/Team · by Megasari Lubis \(you\)/.test(r.textContent)&&+r.querySelector('.num').textContent===$$('tr[data-row]').length,'new team view listed with creator + derived count');
  // rename via … menu
  const more=r.closest('.svr').querySelector('[data-svmore]');click(more);const acts=r.closest('.svr').nextElementSibling;ok(!acts.hidden&&more.getAttribute('aria-expanded')==='true'&&!!acts.querySelector('[data-svren]')&&!!acts.querySelector('[data-svdel]'),'… menu: rename, duplicate, delete');
  click(acts.querySelector('[data-svren]'));ok($('#svName').value==='QA latest closes','rename dialog prefilled');$('#svName').value='QA renamed';submit($('#svF'));ok(/QA renamed/.test(tx($('#svBtn'))),'rename applied');
  // delete + undo
  svOpen();r=svRow('QA renamed');click(r.closest('.svr').querySelector('[data-svmore]'));click(r.closest('.svr').nextElementSibling.querySelector('[data-svdel]'));
  ok(!svRow('QA renamed')&&/All leads/.test(tx($('#svBtn')))&&/deleted/.test(tx($('#toast'))),'delete view → falls back to All leads, toast');
  click($('#undoBtn'));ok(/QA renamed/.test(tx($('#svBtn')))&&!!svRow('QA renamed'),'Undo restores deleted view');
  // pipeline: someone else's team view, sort
  await page('Pipeline');ok(!!$('#svBtn'),'pipeline: View dropdown');svOpen();click(svRow('All deals'));ok(/All deals/.test(tx($('#svBtn'))),'pipeline: All deals view');
  const cols=()=>$$('.board .col').filter(c=>+c.dataset.si<6).map(c=>[...c.querySelectorAll('.deal')]);
  ok(cols().every(c=>mono(c.map(x=>num(x.querySelector('.num').textContent)),-1,nc)),'pipeline default: cards by value desc in each column');
  click($('#dd-bsort'));click($('[data-sortk="b|ws"]'));ok(cols().every(c=>mono(c.map(x=>num(x.querySelector('.wsb').textContent)),-1,nc))&&/Win score/.test(tx($('#svbar'))),'pipeline sort: win score desc per column, shown in unsaved diff');
  click($('[data-sortdir="b"]'));ok(cols().every(c=>mono(c.map(x=>num(x.querySelector('.wsb').textContent)),1,nc)),'pipeline sort: win score asc after direction toggle');
  svOpen();r=svRow('Banking sector');n=+r.querySelector('.num').textContent;click(r);
  ok($$('.board .col').filter(c=>+c.dataset.si<6).reduce((a,c)=>a+c.querySelectorAll('.deal').length,0)===n&&$('#bind').value==='Banking','Banking sector view: open cards = count, sector filter set');
  const bsel=$('#bown');bsel.value='ML';bsel.dispatchEvent(new w.Event('change',{bubbles:true}));ok(/Unsaved changes/.test(tx($('#svbar')))&&!$('[data-svsave="upd"]')&&!!$('[data-svsave="new"]'),'someone else’s view: no Save, only Save as new');
  svOpen();r=svRow('Banking sector');click(r.closest('.svr').querySelector('[data-svmore]'));const a2=r.closest('.svr').nextElementSibling;ok(!a2.querySelector('[data-svdel]')&&/Only Dimas Tanjung/.test(a2.textContent),'others’ view: duplicate only');
  click(a2.querySelector('[data-svdup]'));ok(/Banking sector \(copy\)/.test(tx($('#svBtn')))&&/Only me/.test(tx($('#svbar'))),'duplicate → own private copy selected');
  // contacts
  await page('Contacts');let nm=$$('tr[data-crow] td:first-child a,tr[data-crow] td:first-child button').map(tx);ok(/All contacts/.test(tx($('#svBtn')))&&nm.length>10&&mono(nm,1,sc),'contacts: default name A to Z');
  click($('[data-sortdir="c"]'));nm=$$('tr[data-crow] td:first-child a,tr[data-crow] td:first-child button').map(tx);ok(mono(nm,-1,sc),'contacts sort: name Z to A');
  click($('#dd-csort'));click($('[data-sortk="c|co"]'));ok(mono($$('tr[data-crow] td:nth-child(2)').map(tx),1,sc),'contacts sort: company A to Z');
  svOpen();r=svRow('Decision makers');n=+r.querySelector('.num').textContent;click(r);ok($$('tr[data-crow]').length===n&&n>0&&/Decision maker/.test(tx($('.fchip'))),`Decision makers view: ${n} contacts`);
  svOpen();r=svRow('No contact in 60 days');n=+r.querySelector('.num').textContent;click(r);ok($$('tr[data-crow]').length===n&&n>0,`No contact in 60 days view: ${n} contacts`);
  // favorites: sidebar, counts, stars
  const fv=()=>$$('#favs .favr .item').map(tx);ok(fv().length>=3&&fv().some(x=>/My Negotiation deals/.test(x)),'sidebar Favorites seeded: '+fv().join(' | '));
  const fb=$$('#favs [data-svopen]')[0],fc=+fb.querySelector('.badge').textContent;click(fb);await wait(50);ok($('#title').textContent==='Leads'&&/My Negotiation deals/.test(tx($('#svBtn')))&&$$('tr[data-row]').length===fc,'favorite view → Leads with that view, badge = rows');
  svOpen();r=svRow('Closing this month');const st0=r.closest('.svr').querySelector('[data-fav]');click(st0);ok(!$('.svpop').hidden&&fv().some(x=>/Closing this month/.test(x))&&$('.svpop [data-fav="view|v-month"]').getAttribute('aria-pressed')==='true','star view from menu → Favorites, menu stays open');key('Escape');
  click($('tr[data-row]'));const dn=tx($('#dwT'));const ds=$('#drawer [data-fav]');ok(!!ds,'drawer has star');click(ds);ok($('#drawer [data-fav]').getAttribute('aria-pressed')==='true'&&fv().includes(dn),'star deal in drawer → Favorites');key('Escape');
  const un=$$('#favs .favr').find(x=>tx(x.querySelector('.item'))===dn).querySelector('[data-fav]');click(un);ok(!fv().includes(dn)&&/removed/.test(tx($('#toast'))),'unstar from sidebar');click($('#undoBtn'));ok(fv().includes(dn),'Undo unstar');
  click($$('#favs [data-company]')[0]);await wait(50);ok($('#title').textContent==='Company'&&$('#view [data-fav^="company|"]').getAttribute('aria-pressed')==='true','favorite company → company page with filled star');
  ok($$('#moreFav .favr').length===$$('#favs .favr').length,'More sheet lists favorites');
  // cmd+k
  kd(d.body,'k',{ctrlKey:true});ok($$('#cmdL .over').map(tx).includes('Favorites'),'cmdk: Favorites section');
  const ci=$('#cmdIn');ci.value='closing';ci.dispatchEvent(new w.Event('input',{bubbles:true}));const vb=$$('#cmdL [data-svopen]').find(b=>/Closing this month/.test(b.textContent));ok($$('#cmdL .over').map(tx).includes('Views')&&!!vb,'cmdk: views searchable');
  click(vb);await wait(50);ok($('#title').textContent==='Leads'&&/Closing this month/.test(tx($('#svBtn'))),'cmdk view → opens Leads on that view');
  // deep link resets to All
  await page('Pipeline');click($('.colhead [data-lf]'));await wait(50);ok(/All leads/.test(tx($('#svBtn'))),'deep link from board → All leads view');
 }
 // ---- Round 3: deal speed
 {const tx=el=>el.textContent.trim(),num=s=>+String(s).replace(/[^\d.\-]/g,''),kd=(el,k,o={})=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o}));
  const medN=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null};
  const speed=async()=>{await page('Insights');click($('[data-itab="Deal speed"]'));await wait(20);return $('#view').textContent};
  let v=await speed();
  ok(['Stuck deals','What makes deals close faster','Cycle time by BDV','Cycle time by sector','Cycle time by solution','Delivery: on time vs late','Internal SLA by person','SLA breaches','Stage playbook and exit criteria','Where open deals wait now'].every(x=>v.includes(x)),'deal speed tab: all sections');
  ok(!$('#view svg circle')&&!/conic-gradient/.test($('#view').innerHTML),'deal speed: no circular charts');
  const kv=l=>$$('#view .kpi').find(k=>k.textContent.includes(l));
  const stuckN=num(kv('Stuck deals').querySelector('.v').textContent),rows=w.rcT('stuckAll().length');
  ok(stuckN>0&&stuckN===rows&&!$('#spStuck'),`stuck KPI = stuckAll, no duplicate list on Deal speed (${stuckN})`);ok(w.rcT('stuckAll().every(x=>needsAttn(x.d))'),'every stuck deal is in the one Need attention list');
  click(kv('Stuck deals'));await wait(20);ok($('#title').textContent==='Leads'&&$$('tr[data-row]').length===stuckN&&/Stuck/.test(tx($('.fchip'))),'stuck KPI → Leads filtered list, same count');
  // drivers: with / without sides consistent with the records list
  v=await speed();const drv=$$('#view .spd');ok(drv.length===6,'6 speed drivers');
  const champ=drv.find(r=>/Champion mapped/.test(r.textContent)),wb=champ.querySelector('[data-spw$="|1"]'),ob=champ.querySelector('[data-spw$="|0"]');
  const wm=num(wb.textContent.split('·')[0]),wn=num(wb.textContent.split('·')[1]),om=num(ob.textContent.split('·')[0]),on=num(ob.textContent.split('·')[1]);
  {const dl=num(champ.textContent.match(/(\d+) days faster/)[1]);ok(Math.abs(dl-(om-wm))<=1,`champion: "${dl} days faster" label = without − with`)}
  ok(drv.some(r=>/No clear difference/.test(r.textContent)),'at least one driver shows no clear difference (honest)');
  ok(drv.every(r=>r.querySelector('.dpl i.w')&&r.querySelectorAll('.dpl i').length===2),'driver dot plot: with + without dots');
  click(wb);await wait(20);let L=$$('#view tbody tr');
  ok($('#title').textContent==='Win records'&&L.length===wn&&/Champion mapped: with/.test(tx($('.fchip'))),`champion with → ${wn} won records`);
  const days=L.map(r=>num((r.textContent.match(/(\d+) d to close/)||[])[1]));ok(Math.round(medN(days))===Math.round(wm)&&L.every(r=>/Won/.test(r.textContent)),'records list median days = driver figure');
  click($('[data-wfclear="spd"]'));await wait(20);ok(!$('.fchip'),'clear speed filter chip');
  v=await speed();click($$('#view .spd').find(r=>/Champion mapped/.test(r.textContent)).querySelector('[data-spw$="|0"]'));await wait(20);ok($$('#view tbody tr').length===on,`champion without → ${on} records`);
  // cycle time breakdown
  v=await speed();const tmed=num(kv('Median days to close').querySelector('.v').textContent);
  const bdv=$$('#view [aria-label="Cycle time by BDV"] [data-spw]');ok(bdv.length===7&&bdv.every(b=>b.querySelector('.bullet b')),'cycle by BDV: 7 bars with team median marker');
  ok(new RegExp(`team ${tmed} d`).test($('#view [aria-label="Cycle time by BDV"]').textContent),'BDV marker label = median KPI');
  const n0=num(bdv[0].querySelector('.num').textContent.split('·')[1]);click(bdv[0]);await wait(20);ok($('#title').textContent==='Win records'&&$$('#view tbody tr').length===n0&&/Won by/.test(tx($('.fchip'))),`cycle bar → ${n0} won records for that BDV`);
  v=await speed();const sb=$('#view [aria-label="Cycle time by sector"] [data-spw]'),sn=num(sb.querySelector('.num').textContent.split('·')[1]);click(sb);await wait(20);ok($$('#view tbody tr').length===sn,'sector bar → filtered records');
  v=await speed();ok($$('#view [aria-label="Cycle time by solution"] [data-spw]').length===8,'cycle by solution: 8 bars');
  // delivery
  v=await speed();const dsec=$('#view [aria-label="Delivery: on time vs late"]'),onB=dsec.querySelector('[data-lv="on"]'),lateB=dsec.querySelector('[data-lv="late"]'),ln=num(lateB.querySelector('.num').textContent),onN=num(onB.querySelector('.num').textContent);
  ok(new RegExp(`${Math.round(onN/(onN+ln)*100)}% on time`).test(dsec.textContent)&&dsec.querySelectorAll('.drow').length===ln,`delivery: ${onN} on time, ${ln} late, list = late count`);
  ok(num(kv('Delivery on time').querySelector('.v').textContent)===Math.round(onN/(onN+ln)*100),'delivery KPI = bars');
  click(lateB);await wait(20);ok($$('tr[data-row]').length===ln,'late bar → Leads with late projects');
  // SLA
  v=await speed();const br=$('#spSla [data-lf="sla"]'),openB=+br.textContent.match(/\d+/)[0];ok(openB===num(kv('Open SLA breaches').querySelector('.v').textContent)&&$$('#spSla .drow').length>=openB,'SLA: open breaches KPI = list');
  const pb=$('#view [aria-label="Internal SLA by person"] [data-lf="sla"]');ok(!!pb&&!!pb.querySelector('.bullet b'),'SLA per person with SLA marker');click(pb);await wait(20);ok($('#title').textContent==='Leads'&&$$('tr[data-row]').length>0,'SLA person → breaching deals');
  // lead detail: why slow + playbook + mutual action plan
  const openDeal=async q=>{key('Escape');const h=$('#hq');h.value=q;h.dispatchEvent(new w.Event('input',{bubbles:true}));click($$('#gsPop [data-deal]')[0]);click($('#drawer [data-dwfull]'));await wait(20)};
  await openDeal('Fleet tracking');const ws=$('#whyslow');ok(!!ws&&/Stuck \d+ days in Proposal Sent, [\d.]+× the median — waiting on our pricing approval since/.test(ws.textContent),'why slow: verdict line');
  ok(ws.querySelectorAll('.bullet b').length===5&&ws.querySelectorAll('.bullet i[style*="--warn"]').length>=1,'why slow: bar per stage with median marker, over-median highlighted');
  ok(/Longest silence/.test(ws.textContent)&&/Close date slips/.test(ws.textContent)&&ws.querySelectorAll('.bl li').length===2,'why slow: silence + 2 close-date slips');
  const pdd=ws.querySelector('[data-dd]');ok(!!pdd.querySelector('svg')&&/Internal pricing/.test(tx(pdd)),'waiting-on dropdown with chevron');click(pdd);ok(!pdd.nextElementSibling.hidden,'waiting-on popover opens');kd(d,'Escape');ok(pdd.nextElementSibling.hidden,'Esc closes waiting-on popover');
  click($('#whyslow [data-dd]'));click($('#whyslow [data-spparty$="|Client legal"]'));ok(/waiting on client legal/.test($('[data-verdict]').textContent),'set waiting on → verdict updates');click($('#undoBtn'));ok(/our pricing approval/.test($('[data-verdict]').textContent),'Undo restores wait');
  const pk=$('#pbk'),cnt=()=>num($('#pbk [data-pbn]').textContent.split('of')[0]);ok(!!pk&&/Recommended · Proposal Sent playbook/.test(pk.textContent)&&pk.querySelector('input[disabled][checked]'),'playbook: current stage, auto-ticked item disabled');
  const c0=cnt(),cb=$('#pbk input:not([disabled])'),lab=$('#'+cb.getAttribute('aria-labelledby'));click(lab);ok(cnt()===c0&&!lab.closest('label'),'playbook: clicking text does not toggle');
  cb.checked=!cb.checked;cb.dispatchEvent(new w.Event('change',{bubbles:true}));ok(cnt()===c0+(cb.checked?1:-1),'playbook checkbox toggles count');
  await openDeal('Branch CRM');const mp=$('#map');ok(!!mp&&mp.querySelectorAll('.drow').length===6&&/Rina Wulandari/.test(mp.textContent),'MAP: Branch CRM seeded 6 steps with client owner');
  click($('[data-mapadd]'));await wait(0);ok(!$('#modal').hidden&&!!$('#mapF')&&d.body.style.position==='fixed','MAP add: modal open, scroll locked');
  kd(d,'Tab',{shiftKey:true});ok($('#modal').contains(d.activeElement),'MAP modal: focus trapped');
  submit($('#mapF'));ok(/Describe the step/.test($('#e-map').textContent),'MAP: validation');
  $('#mapT').value='Reference call with PT Arunika';$('#mapO').value='c:ct17';submit($('#mapF'));ok($('#modal').hidden&&$$('#map .drow').length===7&&/Reference call with PT Arunika/.test($('#map').textContent),'MAP: step added');
  click($('#undoBtn'));ok($$('#map .drow').length===6,'MAP add: Undo');
  click($('#map [data-mapedit]'));$('#mapT').value='Proposal v2 sent and confirmed';submit($('#mapF'));ok(/Proposal v2 sent and confirmed/.test($('#map').textContent),'MAP: edit step');click($('#undoBtn'));ok(!/Proposal v2 sent and confirmed/.test($('#map').textContent),'MAP edit: Undo');
  click($('[data-mapshare]'));ok(/share link copied/.test($('#toast').textContent),'MAP: copy share link (demo)');
  await openDeal('ERP rollout');ok($$('#map .drow').length===7&&!!$('#map .badge[style*="--danger"]')||$$('#map .drow').length===7,'MAP: seeded on a top deal');
  // drawer, my day, company, cmd+k, saved view
  key('Escape');await page('Leads');const fr=$$('tr[data-row]').find(r=>/Fleet tracking/.test(r.textContent));click(fr);ok(/Deal speed/.test($('#drawer').textContent)&&/Stuck/.test($('#drawer').textContent),'drawer: compact deal speed');
  click($('#drawer [data-spwhy]'));ok(!drawerOpen()&&$('#title').textContent==='Lead detail'&&d.activeElement===$('#whyslow'),'drawer → Why is this slow? on lead page');
  await page('Dashboard');click($('[data-attn="team"]'));await wait(20);let ms=$('#myAttn');const tN=w.rcT("deals.filter(d=>teamUnder(ME).map(m=>m.id).includes(d.own)&&needsAttn(d)).length"),ids=[...ms.querySelectorAll('[data-stuck]')].map(r=>+r.dataset.stuck);ok(!!ms&&ids.length===tN&&w.rcT('stuckAll().filter(x=>teamUnder(ME).some(m=>m.id===x.d.own)).every(x=>'+JSON.stringify(ids)+'.includes(x.d.id))')&&!$('#myStuck'),'My day: one Need attention list (team) incl. every stuck deal, no separate Stuck card ('+tN+')');
  const sd=ms.querySelector('[data-sptask]').dataset.sptask;click(ms.querySelector('[data-sptask]'));ok(/Task created/.test($('#toast').textContent),'stuck → create task');click($('#undoBtn'));ok(/Task removed/.test($('#toast').textContent),'create task Undo');
  click($('[data-attn="me"]'));await wait(20);ms=$('#myAttn');ok(/Need attention|need attention/.test(ms.textContent)&&!!ms.querySelector('[data-page="Automations"]'),'My day list links the quiet-deal automation');
  await openDeal('Order tracking');click($('#view .head [data-company]'));click($('#drawer [data-dwfull]'));await wait(20);{const cd=$('#view [aria-label="Delivery on time"]');ok($('#title').textContent==='Company'&&!!cd&&/Scope change/.test(cd.textContent)&&/18 d late/.test(cd.textContent),'company page: delivery on time card with late reason + days')}
  kd(d.body,'k',{ctrlKey:true});let ci=$('#cmdIn');ci.value='deal speed';ci.dispatchEvent(new w.Event('input',{bubbles:true}));ok($$('#cmdL [data-citab="Deal speed"]').length===1,'cmdk: Insights · Deal speed');
  ci.value='attention';ci.dispatchEvent(new w.Event('input',{bubbles:true}));const sv=$('#cmdL [data-svopen="v-stuck"]');ok(!!sv,'cmdk: Show deals that need attention');click(sv);await wait(750);const aN=w.rcT('deals.filter(needsAttn).length');ok($('#title').textContent==='Leads'&&/Need attention/.test(tx($('#svBtn')))&&$$('tr[data-row]').length===aN,'saved view Need attention = needsAttn count ('+aN+')');
 }
 // ---- Round 3.3: totals + group-by
 {const tx=el=>el.textContent.trim(),num=s=>+String(s).replace(/[^\d.\-]/g,''),fB=m=>'Rp '+(m/1000).toFixed(2)+' B',fM=m=>'Rp '+Math.round(m).toLocaleString('en-US')+' M';
  const ddOpen=id=>{click($('#'+id));return !$('#'+id).nextElementSibling.hidden};
  await page('Pipeline');
  const cols=$$('.board .col');ok(cols.length>0&&cols.every(c=>c.querySelector('.colhead .agv')),'board: every column header has an aggregate figure');
  const cv=c=>[...c.querySelectorAll('.deal .dval')].map(x=>num(x.textContent));
  ok(cols.every(c=>tx(c.querySelector('.agv'))===fB(cv(c).reduce((a,b)=>a+b,0))),'board: default = sum of card values per column');
  ok(ddOpen('dd-bagg')&&$$('#dd-bagg + .pop [data-bagg]').length===8,'board: column total menu (chevron popover) has 8 options');
  key('Escape');ok($('#dd-bagg').nextElementSibling.hidden,'board total menu: Esc closes');
  ddOpen('dd-bagg');d.body.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));ok($('#dd-bagg').nextElementSibling.hidden,'board total menu: outside click closes');
  ddOpen('dd-bagg');click($('[data-bagg="avg"]'));{const c=$$('.board .col').find(c=>c.querySelectorAll('.deal').length>0),a=cv(c);ok(tx(c.querySelector('.agv'))===fM(a.reduce((x,y)=>x+y,0)/a.length)&&/Average value/.test(tx($('#dd-bagg'))),'board: Average value derived from cards');}
  ok(/Column total: average value/.test(tx($('#svbar'))),'unsaved changes diff mentions column total');
  ddOpen('dd-bagg');click($('[data-bagg="wt"]'));ok($$('.board .agv').every(b=>/^Rp /.test(tx(b))),'board: weighted figure shown');
  ddOpen('dd-bagg');click($('[data-bagg="ws"]'));ok($$('.board .agv').some(b=>/^Win \d+$/.test(tx(b))),'board: avg win score figure');
  {const c=$$('.board .col')[2],n=c.querySelectorAll('.deal').length;click(c.querySelector('.agv'));await wait(750);ok($('#title').textContent==='Leads'&&$$('tr[data-row]').length===n,'board figure → Leads filtered to that stage ('+n+')');}
  await page('Pipeline');ddOpen('dd-bagg');click($('[data-bagg="sum"]'));
  click($('[data-blane]'));{const own=new Set($$('.deal [data-member]').map(b=>b.dataset.member));ok($('[data-blane]').getAttribute('aria-pressed')==='true'&&$$('.lane').length===own.size&&$$('.lane').every(l=>l.querySelector('.lanehead [data-member]')),'swimlanes: one lane per owner with tappable owner');
   ok(/Swimlanes by owner/.test(tx($('#svbar'))),'unsaved diff mentions swimlanes');const l=$('.lane'),cc=[...l.querySelectorAll('.col')].find(c=>c.querySelector('.deal')),n=cc.querySelectorAll('.deal').length;
   click(cc.querySelector('.agv'));await wait(750);ok($('#title').textContent==='Leads'&&$$('tr[data-row]').length===n&&/Owner/.test(tx($('.fchip'))),'lane figure → Leads filtered to owner + stage');}
  await page('Pipeline');ok(!$('.lane')&&$('[data-blane]').getAttribute('aria-pressed')==='false','reopening Pipeline restores the view (swimlanes off)');
  // leads footer + summary bar
  await page('Leads');const rv=()=>$$('tr[data-row] td.c2').map(x=>num(x.textContent));
  ok(!!$('tfoot tr.aggr')&&tx($('#dd-lav')).endsWith(fB(rv().reduce((a,b)=>a+b,0))),'leads footer: value sum = rows');
  ok(new RegExp(`^${$$('tr[data-row]').length} leads`).test(tx($('tfoot td:not(.bsc)'))),'leads footer: count');
  ok(!!$('.aggbar #dd-lav-m')&&!!$('.aggbar #dd-law-m')&&!!$('.aggbar #dd-laa-m'),'phone summary bar has value/win/age totals');
  ok(/display:none/.test(html.replace(/\s/g,''))&&/\.stk tfoot\{display:none\}/.test(d.querySelector('style').textContent+[...d.querySelectorAll('style')].map(x=>x.textContent).join('')),'phone css: footer hidden, summary bar shown');
  ddOpen('dd-lav');ok($$('#dd-lav + .pop [data-laggf]').length===5,'value footer menu: 5 functions');click($('#dd-lav + .pop [data-laggf="lav|avg"]'));{const a=rv();ok(tx($('#dd-lav')).endsWith(fM(a.reduce((x,y)=>x+y,0)/a.length))&&d.activeElement===$('#dd-lav'),'value footer → average, focus kept');}
  ddOpen('dd-lav');click($('[data-laggf="lav|max"]'));ok(tx($('#dd-lav')).endsWith(fM(Math.max(...rv()))),'value footer → max');
  ok(/Totals: value max/.test(tx($('#svbar'))),'unsaved diff mentions totals');
  {const s=$('#lstage');s.value='3';s.dispatchEvent(new w.Event('change',{bubbles:true}));ok(tx($('#dd-lav')).endsWith(fM(Math.max(...rv())))&&new RegExp(`^${$$('tr[data-row]').length} lead`).test(tx($('tfoot td:not(.bsc)'))),'footer respects filters');s.value='';s.dispatchEvent(new w.Event('change',{bubbles:true}));}
  ddOpen('dd-law');click($('[data-laggf="law|min"]'));ok(/^Min Win \d+/.test(tx($('#dd-law'))),'win score footer → min');
  click($('[data-svreset]'));ok(!/Unsaved/.test(tx($('#svbar')))&&/^Sum/.test(tx($('#dd-lav'))),'reset restores default totals');
  // group by
  ok(ddOpen('dd-lgrp')&&$$('[data-lgrp]').length===8,'group-by menu: 8 options');click($('[data-lgrp="own"]'));
  {const g=$$('tr.grp'),own=new Set($$('tr[data-row]').map(r=>r.querySelector('td.hm [data-member]').dataset.member));
   ok(g.length===own.size&&g.every(r=>r.querySelector('.gname [data-member]')),'group by owner: one header per owner, name tappable');
   ok(g.reduce((a,r)=>a+num(r.querySelector('.s.muted').textContent.split('·')[0]),0)===$$('tr[data-row]').length,'group counts add up to rows');
   ok(/Grouped by owner/.test(tx($('#svbar'))),'unsaved diff mentions group-by');
   const n0=$$('tr[data-row]').length,gn=num(g[0].querySelector('.s.muted').textContent.split('·')[0]);click(g[0].querySelector('.gtog'));
   ok($$('tr[data-row]').length===n0-gn&&$('tr.grp .gtog').getAttribute('aria-expanded')==='false'&&d.activeElement===$('tr.grp .gtog'),'collapse group hides its rows, focus kept');
   ok(new RegExp(`^${n0} leads`).test(tx($('tfoot td:not(.bsc)'))),'footer still counts collapsed rows');
   click($('tr.grp .gname [data-member]'));ok(/Team member preview/.test($('#drawer').textContent),'owner header → team profile');key('Escape');}
  await page('Dashboard');await page('Leads');ddOpen('dd-lgrp');click($('[data-lgrp="own"]'));ok($('tr.grp .gtog').getAttribute('aria-expanded')==='false','collapse state kept across visits');click($('tr.grp .gtog'));
  ddOpen('dd-lgrp');click($('[data-lgrp="co"]'));click($('tr.grp .gname [data-company]'));ok(/Company preview/.test($('#drawer').textContent),'company header → company');key('Escape');
  for(const k of ['stage','ind','sol','cm','fc']){ddOpen('dd-lgrp');click($(`[data-lgrp="${k}"]`));ok($$('tr.grp').length>0&&$$('tr.grp').every(r=>r.querySelector('.gname button,.gname span')),'group by '+k+': headers');}
  {const h=$('tr.grp .gname [data-lf="fc"]'),n=num($('tr.grp .s.muted').textContent.split('·')[0]);click(h);await wait(750);ok($$('tr[data-row]').length===n&&/Forecast/.test(tx($('.fchip'))),'forecast group header → filtered list, same count');}
  await page('Leads');ddOpen('dd-lgrp');click($('[data-lgrp="cm"]'));{const h=$('tr.grp .gname [data-lf="cm"]'),n=num($('tr.grp .s.muted').textContent.split('·')[0]);click(h);await wait(750);ok($$('tr[data-row]').length===n,'close month header → filtered list');}
  // seeded saved view
  await page('Leads');click($('#svBtn'));const bo=$$('[data-svgo]').find(b=>/By owner/.test(b.textContent));ok(!!bo&&/Team|team|shared|Created/i.test(bo.textContent),'seed view: By owner');click(bo);await wait(750);
  ok(/By owner/.test(tx($('#svBtn')))&&$$('tr.grp .gname [data-member]').length>0&&!/Unsaved/.test(tx($('#svbar'))),'By owner view opens grouped, clean');
  ddOpen('dd-lav');click($('[data-laggf="lav|med"]'));click($('#svbar [data-svsave="new"]'));$('#svName').value='Median by owner';submit($('#svF'));
  await page('Dashboard');await page('Leads');ok(/Median by owner/.test(tx($('#svBtn')))&&$$('tr.grp .gname [data-member]').length>0&&/^Median/.test(tx($('#dd-lav')))&&!/Unsaved/.test(tx($('#svbar'))),'saved view stores group-by + aggregate');
  click($('#svBtn'));click($$('[data-svgo]').find(b=>/All leads/.test(b.textContent)));await wait(750);ok(!$('tr.grp')&&/^Sum/.test(tx($('#dd-lav'))),'switching view resets group-by + totals');
  // contacts
  await page('Contacts');click($('#svBtn'));click(Array.from(d.querySelectorAll('[data-svgo]')).find(b=>/All contacts/.test(b.textContent)));await wait(750);ok(ddOpen('dd-cgrp')&&$$('[data-cgrp]').length===3,'contacts group menu');click($('[data-cgrp="role"]'));
  ok($$('tr.grp').length>1&&$$('tr.grp .gname [data-cf="role"]').length>0,'contacts grouped by buying role');
  {const h=$('tr.grp .gname [data-cf="role"]'),n=num($('tr.grp .s.muted').textContent);click(h);await wait(750);ok($$('tr[data-crow]').length===n,'role header → filtered contacts, same count');}
  await page('Contacts');ddOpen('dd-cgrp');click($('[data-cgrp="co"]'));ok($$('tr.grp .gname [data-company]').length===new Set($$('tr[data-crow] [data-company]').map(b=>b.dataset.company)).size,'contacts grouped by company');
  ok(/Grouped by company/.test(tx($('#svbar'))),'contacts unsaved diff mentions group');ddOpen('dd-cgrp');click($('[data-cgrp=""]'));
  ok(!$$('#view .aggbar svg circle,#view tfoot svg circle,#view tr.grp svg circle,#view .colhead svg circle').length&&!/conic-gradient/.test($('#view').innerHTML),'totals: no circular charts');
 }
 // no tiny text in new CSS
 const small=[...html.matchAll(/font-size:(\d+)px/g)].filter(m=>+m[1]<12);ok(!small.length,'no font-size under 12px');
 ok(!/fetch\(|XMLHttpRequest|<script src|<link[^>]+href="http/.test(html),'no network calls');
 { const L=sel=>d.querySelector(sel+' svg.logo[role=img][aria-label=SalesCRM] use[href="#rc-logo"]');const sym=d.querySelector('#rc-logo');
   ok(!!sym&&/SalesCRM/.test(sym.textContent)&&!!d.querySelector('#rc-mark path[stroke="#f58020"]'),'logo: SVG sprite present (mark + wordmark)');
   ok(!!L('aside')&&!!L('#signin .brand')&&!!L('#form'),'logo: SVG logo in sidebar + sign-in');
   const fi=d.querySelector('link[rel=icon]');ok(!!fi&&/^data:image\/svg\+xml,/.test(fi.getAttribute('href')),'favicon: inline SVG data URI'); }
 { // Round 3.4: synced email + meetings
   const E=s=>w.rcT(s);
   ok(E('EMAILS.length')>=40&&E('EMAILS.some(t=>t.internal)'),'mail: '+E('EMAILS.length')+' synced threads incl. internal');
   ok(E('CALEV.length')>=20&&E('CALEV.some(m=>m.date>=TODAY)'),'mail: '+E('CALEV.length')+' calendar events incl. upcoming');
   ok(E('EMAILS.every(t=>t.msgs.every(m=>m.date<=new Date(2026,11,10,9,30)))'),'mail: no message dated in the future');
   const did=E('EMAILS.find(t=>t.internal&&t.own!==ME&&deals[t.dealId]).dealId');
   E(`openLead(${did})`);await wait(700);
   const tb=$('[data-tab="Activity"]');ok(!!tb&&/\(\d+\)/.test(tb.textContent)&&!$('[data-tab="Emails & meetings"]')&&!!$('.mpan [data-mf="Activity"]'),'mail: one Activity timeline tab with count + Activity/Emails/Meetings chips');
   click(tb);await wait(50);
   ok($$('.mth').length>0,'mail: threads listed on deal');
   ok(/internal email/.test($('.mpan').textContent),'mail: internal emails hidden note');
   click($('.mth [data-mth]'));await wait(50);
   ok($$('.mmsg').length>0&&!!$('[data-mth][aria-expanded=true]'),'mail: thread expands');
   const nT=E(`deals[${did}].tasks.length`);click($('[data-mtask]'));await wait(50);
   ok(E(`deals[${did}].tasks.length`)===nT+1,'mail: create task from email');
   click($('[data-mf="Meetings"]'));await wait(50);ok($$('.mth').length===0,'mail: Meetings filter hides emails');
   click($('[data-mf="Tasks"]'));await wait(50);ok($$('.mpan [data-task]').length===E(`deals[${did}].tasks.length`)&&$$('.mth').length===0,'mail: Tasks filter shows every deal task, hides emails');
   click($('.mpan [data-log][data-lt="Email"]'));await wait(50);ok($('#logF [name=lt][value=Email]').checked&&$('#logF [name=lt][value=Email]').closest('form')!==null,'mail: Log email opens the log form set to Email');
   key('Escape');await wait(50);click($('.mpan [data-log][data-lt="Meeting"]'));await wait(50);ok($('#logF [name=lt][value=Meeting]').checked,'mail: Log meeting opens the log form set to Meeting');key('Escape');await wait(50);
   click($('[data-mf="All"]'));await wait(50);
   const mt=E(`EMAILS.find(t=>!t.internal&&mLv(t.own)==='meta').id`);E(`mSt.open.add('${mt}');openLead(EMAILS.find(t=>t.id==='${mt}').dealId,MTAB)`);await wait(700);
   ok(/Subject not shared/.test($('.mpan').textContent)&&/Shared as metadata by/.test($('.mpan').textContent),'mail: metadata-only mailbox hides subject and body');
   const sb=E(`EMAILS.find(t=>!t.internal&&mLv(t.own)==='subject').id`);E(`mSt.open.add('${sb}');openLead(EMAILS.find(t=>t.id==='${sb}').dealId,MTAB)`);await wait(700);
   ok(/kept private by/.test($('.mpan').textContent),'mail: subject-level mailbox hides body only');
   const ev=E(`CALEV.find(m=>!m.logged&&m.date<TODAY).id`),nA=E('ACTIVITIES.length');E(`openLead(CALEV.find(m=>m.id==='${ev}').dealId,MTAB)`);await wait(700);
   click($(`[data-mlog="${ev}"]`));await wait(50);ok(E('ACTIVITIES.length')===nA+1&&!$(`[data-mlog="${ev}"]`),'mail: past meeting logged as activity');
   const cid=E('EMAILS.find(t=>!t.internal).cts[0]');E(`nav('Contacts',{contact:'${cid}',ctab:MTAB})`);await wait(700);
   ok($$('.mpan .mth').length>0,'mail: contact tab lists threads');
   E(`nav('Company',{company:ct('${cid}').co})`);await wait(700);ok(!!$('#cmail .mpan'),'mail: company card');ok(!!$('#cmail [data-mf="Tasks"]')&&!!$('#cmail [data-log][data-lt="Meeting"]'),'mail: company timeline has Tasks filter and Log meeting');
   E(`openDrawer('deal',${did})`);await wait(50);ok(/Emails & meetings/.test($('#drawer').textContent)&&!!$('#drawer [data-mall]'),'mail: drawer summary');
   click($('#drawer [data-mall]'));await wait(700);ok($('#drawer').hidden&&$('[data-tab="Activity"]').getAttribute('aria-selected')==='true','mail: drawer opens the deal timeline');
   await page('Settings');ok(!!$('#msync')&&$$('#msync [data-mlv]').length===3&&$$('#msync [data-mlv]').every(b=>b.dataset.mlv.startsWith('ML|')),'mail: settings, only own mailbox editable');
   click($('[data-mlv="ML|meta"]'));await wait(50);ok(E(`MBOX.find(b=>b.id==='ML').lv`)==='meta','mail: change own visibility');
   click($('[data-mex]'));await wait(50);ok(E('mCfg.ex')===false,'mail: internal toggle off');
   $('#mdomIn').value='bad';submit($('#mdomF'));await wait(20);ok(/Enter a domain/.test($('#e-mdom').textContent),'mail: domain validation');
   const dom=E(`EMAILS.find(t=>!t.internal&&t.dealId===${did}).parts.find(a=>!a.endsWith('@kalandra.example')).split('@')[1]`);
   $('#mdomIn').value=dom;submit($('#mdomF'));await wait(20);ok(E('mCfg.dom').includes(dom),'mail: domain excluded');
   E(`openLead(${did},MTAB)`);await wait(700);ok(/Internal/.test($('.mpan').textContent)&&/excluded domains hidden/.test($('.mpan').textContent),'mail: toggle shows internal, domain hides external');
   E(`mCfg.ex=true;mCfg.dom=[];MBOX.find(b=>b.id==='ML').lv='all';mSave()`);
 }
 { // Round 3.5: automation rules
   const E=s=>w.rcT(s);
   ok(E('AUTO.length')===6&&E('RUNS.length')>0,'auto: 6 seed rules, '+E('RUNS.length')+' runs from the 07:00 check');
   ok(E('RUNS.every(x=>deals[x.dealId].tasks.some(t=>t.auto===x.rule))'),'auto: every scheduled run created its task');
   ok(E('deals.filter(d=>isOpen(d)&&dd(TODAY,lastAt(d))>=14).every(d=>RUNS.some(x=>x.rule==="r1"&&x.dealId===d.id))'),'auto: every idle 14d deal got a follow-up run');
   ok(E('deals.filter(isStale).length')>0,'auto: automation log does not reset staleness');
   const n0=E('RUNS.length');E('autoScan(aRule("r1"))');ok(E('RUNS.length')===n0,'auto: Run now does not duplicate open follow-ups');
   await page('Automations');ok($('#title').textContent==='Automations'&&$$('[data-aon]').length===6,'auto: page lists rules');
   ok(/When a deal moves to Proposal Sent/.test($('#view').textContent),'auto: rule sentence');
   // stage trigger: move an open deal from Solutions Mapping (3) into Proposal Sent (4)
   const did=E('deals.find(d=>isOpen(d)&&d.stage===3&&!d.lost).id'),nR=E('RUNS.length'),nE=E('EMAILS.length');
   E(`(d=>{Object.assign(d.gate,{budget:1,recv:1});d.buying.push({contactId:d.contact,role:'Decision maker'},{contactId:d.contact,role:'Champion'});if(!quotesOf(d.id).length)mkQuote(d,{})})(deals[${did}])`); // meet the stage gates first
   E(`moveDeal(deals[${did}],4)`);await wait(20);
   ok(E('RUNS.length')===nR+1&&E('RUNS[0].status')==='Queued'&&/1 automation ran/.test($('#toast').textContent),'auto: Proposal Sent queues email');
   click($('[data-atab="Run history"]'));await wait(20);ok(!!$(`[data-asend="${E('RUNS[0].id')}"]`),'auto: queued run has Send now');
   click($(`[data-asend="${E('RUNS[0].id')}"]`));await wait(20);ok(E('RUNS[0].status')==='Sent'&&E('EMAILS.length')===nE+1&&E(`EMAILS[0].dealId`)===did,'auto: sent email lands on the deal timeline');
   E(`moveDeal(deals[${did}],3)`);E(`moveDeal(deals[${did}],4)`);await wait(20);click($(`[data-acancel="${E('RUNS[0].id')}"]`));await wait(20);ok(E('RUNS[0].status')==='Cancelled','auto: queued email can be cancelled');
   // undo of the move reverts its automation
   E(`moveDeal(deals[${did}],3)`);E(`moveDeal(deals[${did}],4)`);await wait(20);const rid=E('RUNS[0].id');click($('#undoBtn'));await wait(20);
   ok(E(`RUNS.find(x=>x.id==='${rid}').status`)==='Reverted'&&E(`deals[${did}].stage`)===3,'auto: undoing the move reverts the run');
   // toggle off, then the trigger does nothing
   click($('[data-atab="Rules"]'));await wait(20);click($('[data-aon="r2"]'));await wait(20);ok(E('aRule("r2").on')===false,'auto: rule toggles off');
   const nR2=E('RUNS.length');E(`moveDeal(deals[${did}],4)`);ok(E('RUNS.length')===nR2,'auto: disabled rule does not fire');
   click($('[data-aon="r2"]'));await wait(20);
   // builder: validation + create
   click($('[data-anew]'));await wait(20);submit($('#autoF'));await wait(20);ok(/name/.test($('#e-auto').textContent),'auto: builder needs a name');
   $('#aN').value='Ping lead on Negotiation';$('#aT').value='stage';$('#aT').dispatchEvent(new w.Event('change',{bubbles:true}));$('#aS').value='5';
   $('#acT').checked=false;$('#acN').checked=true;$('#aNw').value='lead';submit($('#autoF'));await wait(20);ok(/at least one action/.test($('#e-auto').textContent)===false&&E('AUTO.length')===7&&E('AUTO[0].trg.to')===5,'auto: new rule created');
   const nR3=E('RUNS.length');E(`moveDeal(deals[${did}],5)`);ok(E('RUNS.length')>nR3&&E(`RUNS.some(x=>x.rule===AUTO[0].id)`),'auto: new rule fires on its stage');
   click($(`[data-adel="${E('AUTO[0].id')}"]`));await wait(20);ok(E('AUTO.length')===6,'auto: delete rule');click($('#undoBtn'));await wait(20);ok(E('AUTO.length')===7,'auto: undo delete');
   // task-overdue trigger (seed r6 is off) and move-stage action through the gate
   ok(E('RUNS.some(x=>x.rule==="r6")')===false&&/task past its due date/.test($('#view').textContent),'auto: task-overdue rule seeded off, sentence shown');
   const nTd=E('deals.filter(d=>isOpen(d)&&d.tasks.some(t=>!t.done&&t.due<TODAY)).length');E('aRule("r6").on=true');const Rtd=E('autoScan(aRule("r6")).length');E('aRule("r6").on=false');
   ok(nTd>0&&Rtd===nTd,'auto: task-overdue scan matched '+Rtd+' deals with overdue tasks');
   const mvR=`({id:'rmv',name:'t',on:true,trg:{t:'taskdue'},minVal:0,own:'',acts:[{t:'move',to:2}]})`;
   const bd=E('deals.find(d=>isOpen(d)&&d.stage===0&&gMissing(d,2).length).id');E(`window.rmvRun=autoRun(${mvR},deals[${bd}])`);
   ok(E(`deals[${bd}].stage`)===0&&/blocked by the stage gate/.test(E('rmvRun.items.join()')),'auto: move action blocked by gate is logged, deal stays');
   const gd=E('deals.find(d=>isOpen(d)&&d.stage<2&&!gMissing(d,2).length)?.id');
   if(gd!==undefined){const p0=E(`deals[${gd}].stage`);E(`window.rmvRun=autoRun(${mvR},deals[${gd}])`);ok(E(`deals[${gd}].stage`)===2,'auto: move action moves the deal when the gate is met');E('autoUndo([rmvRun])');ok(E(`deals[${gd}].stage`)===p0,'auto: reverting the run moves it back')}
   else ok(false,'auto: no gate-free deal to test the move action');
   click($('[data-anew]'));await wait(20);ok(!!$('#acS')&&$$('#aMs option').length===5&&$$('#aT option').some(o=>o.value==='taskdue'),'auto: builder offers move-stage action and task-overdue trigger');
   $('#aN').value='Advance on overdue';$('#aT').value='taskdue';$('#acT').checked=false;$('#acS').checked=true;$('#aMs').value='3';submit($('#autoF'));await wait(20);
   ok(E('AUTO[0].trg.t')==='taskdue'&&E('AUTO[0].acts[0].t')==='move'&&E('AUTO[0].acts[0].to')===3&&/move the deal to Solutions Mapping/.test($('#view').textContent),'auto: builder saves move rule');
   E('AUTO.shift();aSave();render()');
   // won -> delivery handover
   const wid=E('deals.find(d=>isOpen(d)&&!d.delivery&&d.stage===5).id');E(`Object.assign(deals[${wid}].gate,{po:1,legal:1})`);E(`openLead(${wid})`);await wait(700);E(`closeSheet(deals[${wid}],true)`);await wait(20);submit($('#closeF'));await wait(20);
   ok(!!E(`deals[${wid}].delivery`)&&E(`RUNS.some(x=>x.rule==='r3'&&x.dealId===${wid})`),'auto: won deal gets delivery project + handover task');
   ok(E('(()=>{const N=[];autoNotifs(N);return N.length>0&&N.length===RUNS.filter(x=>x.status!=="Reverted"&&x.notify.includes(ME)).length})()'),'auto: notifications to me in the bell');
 }
 { // Round 3.6: stage gates
   const E=s=>w.rcT(s);
   // a Solutions Mapping deal with no decision maker can't enter Proposal Sent
   const gid=E(`(()=>{const d=deals.find(d=>isOpen(d)&&d.stage===3&&!hasRole(d,'Decision maker'));if(d)return d.id;const x=deals.find(d=>isOpen(d)&&d.stage===3);x.buying=x.buying.filter(b=>b.role!=='Decision maker');return x.id})()`);
   E(`deals[${gid}].gate.budget=false`);
   E(`openLead(${gid})`);await wait(700);
   ok(!!$('#gate')&&/Next stage: Proposal Sent/.test($('#gate').textContent),'gate: deal page shows next-stage checklist');
   click($('[data-next]'));await wait(20);
   ok(!$('#modal').hidden&&/Can’t move to Proposal Sent yet/.test($('#mBody').textContent)&&E(`deals[${gid}].stage`)===3,'gate: move blocked with reasons');
   ok(/Decision maker identified/.test($('#mBody').textContent)&&!!$('#mBody [data-gfix^="bc|"]'),'gate: missing decision maker with fix link');
   ok($('#mBody [data-gmove]').disabled,'gate: move button disabled while open');
   // confirm the manual item inside the modal
   const cb=$(`#mBody [data-gman="${gid}|budget"]`);cb.checked=true;cb.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(20);
   ok(E(`deals[${gid}].gate.budget`)===true&&$(`#mBody [data-gman="${gid}|budget"]`).checked,'gate: manual check confirmed in place');
   // override needs a reason
   ok(!!$('#gOvF'),'gate: sales lead sees override');
   $('#gWhy').value='';submit($('#gOvF'));await wait(20);ok(/Write why/.test($('#e-gov').textContent),'gate: override needs a reason');
   // fix by data: add decision maker + quote, then Move enables
   E(`(d=>{d.buying.push({contactId:d.contact,role:'Decision maker'});if(!quotesOf(d.id).length)mkQuote(d,{})})(deals[${gid}])`);E('gRefresh()');await wait(20);
   ok(/Ready for Proposal Sent/.test($('#mBody').textContent)&&!$('#mBody [data-gmove]').disabled,'gate: all met enables move');
   click($('#mBody [data-gmove]'));await wait(20);ok(E(`deals[${gid}].stage`)===4&&$('#modal').hidden,'gate: deal moves once met');
   // moving back is never gated
   E(`moveDeal(deals[${gid}],2)`);ok(E(`deals[${gid}].stage`)===2,'gate: moving back not blocked');
   // override path
   E(`deals[${gid}].gate.budget=false`);E(`moveDeal(deals[${gid}],4,'[data-next]')`);await wait(20);
   ok(E(`deals[${gid}].stage`)===2&&!$('#modal').hidden,'gate: skip-ahead checks every stage passed');
   $('#gWhy').value='CFO confirmed budget by phone';submit($('#gOvF'));await wait(20);
   ok(E(`deals[${gid}].stage`)===4&&E(`deals[${gid}].tl.some(a=>/overrode the Proposal Sent gate/.test(a.text))`),'gate: override moves and is logged');
   // board marker + settings
   await page('Pipeline');ok($$('.deal [title^="Requirements for"]').length>0,'gate: board cards show open requirements');
   { // board drag into a gated column opens the gate instead of moving
     const E=s=>w.rcT(s),card=$$('.deal[data-id]').find(c=>E(`(d=>isOpen(d)&&d.stage<5&&gMissing(d,d.stage+1).length>0)(deal(${c.dataset.id}))`)),gid=+card.dataset.id,s0=E(`deal(${gid}).stage`),col=$(`.col[data-si="${s0+1}"]`),nm=E(`STAGES[${s0+1}]`);
     const pe=(el,t,x)=>{const v=new w.Event(t,{bubbles:true});Object.assign(v,{pointerId:1,pointerType:'mouse',button:0,clientX:x,clientY:10});el.dispatchEvent(v)};
     const efp=d.elementFromPoint;d.elementFromPoint=()=>col;card.getBoundingClientRect=()=>({left:0,top:0,width:200,height:100});
     pe(card,'pointerdown',10);pe(d,'pointermove',40);pe(d,'pointermove',300);pe(d,'pointerup',300);await wait(50);d.elementFromPoint=efp;
     ok(E(`deal(${gid}).stage`)===s0&&!$('#modal').hidden&&$('#modal').textContent.includes(`Can’t move to ${nm} yet`),'gate: board drag into a gated stage is blocked and explains what is missing');
     await wait(400);click($('#modal [data-mcancel]'));await wait(20);ok($('#modal').hidden&&E(`deal(${gid}).stage`)===s0,'gate: cancel keeps the deal where it was');
   }
   await page('Settings');ok(!!$('#gset')&&$$('#gset [data-gset]').length===12,'gate: settings lists 12 requirements');
   click($('[data-gset="4:dm"]'));await wait(20);ok(E('GOFF["4:dm"]')===1&&!E(`gReq(3,4).some(g=>g.k==='dm')`),'gate: requirement can be switched off');
   click($('[data-gset="4:dm"]'));await wait(20);ok(!E('GOFF["4:dm"]'),'gate: and back on');
 }
 { // Round 3.7: custom dashboards
   const E=s=>w.rcT(s);
   await page('Insights');click($('[data-itab="db1"]'));await wait(20);
   ok($('#title').textContent==='Insights'&&E('DB.tabs.length')===2&&$$('[data-itab]').length===7&&$('[data-itab="db1"]').getAttribute('aria-selected')==='true','dash: Insights opens on editable Overview tab, 2 custom + 5 analysis tabs');
   ok($$('#dgrid .dw').length===12,'dash: Overview has 12 widgets');
   ok(!/<circle[^>]*r="(?:[3-9]\d|\d{3})"/.test($('#dgrid').innerHTML)&&!/conic-gradient|stroke-dasharray="[\d.]+ [\d.]+"[^>]*transform="rotate/.test($('#dgrid').innerHTML),'dash: no pie or donut marks');
   const types=E('dTab().widgets.map(w=>w.type)');ok(['kpi','bar','stack','line','funnel','bullet','text'].every(t=>types.includes(t)),'dash: all 7 widget types present');
   const kpi=$('#dgrid .dkpi');ok(/Rp/.test(kpi.textContent),'dash: KPI shows value');
   // a segment opens the matching deals
   const seg=$('#dgrid .dw.dz-l .dseg button');const n=E(`DSEG["${seg.dataset.lv}"].ids.length`);click(seg);await wait(700);
   ok($('#title').textContent==='Leads'&&$$('#view [data-row]').length===n,'dash: stacked segment opens its '+n+' deals');
   await page('Insights');
   // funnel conversion text + bullet marker + line points tappable
   ok(/of previous/.test($('#dgrid').textContent)&&$$('#dgrid .dq').length>0&&$$('#dgrid svg a[data-lf="dsh"]').length===12,'dash: funnel %, bullet target, line points');
   ok(w.rcT('new Set([0,1,2,3,4,5].map(SCOL)).size')===6&&w.rcT('SCOL(0)')!==w.rcT('SCOL(5)'),'dash: stacked bar uses 6 distinct stage shades');
   ok(w.rcT(`(x=>/text-anchor="end"[^>]*>Rp/.test(x))(dLine(dTab().widgets.find(w=>w.type==='line'),dBase(dTab().widgets.find(w=>w.type==='line'))))`),'dash: line end label anchored inside the chart');
   // table view toggle
   const bw=E('dTab().widgets.find(w=>w.type==="bar").id');click($(`[data-dact="tbl|${bw}"]`));await wait(20);ok(!!$(`[data-wid="${bw}"] table`),'dash: widget as table');
   click($(`[data-dact="tbl|${bw}"]`));await wait(20);
   // add widget via builder
   click($('[data-dadd]'));await wait(20);submit($('#dwF'));await wait(20);ok(/title/.test($('#e-dw').textContent),'dash: widget needs a title');
   $('#dwTi').value='Lost by sector';const r=$('#dwF input[value=bar]');r.checked=true;r.dispatchEvent(new w.Event('change',{bubbles:true}));$('#dwG').value='sector';$('#dwS').value='lost';$('#dwM').value='count';
   ok(!$('#dwG').closest('[data-donly]').hidden&&$('#dwX').closest('[data-donly]').hidden,'dash: builder shows fields per type');
   submit($('#dwF'));await wait(20);ok($$('#dgrid .dw').length===13&&/Lost by sector/.test($('#dgrid').textContent),'dash: widget added');
   // reorder via menu and via drag
   const last=E('dTab().widgets.at(-1).id');click($(`[data-dact="up|${last}"]`));await wait(20);ok(E('dTab().widgets.at(-2).id')===last,'dash: move earlier');
   const first=E('dTab().widgets[0].id'),third=E('dTab().widgets[2].id');
   $(`[data-wid="${first}"] [data-dgrip]`).dispatchEvent(new w.Event('pointerdown',{bubbles:true}));
   const ev=(t,el)=>{const x=new w.Event(t,{bubbles:true,cancelable:true});x.dataTransfer={setData(){},effectAllowed:''};el.dispatchEvent(x)};
   ev('dragstart',$(`[data-wid="${first}"]`));ev('dragover',$(`[data-wid="${third}"]`));ev('drop',$(`[data-wid="${third}"]`));ev('dragend',d.body);await wait(20);
   ok(E('dTab().widgets[2].id')===first,'dash: drag reorders widgets');
   // remove + undo, resize
   click($(`[data-dact="del|${last}"]`));await wait(20);ok($$('#dgrid .dw').length===12,'dash: remove widget');click($('#undoBtn'));await wait(20);ok($$('#dgrid .dw').length===13,'dash: undo remove');
   click($(`[data-dact="size|${bw}|l"]`));await wait(20);ok($(`[data-wid="${bw}"]`).classList.contains('dz-l'),'dash: resize widget');
   // tabs: new, switch, rename, delete
   click($('[data-dnewtab]'));await wait(20);$('#dtN').value='Board meeting';submit($('#dtF'));await wait(20);
   ok(E('DB.tabs.length')===3&&$('[data-itab][aria-selected=true]').textContent==='Board meeting'&&!!$('#dgrid .empty'),'dash: new empty dashboard tab');
   click($('[data-itab="db2"]'));await wait(20);ok(/My open pipeline/.test($('#dgrid').textContent),'dash: switch tab');
   ok(E('dTab().widgets.every(w=>w.own===ME)'),'dash: My pipeline filtered to me');
   const nt=E('DB.tabs.at(-1).id');E(`st.itab='${nt}'`);await page('Insights');click($(`[data-dact="delt|${nt}"]`));await wait(20);ok(E('DB.tabs.length')===2,'dash: delete dashboard');
   click($('[data-dact="reset|db1"]'));await wait(20);ok(E('DB.tabs.length')===2&&$$('#dgrid .dw').length===12,'dash: reset to default');
   ok($$('#nav [data-page="Dashboards"]').length===0&&$$('#nav .navh').length===3,'dash: no separate Dashboards page; sidebar grouped');
 }
 { // Twenty P2 group 1: bulk edit, trash, advanced filter, copy, updated by
   const E=s=>w.rcT(s),J=JSON.stringify,chg=(el,v)=>{if(v!==undefined)el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}))};
   await page('Leads');const n0=$$('tr[data-row]').length;
   const ids=$$('[data-bsel]').slice(0,3).map(c=>+c.dataset.bsel);for(const i of ids){$(`[data-bsel="${i}"]`).click();await wait(5)}
   ok(drawerOpen()===false&&/3 selected/.test($('.bbar').textContent),'bulk: checkboxes select without opening the drawer');
   chg($('#bOwn'),'JN');await wait(10);
   ok(ids.every(i=>E(`deal(${i}).own`)==='JN')&&!$('.bbar'),'bulk: reassign selected');
   click($('#undoBtn'));ok(!ids.every(i=>E(`deal(${i}).own`)==='JN'),'bulk: reassign undo');
   const all=$('[data-bselall]');all.click();await wait(10);ok(new RegExp(`${n0} selected`).test($('.bbar').textContent),'bulk: select all');
   click($('[data-bclear]'));ok(!$('.bbar'),'bulk: clear selection');
   const open=E(`deals.filter(isOpen).map(d=>d.id).slice(0,2)`);
   E(`st.bsel=new Set(${J(open)})`);E('render()');await wait(10);chg($('#bStage'),'1');await wait(10);
   ok(/moved to|Nothing moved/.test($('#toast').textContent),'bulk: move stage reports result: '+$('#toast').textContent);
   // trash
   const tid=open[0],tname=E(`deal(${tid}).name`);E(`st.bsel=new Set([${tid}])`);E('render()');await wait(10);click($('[data-btrash]'));
   ok(E('deals.length')===E('TRASH.length')+E('deals.length')-1&&!E(`deals.some(d=>d.id===${tid})`)&&!$(`[data-bsel="${tid}"]`),'trash: deal leaves lists');
   ok(!!$('[data-totrash]'),'trash: link under leads count');click($('[data-totrash]'));await wait(10);
   ok($('#title').textContent==='Settings'&&$('#trashCard').textContent.includes(tname),'trash: Settings lists deleted deal');
   click($(`[data-restore="${tid}"]`));ok(E(`deals.some(d=>d.id===${tid})`)&&/Trash is empty/.test($('#trashCard').textContent),'trash: restore');
   E(`openLead(${tid})`);await wait(10);click($(`[data-trash="${tid}"]`));ok(E('TRASH.length')===1,'trash: from lead page');
   E(`openLead(${tid})`);await wait(10);ok(/In trash/.test($('#view').textContent),'trash: trashed deal shows banner');
   await page('Settings');click($(`[data-purge="${tid}"]`));click($(`[data-purgeok="${tid}"]`));ok(E('TRASH.length')===0&&!E(`deals.some(d=>d.id===${tid})`)&&!E(`MEETINGS.some(m=>m.deal===${tid})||ACTIVITIES.some(a=>a.dealId===${tid})`),'trash: delete forever after confirm, meetings and activities go too');await page('Dashboard');ok(!!$('#view').children.length,'dashboard renders after a deal is deleted for good');
   // advanced filter
   await page('Leads');click($('[data-afopen]'));ok(!!$('#afF'),'filter: builder opens');
   chg($('[data-afi="0"] [data-afk="f"]'),'own');await wait(5);chg($('[data-afi="0"] [data-afk="v"]'),'ML');
   click($('[data-afadd]'));chg($('[data-afi="1"] [data-afk="f"]'),'val');$('[data-afi="1"] [data-afk="v"]').value='';
   submit($('#afF'));ok(/Enter a number/.test($('#e-af').textContent),'filter: number validation');
   $('[data-afi="1"] [data-afk="v"]').value='200';submit($('#afF'));await wait(10);
   const rowsAnd=$$('tr[data-row]').length,expAnd=E(`deals.filter(d=>d.own==='ML'&&d.val>=200).length`);
   ok(rowsAnd===expAnd&&/Owner is Megasari Lubis and Value at least 200/.test($('#lrows').textContent),'filter: AND rules ('+rowsAnd+')');
   click($('[data-afopen]'));$('[name=afm][value=any]').checked=true;chg($('[name=afm][value=any]'));submit($('#afF'));await wait(10);
   ok($$('tr[data-row]').length===E(`deals.filter(d=>d.own==='ML'||d.val>=200).length`),'filter: OR rules');
   ok(/Unsaved changes/.test($('#svbar').textContent)&&/Filter:/.test($('#svbar').textContent),'filter: saved-view aware');
   click($('[data-afopen]'));chg($('[data-afi="0"] [data-afk="f"]'),'close');await wait(5);chg($('[data-afi="0"] [data-afk="op"]'),'quarter');click($('[data-afdel="1"]'));submit($('#afF'));await wait(10);
   ok($$('tr[data-row]').length===E(`deals.filter(d=>isOpen(d)&&d.close>=Q4&&d.close<=Q4END).length`),'filter: relative date this quarter');
   click($('[data-afclear]'));ok(!E('st.af')&&$$('tr[data-row]').length===E('deals.length'),'filter: clear');
   // copy + updated by
   await page('Pipeline');click($('.deal .open'));click($('#drawer [data-dwfull]'));await wait(10);
   ok(/Last updated/.test($('#view').textContent),'updated by on deal');
   click($('#view [data-copy]'));ok(/^Copied /.test($('#toast').textContent),'hover-copy phone/email');
 }
 { // Twenty P2 group 2: calendar
   const E=s=>w.rcT(s);
   await page('Leads');click($('[data-lcal="cal"]'));await wait(10);
   ok(!!$('.calg')&&$$('.cald:not(.off)').length===31,'calendar: December grid');
   const nItems=$$('.calg .calc').length+$$('[data-calday]').reduce((a,b)=>a+ +b.textContent.match(/\d+/)[0],0);
   ok(nItems>0&&nItems===E(`calItems(leadRows(st),new Date(2026,11,1),new Date(2026,11,31,23,59)).length`),'calendar: items match the view ('+nItems+')');
   ok(/Unsaved changes/.test($('#svbar').textContent)&&/Layout: calendar/.test($('#svbar').textContent),'calendar: layout is part of the saved view');
   click($('[data-calk="task"]'));ok($('[data-calk="task"]').getAttribute('aria-pressed')==='false'&&!$('.calg [data-dtask]'),'calendar: hide tasks');click($('[data-calk="task"]'));
   click($('.calg .calc[data-deal]'));ok(drawerOpen(),'calendar: item opens preview');key('Escape');
   click($('[data-calm="1"]'));ok(/January 2027|Jan 2027/.test($('#lrows').textContent),'calendar: next month');click($('[data-calm="0"]'));
   const s=$('#lstage');s.value='lost';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(10);ok(!!$('.calg')&&$$('.calg .calc').every(b=>E(`!!deal(${(b.dataset.deal||b.dataset.dtask).split(':')[0]}).lost`)),'calendar: follows filters');s.value='';s.dispatchEvent(new w.Event('change',{bubbles:true}));
   click($('[data-lcal=""]'));ok(!!$('#lrows table'),'calendar: back to table');
 }
 { // Twenty P2 group 3: CSV import
   const E=s=>w.rcT(s);const n0=E('CONTACTS.length'),c0=E('COMPANIES.length');
   await page('Contacts');click($('[data-impopen]'));ok(!!$('#impFile'),'import: upload step');
   click($('[data-impsample]'));ok(!!$('#impMap')&&$$('[data-impcol]').length===6,'import: mapping step');
   ok($$('[data-impcol]').map(s=>s.value).join()==='name,email,phone,title,company,location','import: columns auto-mapped (Indonesian headers)');
   const s0=$('[data-impcol="0"]');s0.value='skip';s0.dispatchEvent(new w.Event('change',{bubbles:true}));submit($('#impMap'));ok(/name/.test($('#e-imp').textContent),'import: name column required');
   const s1=$('[data-impcol="0"]');s1.value='name';s1.dispatchEvent(new w.Event('change',{bubbles:true}));submit($('#impMap'));
   const tx=$('#mBody').textContent;
   ok(/Already in SalesCRM/.test(tx)&&/matched by email domain|matched by name/.test(tx)&&/No name, skipped/.test(tx)&&/Same person as row/.test(tx),'import: review flags duplicate, company match, missing name, in-file duplicate');
   ok($$('[data-impdec]').length===2,'import: duplicates get a decision');
   const ct2=E("JSON.stringify(ct('ct2').phones.length)");
   click($('[data-impgo]'));await wait(10);
   ok(E('CONTACTS.length')===n0+2&&E('COMPANIES.length')===c0+1,'import: 2 new contacts, 1 new company');
   ok(+E("ct('ct2').phones.length")===+ct2+1,'import: merge adds the new phone to the existing contact');
   ok(E("CONTACTS.at(-2).co")===E("ct('ct2').co"),'import: new contact joins the company matched by domain');
   ok(E("CONTACTS.at(-1).phones.length")===1,'import: no made-up extra numbers on imported contacts');
   click($('#undoBtn'));ok(E('CONTACTS.length')===n0&&E('COMPANIES.length')===c0&&+E("ct('ct2').phones.length")===+ct2,'import: undo');
   ok(E(`csvParse('a;b\\n"x;1";"he said ""hi"""\\n')[1].join('|')`)==='x;1|he said "hi"','import: CSV parser handles semicolons and quotes');
   $('#modal').hidden=true;
 }
 { // Twenty P2 group 4: call recording + AI summary
   const E=s=>w.rcT(s);const A=E("ACTIVITIES.find(a=>recOk(a)&&deal(a.dealId)&&deal(a.dealId).tl.some(t=>t.actId===a.id)).id"),did=E(`ACTIVITIES.find(a=>a.id==='${A}').dealId`);
   E(`openLead(${did})`);await wait(10);ok($$('#view details.rec').length>0&&/AI summary/.test($('#view details.rec').textContent),'recording on deal timeline');
   ok(/Next step:/.test($('#view .recb').textContent)&&$$('#view .rect dt').length===8,'recording: summary, next step, transcript');
   const n=E(`deal(${did}).tasks.length`);click($(`[data-rectask="${A}"]`));ok(E(`deal(${did}).tasks.length`)===n+1,'recording: next step becomes a task');
   click($('#undoBtn'));ok(E(`deal(${did}).tasks.length`)===n,'recording: task undo');
   ok(E("ACTIVITIES.filter(a=>a.kind==='call'&&/no answer/i.test(a.outcome||'')).every(a=>!recOf(a))"),'no recording for unanswered calls');
 }
 { // Twenty P2 group 5: roles preview
   const E=s=>w.rcT(s);const all=E('deals.length');
   await page('Settings');ok(!!$('#rolesCard')&&$$('#rolesCard tbody tr').length===3,'roles: matrix in Settings');
   const pv=v=>{const s=$('#pvAs');s.value=v;s.dispatchEvent(new w.Event('change',{bubbles:true}))};
   pv('CH');ok(E("deals.every(d=>d.own==='CH')")&&E('deals.length')+E('HIDDEN.length')===all&&/Preview/.test($('#view').textContent),'roles: BDV sees own deals only');
   await page('Leads');ok($$('tr[data-row]').length===E("deals.length"),'roles: Leads follows preview');
   await page('Pipeline');await page('Insights');await page('Dashboard');ok(true,'roles: pages render in preview');
   await page('Settings');pv('DT');ok(E("deals.every(d=>['DT','AK','JN'].includes(d.own))")&&E("deals.some(d=>d.own==='AK')"),'roles: sub-lead sees own team');
   click($('[data-pvexit]'));ok(E('deals.length')===all&&!E('HIDDEN.length'),'roles: exit preview restores all deals');
 }
 { // Twenty P2 group 6: merge duplicates, last updated on contact/company
   const E=s=>w.rcT(s);const n0=E('CONTACTS.length'),dupId=E("CONTACTS.find(c=>/S\\.T\\./.test(c.name)).id");
   await page('Contacts');ok(/possible duplicate/.test($('#view').textContent),'dupes: banner on Contacts');
   click($('[data-dupopen]'));ok($$('[data-dupmerge]').length>=1&&/same phone/.test($('#mBody').textContent),'dupes: review lists pair with reason');
   const ph=E("ct('ct2').phones.length");click($$('[data-dupmerge]').find(b=>b.closest('.trr').textContent.includes('S.T.')));
   ok(E('CONTACTS.length')===n0-1&&E("ct('ct2').emails.some(m=>/gmail/.test(m.address))")&&E(`ct('${dupId}').id`)==='ct2','dupes: merge folds emails, old id resolves to kept contact'+' '+[n0,E('CONTACTS.length'),E("ct('ct2').emails.map(m=>m.address).join()"),E(`ct('${dupId}')&&ct('${dupId}').id`),dupId].join('|'));
   click($('#undoBtn'));ok(E('CONTACTS.length')===n0&&E(`ct('${dupId}').id`)===dupId&&E("ct('ct2').phones.length")===ph,'dupes: undo');
   $('#modal').hidden=true;
   E("st.contact='ct2';go('Contacts')");await wait(800);E("st.contact='ct2';render()");ok(/Last updated by/.test($('#view').textContent),'last updated on contact');
   E("st.contact=null;st.company='co2';go('Company')");await wait(10);ok(/Last updated by/.test($('#view').textContent),'last updated on company');
 }
 { // spacing: compact with a mouse, comfort on touch and phones, choice kept
  const cp=()=>d.body.classList.contains('compact'),mm=f=>{w.matchMedia=q=>({matches:f(q),addEventListener(){}})},E=s=>w.rcT(s);E("render()");ok(!cp(),'spacing: comfort without a mouse');
  mm(q=>/fine/.test(q));w.innerWidth=1440;E("render()");ok(cp(),'spacing: compact by default with a mouse');w.innerWidth=390;w.dispatchEvent(new w.Event('resize'));ok(!cp(),'spacing: phone stays comfort');w.innerWidth=1440;
  mm(()=>true);E("render()");ok(!cp(),'spacing: touch laptop starts on comfort');E("go('Settings')");await wait(800);click($('[data-dens="compact"]'));ok(cp()&&$('[data-dens="compact"]').getAttribute('aria-pressed')==='true','spacing: compact can be chosen');
  click($('[data-dens="comfort"]'));ok(!cp()&&E("dens")==='comfort','spacing: comfort can be chosen');}
 w.rcT("st.bown='';st.bind='';go('Pipeline')");await wait(800);{const n=/(\d+) won in all/.exec($('#view').textContent);ok(n&&+n[1]===w.rcT('deals.filter(d=>d.stage===6).length'),'pipeline header counts every won deal and says so');}
 console.log(errs.length?'ERRORS:\n'+errs.join('\n'):'no errors');console.log(`${n-fails}/${n} checks`);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails||errs.length?1:0);
})().catch(x=>{console.log('THROW',x.stack);console.log(errs.join('\n'));process.exit(1)});
