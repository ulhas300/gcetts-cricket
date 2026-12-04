/* College Cricket Scorer - one codebase, two apps.
   window.APP_MODE = 'viewer' | 'controller' (written by scripts/build.mjs) */
const MODE=window.APP_MODE==='viewer'?'viewer':'controller',CTRL=MODE==='controller';
const VIEWER_DEFAULT='card';   /* tab the viewer app opens first: 'score', 'card' or 'balls' */
const VIEWER_TABS=['score','card','balls'];   /* tabs the viewer app shows. Add 'card' and/or 'balls' to show more */
const FB=window.FB;
let M=[],cid=null,tab='score',vi=0,form=null,pend={e:'',w:'',who:'s',fl:''},ballFx='',pop=0,lastKey='',ppick='0:0';
let loaded=false,errMsg='',loginErr='',loginEm='',authS=CTRL?'loading':'in',sync={pending:false,cache:false},lastJson='',unsub=null,counts={},wasOver={},afterFx=null;
let photos={},phFor=null,phUnsub=null,saved=[],unsubT=null,apkOk=false;
const tot=m=>m.innings.reduce((a,i)=>a+i.balls.length,0);
const push=m=>{m.u=Date.now();FB.saveMatch(m).catch(e=>toast('Could not save: '+((e&&(e.code||e.message))||e)))};
function toast(t){const o=document.createElement('div');o.className='toast';o.textContent=t;document.body.appendChild(o);setTimeout(()=>o.remove(),4000)}
const chipS=()=>!navigator.onLine?['off','Offline']:(sync.pending&&CTRL)?['pend','Saving…']:['ok',CTRL?'Synced':'Live'];
const chipH=()=>{const c=chipS();return `<span id="chip" class="chip ${c[0]}">${c[1]}</span>`};
function chip(){const e=document.getElementById('chip');if(e){const c=chipS();e.className='chip '+c[0];e.textContent=c[1]}}
const gm=()=>M.find(m=>m.id===cid);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ov=l=>Math.floor(l/6)+'.'+l%6;
const dis=['Bowled','Caught','LBW','Run out','Stumped','Hit wicket'];

function stats(m,i){const inn=m.innings[i],bt=m.teams[inn.bat],bw=m.teams[1-inn.bat];
 const bat=new Map(),bowl=new Map(),fow=[],ex={wd:0,nb:0,b:0,lb:0};let runs=0,wk=0,l=0;
 const gb=k=>{if(!bat.has(k))bat.set(k,{k,r:0,b:0,f:0,s:0,out:''});return bat.get(k)};
 const go=k=>{if(!bowl.has(k))bowl.set(k,{k,l:0,r:0,w:0});return bowl.get(k)};
 inn.balls.forEach(b=>{runs+=b.r+b.er;if(b.e)ex[b.e]+=b.er;const lg=b.e!=='wd'&&b.e!=='nb';if(lg)l++;
  const S=gb(b.s);gb(b.n);if(b.e!=='wd')S.b++;S.r+=b.r;if(b.r===4)S.f++;if(b.r===6)S.s++;
  const B=go(b.bo);if(lg)B.l++;B.r+=b.r+((b.e==='wd'||b.e==='nb')?b.er:0);
  if(b.w){wk++;const P=gb(b.po),bn=bw.players[b.bo]||'',fl=b.fl||'-';
   P.out=b.w==='Caught'?`c ${fl} b ${bn}`:b.w==='Stumped'?`st ${fl} b ${bn}`:b.w==='Run out'?`run out${b.fl?' ('+b.fl+')':''}`:b.w==='LBW'?`lbw b ${bn}`:b.w==='Bowled'?`b ${bn}`:`hit wicket b ${bn}`;
   if(b.w!=='Run out')B.w++;fow.push(`${runs}-${wk} (${bt.players[b.po]}, ${ov(l)} ov)`)}});
 return{bat:[...bat.values()],bowl:[...bowl.values()],fow,ex,runs,wk,l,bt,bw,exT:ex.wd+ex.nb+ex.b+ex.lb}}
const sr=(r,b)=>b?(r*100/b).toFixed(1):'0.0';
const ec=(r,l)=>l?(r*6/l).toFixed(2):'0.00';
function resultText(m){if(m.innings.length<2)return 'Match ended';const a=stats(m,0),b=stats(m,1);
 if(b.runs>a.runs)return `${b.bt.name} won by ${b.bt.players.length-1-b.wk} wickets`;
 if(b.runs<a.runs)return `${a.bt.name} won by ${a.runs-b.runs} runs`;return 'Match tied'}
function status(m){if(m.over)return resultText(m);const s=stats(m,m.cur);
 if(m.cur===1){const need=stats(m,0).runs+1-s.runs;return `${s.bt.name} need ${need} runs in ${m.overs*6-s.l} balls`}
 return `${s.bt.name} batting - Live`}
const lab=b=>b.w?'W':b.e==='wd'?'Wd'+(b.er>1?b.er-1:''):b.e==='nb'?'Nb'+(b.r||''):b.e==='b'?'B'+b.er:b.e==='lb'?'Lb'+b.er:b.r;
const bcls=b=>b.w?'w':b.e?'x':b.r===4?'f':b.r===6?'s':'';

/* ---------- graphics ---------- */
const BALL=`<svg class="ballsvg" viewBox="0 0 100 100"><defs><radialGradient id="rb" cx="35%" cy="30%"><stop offset="0" stop-color="#ff7a6b"/><stop offset=".6" stop-color="#c62828"/><stop offset="1" stop-color="#6e0d0d"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#rb)"/><path d="M16 26Q52 50 16 74M84 26Q48 50 84 74" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="4 3"/></svg>`;
const hero=()=>`<div class="hero"><div class="bn">${BALL}</div><div><h1>GCETTS Cricket</h1><small>${CTRL?'1ST YEAR - MATCH CONTROLLER':'1ST YEAR - LIVE SCORE'}</small><em class="by">By Ulhas Mondal</em></div></div>`;
const badge=t=>{const h=[...t.name].reduce((a,c)=>a+c.charCodeAt(0),0)*37%360;return `<span class="badge" style="background:linear-gradient(135deg,hsl(${h},75%,52%),hsl(${(h+40)%360},70%,32%))">${esc(t.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase())}</span>`};
function pct(m){const c=stats(m,m.cur);return Math.min(100,m.cur===1?c.runs/(stats(m,0).runs+1)*100:c.l/(m.overs*6)*100).toFixed(0)}
function fx(kind,txt,small){const o=document.createElement('div');o.className='fx '+kind;let h=`<div class="ft ${small?'t2':''}">${esc(txt)}</div>`;
 if(kind==='wkt')h+=`<svg class="stw" viewBox="0 0 80 70"><g fill="#f5deb3"><rect x="14" y="14" width="6" height="54" rx="2"/><rect x="37" y="14" width="6" height="54" rx="2"/><rect x="60" y="14" width="6" height="54" rx="2"/></g><rect class="bl b1" x="12" y="8" width="30" height="5" rx="2" fill="#ffd54f"/><rect class="bl b2" x="38" y="8" width="30" height="5" rx="2" fill="#ffd54f"/></svg>`;
 else for(let i=0;i<(kind==='six'?70:35);i++)h+=`<i class="cf" style="left:${Math.random()*100}%;background:hsl(${Math.random()*360},85%,60%);animation-delay:${Math.random()*.5}s;--dx:${(Math.random()-.5)*220}px"></i>`;
 o.innerHTML=h;document.body.appendChild(o);setTimeout(()=>o.remove(),1950);try{navigator.vibrate&&navigator.vibrate(kind==='wkt'?[80,40,80]:40)}catch(e){}}
function groundH(m){const inn=m.innings[m.cur],s=stats(m,m.cur),nm=(t,i)=>i>=0?esc(t.players[i]):'-',f=ballFx;
 let st='';for(let i=0;i<12;i++)st+=`<rect x="${i*30}" y="0" width="30" height="210" fill="${i%2?'#2e7d32':'#43a047'}"/>`;
 return `<div class="ground"><svg viewBox="0 0 360 210"><defs><clipPath id="gc"><ellipse cx="180" cy="105" rx="172" ry="100"/></clipPath><radialGradient id="gl" cx="50%" cy="40%"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>
 <rect width="360" height="210" fill="#0b3d2e"/><g clip-path="url(#gc)">${st}<rect width="360" height="210" fill="url(#gl)"/></g>
 <ellipse cx="180" cy="105" rx="172" ry="100" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 5"/>
 <ellipse cx="180" cy="105" rx="105" ry="60" fill="none" stroke="#ffffff77" stroke-width="1.5" stroke-dasharray="2 4"/>
 <rect x="166" y="36" width="28" height="138" rx="4" fill="#d9bd8c"/><path d="M166 52H194M166 158H194" stroke="#fff" stroke-width="1.5"/>
 <path d="M175 38v12M180 38v12M185 38v12" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
 <g class="${f==='wkt'?'hit':''}" stroke="#fff" stroke-width="3" stroke-linecap="round"><line x1="175" y1="160" x2="175" y2="172"/><line x1="180" y1="160" x2="180" y2="172"/><line x1="185" y1="160" x2="185" y2="172"/></g>
 <circle cx="202" cy="62" r="6" fill="#ffd54f" stroke="#fff"/><circle cx="156" cy="42" r="6" fill="#4f8ff7" stroke="#fff"/><circle cx="180" cy="150" r="7" fill="#ffd54f" stroke="#fff" stroke-width="1.5"/>
 <g transform="translate(194,152) rotate(18)"><g class="${f&&f!=='wkt'?'sw':''}"><rect x="-2" y="-20" width="4" height="10" rx="2" fill="#5d4037"/><rect x="-4.5" y="-11" width="9" height="24" rx="3" fill="#e6bf80" stroke="#8d6e3f" stroke-width=".8"/></g></g>
 ${f?`<circle class="pb b-${f}" cx="180" cy="150" r="5" fill="#d32f2f" stroke="#fff" stroke-width="1.5"/>`:''}
 <text x="180" y="192">★ ${nm(s.bt,inn.s)}</text><text x="156" y="26">${nm(s.bw,inn.bo)}</text><text x="248" y="66">${nm(s.bt,inn.n)}</text></svg></div>`}

/* ---------- views ---------- */


/* ---------- player photos ---------- */
function ph(ti,k,z){if(k==null||k<0)return '';const m=gm(),u=photos[ti+'_'+k],n=(m&&m.teams[ti]&&m.teams[ti].players[k])||'';
 if(u)return `<img class="av" style="width:${z}px;height:${z}px" src="${u}" alt="">`;
 const h=[...n].reduce((a,c)=>a+c.charCodeAt(0),0)*37%360,ini=n.split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
 return `<span class="av ini" style="width:${z}px;height:${z}px;font-size:${Math.round(z*.38)}px;background:hsl(${h},55%,45%)">${esc(ini)}</span>`}
function syncPhotos(){const id=(cid&&gm())?cid:null;if(id===phFor)return;if(phUnsub){phUnsub();phUnsub=null}phFor=id;photos={};
 if(id){try{phUnsub=FB.watchPhotos(id,d=>{photos=d||{};render()},()=>{})}catch(e){}}}
function upPhoto(inp){const f=inp.files&&inp.files[0];if(!f)return;const m=gm();if(!m)return;const q=ppick.split(':'),key=q[0]+'_'+q[1];
 const img=new Image(),url=URL.createObjectURL(f);
 img.onload=()=>{const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),z=Math.min(img.width,img.height);
  x.drawImage(img,(img.width-z)/2,(img.height-z)/2,z,z,0,0,96,96);URL.revokeObjectURL(url);inp.value='';
  FB.savePhoto(m.id,key,c.toDataURL('image/jpeg',.72)).catch(e=>toast('Could not save photo: '+((e&&(e.code||e.message))||e)));toast('Photo uploaded')};
 img.onerror=()=>toast('Could not read that image');img.src=url}
function delPhoto(){const m=gm();if(!m)return;const q=ppick.split(':');FB.removePhoto(m.id,q[0]+'_'+q[1]).catch(e=>toast('Could not remove: '+((e&&(e.code||e.message))||e)))}
function photoCardH(m){const q=ppick.split(':').map(Number),has=!!photos[q[0]+'_'+q[1]];
 return `<div class="card"><b>Player photo</b><p class="g sm" style="margin:4px 0 8px">Shows as the profile picture on every viewer's phone.</p>
 <select onchange="ppick=this.value;render()">${m.teams.map((t,ti)=>`<optgroup label="${esc(t.name)}">${t.players.map((p,k)=>`<option value="${ti}:${k}" ${ppick===ti+':'+k?'selected':''}>${esc(p)}</option>`).join('')}</optgroup>`).join('')}</select>
 <div style="display:flex;align-items:center;gap:12px;margin-top:10px">${ph(q[0],q[1],64)}
 <label class="filebtn">${has?'Change photo':'Upload photo'}<input type="file" accept="image/*" hidden onchange="upPhoto(this)"></label>${has?'<button class="red" onclick="delPhoto()">Remove</button>':''}</div></div>`}


/* ---------- saved teams (controller): name + players, auto-filled in new matches ---------- */
const slug=n=>String(n||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const isDef=t=>!String(t).trim()||String(t).split('\n').every(l=>!l.trim()||/^[AB] Player \d+$/.test(l.trim()));
const savedChips=(ni,pi)=>saved.length?`<div class="chips">${saved.map(t=>`<button type="button" class="chip2" onclick="loadTeam('${ni}','${pi}','${t.id}')">${esc(t.name)}</button>`).join('')}</div>`:'';
function loadTeam(ni,pi,id){const t=saved.find(x=>x.id===id);if(!t)return;document.getElementById(ni).value=t.name;document.getElementById(pi).value=t.players.join('\n')}
function teamTyped(ni,pi){const n=document.getElementById(ni).value,t=saved.find(x=>slug(x.name)===slug(n)),ta=document.getElementById(pi);if(t&&slug(n)&&isDef(ta.value))ta.value=t.players.join('\n')}
function delTeam(id){const t=saved.find(x=>x.id===id);if(t&&confirm('Remove saved team "'+t.name+'"? Past matches are not affected.'))FB.removeTeam(id).catch(e=>toast('Could not remove: '+((e&&(e.code||e.message))||e)))}
const apkH=()=>apkOk?`<div class="card"><b>Get the Android app</b><p class="g sm" style="margin:4px 0 10px">Opens faster and works like a normal app. Android only: after downloading, tap the file and allow "Install unknown apps".</p><a class="filebtn" href="Cricket-viewer.apk" download>⬇ Download Android app (APK)</a></div>`:'';
function checkApk(){try{if(CTRL||(window.NativeBridge&&window.NativeBridge.isNative)||/iPhone|iPad|iPod/i.test(navigator.userAgent)||!/^https?:/.test(location.protocol))return;
 fetch('Cricket-viewer.apk',{method:'HEAD',cache:'no-store'}).then(r=>{if(r.ok){apkOk=true;if(loaded&&!form&&!cid)render()}}).catch(()=>{})}catch(e){}}
const savedH=()=>CTRL&&saved.length?`<div class="card"><b>Saved teams</b><p class="g sm" style="margin:4px 0 8px">Players fill in automatically when you pick or type the team name in a new match.</p>${saved.map(t=>`<div class="tr"><span class="tn">${badge(t)}<b>${esc(t.name)}</b>&nbsp;<span class="g sm">${t.players.length} players</span></span><button class="red" style="width:auto;padding:6px 12px;margin:0" onclick="delTeam('${t.id}')">Remove</button></div>`).join('')}</div>`:'';

/* ---------- views: setup, login, home, match ---------- */
const setupH=()=>`${hero()}<div class="card"><h1>Firebase not set up</h1><p class="sm g">Open <b>src/firebase-config.js</b>, paste your Firebase web-app config, then rebuild the app. See README.md, step 1.</p></div>`;
const loginH=()=>`${hero()}<div class="card"><h1>Controller sign in</h1>
 <label class="g sm">Email</label><input id="em" type="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(loginEm)}">
 <label class="g sm" style="display:block;margin-top:8px">Password</label><input id="pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"><label class="g sm" style="display:block;margin-top:6px"><input type="checkbox" onchange="document.getElementById('pw').type=this.checked?'text':'password'"> Show password</label>
 <div class="sm" style="color:#d93025;margin-top:8px">${esc(loginErr)}</div><div style="height:8px"></div><button class="pri" onclick="doLogin()">Sign in</button></div>`;

function homeH(){return homeH0()+savedH()}
function homeH0(){
 const bar=CTRL?`<div class="top"><button class="pri" onclick="newForm()">+ New match</button><span class="sp"></span>${chipH()}<button onclick="logout()">Sign out</button></div>`
  :`<div class="top"><span class="sp"></span>${chipH()}</div>`;
 return hero()+bar+apkH()+(M.length?M.slice().reverse().map(m=>{const rows=m.teams.map((t,ti)=>{const i=m.innings.findIndex(x=>x.bat===ti);let sc='Yet to bat';if(i>=0){const s=stats(m,i);sc=`${s.runs}/${s.wk} <span class="g sm">(${ov(s.l)})</span>`}
  return `<div class="tr"><span class="tn">${badge(t)}<b>${esc(t.name)}</b></span><span>${sc}</span></div>`}).join('');
  return `<div class="card mi" onclick="openM('${m.id}')"><div class="g sm">${m.over?'':'<span class="live">LIVE</span>'}${esc(m.title)} - ${esc(m.date)}</div>${rows}<div class="status sm">${esc(status(m))}</div></div>`}).join(''):
  `<p class="g">${CTRL?'No matches yet. Tap "New match" to begin.':'No matches yet. Live matches will appear here automatically.'}</p>`)}

function formH(){const f=form,e=!!f.id,m=e?gm():null;const d=m||{title:'College Cricket Match',venue:'',date:new Date().toISOString().slice(0,10),overs:10,teams:[{name:'Team A',players:[...Array(11)].map((_,i)=>'A Player '+(i+1))},{name:'Team B',players:[...Array(11)].map((_,i)=>'B Player '+(i+1))}]};
 if(!m)d.teams.forEach(t=>{const sv=saved.find(x=>slug(x.name)===slug(t.name));if(sv)t.players=sv.players.slice()});
 return `<div class="top"><button onclick="form=null;render()">← Back</button></div><div class="card"><h1>${e?'Edit match':'New match'}</h1>
 <div class="f"><div><label>Match title</label><input id="ti" value="${esc(d.title)}"></div><div><label>Venue</label><input id="ve" value="${esc(d.venue)}"></div>
 <div><label>Date</label><input id="da" type="date" value="${d.date}"></div><div><label>Overs per innings</label><input id="ov" type="number" min="1" max="50" value="${d.overs}"></div>
 <div><label>Team 1 name</label><input id="ta" oninput="teamTyped('ta','pa')" value="${esc(d.teams[0].name)}">${savedChips('ta','pa')}</div><div><label>Team 2 name</label><input id="tb" oninput="teamTyped('tb','pb')" value="${esc(d.teams[1].name)}">${savedChips('tb','pb')}</div>
 <div><label>Players - Team 1 (one per line)</label><textarea id="pa" rows="12">${esc(d.teams[0].players.join('\n'))}</textarea></div>
 <div><label>Players - Team 2 (one per line)</label><textarea id="pb" rows="12">${esc(d.teams[1].players.join('\n'))}</textarea></div></div>
 ${e?'<p class="g sm">You can rename players, but do not reorder or delete lines once scoring has started.</p>':`<label class="g sm">Batting first</label><select id="bf"><option value="0">Team 1</option><option value="1">Team 2</option></select>`}
 <div style="height:12px"></div><button class="pri" onclick="saveForm()">${e?'Save changes':'Start match'}</button></div>`}

function matchH(m){const rows=m.teams.map((t,ti)=>{const i=m.innings.findIndex(x=>x.bat===ti);let sc='<span class="g sm">Yet to bat</span>';if(i>=0){const s=stats(m,i);sc=`<span class="sc">${s.runs}/${s.wk}</span> <span class="g sm">(${ov(s.l)}/${m.overs})</span>`}
  return `<div class="tr"><span class="tn">${badge(t)}<b>${esc(t.name)}</b></span><span>${sc}</span></div>`}).join('');
 if(!CTRL&&!VIEWER_TABS.includes(tab))tab=VIEWER_TABS.includes(VIEWER_DEFAULT)?VIEWER_DEFAULT:VIEWER_TABS[0];
 const top=CTRL?`<div class="top"><button onclick="cid=null;render()">← Matches</button><span class="sp"></span>${chipH()}<button onclick="editForm()">Edit teams</button><button class="pri" onclick="pdf()">⬇ Score PDF</button></div>`
  :`<div class="top"><button onclick="cid=null;render()">← Matches</button><span class="sp"></span>${chipH()}<button class="pri" onclick="pdf()">⬇ PDF</button></div>`;
 const names={score:'Score',card:'Scorecard',balls:'Balls'},tabs=CTRL?['score','card','balls']:VIEWER_TABS;
 return top+`<div class="card board">${m.over?'':'<span class="live">LIVE</span>'}<span class="g sm">${esc(m.title)}${m.venue?' - '+esc(m.venue):''} - ${esc(m.date)} - ${m.overs} overs</span>${rows}<div class="bar"><i style="width:${pct(m)}%"></i></div><div class="status">${esc(status(m))}</div></div>`+
 (tabs.length>1?`<div class="tabs">${tabs.map(t=>`<div class="${tab===t?'on':''}" onclick="tab='${t}';render()">${names[t]}</div>`).join('')}</div>`:'')+
 (tab==='score'?(CTRL?scoreH(m):viewScoreH(m)):tab==='card'?cardTab(m):ballsH(m))+
 (CTRL?`<button class="red" onclick="delM()">Delete match</button>`:'')}

/* read-only Score tab for the viewer app */
function viewScoreH(m){const inn=m.innings[m.cur],s=stats(m,m.cur),nm=(t,i)=>i>=0?esc(t.players[i]):'-';
 const bt=k=>{const b=s.bat.find(x=>x.k===k);return b?`${b.r} <span class="g sm">(${b.b})</span>`:''},
  bo=k=>{const b=s.bowl.find(x=>x.k===k);return b?`${ov(b.l)}-${b.r}-${b.w}`:''};
 const cur=Math.floor(s.l/6),ob=inn.balls.filter(b=>b.ov===cur).map(b=>`<div class="bb ${bcls(b)}">${lab(b)}</div>`).join('')||'<span class="g sm">New over</span>';
 const crr=s.l?(s.runs*6/s.l).toFixed(2):'0.00';
 return groundH(m)+`<div class="card"><div class="sel vw"><div><label>Striker</label><div class="pc">${ph(inn.bat,inn.s,44)}<b>★ ${nm(s.bt,inn.s)}</b></div><span>${bt(inn.s)}</span></div>
 <div><label>Non-striker</label><div class="pc">${ph(inn.bat,inn.n,44)}<b>${nm(s.bt,inn.n)}</b></div><span>${bt(inn.n)}</span></div>
 <div><label>Bowler</label><div class="pc">${ph(1-inn.bat,inn.bo,44)}<b>${nm(s.bw,inn.bo)}</b></div><span class="g sm">${bo(inn.bo)}</span></div></div>
 <div class="g sm" style="margin-top:8px">Run rate ${crr}${m.cur===1&&!m.over?` - <span class="need">${esc(status(m))}</span>`:''}</div>
 <div class="g sm" style="margin-top:6px">This over</div><div class="ov">${ob}</div>
 ${m.over?`<div style="margin-top:6px"><b>${esc(resultText(m))}</b></div>`:inn.done?'<div style="margin-top:6px"><b>Innings complete</b></div>':''}</div>`}

function scoreH(m){const inn=m.innings[m.cur],s=stats(m,m.cur),bt=s.bt,bw=s.bw;
 const outs=new Set(inn.balls.filter(b=>b.w).map(b=>b.po));
 const op=(arr,sel,skip)=>`<option value="-1">Select</option>`+arr.map((p,i)=>`<option value="${i}" ${i===sel?'selected':''} ${skip.includes(i)?'disabled':''}>${esc(p)}</option>`).join('');
 const bs=[...outs];const cur=Math.floor(s.l/6);
 const ob=inn.balls.filter(b=>b.ov===cur).map(b=>`<div class="bb ${bcls(b)}">${lab(b)}</div>`).join('')||'<span class="g sm">New over</span>';
 const crr=s.l?(s.runs*6/s.l).toFixed(2):'0.00';
 let h=groundH(m)+`<div class="card"><div class="sel"><div><label>Striker</label><select onchange="setP('s',this.value)">${op(bt.players,inn.s,[...bs,inn.n])}</select></div>
 <div><label>Non-striker</label><select onchange="setP('n',this.value)">${op(bt.players,inn.n,[...bs,inn.s])}</select></div>
 <div><label>Bowler</label><select onchange="setP('bo',this.value)">${op(bw.players,inn.bo,[])}</select></div></div>
 <div class="g sm" style="margin-top:8px">Run rate ${crr}${m.cur===1?` - <span class="need">${esc(status(m))}</span>`:''}</div>
 <div class="g sm" style="margin-top:6px">This over</div><div class="ov">${ob}</div></div>`;
 if(m.over)return h+`<div class="card"><b>${esc(resultText(m))}</b><div style="height:8px"></div><button onclick="undo()">Undo last ball</button></div>`;
 if(inn.done)return h+`<div class="card"><b>Innings complete</b><div style="height:8px"></div><button class="pri" onclick="endInn()">${m.cur===0?'Start 2nd innings':'Finish match'}</button> <button onclick="undo()">Undo last ball</button></div>`;
 h+=`<div class="card"><div class="pills">${[['wd','Wide'],['nb','No ball'],['b','Bye'],['lb','Leg bye']].map(x=>`<button class="pill ${pend.e===x[0]?'on':''}" onclick="pend.e=pend.e==='${x[0]}'?'':'${x[0]}';render()">${x[1]}</button>`).join('')}</div>
 <select onchange="pend.w=this.value;render()"><option value="">No wicket</option>${dis.map(d=>`<option ${pend.w===d?'selected':''}>${d}</option>`).join('')}</select>`;
 if(pend.w==='Run out')h+=`<div style="height:6px"></div><select onchange="pend.who=this.value"><option value="s" ${pend.who==='s'?'selected':''}>Striker is out</option><option value="n" ${pend.who==='n'?'selected':''}>Non-striker is out</option></select>`;
 if(['Caught','Stumped','Run out'].includes(pend.w))h+=`<div style="height:6px"></div><input placeholder="Fielder name (optional)" value="${esc(pend.fl)}" oninput="pend.fl=this.value">`;
 h+=`<div class="g sm" style="margin-top:8px">Tap runs to record the ball${pend.e?' ('+pend.e.toUpperCase()+' + runs)':''}${pend.w?' - WICKET: '+pend.w:''}</div>
 <div class="runs">${[0,1,2,3,4,5,6].map(n=>`<button onclick="rec(${n})">${n}</button>`).join('')}</div>
 <button onclick="undo()">↶ Undo</button> <button onclick="endInn()">End innings</button></div>`;return h}

function cardH(m,i){const bi=m.innings[i].bat,wi=1-bi,s=stats(m,i),nb=s.bt.players.filter((_,k)=>!s.bat.some(b=>b.k===k));
 return `<div class="card"><div class="ih"><b>${esc(s.bt.name)}</b><b>${s.runs}/${s.wk} <span class="g sm">(${ov(s.l)} ov)</span></b></div>
 <table><tr><th class="l">Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
 ${s.bat.map(b=>`<tr><td class="l"><div class="pr">${ph(bi,b.k,32)}<div><b>${esc(s.bt.players[b.k])}</b><small>${b.out?esc(b.out):'not out'}</small></div></div></td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f}</td><td>${b.s}</td><td>${sr(b.r,b.b)}</td></tr>`).join('')}</table>
 <p class="sm"><b>Extras</b> ${s.exT} <span class="g">(wd ${s.ex.wd}, nb ${s.ex.nb}, b ${s.ex.b}, lb ${s.ex.lb})</span></p>
 ${nb.length?`<p class="sm g">Yet to bat: ${esc(nb.join(', '))}</p>`:''}
 ${s.fow.length?`<p class="sm"><b>Fall of wickets</b> <span class="g">${esc(s.fow.join(', '))}</span></p>`:''}
 <table><tr><th class="l">Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr>
 ${s.bowl.map(b=>`<tr><td class="l"><div class="pr">${ph(wi,b.k,32)}<b>${esc(s.bw.players[b.k])}</b></div></td><td>${ov(b.l)}</td><td>${b.r}</td><td><b>${b.w}</b></td><td>${ec(b.r,b.l)}</td></tr>`).join('')}</table></div>`}
function playerPickH(m){return `<div class="card"><b>Player report (PDF)</b><p class="g sm" style="margin:4px 0 8px">Batting, bowling and ball-by-ball for one player.</p>
 <select onchange="ppick=this.value;render()">${m.teams.map((t,ti)=>`<optgroup label="${esc(t.name)}">${t.players.map((p,k)=>`<option value="${ti}:${k}" ${ppick===ti+':'+k?'selected':''}>${esc(p)}</option>`).join('')}</optgroup>`).join('')}</select>
 <div style="height:8px"></div><button class="pri" onclick="playerPdf()">⬇ Player PDF</button></div>`}
function cardTab(m){if(vi>=m.innings.length)vi=0;return `<div class="pills">${m.innings.map((x,i)=>`<button class="pill ${vi===i?'on':''}" onclick="vi=${i};render()">${esc(m.teams[x.bat].name)}</button>`).join('')}</div>`+cardH(m,vi)+(CTRL?photoCardH(m)+playerPickH(m):'')}
function ballsH(m){const inn=m.innings[m.cur],s=stats(m,m.cur);
 return `<div class="card">${inn.balls.length?inn.balls.slice().reverse().map(b=>`<div class="cm"><div class="bb ${bcls(b)}">${lab(b)}</div><div><b>${b.o}</b> ${esc(s.bw.players[b.bo])} to ${esc(s.bt.players[b.s])}, ${b.w?`<b>OUT!</b> ${esc(b.w)}`:b.e==='wd'?'wide':b.e==='nb'?'no ball, '+b.r+' run(s)':b.e==='b'?b.er+' bye(s)':b.e==='lb'?b.er+' leg bye(s)':b.r===0?'no run':b.r+' run'+(b.r>1?'s':'')}</div></div>`).join(''):'<p class="g">No balls yet.</p>'}</div>`}


/* ---------- actions (controller) ---------- */
function render(){const a=document.getElementById('app');
 if(!FB.configured()){a.innerHTML=setupH();return}
 if(CTRL&&authS!=='in'){a.innerHTML=authS==='loading'?hero()+'<p class="g">Starting…</p>':loginH();return}
 if(!loaded){a.innerHTML=hero()+(errMsg?`<div class="card"><p>${esc(errMsg)}</p><button class="pri" onclick="retry()">Retry</button></div>`:'<p class="g">Connecting to live scores…</p>');return}
 syncPhotos();const k=cid+'|'+tab+'|'+!!form+'|'+vi;a.className=k!==lastKey?'in':'';lastKey=k;if(form)a.innerHTML=formH();else{const m=gm();a.innerHTML=m?matchH(m):homeH()}
 if(pop){document.querySelectorAll('.board .sc').forEach(e=>e.classList.add('pop'));pop=0}ballFx=''}
function newForm(){form={};render()}
function editForm(){form={id:cid};render()}
function openM(id){cid=id;tab=CTRL?'score':VIEWER_DEFAULT;vi=0;pend={e:'',w:'',who:'s',fl:''};render()}
function saveForm(){const g=id=>document.getElementById(id).value.trim(),pl=(id,p)=>{let a=g(id).split('\n').map(x=>x.trim()).filter(Boolean);return a.length>=2?a:[...Array(11)].map((_,i)=>p+(i+1))};
 const teams=[{name:g('ta')||'Team 1',players:pl('pa','A Player ')},{name:g('tb')||'Team 2',players:pl('pb','B Player ')}];
 [['pa',0],['pb',1]].forEach(a=>{const lines=g(a[0]).split('\n').map(x=>x.trim()).filter(Boolean),n=teams[a[1]].name;if(lines.length>=2&&!isDef(g(a[0]))&&slug(n))FB.saveTeam({id:slug(n),name:n,players:lines}).catch(e=>toast('Could not save team: '+((e&&(e.code||e.message))||e)))});
 const base={title:g('ti')||'Match',venue:g('ve'),date:g('da'),overs:+g('ov')||10,teams};
 if(form.id){Object.assign(gm(),base);push(gm())}else{const bf=+document.getElementById('bf').value;
  const m=Object.assign({id:'m'+Date.now(),innings:[{bat:bf,balls:[],s:-1,n:-1,bo:-1,done:false}],cur:0,over:false},base);M.push(m);cid=m.id;push(m)}
 form=null;render()}
function setP(k,v){const m=gm();m.innings[m.cur][k]=+v;push(m);render()}
function rec(n){const m=gm(),inn=m.innings[m.cur];if(m.over||inn.done)return;
 if(inn.s<0||inn.n<0||inn.bo<0){alert('Select striker, non-striker and bowler first');return}
 const p=pend,pre=stats(m,m.cur).l,sw=()=>{const t=inn.s;inn.s=inn.n;inn.n=t};
 const b={s:inn.s,n:inn.n,bo:inn.bo,r:0,er:0,e:p.e,w:p.w,po:p.w?(p.who==='n'?inn.n:inn.s):-1,fl:p.fl,ov:Math.floor(pre/6),o:Math.floor(pre/6)+'.'+(pre%6+1)};
 if(!p.e)b.r=n;else if(p.e==='wd')b.er=1+n;else if(p.e==='nb'){b.er=1;b.r=n}else b.er=n;
 inn.balls.push(b);
 const run=b.r+(p.e==='wd'?b.er-1:(p.e==='b'||p.e==='lb')?b.er:0);if(run%2)sw();
 if((!p.e||p.e==='b'||p.e==='lb')&&(pre+1)%6===0){sw();inn.bo=-1}
 if(b.w){if(inn.s===b.po)inn.s=-1;else if(inn.n===b.po)inn.n=-1}
 const s=stats(m,m.cur);
 if(s.l>=m.overs*6||s.wk>=s.bt.players.length-1||(m.cur===1&&s.runs>stats(m,0).runs)){inn.done=true;if(m.cur===1)m.over=true}
 pend={e:'',w:'',who:'s',fl:''};
 push(m);render()}   /* the live-sync snapshot that follows plays the FOUR / SIX / WICKET animation */
function undo(){const m=gm(),inn=m.innings[m.cur];if(!inn.balls.length)return;const b=inn.balls.pop();inn.s=b.s;inn.n=b.n;inn.bo=b.bo;inn.done=false;m.over=false;push(m);render()}
function endInn(){const m=gm();
 if(m.cur===0&&m.innings.length===1){if(!confirm('End 1st innings and start 2nd innings?'))return;m.innings[0].done=true;m.innings.push({bat:1-m.innings[0].bat,balls:[],s:-1,n:-1,bo:-1,done:false});m.cur=1;vi=1}
 else{if(!confirm('Finish the match?'))return;m.innings[m.cur].done=true;m.over=true}
 push(m);render()}
function delM(){if(confirm('Delete this match permanently? It disappears for all viewers too.')){const id=cid;M=M.filter(m=>m.id!==id);cid=null;FB.removeMatch(id).catch(e=>toast('Could not delete: '+((e&&(e.code||e.message))||e)));render()}}

/* ---------- PDF delivery: browser download, or share sheet inside the Android app ---------- */
async function deliver(d,name){
 try{const NB=window.NativeBridge;
  if(NB&&NB.isNative)await NB.sharePdf(d.output('datauristring').split(',')[1],name);else d.save(name)}
 catch(e){if(!/cancel/i.test(String((e&&e.message)||e)))alert('Could not save PDF: '+((e&&e.message)||e))}}

/* ---------- PDF (single A4 page, Google style) ---------- */
function pdf(){if(!window.jspdf){alert('PDF library could not load. Connect to the internet once and try again.');return}
 const m=gm(),d=new window.jspdf.jsPDF({unit:'mm',format:'a4'}),L=12,R=198;
 const T=(t,x,y,o={})=>{d.setFont('helvetica',o.b?'bold':'normal');d.setFontSize(o.z||8);d.setTextColor(...(o.c||[32,33,36]));d.text(Array.isArray(t)?t:String(t),x,y,{align:o.a||'left'})};
 const ln=(y,c)=>{d.setDrawColor(...(c||[218,220,224]));d.setLineWidth(.2);d.line(L,y,R,y)};
 const G=[95,99,104],BL=[26,115,232],GR=[24,128,56];
 d.setFillColor(...BL);d.rect(0,0,210,3,'F');T('GCETTS Cricket 1st Year',R,8,{z:8.5,b:1,c:BL,a:'right'});
 T(m.teams[0].name+' vs '+m.teams[1].name,L,14,{z:17,b:1});
 T([m.title,m.venue,m.date,m.overs+' overs'].filter(Boolean).join('  -  '),L,20,{z:8.5,c:G});ln(24);
 let y=33;
 m.teams.forEach((t,ti)=>{const i=m.innings.findIndex(x=>x.bat===ti);T(t.name,L,y,{z:13,b:1});
  if(i>=0){const s=stats(m,i);T(s.runs+'/'+s.wk,R-24,y,{z:15,b:1,a:'right'});T('('+ov(s.l)+' ov)',R,y,{z:9,c:G,a:'right'})}else T('Yet to bat',R,y,{z:9,c:G,a:'right'});y+=8});
 T(status(m),L,y,{z:10,b:1,c:m.over?GR:BL});y+=4;ln(y);y+=7;
 const RH=4,X=[128,141,154,167,R];
 m.innings.forEach((x,i)=>{const s=stats(m,i);
  d.setFillColor(241,243,244);d.rect(L,y-4.5,R-L,7,'F');
  T(s.bt.name+' innings',L+2,y,{z:10,b:1});T(`${s.runs}/${s.wk}  (${ov(s.l)} ov)`,R-2,y,{z:10,b:1,a:'right'});y+=6;
  T('BATTING',L+2,y,{z:6.5,c:G,b:1});['R','B','4s','6s','SR'].forEach((h,k)=>T(h,X[k],y,{z:6.5,c:G,b:1,a:'right'}));y+=1.5;ln(y);y+=RH;
  s.bat.forEach(b=>{T(s.bt.players[b.k],L+2,y,{z:8,b:!b.out});T(b.out||'not out',L+40,y,{z:7,c:G});
   [b.r,b.b,b.f,b.s,sr(b.r,b.b)].forEach((v,k)=>T(v,X[k],y,{z:8,b:k===0,a:'right'}));y+=RH});
  T(`Extras  ${s.exT}  (wd ${s.ex.wd}, nb ${s.ex.nb}, b ${s.ex.b}, lb ${s.ex.lb})`,L+2,y,{z:7.5});T(`Total  ${s.runs}/${s.wk}`,R,y,{z:8,b:1,a:'right'});y+=RH;
  const nb=s.bt.players.filter((_,k)=>!s.bat.some(b=>b.k===k));
  if(nb.length){const t=d.splitTextToSize('Yet to bat: '+nb.join(', '),R-L-4);T(t,L+2,y,{z:7,c:G});y+=t.length*3.2}
  if(s.fow.length){const t=d.splitTextToSize('Fall of wickets: '+s.fow.join(', '),R-L-4);T(t,L+2,y,{z:7,c:G});y+=t.length*3.2}
  y+=1.5;T('BOWLING',L+2,y,{z:6.5,c:G,b:1});[['O',141],['R',154],['W',167],['ECON',R]].forEach(h=>T(h[0],h[1],y,{z:6.5,c:G,b:1,a:'right'}));y+=1.5;ln(y);y+=RH;
  s.bowl.forEach(b=>{T(s.bw.players[b.k],L+2,y,{z:8});[[ov(b.l),141],[b.r,154],[b.w,167],[ec(b.r,b.l),R]].forEach((h,k)=>T(h[0],h[1],y,{z:8,b:k===2,a:'right'}));y+=RH});
  y+=6});
 ln(287);T('GCETTS Cricket 1st Year  -  By Ulhas Mondal  -  '+new Date().toLocaleString(),L,292,{z:7,c:G});
 deliver(d,(m.teams[0].name+'_vs_'+m.teams[1].name+'_'+m.date).replace(/[^\w-]+/g,'_')+'.pdf')}

/* ---------- Player report PDF (controller) ---------- */
function playerPdf(){if(!window.jspdf){alert('PDF library could not load. Connect to the internet once and try again.');return}
 const m=gm();if(!m)return;const [ti,k]=ppick.split(':').map(Number),team=m.teams[ti],pname=team&&team.players[k];if(pname==null)return;
 const d=new window.jspdf.jsPDF({unit:'mm',format:'a4'}),L=12,R=198,G=[95,99,104],BL=[26,115,232],GR=[24,128,56];
 const T=(t,x,y,o={})=>{d.setFont('helvetica',o.b?'bold':'normal');d.setFontSize(o.z||8);d.setTextColor(...(o.c||[32,33,36]));d.text(Array.isArray(t)?t:String(t),x,y,{align:o.a||'left'})};
 const ln=y=>{d.setDrawColor(218,220,224);d.setLineWidth(.2);d.line(L,y,R,y)};
 let y=14;const ck=n=>{if(y+n>284){d.addPage();y=16}};
 const wrap=(txt,c)=>{const t=d.splitTextToSize(txt,R-L-4);ck(t.length*3.4+1);T(t,L+2,y,{z:7.5,c:c||G});y+=t.length*3.4+1};
 d.setFillColor(...BL);d.rect(0,0,210,3,'F');T('GCETTS Cricket 1st Year',R,8,{z:8.5,b:1,c:BL,a:'right'});
 T(pname,L,y+2,{z:18,b:1});y+=8;T(team.name,L,y,{z:10,b:1,c:BL});y+=5;
 T([m.title,m.venue,m.date,m.teams[0].name+' vs '+m.teams[1].name].filter(Boolean).join('  -  '),L,y,{z:8.5,c:G});y+=4;ln(y);y+=7;
 let bR=0,bB=0,bF=0,bS=0,batted=false,out=false,wk=0,bl=0,br=0,bowled=false;
 const sts=m.innings.map((_,i)=>stats(m,i));
 sts.forEach((s,i)=>{const inn=m.innings[i];
  if(inn.bat===ti){const b=s.bat.find(x=>x.k===k);if(b){batted=true;bR+=b.r;bB+=b.b;bF+=b.f;bS+=b.s;if(b.out)out=true}}
  else{const o=s.bowl.find(x=>x.k===k);if(o){bowled=true;wk+=o.w;bl+=o.l;br+=o.r}}});
 d.setFillColor(241,243,244);d.rect(L,y-4.5,R-L,10,'F');
 T('MATCH SUMMARY',L+2,y,{z:6.5,b:1,c:G});
 T('Batting: '+(batted?`${bR}${out?'':'*'} (${bB})  SR ${sr(bR,bB)}`:'did not bat'),L+2,y+4,{z:9,b:1});
 T('Bowling: '+(bowled?`${wk}/${br} (${ov(bl)} ov)  Econ ${ec(br,bl)}`:'did not bowl'),L+100,y+4,{z:9,b:1});y+=13;
 sts.forEach((s,i)=>{const inn=m.innings[i];
  if(inn.bat===ti){ck(30);
   d.setFillColor(241,243,244);d.rect(L,y-4.5,R-L,7,'F');T('BATTING - '+s.bt.name+' innings',L+2,y,{z:9.5,b:1});y+=6;
   const b=s.bat.find(x=>x.k===k);
   if(!b){T('Did not bat',L+2,y,{z:8.5,c:G});y+=7}
   else{const X=[128,141,154,167,R];['R','B','4s','6s','SR'].forEach((h,j)=>T(h,X[j],y,{z:6.5,c:G,b:1,a:'right'}));y+=1.5;ln(y);y+=4.5;
    T(b.out||'not out',L+2,y,{z:8});[b.r,b.b,b.f,b.s,sr(b.r,b.b)].forEach((v,j)=>T(v,X[j],y,{z:8.5,b:j===0,a:'right'}));y+=6;
    const seq=inn.balls.filter(x=>x.s===k&&x.e!=='wd').map(lab);
    if(seq.length){T('BALLS FACED',L+2,y,{z:6.5,b:1,c:G});y+=3.5;wrap(seq.join('   '),[32,33,36])}y+=3}}
  else{ck(30);
   d.setFillColor(241,243,244);d.rect(L,y-4.5,R-L,7,'F');T('BOWLING - against '+s.bt.name,L+2,y,{z:9.5,b:1});y+=6;
   const o=s.bowl.find(x=>x.k===k);
   if(!o){T('Did not bowl',L+2,y,{z:8.5,c:G});y+=7}
   else{[['O',141],['R',154],['W',167],['ECON',R]].forEach(h=>T(h[0],h[1],y,{z:6.5,c:G,b:1,a:'right'}));y+=1.5;ln(y);y+=4.5;
    [[ov(o.l),141],[o.r,154],[o.w,167],[ec(o.r,o.l),R]].forEach((h,j)=>T(h[0],h[1],y,{z:8.5,b:j===2,a:'right'}));y+=6;
    const wl=inn.balls.filter(x=>x.bo===k&&x.w&&x.w!=='Run out');
    if(wl.length){T('WICKETS',L+2,y,{z:6.5,b:1,c:G});y+=3.5;wl.forEach(x=>{const bb=s.bat.find(z=>z.k===x.po);wrap(`${s.bt.players[x.po]}  -  ${(bb&&bb.out)||x.w}  (${x.o} ov)`,GR)});y+=1}
    const ovs={};inn.balls.filter(x=>x.bo===k).forEach(x=>{(ovs[x.ov]=ovs[x.ov]||[]).push(x)});
    const ks=Object.keys(ovs).map(Number).sort((a,b)=>a-b);
    if(ks.length){T('OVER BY OVER',L+2,y,{z:6.5,b:1,c:G});y+=3.5;
     ks.forEach(q=>{const bs=ovs[q],rc=bs.reduce((a,x)=>a+x.r+((x.e==='wd'||x.e==='nb')?x.er:0),0);wrap(`Over ${q+1}:  ${bs.map(lab).join('  ')}   (${rc} runs)`,[32,33,36])})}
    y+=3}}});
 d.setDrawColor(218,220,224);d.line(L,287,R,287);T('GCETTS Cricket 1st Year  -  By Ulhas Mondal  -  '+new Date().toLocaleString(),L,292,{z:7,c:G});
 deliver(d,(pname+'_'+team.name+'_'+m.date).replace(/[^\w-]+/g,'_')+'.pdf')}

/* ---------- live sync (Firestore) ---------- */
function onData(list,meta){if(meta)sync=meta;
 list.sort((a,b)=>(+String(a.id).slice(1)||0)-(+String(b.id).slice(1)||0));
 const j=JSON.stringify(list);if(loaded&&j===lastJson){chip();return}
 lastJson=j;loaded=true;errMsg='';afterFx=null;
 list.forEach(m=>{const t=tot(m),p=counts[m.id];
  if(m.id===cid&&p!==undefined&&t>p){const inn=m.innings[m.cur],b=inn.balls[inn.balls.length-1];
   if(b){ballFx=b.w?'wkt':b.r===6?'six':b.r===4?'four':'run';pop=1;
    afterFx=()=>{if(b.w)fx('wkt','WICKET!');else if(b.r===6)fx('six','SIX!');else if(b.r===4)fx('four','FOUR!')}}}
  if(m.id===cid&&wasOver[m.id]===false&&m.over){const prev=afterFx;afterFx=()=>{if(prev)prev();setTimeout(()=>fx('six',resultText(m),1),1500)}}
  counts[m.id]=t;wasOver[m.id]=!!m.over});
 M=list;if(cid&&!M.some(m=>m.id===cid))cid=null;
 if(!form){render();if(afterFx){const f=afterFx;afterFx=null;f()}}}
function startSync(){if(unsub)return;
 if(CTRL&&!unsubT){try{unsubT=FB.watchTeams(l=>{saved=l.sort((a,b)=>String(a.name).localeCompare(String(b.name)));if(loaded&&!form)render()},()=>{})}catch(e){}}
 try{unsub=FB.watchMatches(onData,e=>{unsub=null;errMsg=(e&&e.code==='permission-denied')?'Permission denied. Check the Firestore rules.':'Cannot reach the server. Check your internet connection.';render()},CTRL)}
 catch(e){errMsg=String(e);render()}}
function stopSync(){if(unsub){unsub();unsub=null}if(unsubT){unsubT();unsubT=null}saved=[]}
function retry(){stopSync();errMsg='';startSync();render()}
function doLogin(){const e=document.getElementById('em').value.trim(),p=document.getElementById('pw').value;loginEm=e;loginErr='';
 if(!e||!p){loginErr='Enter email and password';render();return}
 FB.signIn(e,p).catch(x=>{const c=(x&&x.code)||'';
  loginErr=/network/.test(c)?'No internet connection':/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c)?'Wrong email or password':/too-many/.test(c)?'Too many attempts. Wait a few minutes and try again.':/operation-not-allowed/.test(c)?'Email/Password sign-in is not enabled in Firebase (Authentication > Sign-in method).':/api-key/.test(c)?'This app has a wrong Firebase key. Rebuild it with the correct src/firebase-config.js.':/user-disabled/.test(c)?'This account is disabled in Firebase.':'Sign-in failed ('+(c||x)+')';render()})}
function logout(){if(confirm('Sign out of the controller?'))FB.signOut()}

/* ---------- boot ---------- */
checkApk();
window.addEventListener('online',chip);window.addEventListener('offline',chip);
if(!FB.configured())render();
else{FB.init();
 if(CTRL){render();FB.onAuth(u=>{if(u){authS='in';startSync();render()}else{authS='out';stopSync();M=[];loaded=false;lastJson='';counts={};wasOver={};cid=null;form=null;render()}})}
 else{startSync();render()}}
