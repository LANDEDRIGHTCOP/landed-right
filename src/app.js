import {initializeApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,GoogleAuthProvider,signInWithPopup,updateProfile,deleteUser,connectAuthEmulator} from 'firebase/auth';
import {getFirestore,deleteDoc,collection,query,where,onSnapshot,doc,getDoc,getDocs,setDoc,addDoc,updateDoc,writeBatch,serverTimestamp,connectFirestoreEmulator,limit} from 'firebase/firestore';
import {getStorage,ref,uploadBytes,getDownloadURL,deleteObject,listAll,connectStorageEmulator} from 'firebase/storage';
import {firebaseConfig} from './firebase-config.js';
import {roomPhoto,itemPhoto} from './photos.js';

/* ---------- Firebase ---------- */
const LOCAL=['localhost','127.0.0.1'].includes(location.hostname);
const DEMO=firebaseConfig.projectId.startsWith('demo-');
const EMU=LOCAL&&DEMO;
const READY=!DEMO||EMU;
const app=initializeApp(firebaseConfig);
const auth=getAuth(app),db=getFirestore(app),bucket=getStorage(app);
if(EMU){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);connectStorageEmulator(bucket,'127.0.0.1',9199)}

/* ---------- market ---------- */
const M={key:'melbourne',city:'Melbourne',cur:'A$',ru:'week',cap:24,
 visa:'On a student visa you can work up to 48 hours a fortnight in term time, and unlimited hours in official breaks.',
 areas:['Melbourne CBD','Carlton','Parkville','Brunswick','Fitzroy','Footscray','Richmond','South Yarra','St Kilda','Hawthorn','Burwood','Box Hill','Clayton','Bundoora','Caulfield','Docklands','Other']};
const JCAT=['Café & restaurant','Retail','Delivery','Hospitality','Warehouse','Tutoring','Campus','Office','Events','Cleaning','Other'];
const SHIFTS=['Flexible','Weekdays','Evenings','Weekends','Nights'];
const RTYPE=['House share','Student accommodation','Studio','Flat','Homestay','Short stay'];
const MCAT=['Bikes','Cars','Furniture','Electronics','Home','Kitchen','Clothes','Books','Other'];
const FCAT=['Furniture','Kitchen','Bedding','Home','Books','Clothes','Bikes','Other'];
const CONDS=['New','Like new','Good','Fair','For parts'];
const PHK={Bikes:'bike',Cars:'car',Furniture:'desk',Electronics:'laptop',Home:'lamp',Kitchen:'pot',Clothes:'coat',Books:'shelf',Bedding:'mattress',Other:'shelf'};
const JC=['#0b6b61','#c2410c','#1d4ed8','#7c3aed','#be123c','#15803d','#a16207','#334155'];

/* ---------- helpers ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const ic=n=>`<svg class="i"><use href="#i-${n}"/></svg>`;
const money=n=>{const v=Math.round(n*100)/100;return M.cur+v.toLocaleString('en-AU',Number.isInteger(v)?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2})};
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const today=()=>new Date().toISOString().slice(0,10);
const dayDiff=s=>{if(!s)return 0;const d=new Date(s+'T00:00:00');return Math.round((d-new Date(today()+'T00:00:00'))/864e5)};
const fmtDate=s=>s?new Date(s+'T00:00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short'}):'';
const agoTxt=d=>{if(!d)return 'Just now';const n=Math.floor((Date.now()-d)/864e5);return n<=0?'Today':n===1?'Yesterday':n<30?`${n} days ago`:d.toLocaleDateString('en-AU',{day:'numeric',month:'short'})};
const moveTxt=s=>{const n=dayDiff(s);return !s||n<=3?'Move in now':`From ${fmtDate(s)}`};
const whenTxt=s=>{const n=dayDiff(s);return n<=0?'Collect today':n===1?'Collect tomorrow':`Collect by ${fmtDate(s)}`};
const msg=e=>{const c=e?.code||'';return ({
 'auth/invalid-credential':'That email and password don\'t match.','auth/wrong-password':'That email and password don\'t match.','auth/user-not-found':'No account uses that email.',
 'auth/email-already-in-use':'An account already uses that email. Try signing in.','auth/weak-password':'Use at least 8 characters for your password.',
 'auth/invalid-email':'That email address doesn\'t look right.','auth/too-many-requests':'Too many tries. Wait a few minutes and try again.',
 'auth/popup-closed-by-user':'Google sign-in was closed before it finished.','auth/network-request-failed':'No connection. Check your internet and try again.',
 'permission-denied':'You don\'t have permission to do that.','unavailable':'Can\'t reach the server. Check your connection.'})[c]||'Something went wrong. Please try again.'};

/* ---------- state ---------- */
const S=Object.assign({page:'home',who:'student',hs:'rentals',sel:'',cvc:'au',
 j:{q:'',cat:'All',area:'All',hrs:'any',visa:false,wkd:false,sort:'new'},
 r:{q:'',area:'All',max:'any',type:'All',bills:false,video:false,furn:false,sort:'new'},
 m:{q:'',area:'All',cat:'All',leaving:false,sort:'new'},
 f:{q:'',area:'All',cat:'All',today:false,mine:false,sort:'new'}},window.claude?.hot?.data||{});
window.claude?.hot?.snapshot?.(()=>S);
let user=null,isAdmin=false,profile=null,ALL=[],loaded=false,openAfterLoad='';
let saved=[];try{saved=JSON.parse(localStorage.getItem('lr-saved')||'[]')}catch(e){}
const requested=()=>profile?.requested||[];

/* ---------- listings ---------- */
function norm(id,d){
 const c=d.createdAt?.toDate?.()||null;
 return {id,kind:d.kind,t:d.title,desc:d.desc||'',area:d.area||'',photos:d.photos||[],status:d.status,ownerId:d.ownerId,host:d.ownerName||'Member',
  created:c,ago:c?Math.max(0,Math.floor((Date.now()-c)/864e5)):0,col:JC[hash(id)%JC.length],n:hash(id)%97,
  by:d.employer||d.ownerName||'',cat:d.cat||d.roomType||'',rate:d.rate,hrs:d.hrs,shift:d.shift,
  rent:d.rent,bills:d.bills,furn:d.furnished,video:d.video,sharing:d.sharing,avail:d.available,
  price:d.price,cond:d.cond,leaving:d.leaving,collectBy:d.collectBy}}
function listen(){
 if(!READY){loaded=true;return}
 onSnapshot(query(collection(db,'listings'),where('market','==',M.key),where('status','==','live'),limit(1000)),snap=>{
  ALL=snap.docs.map(s=>norm(s.id,s.data())).sort((a,b)=>(b.created||Infinity)-(a.created||Infinity));loaded=true;
  if(!$('dlg').open||!S.page.match(/^(mine|admin)$/))softRender();
  if(openAfterLoad){const id=openAfterLoad;openAfterLoad='';detail(id)}
 },e=>{console.error(e);loaded=true;softRender()});
}
const byKind=k=>ALL.filter(x=>x.kind===k);
const find=id=>ALL.find(x=>x.id===id)||MINE.find(x=>x.id===id)||ADM.find(x=>x.id===id);

/* ---------- pictures ---------- */
const pic=(x,v=0)=>x.photos[v]?`<img src="${esc(x.photos[v])}" alt="" loading="lazy">`:x.kind==='room'?roomPhoto(x.n,v):itemPhoto(PHK[x.cat]||'shelf',x.n,v);
const mono=(x,sz=48)=>`<div class="mono" style="background:${x.col};width:${sz}px;height:${sz}px">${esc((x.by||'?')[0].toUpperCase())}</div>`;

/* ---------- cards ---------- */
const isS=id=>saved.includes(id);
const heart=x=>`<button class="heart" data-save="${x.id}" aria-pressed="${isS(x.id)}" aria-label="Save ${esc(x.t)}">${ic('heart')}</button>`;
const checked=x=>(x.kind==='job'||x.kind==='room')?`<span class="vf">${ic('check')}Checked</span>`:'';
const roomCard=x=>`<article class="card" data-open="${x.id}" tabindex="0">
 <div class="ph">${pic(x)}${heart(x)}${x.ago===0?'<span class="badge">New</span>':''}${x.photos.length?`<span class="pcount">${x.photos.length} photo${x.photos.length>1?'s':''}</span>`:''}</div>
 <h3>${esc(x.t)}</h3><div class="dots"><span>${esc(x.area)}</span><span>${esc(x.cat)}</span></div>
 <div class="dots"><span>${x.bills?'Bills included':'Bills extra'}</span><span>${moveTxt(x.avail)}</span></div>
 <div style="display:flex;align-items:center;gap:8px;margin-top:2px"><span class="pr">${money(x.rent)} <small>/ ${M.ru}</small></span><span class="sp"></span>${checked(x)}</div></article>`;
const itemCard=x=>`<article class="card" data-open="${x.id}" tabindex="0">
 <div class="ph">${pic(x)}${heart(x)}${x.leaving?'<span class="badge">Leaving sale</span>':''}</div>
 <span class="pr">${x.price===0?'Free':money(x.price)}</span><h3>${esc(x.t)}</h3><div class="dots"><span>${esc(x.area)}</span><span>${esc(x.cond)}</span></div></article>`;
const freeCard=x=>{const m=requested().includes(x.id);return `<article class="card" data-open="${x.id}" tabindex="0">
 <div class="ph">${pic(x)}${heart(x)}<span class="badge free">Free</span></div>
 <h3>${esc(x.t)}</h3><div class="dots"><span>${esc(x.area)}</span><span>${whenTxt(x.collectBy)}</span></div>
 <div class="xs" style="color:var(--brand);font-weight:600">${m?'You asked for this':esc(x.cat)}</div></article>`};
const jobRow=(x,cur)=>`<div class="job" role="button" tabindex="0" data-open="${x.id}" aria-current="${cur}">
 ${mono(x)}<div><h3>${esc(x.t)}</h3><div class="sm soft">${esc(x.by)} · ${esc(x.area)}</div><div class="pay">${money(x.rate)} an hour</div>
  <div class="tags"><span class="tag">${x.hrs} hrs/week</span><span class="tag">${esc(x.shift)}</span>${x.hrs<=M.cap?'<span class="tag n">Fits visa hours</span>':''}</div>
  <div class="xs soft" style="margin-top:8px">${agoTxt(x.created)} · ${esc(x.cat)}</div></div>
 <div>${heart(x)}</div></div>`;
const paras=t=>esc(t).split(/\n{2,}/).map(p=>`<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
const contactBox=x=>`<div id="cbox-${x.id}">${contactInner(x)}</div>`;
function contactInner(x){
 if(x.kind==='free')return '';
 if(!user)return `<div class="contact"><b>Contact details</b><span class="sm">Sign in for free to see how to contact ${x.kind==='job'?'this employer':x.kind==='room'?'this landlord':'this seller'}.</span><div><button class="btn" data-act="signin">Sign in to contact</button></div></div>`;
 if(!user.emailVerified)return `<div class="contact"><b>Verify your email first</b><span class="sm">We sent a link to ${esc(user.email)}. Verify it, then come back to see contact details.</span><div class="acts"><button class="btn o" data-act="resend">Resend link</button><button class="btn o" data-act="recheck">I've verified</button></div></div>`;
 return `<div><button class="btn" data-reveal="${x.id}">${x.kind==='job'?'Show how to apply':'Show contact details'}</button></div>`;
}
const jobPane=x=>`<div class="top">${mono(x)}<h2>${esc(x.t)}</h2>
 <p class="soft" style="margin-top:4px">${esc(x.by)} · ${esc(x.area)}, Melbourne</p>
 <div class="acts" style="margin-top:16px"><a class="btn o" href="#cv">Make my resume</a><button class="btn o" data-save="${x.id}">${isS(x.id)?'Saved':'Save'}</button>${shareBtn(x)}</div></div>
 <div class="bd"><div class="facts"><div class="fact"><span>Pay</span><b>${money(x.rate)}/hr</b></div><div class="fact"><span>Hours</span><b>${x.hrs} a week</b></div><div class="fact"><span>Shifts</span><b>${esc(x.shift)}</b></div><div class="fact"><span>Posted</span><b>${agoTxt(x.created)}</b></div></div>
 ${x.hrs>M.cap?`<div class="note">This job is ${x.hrs} hours a week. ${esc(M.visa)} Ask about fewer hours in term time.</div>`:`<div class="note" style="background:var(--brand-t)">${esc(M.visa)} This job fits.</div>`}
 <div class="prose"><h3>About the role</h3>${paras(x.desc)}</div>
 ${contactBox(x)}
 <div class="who-card">${mono(x,44)}<div><b>${esc(x.by)}</b><div class="sm soft">Checked by Landed Right before going live</div></div></div>
 <button class="sm soft" data-report="${x.id}" style="display:flex;gap:6px;align-items:center">${ic('flag')}Report this job</button></div>`;

/* ---------- pages ---------- */
const SEC={jobs:['Part-time jobs','brief'],rentals:['Rooms','home'],market:['Buy & sell','tag'],free:['Free stuff','gift']};
const KSEC={job:'jobs',room:'rentals',item:'market',free:'free'};
const launchBox=(what,kind)=>`<div class="launch"><h3>No ${what} yet</h3><p class="soft" style="max-width:34em">We've just launched in Melbourne, so listings are still coming in. ${kind?'Be one of the first to post: it\'s free.':''}</p>${kind?`<button class="btn" data-post="${kind}">${ic('plus')}${{job:'Post a job',room:'List a room',item:'Sell something',free:'Give something away'}[kind]}</button>`:''}</div>`;
function home(){
 const tips={student:M.visa,arriving:'Still abroad? Filter rooms for video viewings, and save jobs to apply for the week you land.',graduate:'Finished your course? Your hours limit has likely changed, so look for longer shifts and studios.',whv:'Try short-stay rooms and casual weekend work. Cheap bikes go fast in buy & sell.'};
 const feed=ALL.slice(0,5);
 const price=x=>x.kind==='room'?money(x.rent)+'/'+M.ru:x.kind==='job'?money(x.rate)+'/hr':x.kind==='free'?'Free':money(x.price);
 const rail=(t,h,arr,fn)=>arr.length?`<section class="wrap sec" style="padding-bottom:0"><div class="sech"><h2>${t}</h2><a href="#${h}">See all ${arr.length}</a></div><div class="rail">${arr.slice(0,4).map(fn).join('')}</div></section>`:'';
 const jobs=byKind('job');
 return `<section class="hero"><div class="wrap"><div>
  <p class="cap">You've landed in the right place to find what you need, and get it all sorted.</p>
  <h1>New in Melbourne? Get a job, a room and your stuff sorted.</h1>
  <p class="lede">Part-time work near campus, checked rooms, and second-hand or free things from people nearby.</p>
  <div class="sbox"><div class="seg" role="group" aria-label="Search in">${Object.entries(SEC).map(([k,[t,i]])=>`<button data-hs="${k}" aria-pressed="${S.hs===k}">${ic(i)}${t}</button>`).join('')}</div>
   <form class="sform" id="heroSearch">${ic('search')}<input id="hq" type="search" placeholder="${{jobs:'Barista, retail, tutoring…',rentals:'Suburb, studio, house share…',market:'Bike, desk, laptop…',free:'Sofa, pans, bedding…'}[S.hs]}" aria-label="Search"><button class="btn" type="submit">Search</button></form></div>
  <div class="who"><span>I'm</span>${[['student','a student here'],['arriving','arriving soon'],['graduate','a graduate'],['whv','on a working holiday']].map(([k,t])=>`<button class="chip" data-who="${k}" aria-pressed="${S.who===k}">${t}</button>`).join('')}</div>
  <p class="tipline">${esc(tips[S.who])}</p></div>
  <div class="feed"><h2><span class="live"></span>Just listed in Melbourne</h2>${!loaded?'<div class="spin"></div>':feed.length?feed.map(x=>`<button class="frow" data-open="${x.id}"><div class="ph">${x.kind==='job'?mono(x,56).replace('width:56px','width:72px'):pic(x)}</div><div><b>${esc(x.t)}</b><span class="sm soft">${SEC[KSEC[x.kind]][0]} · ${esc(x.area)}</span></div><span class="pr">${esc(price(x))}</span></button>`).join(''):`<p class="sm soft" style="padding:8px 4px 4px">Nothing yet. We've just launched, so be the first to post.</p><div class="acts" style="padding:4px"><button class="btn" data-post="choose">${ic('plus')}Post something</button></div>`}</div>
 </div></section>
 ${rail('Rooms in Melbourne','rentals',byKind('room'),roomCard)}
 ${rail('Part-time jobs','jobs',jobs,x=>`<div class="job" role="button" tabindex="0" data-open="${x.id}" style="grid-template-columns:44px minmax(0,1fr)">${mono(x,44)}<div><h3>${esc(x.t)}</h3><div class="sm soft">${esc(x.by)}</div><div class="pay">${money(x.rate)}/hr</div><div class="xs soft">${x.hrs} hrs · ${esc(x.shift)}</div></div></div>`)}
 <section class="wrap" style="padding-top:18px"><div class="cvpromo">${ic('doc')}<span style="flex:1"><b>No Australian resume yet?</b> Make one in the format Melbourne employers expect, in about 10 minutes. Free.</span><a class="btn" href="#cv">Make my resume</a></div></section>
 ${rail('Free to collect','free',byKind('free'),freeCard)}
 ${rail('Buy &amp; sell','market',byKind('item'),itemCard)}
 <section class="trust sec" style="margin-top:clamp(28px,4vw,48px)"><div class="wrap"><h2 style="font-size:clamp(22px,2.4vw,28px);margin-bottom:24px">Built to keep newcomers safe</h2><div class="tgrid">
  <div>${ic('check')}<h3>Jobs and rooms are checked</h3><p class="soft">Our team reviews every job and room before it goes live. Look for the "Checked" label.</p></div>
  <div>${ic('lock')}<h3>Never pay before a viewing</h3><p class="soft">Don't pay a bond or rent for a room you haven't seen, in person or on video. <a class="linkb" href="#safety">Safety tips</a></p></div>
  <div>${ic('flag')}<h3>Report in one tap</h3><p class="soft">Every listing has a report button. We check reports and take down anything suspicious.</p></div></div></div></section>
 <section class="prem sec"><div class="wrap"><div><h2>Free while we launch</h2><p>Browsing, posting and contacting people are all free in Melbourne right now. Premium, with instant alerts, is coming later.</p></div>
  <div class="plans"><div class="plan on"><h3>Everyone</h3><div class="p">Free</div><div class="sm" style="opacity:.8">during launch</div><ul><li>Browse and save everything</li><li>Contact employers, landlords and sellers</li><li>Post jobs, rooms and items</li><li>Resume maker</li></ul></div></div></div></section>
 <section class="wrap sec"><div class="biz"><div><h2>Hiring students or renting a room?</h2><p class="soft" style="margin-top:8px">Reach students and newcomers in Melbourne. Posting is free while we launch.</p></div><div class="acts"><button class="btn" data-post="job">Post a job</button><button class="btn o" data-post="room">List a room</button></div></div></section>`;
}
const opt=(v,cur,t=v)=>`<option value="${esc(v)}" ${String(v)===String(cur)?'selected':''}>${esc(t)}</option>`;
const fsearch=(k,ph)=>`<label class="fsearch">${ic('search')}<input id="fq" data-k="${k}" type="search" placeholder="${ph}" value="${esc(S[k].q)}" aria-label="Search"></label>`;
const tog=(k,f,t)=>`<button class="chip" data-tog="${k}.${f}" aria-pressed="${S[k][f]}">${t}</button>`;
const sel=(k,f,label,opts)=>`<select class="sel" data-set="${k}.${f}" aria-label="${label}">${opts}</select>`;
const areaSel=k=>sel(k,'area','Suburb',['All',...M.areas].map(a=>opt(a,S[k].area,a==='All'?'All suburbs':a)).join(''));
const catChips=(k,list)=>['All',...list].map(c=>`<button class="chip" data-cat="${k}.${c}" aria-pressed="${S[k].cat===c}">${c}</button>`).join('');
const shell=(p,h1,sub,filters)=>`<div class="wrap phead"><div class="crumb"><a href="#home">Home</a><span>/</span><span>Melbourne</span><span>/</span><span>${SEC[p][0]}</span></div><h1>${h1}</h1><p class="soft">${sub}</p></div>
 <div class="fbar"><div class="wrap">${filters}</div></div><div class="wrap" id="res"></div>`;
const PAGE={
 jobs:()=>shell('jobs','Part-time jobs in Melbourne',esc(M.visa),fsearch('j','Job title or employer')+'<span class="vr"></span>'+
  sel('j','cat','Type of work',['All',...JCAT].map(c=>opt(c,S.j.cat,c==='All'?'All types':c)).join(''))+areaSel('j')+
  sel('j','hrs','Hours',[['any','Any hours'],['10','Up to 10 hrs'],['16','Up to 16 hrs'],['24','Up to 24 hrs']].map(([v,t])=>opt(v,S.j.hrs,t)).join(''))+
  tog('j','visa','Fits visa hours')+tog('j','wkd','Weekends')),
 rentals:()=>shell('rentals','Rooms to rent in Melbourne','House shares, student accommodation, studios and homestays. Never pay before you view.',fsearch('r','Suburb or room type')+'<span class="vr"></span>'+areaSel('r')+
  sel('r','max','Max rent',[['any','Any price'],...[200,250,300,400,500].map(m=>[String(m),'Up to '+money(m)+'/wk'])].map(([v,t])=>opt(v,S.r.max,t)).join(''))+
  sel('r','type','Room type',['All',...RTYPE].map(c=>opt(c,S.r.type,c==='All'?'All types':c)).join(''))+
  tog('r','bills','Bills included')+tog('r','video','Video viewing')+tog('r','furn','Furnished')),
 market:()=>shell('market','Buy &amp; sell in Melbourne','Second-hand bikes, cars, furniture and more from people nearby.',fsearch('m','Bike, desk, car…')+'<span class="vr"></span>'+areaSel('m')+catChips('m',MCAT)+'<span class="vr"></span>'+tog('m','leaving','Leaving sale')),
 free:()=>shell('free','Free stuff in Melbourne','Ask for something, the giver picks someone, you collect. Never pay for a free item.',fsearch('f','Sofa, pans, bedding…')+'<span class="vr"></span>'+areaSel('f')+catChips('f',FCAT)+'<span class="vr"></span>'+tog('f','today','Collect today')+tog('f','mine','My requests'))
};
const has=(x,q)=>!q||[x.t,x.by,x.cat,x.area,x.desc].join(' ').toLowerCase().includes(q.trim().toLowerCase());
const inArea=(x,a)=>a==='All'||x.area===a;
const sortSel=(k,o)=>`<select class="sel" data-set="${k}.sort" aria-label="Sort">${o.map(([v,t])=>opt(v,S[k].sort,t)).join('')}</select>`;
const rhead=(n,word,extra,sort)=>`<div class="rhead"><span><b>${n}</b> ${word}</span><span class="sp"></span>${extra}${sort}</div>`;
const newest=(a,b)=>(b.created||Infinity)-(a.created||Infinity);
const RES={
 jobs:()=>{const f=S.j,all=byKind('job');let L=all.filter(x=>has(x,f.q)&&(f.cat==='All'||x.cat===f.cat)&&inArea(x,f.area)&&(f.hrs==='any'||x.hrs<=+f.hrs)&&(!f.visa||x.hrs<=M.cap)&&(!f.wkd||x.shift==='Weekends'));
  L.sort(f.sort==='pay'?(a,b)=>b.rate-a.rate:newest);const cur=L.find(x=>x.id===S.sel)||L[0];
  return [L,rhead(L.length,L.length===1?'job':'jobs',`<a class="btn o" href="#cv">${ic('doc')}Build your resume</a><button class="btn o" data-post="job">${ic('plus')}Post a job</button>`,sortSel('j',[['new','Newest'],['pay','Highest pay']]))+
   (L.length?`<div class="jl"><div class="jlist">${L.map(x=>jobRow(x,x===cur)).join('')}</div><aside class="pane" id="pane">${jobPane(cur)}</aside></div>`:all.length?'<p class="empty">No jobs match these filters. Try removing one.</p>':launchBox('jobs','job'))]},
 rentals:()=>{const f=S.r,all=byKind('room');let L=all.filter(x=>has(x,f.q)&&inArea(x,f.area)&&(f.max==='any'||x.rent<=+f.max)&&(f.type==='All'||x.cat===f.type)&&(!f.bills||x.bills)&&(!f.video||x.video)&&(!f.furn||x.furn));
  L.sort(f.sort==='low'?(a,b)=>a.rent-b.rent:f.sort==='soon'?(a,b)=>dayDiff(a.avail)-dayDiff(b.avail):newest);
  return [L,rhead(L.length,L.length===1?'room':'rooms',`<button class="btn o" data-post="room">${ic('plus')}List a room</button>`,sortSel('r',[['new','Newest'],['low','Lowest rent'],['soon','Move in soonest']]))+`<div class="grid">${L.length?L.map(roomCard).join(''):all.length?'<p class="empty">No rooms match. Try a higher budget or fewer filters.</p>':launchBox('rooms','room')}</div>`]},
 market:()=>{const f=S.m,all=byKind('item');let L=all.filter(x=>has(x,f.q)&&inArea(x,f.area)&&(f.cat==='All'||x.cat===f.cat)&&(!f.leaving||x.leaving));
  L.sort(f.sort==='low'?(a,b)=>a.price-b.price:f.sort==='high'?(a,b)=>b.price-a.price:newest);
  return [L,rhead(L.length,L.length===1?'item':'items',`<button class="btn o" data-post="item">${ic('plus')}Sell something</button>`,sortSel('m',[['new','Newest'],['low','Price: low to high'],['high','Price: high to low']]))+`<div class="grid sm">${L.length?L.map(itemCard).join(''):all.length?'<p class="empty">Nothing matches yet.</p>':launchBox('items for sale','item')}</div>`]},
 free:()=>{const f=S.f,all=byKind('free');let L=all.filter(x=>has(x,f.q)&&inArea(x,f.area)&&(f.cat==='All'||x.cat===f.cat)&&(!f.today||dayDiff(x.collectBy)<=0)&&(!f.mine||requested().includes(x.id)));
  L.sort(f.sort==='soon'?(a,b)=>dayDiff(a.collectBy)-dayDiff(b.collectBy):newest);
  return [L,rhead(L.length,'free '+(L.length===1?'item':'items'),`<button class="btn o" data-post="free">${ic('plus')}Give something away</button>`,sortSel('f',[['new','Newest'],['soon','Collect soonest']]))+`<div class="grid sm">${L.length?L.map(freeCard).join(''):f.mine?`<p class="empty">You haven't asked for anything yet.</p>`:all.length?'<p class="empty">Nothing matches right now.</p>':launchBox('free stuff','free')}</div>`]}
};
function savedPage(){
 const g=[['Part-time jobs','job',x=>`<div class="job" role="button" tabindex="0" data-open="${x.id}">${mono(x)}<div><h3>${esc(x.t)}</h3><div class="sm soft">${esc(x.by)} · ${money(x.rate)}/hr</div></div><div>${heart(x)}</div></div>`,'jlist'],['Rooms','room',roomCard,'grid'],['Buy & sell','item',itemCard,'grid sm'],['Free stuff','free',freeCard,'grid sm']]
  .map(([t,k,fn,cl])=>[t,byKind(k).filter(x=>isS(x.id)),fn,cl]).filter(x=>x[1].length);
 return `<div class="wrap phead"><h1>Saved</h1><p class="soft">Listings you've saved, by section.${user?'':' Sign in to keep them on every device.'}</p></div><div class="wrap" style="padding-bottom:40px">${!loaded?'<div class="spin"></div>':g.length?g.map(([t,a,fn,cl])=>`<section style="margin-top:28px"><h2 style="font-size:22px;margin-bottom:14px">${esc(t)} <span class="soft" style="font-weight:500">${a.length}</span></h2><div class="${cl}" style="padding-bottom:0">${a.map(fn).join('')}</div></section>`).join(''):'<p class="empty">Nothing saved yet. Tap the heart on any job, room or item.</p>'}</div>`;
}

/* ---------- my listings ---------- */
let MINE=[],REQS={};
const STL={live:['Live','live'],pending:['Waiting for approval','pending'],hidden:['Hidden by our team','bad'],rejected:['Not approved','bad']};
async function loadMine(){if(!user)return;try{const s=await getDocs(query(collection(db,'listings'),where('ownerId','==',user.uid)));MINE=s.docs.map(d=>norm(d.id,d.data())).sort(newest);
 await Promise.all(MINE.filter(x=>x.kind==='free').map(async x=>{const r=await getDocs(collection(db,'listings',x.id,'requests'));REQS[x.id]=r.docs.map(d=>({uid:d.id,...d.data()}))}))}catch(e){console.error(e);toast(msg(e))}}
function minePage(){
 if(!user)return `<div class="wrap phead"><h1>My listings</h1><p class="soft">Sign in to post and manage your listings.</p><div class="acts" style="margin-top:16px"><button class="btn" data-act="signin">Sign in</button><button class="btn o" data-act="signup">Create an account</button></div></div>`;
 const rows=MINE.map(x=>{const [l,c]=STL[x.status]||[x.status,''];const rq=REQS[x.id]||[];return `<div class="mrow"><div class="ph">${x.kind==='job'?mono(x,72):pic(x)}</div>
  <div><b>${esc(x.t)}</b><div class="sm soft">${SEC[KSEC[x.kind]][0]} · ${esc(x.area)} · ${agoTxt(x.created)}</div><div style="margin-top:6px"><span class="st-b ${c}">${l}</span></div></div>
  <div class="acts">${x.status==='live'?`<button class="btn o" data-open="${x.id}">View</button>`:''}<button class="btn o" data-del="${x.id}">${x.kind==='item'?'Sold, remove':x.kind==='free'?'Gone, remove':'Remove'}</button></div>
  ${x.kind==='free'?`<div class="reqs"><b>${rq.length?`${rq.length} ${rq.length>1?'people want':'person wants'} this`:'No requests yet'}</b>${rq.map(r=>`<div>${esc(r.name)} · <a class="linkb" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Your request: '+x.t)}">${esc(r.email)}</a>${r.msg?`<div class="soft">"${esc(r.msg)}"</div>`:''}</div>`).join('')}${rq.length?'<span class="xs soft">Pick someone and email them to arrange collection.</span>':''}</div>`:''}</div>`}).join('');
 return `<div class="wrap phead"><h1>My listings</h1><p class="soft">Jobs and rooms go live once our team has checked them, usually within a day.</p></div>
 <div class="wrap" style="padding-bottom:48px;display:grid;gap:24px">
  <div>${MINE.length?rows:`<div class="launch"><h3>You haven't posted anything yet</h3><button class="btn" data-post="choose">${ic('plus')}Post something</button></div>`}</div>
  <div class="panel"><h2 style="font-size:20px;margin-bottom:10px">Your account</h2><p class="sm">${esc(user.displayName||'')} · ${esc(user.email||'')} · ${user.emailVerified?'<span class="st-b live">Email verified</span>':'<span class="st-b pending">Email not verified</span>'}</p>
   <div class="acts" style="margin-top:14px">${user.emailVerified?'':'<button class="btn o" data-act="resend">Resend verification email</button><button class="btn o" data-act="recheck">I\'ve verified</button>'}${isAdmin?'<a class="btn o" href="#admin">Admin</a>':''}<button class="btn o" data-act="signout">Sign out</button><button class="btn o" data-act="delacct" style="color:var(--hot)">Delete my account</button></div></div>
 </div>`;
}

/* ---------- admin ---------- */
let ADM=[],REP=[];
async function loadAdmin(){if(!isAdmin)return;try{const [p,r]=await Promise.all([getDocs(query(collection(db,'listings'),where('status','==','pending'))),getDocs(query(collection(db,'reports'),where('status','==','open')))]);
 ADM=p.docs.map(d=>norm(d.id,d.data())).sort(newest);REP=r.docs.map(d=>({id:d.id,...d.data()}))}catch(e){console.error(e);toast(msg(e))}}
function adminPage(){
 if(!isAdmin)return `<div class="wrap phead"><h1>Admin</h1><p class="soft">This page is only for the Landed Right team.</p></div>`;
 const fields=x=>x.kind==='job'?`${esc(x.by)} · ${money(x.rate)}/hr · ${x.hrs} hrs · ${esc(x.shift)}`:`${esc(x.cat)} · ${money(x.rent)}/wk · ${x.bills?'bills incl.':'bills extra'} · from ${esc(x.avail||'now')}`;
 return `<div class="wrap phead"><h1>Admin</h1><p class="soft">Approve jobs and rooms, and deal with reports.</p></div><div class="wrap" style="padding-bottom:48px;display:grid;gap:28px">
 <section><h2 style="font-size:22px;margin-bottom:8px">Waiting for approval <span class="soft">${ADM.length}</span></h2>${ADM.length?ADM.map(x=>`<div class="mrow"><div class="ph">${x.kind==='job'?mono(x,72):pic(x)}</div><div><b>${esc(x.t)}</b><div class="sm soft">${x.kind==='job'?'Job':'Room'} · ${esc(x.area)} · by ${esc(x.host)} · ${agoTxt(x.created)}</div><div class="sm">${fields(x)}</div><details class="sm"><summary class="linkb">Description and contact</summary>${paras(x.desc)}<div id="cbox-${x.id}"><button class="linkb" data-reveal="${x.id}">Show contact</button></div></details></div>
  <div class="acts"><button class="btn" data-mod="${x.id}|live">Approve</button><button class="btn o" data-mod="${x.id}|rejected">Reject</button></div></div>`).join(''):'<p class="soft">Nothing waiting.</p>'}</section>
 <section><h2 style="font-size:22px;margin-bottom:8px">Open reports <span class="soft">${REP.length}</span></h2>${REP.length?REP.map(r=>`<div class="mrow" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${esc(r.listingTitle)}</b><div class="sm soft">${esc(r.reason)} · ${r.createdAt?.toDate?agoTxt(r.createdAt.toDate()):''}</div>${r.details?`<p class="sm">${esc(r.details)}</p>`:''}</div>
  <div class="acts"><button class="btn o" data-open="${esc(r.listingId)}">View</button><button class="btn" data-hide="${esc(r.listingId)}|${r.id}">Hide listing</button><button class="btn o" data-dismiss="${r.id}">Dismiss</button></div></div>`).join(''):'<p class="soft">No open reports.</p>'}</section></div>`;
}

/* ---------- info pages ---------- */
const CONTACT='hello@landed-right.com';
const DOCS={
 about:['About Landed Right',`<p>Landed Right helps students and newcomers in Melbourne find part-time work, a room to rent, and second-hand or free things, all in one place.</p><p>Moving to a new city means sorting out a job, a home and the basics at the same time, often before you know anyone. We bring those together and check jobs and rooms before they go live, so it's easier to find what you need and avoid scams.</p><p>We're starting in Melbourne and adding more cities in Australia, the UK and the USA soon.</p>`],
 contact:['Contact us',`<p>Questions, feedback or a problem with a listing? Email us at <a class="linkb" href="mailto:${CONTACT}">${CONTACT}</a>.</p><p>To report a listing, open it and tap <b>Report this listing</b>. That sends it straight to our team with the details we need.</p><p>If you're in danger or think a crime has happened, contact Victoria Police on 000 (emergency) or 131 444 (non-emergency). For scams, you can also report to Scamwatch at scamwatch.gov.au.</p>`],
 safety:['Staying safe',`<h2>Renting a room</h2><ul><li>Never pay a bond, deposit or rent before you've seen the room, in person or on a live video call.</li><li>In Victoria, your bond must be lodged with the Residential Bonds Authority (RBA). Ask for the RBA receipt.</li><li>Get a written rental agreement and a condition report before you move in.</li><li>Be wary of rent far below the going rate, landlords who are "overseas", or pressure to pay quickly.</li><li>Consumer Affairs Victoria has free advice on renting at consumer.vic.gov.au.</li></ul>
<h2>Part-time work</h2><ul><li>A real employer will never ask you to pay to get a job, or for training or a uniform up front.</li><li>You should be paid at least the minimum wage. Check your rights at fairwork.gov.au.</li><li>On a student visa, keep within 48 hours a fortnight during term.</li><li>Don't share your passport or bank details until you've accepted a real offer.</li></ul>
<h2>Buying, selling and free stuff</h2><ul><li>Meet in a public place in daylight, or bring a friend.</li><li>Check the item before you pay. Don't pay in advance for delivery.</li><li>For cars, check the registration and run a PPSR check at ppsr.gov.au to see if money is owed on it.</li><li>A free item is always free. If someone asks for money or a delivery fee, report them.</li></ul>
<h2>If something feels wrong</h2><p>Tap <b>Report this listing</b> on any listing, or email <a class="linkb" href="mailto:${CONTACT}">${CONTACT}</a>. Report scams to Scamwatch at scamwatch.gov.au.</p>`],
 terms:['Terms of use',`<p><i>Last updated: ${new Date(2026,11,28).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'})}</i></p>
<p>These terms apply when you use landed-right.com ("Landed Right", "we", "us"). By using the site you agree to them.</p>
<h2>What we do</h2><p>Landed Right is a listings platform. People post jobs, rooms, items for sale and free items, and other people contact them. We aren't an employment agency, real estate agent or seller. We don't employ anyone, rent out property or sell items, and we aren't a party to any agreement you make with another user. We don't guarantee jobs, rooms or items, or that any listing is accurate.</p>
<h2>Your account</h2><p>You must be at least 16 to create an account. Keep your password safe and give accurate details. You're responsible for what happens under your account.</p>
<h2>Posting listings</h2><ul><li>Only post real jobs, rooms and items that you have the right to offer.</li><li>Jobs must pay at least the legal minimum wage and follow Australian workplace law. Don't charge job seekers any fee.</li><li>Rooms must be available to rent, and you must follow Victorian rental law.</li><li>Don't post anything illegal, misleading, discriminatory, offensive, or that infringes someone else's rights.</li><li>Don't use listings to collect personal information or money under false pretences.</li></ul><p>We check jobs and rooms before they go live, and may remove any listing or account at any time, for example if it's reported or breaks these terms.</p>
<h2>Contacting other users</h2><p>Only use contact details you get through Landed Right to respond to that listing. Don't send spam or unwanted messages.</p>
<h2>Your content</h2><p>You keep ownership of what you post. You give us permission to show it on Landed Right and to promote the site. You can remove your listings at any time.</p>
<h2>Liability</h2><p>We provide the site "as is". To the extent the law allows, we aren't liable for any loss from using it or from dealing with other users. Nothing in these terms limits your rights under the Australian Consumer Law.</p>
<h2>Changes</h2><p>We may update these terms. If we make big changes, we'll tell you on the site.</p>
<h2>Contact</h2><p>Email <a class="linkb" href="mailto:${CONTACT}">${CONTACT}</a>. These terms are governed by the laws of Victoria, Australia.</p>`],
 privacy:['Privacy policy',`<p><i>Last updated: ${new Date(2026,11,28).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'})}</i></p>
<p>This policy explains what personal information Landed Right collects and how we use it. We handle personal information in line with the Australian Privacy Principles in the Privacy Act 1988.</p>
<h2>What we collect</h2><ul><li><b>Account details:</b> your name, email address, and whether you've verified it. If you sign in with Google, we receive your name and email from Google.</li><li><b>Listings you post:</b> the details, photos and contact email or phone you add.</li><li><b>Requests and reports:</b> your name, email and message when you ask for a free item, and the details of any report you send.</li><li><b>Saved listings:</b> the listings you save, so they appear on every device.</li></ul>
<p>The resume maker saves your resume in your own browser only. We don't receive it.</p>
<h2>How we use it</h2><ul><li>To run your account and show your listings.</li><li>To let signed-in users contact you about your listings.</li><li>To pass your name, email and message to the giver when you request a free item.</li><li>To check listings, deal with reports and keep the site safe.</li><li>To send you emails about your account, such as verification or password reset.</li></ul><p>We don't sell your personal information.</p>
<h2>Who can see it</h2><p>Live listings are public. The contact details on a listing are shown only to signed-in users with a verified email. Our team can see listings, reports and account details to run the site.</p>
<h2>Where it's stored</h2><p>We use Google Firebase to store data and run accounts. Data may be stored or processed outside Australia by Google and its service providers.</p>
<h2>Your choices</h2><p>You can remove your listings at any time, and delete your account from <b>My listings</b>, which also deletes your listings and saved items. You can ask us for a copy of your information or to correct it by emailing <a class="linkb" href="mailto:${CONTACT}">${CONTACT}</a>.</p>
<h2>Complaints</h2><p>Email us first. If you're not happy with our reply, you can contact the Office of the Australian Information Commissioner at oaic.gov.au.</p>`]
};
const docPage=k=>`<div class="wrap phead"><div class="crumb"><a href="#home">Home</a><span>/</span><span>${DOCS[k][0]}</span></div><h1>${DOCS[k][0]}</h1></div><div class="wrap"><div class="doc">${DOCS[k][1]}</div></div>`;

/* ---------- CV maker ---------- */
/* ---------- CV maker ---------- */
const CVR={
 uk:{name:'UK',visa:'On a UK student visa you can usually work up to 20 hours a week in term time.',word:'CV',len:'1–2 pages',tips:['Call it a CV. Keep it to 1–2 pages.','Leave out a photo, date of birth, marital status and religion.','Put your most recent job first.','Say when you can work: a student visa allows up to 20 hours a week in term.','"References available on request" is fine.']},
 au:{name:'Australia',visa:'On a student visa you can work up to 48 hours a fortnight in term time.',word:'resume',len:'2–3 pages',tips:['Australians say resume or CV. 2–3 pages is normal.','Leave out a photo and date of birth.','List referees or write "Referees available on request".','Say when you can work: a student visa allows up to 48 hours a fortnight in term.','Mention any RSA, RSG or barista certificate for hospitality jobs.']},
 us:{name:'USA',visa:'On an F-1 visa you can usually only work on campus, up to 20 hours a week in term.',word:'resume',len:'1 page',tips:['Call it a resume. Keep it to one page.','Leave out a photo, age and marital status.','Use strong action verbs and numbers ("served 120 customers a shift").','On an F-1 visa, aim at on-campus jobs, up to 20 hours a week in term.','References go on a separate sheet, only when asked.']}
};
const BULLETS={
 'Café & food':['Served 100+ customers a shift with fast, friendly service','Made espresso drinks to recipe and kept the bar clean','Handled cash and card payments and balanced the till'],
 'Retail':['Helped customers find products and answered questions','Restocked shelves and kept displays tidy','Worked the till and processed returns accurately'],
 'Delivery':['Completed 25+ deliveries a shift on time','Planned routes to save time in busy periods','Kept a 4.9-star customer rating'],
 'Tutoring':['Tutored 6 students in maths each week','Planned lessons around each student\'s weak spots','Raised a student\'s grade from C to A in one term'],
 'Campus & office':['Answered student questions at the front desk','Kept records up to date in spreadsheets','Organised events for 50+ new students'],
 'Volunteering':['Volunteered 4 hours a week at a local food bank','Sorted donations and packed food parcels','Welcomed and guided new volunteers']
};
const blankCV=()=>({name:'',title:'',email:'',phone:'',city:'',link:'',summary:'',hours:'',days:'',start:'',edu:[{school:'',course:'',dates:'',notes:''}],exp:[{role:'',org:'',place:'',dates:'',bullets:''}],skills:'',langs:'',refs:'on request',tpl:'classic'});
const sampleCV=()=>({name:'Alex Morgan',title:'Business student looking for part-time café or retail work',email:'alex.morgan@example.com',phone:'0400 000 000',city:'Melbourne',link:'',summary:'First-year business student who is friendly, reliable and quick to learn. Two years of café and retail experience, comfortable in busy shifts and happy working weekends.',hours:'Up to 48 hours a fortnight in term, full time in holidays',days:'Evenings and weekends',start:'Now',
 edu:[{school:'University (your university)',course:'BSc Business Management',dates:'2026 – 2029',notes:'First-year modules: marketing, accounting, economics'},{school:'Your school or college',course:'Higher secondary, commerce',dates:'2024 – 2026',notes:'Final grade: 91%'}],
 exp:[{role:'Barista (part-time)',org:'Family-run café',place:'Home city',dates:'2024 – 2026',bullets:'Served 100+ customers a shift with fast, friendly service\nMade espresso drinks to recipe and kept the bar clean\nTrained two new staff members'},{role:'Retail assistant (summer)',org:'Clothing shop',place:'Home city',dates:'Summer 2025',bullets:'Helped customers find sizes and styles\nRestocked shelves and kept displays tidy'}],
 skills:'Customer service, Cash handling, Teamwork, Food hygiene, Microsoft Excel, Social media',langs:'English (fluent), Hindi (native)',refs:'on request',tpl:'classic',sample:1});
let CV;try{CV=S.cv||JSON.parse(localStorage.getItem('landed-cv')||'null')}catch(e){}
if(!CV)CV=sampleCV();S.cv=CV;
const saveCV=()=>{S.cv=CV;try{localStorage.setItem('landed-cv',JSON.stringify(CV))}catch(e){}};
const cvWord=()=>CVR[S.cvc].word;
const lines=t=>String(t||'').split('\n').map(x=>x.replace(/^[\s•\-*]+/,'').trim()).filter(Boolean);
const words=t=>String(t||'').trim().split(/\s+/).filter(Boolean).length;
const fl=(path,label,ph='',hint='',type='text')=>{const v=path.split('.').reduce((o,k)=>o?.[k],CV)??'';const id='cv-'+path.replace(/\./g,'-');
 return `<label class="fl" for="${id}">${label}${hint?` <small>${hint}</small>`:''}${type==='area'?`<textarea id="${id}" data-cv="${path}" placeholder="${esc(ph)}">${esc(v)}</textarea>`:`<input id="${id}" data-cv="${path}" type="${type}" placeholder="${esc(ph)}" value="${esc(v)}">`}</label>`};
function cvChecks(){const c=CV,ex=c.exp.filter(e=>e.role||e.org);return [
 ['Name, email and phone',!!(c.name&&c.email&&c.phone)],
 ['Summary of 25–70 words',words(c.summary)>=25&&words(c.summary)<=70],
 ['When you can work',!!(c.hours||c.days)],
 ['At least one job or volunteering role',ex.length>0],
 ['3+ bullet points for your latest role',lines(ex[0]?.bullets).length>=3],
 ['Education',c.edu.some(e=>e.school||e.course)],
 ['At least 5 skills',c.skills.split(',').filter(x=>x.trim()).length>=5]]}
const st=(ok,t)=>`<span class="st ${ok?'ok':''}">${ok?'Done':t}</span>`;
function cvForm(){const c=CV,ch=cvChecks();
 const expE=c.exp.map((e,i)=>`<div class="ent"><div class="eh">Role ${i+1}${c.exp.length>1?`<button class="lnk rm" data-cvdel="exp.${i}">${ic('x')}Remove</button>`:''}</div>
  <div class="two">${fl(`exp.${i}.role`,'Job title','Barista')}${fl(`exp.${i}.org`,'Employer','Corner Cup Café')}</div>
  <div class="two">${fl(`exp.${i}.place`,'Location','London')}${fl(`exp.${i}.dates`,'Dates','Jan 2025 – now')}</div>
  ${fl(`exp.${i}.bullets`,'What you did','One point per line','start each with a verb','area')}
  <div class="sugg"><span class="xs soft">Add example points:</span>${Object.keys(BULLETS).map(k=>`<button class="chip" data-cvsug="${i}|${k}">${k}</button>`).join('')}</div></div>`).join('');
 const eduE=c.edu.map((e,i)=>`<div class="ent"><div class="eh">Education ${i+1}${c.edu.length>1?`<button class="lnk rm" data-cvdel="edu.${i}">${ic('x')}Remove</button>`:''}</div>
  <div class="two">${fl(`edu.${i}.course`,'Course or qualification','BSc Computer Science')}${fl(`edu.${i}.school`,'University or school','University of Leeds')}</div>
  <div class="two">${fl(`edu.${i}.dates`,'Dates','2026 – 2029')}${fl(`edu.${i}.notes`,'Grades or highlights','Optional')}</div></div>`).join('');
 return `<div class="cvform">
 ${c.sample?`<div class="cvpromo"><span style="flex:1">This is an example ${cvWord()} to show how it works. Replace it with your own details, or start fresh.</span><button class="btn o" data-cvact="clear">Start blank</button></div>`:''}
 <details class="box" open><summary>Your details${st(ch[0][1],'Needed')}</summary><div class="in">
  <div class="two">${fl('name','Full name','Alex Morgan')}${fl('title','Headline','Student looking for café work')}</div>
  <div class="two">${fl('email','Email','you@example.com','','email')}${fl('phone','Phone','07700 900123','','tel')}</div>
  <div class="two">${fl('city','City','Melbourne')}${fl('link','LinkedIn or portfolio','Optional')}</div></div></details>
 <details class="box" open><summary>Summary${st(ch[1][1],words(c.summary)+' words')}</summary><div class="in">${fl('summary','About you','Who you are, what you are good at, and what work you want.','2–3 sentences','area')}</div></details>
 <details class="box"><summary>Availability${st(ch[2][1],'Recommended')}</summary><div class="in">
  <p class="sm soft">${esc(CVR[S.cvc].visa)}</p>
  <div class="two">${fl('hours','Hours','Up to 20 hours a week in term')}${fl('days','Days','Evenings and weekends')}</div>${fl('start','Can start','Now')}</div></details>
 <details class="box" open><summary>Experience${st(ch[3][1]&&ch[4][1],'Add bullet points')}</summary><div class="in">${expE}<button class="lnk" data-cvadd="exp">${ic('plus')}Add another role</button>
  <p class="xs soft">No work experience yet? Add volunteering, a society role, or a school project.</p></div></details>
 <details class="box"><summary>Education${st(ch[5][1],'Needed')}</summary><div class="in">${eduE}<button class="lnk" data-cvadd="edu">${ic('plus')}Add education</button></div></details>
 <details class="box"><summary>Skills and languages${st(ch[6][1],'Add more')}</summary><div class="in">
  ${fl('skills','Skills','Customer service, Teamwork, Excel','separate with commas','area')}${fl('langs','Languages','English (fluent), Hindi (native)')}
  <label class="fl" for="cv-refs">References<select id="cv-refs" data-cv="refs"><option value="on request" ${c.refs==='on request'?'selected':''}>Available on request</option><option value="none" ${c.refs==='none'?'selected':''}>Leave out</option></select></label></div></details>
 </div>`}
function cvPaper(){const c=CV,P=(v,ph)=>v?esc(v):`<span class="ph">${ph}</span>`;
 const ct=[c.email,c.phone,c.city,c.link].filter(Boolean).map(esc);
 const exp=c.exp.filter(e=>e.role||e.org||e.bullets).map(e=>`<div class="row"><span><b>${P(e.role,'Job title')}</b>${e.org?', '+esc(e.org):''}${e.place?', '+esc(e.place):''}</span><span class="dt">${esc(e.dates)}</span></div>${lines(e.bullets).length?`<ul>${lines(e.bullets).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:'<div style="height:8px"></div>'}`).join('')||'<p class="ph">Your jobs and volunteering appear here.</p>';
 const edu=c.edu.filter(e=>e.school||e.course).map(e=>`<div class="row"><span><b>${P(e.course,'Course')}</b>${e.school?', '+esc(e.school):''}</span><span class="dt">${esc(e.dates)}</span></div>${e.notes?`<div style="margin-bottom:8px">${esc(e.notes)}</div>`:'<div style="height:8px"></div>'}`).join('')||'<p class="ph">Your education appears here.</p>';
 const sk=c.skills.split(',').map(x=>x.trim()).filter(Boolean);
 const avail=[c.hours,c.days,c.start&&'Can start: '+c.start].filter(Boolean).map(esc).join('<br>');
 const head=`<h1>${P(c.name,'Your name')}</h1>${c.title?`<div style="margin-top:4px;font-weight:500">${esc(c.title)}</div>`:''}`;
 const refs=c.refs==='on request'?`<h2>${S.cvc==='au'?'Referees':'References'}</h2><p>Available on request</p>`:'';
 if(c.tpl==='modern')return `<div class="paper modern" id="paper"><div class="sidebar">${head}<div class="ct">${ct.map(x=>`<span>${x}</span>`).join('')}</div>
  ${avail?`<h2>Availability</h2><p>${avail}</p>`:''}${sk.length?`<h2>Skills</h2><ul style="padding-left:16px">${sk.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${c.langs?`<h2>Languages</h2><p>${esc(c.langs)}</p>`:''}</div>
  <div class="main">${c.summary?`<h2 style="margin-top:0">Profile</h2><p>${esc(c.summary)}</p>`:''}<h2>Experience</h2>${exp}<h2>Education</h2>${edu}${refs}</div></div>`;
 return `<div class="paper" id="paper">${head}<div class="ct">${ct.length?ct.map(x=>`<span>${x}</span>`).join(''):'<span class="ph">Email · Phone · City</span>'}</div>
  ${c.summary?`<h2>Profile</h2><p>${esc(c.summary)}</p>`:''}<h2>Experience</h2>${exp}<h2>Education</h2>${edu}
  ${sk.length?`<h2>Skills</h2><p>${sk.map(esc).join(' · ')}</p>`:''}${c.langs?`<h2>Languages</h2><p>${esc(c.langs)}</p>`:''}${avail?`<h2>Availability</h2><p>${avail}</p>`:''}${refs}</div>`}
function cvScore(){const ch=cvChecks(),n=ch.filter(x=>x[1]).length,pct=Math.round(n/ch.length*100);
 return `<div class="score"><div style="display:flex;justify-content:space-between;font-weight:600"><span>${cvWord()[0].toUpperCase()+cvWord().slice(1)} strength</span><span>${pct}%</span></div><div class="meter"><i style="width:${pct}%"></i></div><ul class="chk">${ch.map(([t,ok])=>`<li class="${ok?'ok':''}">${t}</li>`).join('')}</ul></div>`}
function cvPage(){const r=CVR[S.cvc],W=r.word,Wc=W[0].toUpperCase()+W.slice(1);
 return `<div class="wrap phead"><div class="crumb"><a href="#home">Home</a><span>/</span><span>${Wc} maker</span></div>
 <label class="sm" style="display:inline-flex;gap:8px;align-items:center;margin-bottom:10px">Format for<select class="sel" id="cvc">${[['au','Australia'],['uk','the UK'],['us','the USA']].map(([k,t])=>`<option value="${k}" ${S.cvc===k?'selected':''}>${t}</option>`).join('')}</select></label>
 <h1>Make a ${W} employers in ${esc(S.cvc==='us'?'the USA':S.cvc==='uk'?'the UK':'Australia')} expect</h1><p class="soft">Fill in the form and watch your ${W} build on the right. ${r.len}, in the local format. Saved in this browser as you type.</p></div>
 <div class="wrap cvl"><div id="cvForm">${cvForm()}</div>
 <div class="cvside"><div class="cvbar"><div class="tpl" role="group" aria-label="Template"><button data-cvtpl="classic" aria-pressed="${CV.tpl==='classic'}">Classic</button><button data-cvtpl="modern" aria-pressed="${CV.tpl==='modern'}">Modern</button></div><span class="sp"></span>
  <button class="btn o" data-cvact="copy">${ic('copy')}Copy text</button><button class="btn" data-cvact="pdf">${ic('dl')}Download PDF</button></div>
  <div class="paperwrap" id="cvPrev">${cvPaper()}</div>
  <div id="cvScore">${cvScore()}</div>
  <div class="tips"><b>${esc(CVR[S.cvc].name)}: ${esc(W)} tips</b><ul>${r.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>
  <div class="cvpromo"><span style="flex:1">Done? Apply to jobs near you with your ${W}.</span><a class="btn" href="#jobs">Find jobs in Melbourne</a></div></div></div>`}
const cvUpdate=()=>{saveCV();$('cvPrev').innerHTML=cvPaper();$('cvScore').innerHTML=cvScore()};
const cvRedraw=()=>{saveCV();const open=[...document.querySelectorAll('#cvForm details')].map(d=>d.open);$('cvForm').innerHTML=cvForm();document.querySelectorAll('#cvForm details').forEach((d,i)=>{if(open[i]!==undefined)d.open=open[i]});cvUpdate()};
function cvText(){const c=CV,out=[c.name,c.title,[c.email,c.phone,c.city,c.link].filter(Boolean).join(' | '),''];
 if(c.summary)out.push('PROFILE',c.summary,'');
 out.push('EXPERIENCE');c.exp.filter(e=>e.role||e.org).forEach(e=>{out.push([e.role,e.org,e.place].filter(Boolean).join(', ')+(e.dates?'  ('+e.dates+')':''));lines(e.bullets).forEach(b=>out.push('- '+b));out.push('')});
 out.push('EDUCATION');c.edu.filter(e=>e.school||e.course).forEach(e=>{out.push([e.course,e.school].filter(Boolean).join(', ')+(e.dates?'  ('+e.dates+')':''));if(e.notes)out.push(e.notes);out.push('')});
 if(c.skills)out.push('SKILLS',c.skills,'');if(c.langs)out.push('LANGUAGES',c.langs,'');
 if(c.hours||c.days)out.push('AVAILABILITY',[c.hours,c.days,c.start&&'Can start: '+c.start].filter(Boolean).join('. '),'');
 if(c.refs==='on request')out.push((S.cvc==='au'?'REFEREES':'REFERENCES')+': available on request');
 return out.filter((x,i,a)=>!(x===''&&a[i-1]==='')).join('\n').trim()}
document.addEventListener('input',e=>{const p=e.target.dataset.cv;if(!p)return;const ks=p.split('.');let o=CV;for(let i=0;i<ks.length-1;i++)o=o[ks[i]];o[ks.at(-1)]=e.target.value;if(CV.sample){delete CV.sample}cvUpdate()});
document.addEventListener('change',e=>{if(e.target.dataset.cv==='refs')cvUpdate()});
document.addEventListener('click',e=>{const t=e.target.closest('[data-cvadd],[data-cvdel],[data-cvsug],[data-cvtpl],[data-cvact]');if(!t)return;const ds=t.dataset;e.preventDefault();
 if(ds.cvadd){CV[ds.cvadd].push(ds.cvadd==='exp'?{role:'',org:'',place:'',dates:'',bullets:''}:{school:'',course:'',dates:'',notes:''});cvRedraw();return}
 if(ds.cvdel){const [k,i]=ds.cvdel.split('.');CV[k].splice(+i,1);cvRedraw();return}
 if(ds.cvsug){const [i,k]=ds.cvsug.split('|'),ex=CV.exp[+i],have=lines(ex.bullets),add=BULLETS[k].filter(b=>!have.includes(b));ex.bullets=[...have,...add].join('\n');delete CV.sample;cvRedraw();toast('Added example points. Edit them so they are true for you.');return}
 if(ds.cvtpl){CV.tpl=ds.cvtpl;cvRedraw();document.querySelectorAll('[data-cvtpl]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cvtpl===CV.tpl));return}
 if(ds.cvact==='clear'){CV=blankCV();S.cv=CV;cvRedraw();toast('Started a blank '+cvWord()+'.');return}
 if(ds.cvact==='copy'){navigator.clipboard.writeText(cvText()).then(()=>toast('Copied. Paste it into an application form or email.'),()=>toast('Copy is blocked here. Select the preview text instead.'));return}
 if(ds.cvact==='pdf'){try{window.print()}catch(_){toast('Use your browser\'s Print option and choose Save as PDF.')}return}
});



/* ---------- render ---------- */
let LIST=[];
const setHH=()=>document.documentElement.style.setProperty('--hh',document.querySelector('header').offsetHeight+'px');
function renderRes(){if(!RES[S.page])return;const [L,h]=RES[S.page]();LIST=L;$('res').innerHTML=loaded?h:'<div class="spin"></div>'}
function savedCount(){const n=ALL.filter(x=>isS(x.id)).length;$('nSaved').textContent=n;$('nSaved').hidden=!n}
function header(){
 const a=$('acct');
 if(user){a.innerHTML=`<span class="avb">${esc((user.displayName||user.email||'?')[0].toUpperCase())}</span><span class="hide-s">Account</span>`;a.dataset.act='account';a.setAttribute('aria-label','Your account')}
 else{a.textContent='Sign in';a.dataset.act='signin';a.removeAttribute('aria-label')}
 const b=$('banner');
 if(!READY){b.hidden=false;b.innerHTML='<div class="wrap"><b>We\'re setting up.</b><span>Posting and accounts open very soon.</span></div>'}
 else if(user&&!user.emailVerified){b.hidden=false;b.innerHTML=`<div class="wrap"><b>Verify your email.</b><span>We sent a link to ${esc(user.email)}. You need it to post and see contact details.</span><button class="linkb" data-act="resend">Resend</button><button class="linkb" data-act="recheck">I've verified</button></div>`}
 else b.hidden=true;
 $('yr').textContent=new Date().getFullYear();
}
function render(){
 document.querySelectorAll('[data-p]').forEach(a=>a.dataset.p===S.page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 savedCount();header();LIST=[];const P=S.page,app=$('app');
 if(P==='cv')app.innerHTML=cvPage();
 else if(P==='home')app.innerHTML=home();
 else if(P==='saved')app.innerHTML=savedPage();
 else if(P==='mine')app.innerHTML=minePage();
 else if(P==='admin')app.innerHTML=adminPage();
 else if(DOCS[P])app.innerHTML=docPage(P);
 else{app.innerHTML=PAGE[P]();renderRes()}
 setHH();
}
function softRender(){if(['home','saved'].includes(S.page))render();else if(RES[S.page]){savedCount();renderRes()}else savedCount()}

/* ---------- dialogs ---------- */
const dlg=$('dlg');
function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',3200)}
function open(h,label){$('dlgIn').innerHTML=`<div class="dtop"><b>${label}</b><span class="sp"></span><button class="ibtn" data-close aria-label="Close">${ic('x')}</button></div>`+h;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
const hostCard=(x,role)=>`<div class="who-card"><div class="av" style="background:${x.col}">${esc(x.host[0]?.toUpperCase()||'?')}</div><div><b>${esc(x.host)}</b><div class="sm soft">${role} · Member since ${x.created?x.created.getFullYear():new Date().getFullYear()}</div></div></div>`;
const saveBtn=x=>`<button class="btn o" data-save="${x.id}">${isS(x.id)?'Saved':'Save'}</button>`;
const shareBtn=x=>`<button class="btn o" data-share="${x.id}">Copy link</button>`;
const reportBtn=x=>`<button class="sm soft" data-report="${x.id}" style="display:flex;gap:6px;align-items:center;align-self:start">${ic('flag')}Report this listing</button>`;
function detail(id){
 const x=find(id);if(!x){if(!loaded){openAfterLoad=id;return}toast('This listing has been removed.');return}
 if(x.kind==='job'){
  if(S.page==='jobs'&&$('pane')&&matchMedia('(min-width:901px)').matches&&ALL.includes(x)){S.sel=id;document.querySelectorAll('.jlist .job').forEach(e=>e.setAttribute('aria-current',e.dataset.open===id));$('pane').innerHTML=jobPane(x);$('pane').scrollTop=0;return}
  open(`<div class="pane" style="position:static;border:0;max-height:none;border-radius:0">${jobPane(x)}</div>`,'Part-time job');return}
 const n=Math.max(1,Math.min(3,x.photos.length||3));
 const top=sub=>`<div><h2>${esc(x.t)}</h2><p class="soft" style="margin-top:6px">${sub}</p></div>`;
 const fact=(a,b)=>`<div class="fact"><span>${a}</span><b>${esc(b)}</b></div>`;
 let h;
 if(x.kind==='room')h=top(`${esc(x.area)}, Melbourne · Listed ${agoTxt(x.created).toLowerCase()}`)+
  `<div class="dprice">${money(x.rent)} <small>per ${M.ru}${x.bills?', bills included':', plus bills'}</small></div>
  <div class="facts">${fact('Type',x.cat)}${fact('Move in',moveTxt(x.avail))}${fact('Sharing with',x.sharing>1?`${x.sharing} others`:x.sharing===1?'1 other':'No one')}${fact('Furnished',x.furn?'Yes':'No')}${fact('Viewing',x.video?'In person or video':'In person')}</div>
  <div class="prose"><h3>About this room</h3>${paras(x.desc)}</div>
  ${hostCard(x,'Landlord')}${contactBox(x)}
  <div class="acts">${saveBtn(x)}${shareBtn(x)}</div>
  <div class="note">Never pay a bond or rent before you've seen the room. In Victoria your bond must be lodged with the RBA. <a class="linkb" href="#safety">More tips</a></div>`;
 if(x.kind==='item')h=top(`${esc(x.area)} · Listed ${agoTxt(x.created).toLowerCase()}`)+
  `<div class="dprice">${x.price===0?'Free':money(x.price)}</div>
  <div class="facts">${fact('Condition',x.cond)}${fact('Category',x.cat)}${fact('Collection',x.area)}</div>
  <div class="prose"><h3>Description</h3>${paras(x.desc)}</div>
  ${hostCard(x,x.leaving?'Leaving soon':'Seller')}${contactBox(x)}
  <div class="acts">${saveBtn(x)}${shareBtn(x)}</div>
  <div class="note">${x.cat==='Cars'?'Check the registration, run a PPSR check, and never send a deposit before seeing the car.':'Meet somewhere public and check the item before you pay.'}</div>`;
 if(x.kind==='free'){const m=requested().includes(x.id),own=user&&x.ownerId===user.uid;h=top(`${esc(x.area)} · Listed ${agoTxt(x.created).toLowerCase()}`)+
  `<div class="dprice" style="color:var(--brand)">Free <small>${whenTxt(x.collectBy).toLowerCase()}</small></div>
  <div class="facts">${fact('Category',x.cat)}${fact('Collect',whenTxt(x.collectBy).replace('Collect ',''))}${fact('Pick-up',x.area)}</div>
  <div class="prose"><h3>Description</h3>${paras(x.desc)}</div>
  ${hostCard(x,'Giving away')}
  <p class="sm soft">The giver chooses who gets it and emails them to arrange collection. You can have 3 open requests at a time.</p>
  <div class="acts">${own?'<a class="btn o" href="#mine">See requests</a>':`<button class="btn" data-claim="${x.id}">${m?'Cancel my request':'I want this'}</button>`}${saveBtn(x)}</div>
  <div class="note">A free item is always free. If anyone asks you for money or a delivery fee, report them.</div>`}
 open(`<div class="gal n${n}">${Array.from({length:n},(_,i)=>`<div>${pic(x,i)}</div>`).join('')}</div><div class="dbody">${h}${reportBtn(x)}</div>`,{room:'Room',item:'For sale',free:'Free to collect'}[x.kind]);
}
async function reveal(id){
 const box=$('cbox-'+id),x=find(id);if(!box||!x)return;
 try{const s=await getDoc(doc(db,'listings',id,'private','contact'));if(!s.exists()){box.innerHTML='<p class="sm soft">No contact details were added.</p>';return}
  const c=s.data(),subj=encodeURIComponent((x.kind==='job'?'Application: ':'About your listing: ')+x.t),tel=String(c.phone||'').replace(/[^\d+]/g,'');
  box.innerHTML=`<div class="contact"><b>${x.kind==='job'?'How to apply':'Contact'}</b>${c.email?`<span>Email: <a href="mailto:${esc(c.email)}?subject=${subj}">${esc(c.email)}</a></span>`:''}${c.phone?`<span>Phone: <a href="tel:${esc(tel)}">${esc(c.phone)}</a></span>`:''}<span class="xs soft">${x.kind==='job'?'Send a short message and attach your resume.':'Say which listing you\'re asking about.'} Only use these details for this listing.</span></div>`}
 catch(e){console.error(e);box.innerHTML=`<p class="err">${esc(msg(e))}</p>`}
}

/* ---------- accounts ---------- */
const gIcon='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.7 7.1-17.1z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
let afterAuth=null;
function authForm(mode='in'){
 if(!READY){toast('Accounts open very soon.');return}
 const T={in:['Sign in','Sign in'],up:['Create your free account','Create account'],reset:['Reset your password','Send reset link']}[mode];
 open(`<form class="dbody pf" id="authF" data-mode="${mode}"><h2>${T[0]}</h2>
  ${mode!=='reset'?`<button type="button" class="gbtn" data-act="google">${gIcon}Continue with Google</button><div class="divider">or with email</div>`:''}
  ${mode==='up'?'<label>Your name<input name="name" autocomplete="name" required maxlength="60"></label>':''}
  <label>Email<input name="email" type="email" autocomplete="email" required></label>
  ${mode!=='reset'?`<label>Password${mode==='up'?' <small>at least 8 characters</small>':''}<input name="pw" type="password" autocomplete="${mode==='up'?'new-password':'current-password'}" required minlength="${mode==='up'?8:1}"></label>`:''}
  ${mode==='up'?`<label class="cb"><input type="checkbox" name="ok" required>I'm 16 or over and agree to the <a class="linkb" href="#terms" data-close>terms</a> and <a class="linkb" href="#privacy" data-close>privacy policy</a>.</label>`:''}
  <p class="err" id="authErr" role="alert" hidden></p>
  <button class="btn" type="submit">${T[1]}</button>
  <p class="sm">${mode==='in'?'New here? <button type="button" class="linkb" data-act="signup">Create an account</button> · <button type="button" class="linkb" data-act="reset">Forgot password?</button>':'Already have an account? <button type="button" class="linkb" data-act="signin">Sign in</button>'}</p></form>`,mode==='up'?'Sign up':'Account');
}
async function doAuth(f){
 const mode=f.dataset.mode,v=Object.fromEntries(new FormData(f)),err=$('authErr'),btn=f.querySelector('[type=submit]');err.hidden=true;btn.disabled=true;
 try{
  if(mode==='reset'){await sendPasswordResetEmail(auth,v.email.trim());dlg.close();toast('If that email has an account, a reset link is on its way.');return}
  if(mode==='up'){const c=await createUserWithEmailAndPassword(auth,v.email.trim(),v.pw);await updateProfile(c.user,{displayName:v.name.trim().slice(0,60)});await sendEmailVerification(c.user);await ensureProfile(c.user);user=auth.currentUser;dlg.close();header();toast('Account created. Check your email for a link to verify it.')}
  else{await signInWithEmailAndPassword(auth,v.email.trim(),v.pw);dlg.close();toast('Signed in')}
  runAfterAuth();
 }catch(e){err.textContent=msg(e);err.hidden=false}finally{btn.disabled=false}
}
async function google(){try{await signInWithPopup(auth,new GoogleAuthProvider());dlg.close();toast('Signed in');runAfterAuth()}catch(e){const er=$('authErr');if(er){er.textContent=msg(e);er.hidden=false}}}
function runAfterAuth(){const f=afterAuth;afterAuth=null;if(f)setTimeout(f,50)}
function needUser(then,verified=true){
 if(!READY){toast('Posting opens very soon.');return false}
 if(!user){afterAuth=then;authForm('in');return false}
 if(verified&&!user.emailVerified){open(`<div class="dbody"><h2>Verify your email first</h2><p>We sent a link to <b>${esc(user.email)}</b>. Click it, then come back here.</p><div class="acts"><button class="btn" data-act="recheck">I've verified</button><button class="btn o" data-act="resend">Resend link</button></div></div>`,'Almost there');return false}
 return true;
}
async function ensureProfile(u){
 const r=doc(db,'users',u.uid);let s;try{s=await getDoc(r)}catch(e){console.error(e);return}
 if(!s.exists()){profile={name:u.displayName||'',saved:[...new Set(saved)].slice(0,300),requested:[],createdAt:serverTimestamp()};await setDoc(r,profile).catch(console.error)}
 else{profile=s.data();const merged=[...new Set([...(profile.saved||[]),...saved])].slice(0,300);if(merged.length!==(profile.saved||[]).length){profile.saved=merged;await updateDoc(r,{saved:merged}).catch(console.error)}}
 saved=profile.saved||[];localStorage.setItem('lr-saved',JSON.stringify(saved));
}
const saveProfile=f=>user&&profile?updateDoc(doc(db,'users',user.uid),f).catch(e=>{console.error(e);toast(msg(e))}):Promise.resolve();
onAuthStateChanged(auth,async u=>{
 user=u;isAdmin=false;profile=null;MINE=[];REQS={};
 if(u){await ensureProfile(u);try{isAdmin=(await getDoc(doc(db,'admins',u.uid))).exists()}catch(e){}}
 if(S.page==='mine')await loadMine();if(S.page==='admin')await loadAdmin();
 if(!dlg.open||!S.page.match(/^(mine|admin)$/))render();else header();
});

/* ---------- posting ---------- */
const KT={job:['Post a part-time job','Free while we launch. Our team checks every job before it goes live.'],room:['List a room','Free while we launch. Our team checks every room before it goes live.'],item:['Sell something','Free. Your listing goes live straight away.'],free:['Give something away','Free. Your listing goes live straight away.']};
const fsel=(name,label,list,cur='')=>`<label>${label}<select name="${name}" required><option value="">Choose…</option>${list.map(v=>opt(v,cur)).join('')}</select></label>`;
let PICS=[];
function postChoose(){open(`<div class="dbody"><h2>What would you like to post?</h2><div style="display:grid;gap:10px">${[['job','brief','A part-time job','For employers'],['room','home','A room to rent','For landlords and housemates'],['item','tag','Something to sell','Bikes, furniture, cars…'],['free','gift','Something to give away','Free to a good home']].map(([k,i,t,s])=>`<button class="frow" data-post="${k}" style="grid-template-columns:40px minmax(0,1fr)"><div class="ph" style="width:40px;height:40px;display:grid;place-items:center">${ic(i)}</div><div><b>${t}</b><span class="sm soft">${s}</span></div></button>`).join('')}</div></div>`,'Post')}
function postForm(kind){
 if(!needUser(()=>postForm(kind)))return;PICS=[];
 const area=fsel('area','Suburb',M.areas);
 const F={
  job:`<label>Job title<input name="title" required minlength="3" maxlength="100" placeholder="Barista"></label><label>Business name<input name="employer" required minlength="2" maxlength="80"></label>
   <div class="row2">${fsel('cat','Type of work',JCAT)}${area}</div>
   <div class="row2"><label>Pay per hour (A$) <small>at least the minimum wage</small><input name="rate" type="number" step="0.01" min="1" max="499" required></label><label>Hours per week<input name="hrs" type="number" min="1" max="60" required></label>${fsel('shift','Shifts',SHIFTS)}</div>
   <label>About the role <small>duties, what you're looking for, how to apply</small><textarea name="desc" required minlength="20" maxlength="2000"></textarea></label>`,
  room:`<label>Title<input name="title" required minlength="3" maxlength="100" placeholder="Double room in a share house"></label>
   <div class="row2">${fsel('roomType','Room type',RTYPE)}${area}</div>
   <div class="row2"><label>Rent per week (A$)<input name="rent" type="number" step="1" min="1" max="9999" required></label><label>Available from<input name="available" type="date" required value="${today()}"></label><label>Sharing with <small>other people</small><input name="sharing" type="number" min="0" max="20" value="0" required></label></div>
   <fieldset><legend>Details</legend><label class="cb"><input type="checkbox" name="bills">Bills included</label><label class="cb"><input type="checkbox" name="furnished">Furnished</label><label class="cb"><input type="checkbox" name="video">Video viewings available</label></fieldset>
   <label>Description <small>the room, the house, who lives there, transport</small><textarea name="desc" required minlength="20" maxlength="2000"></textarea></label>`,
  item:`<label>What are you selling?<input name="title" required minlength="3" maxlength="100"></label>
   <div class="row2">${fsel('cat','Category',MCAT)}${fsel('cond','Condition',CONDS)}<label>Price (A$)<input name="price" type="number" step="1" min="0" max="999999" required></label></div>
   ${area}<label class="cb"><input type="checkbox" name="leaving">I'm leaving Melbourne (shows as a leaving sale)</label>
   <label>Description<textarea name="desc" required minlength="10" maxlength="2000"></textarea></label>`,
  free:`<label>What are you giving away?<input name="title" required minlength="3" maxlength="100"></label>
   <div class="row2">${fsel('cat','Category',FCAT)}${area}<label>Collect by<input name="collectBy" type="date" required min="${today()}" value="${today()}"></label></div>
   <label>Description <small>condition, size, when people can collect</small><textarea name="desc" required minlength="10" maxlength="2000"></textarea></label>`}[kind];
 open(`<form class="dbody pf" id="postF" data-kind="${kind}"><h2>${KT[kind][0]}</h2><p class="sm soft">${KT[kind][1]}</p>${F}
  ${kind!=='job'?`<label>Photos <small>up to 6, the first is the cover</small><input type="file" id="pics" accept="image/jpeg,image/png,image/webp" multiple></label><div class="thumbs" id="thumbs"></div>`:''}
  ${kind!=='free'?`<fieldset><legend>${kind==='job'?'How people apply':'How people contact you'}</legend><p class="xs soft" style="margin:0">Shown only to signed-in users with a verified email.</p><div class="row2"><label>Email<input name="cemail" type="email" maxlength="120" value="${esc(user.email||'')}"></label><label>Phone <small>optional</small><input name="cphone" type="tel" maxlength="30"></label></div></fieldset>`:'<p class="xs soft">People who want it send you their name and email. You pick someone and email them.</p>'}
  <label class="cb"><input type="checkbox" name="agree" required>This listing is real and follows the <a class="linkb" href="#terms" data-close>terms of use</a>.</label>
  <p class="err" id="postErr" role="alert" hidden></p>
  <div class="acts"><button class="btn" type="submit">${kind==='job'||kind==='room'?'Send for checking':'Post it'}</button><button class="btn o" type="button" data-close>Cancel</button></div></form>`,'New listing');
}
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error('image')),'image/jpeg',.82)};img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('image'))};img.src=u})}
async function submitPost(f){
 const kind=f.dataset.kind,v=Object.fromEntries(new FormData(f)),err=$('postErr'),btn=f.querySelector('[type=submit]');err.hidden=true;
 const cemail=(v.cemail||'').trim(),cphone=(v.cphone||'').trim();
 if(kind!=='free'&&!cemail&&!cphone){err.textContent='Add an email or phone number so people can reach you.';err.hidden=false;return}
 if(kind==='job'&&+v.rate<24){if(!confirm('That pay looks below the Australian minimum wage for adults. Post anyway?'))return}
 btn.disabled=true;btn.textContent='Posting…';
 const ref0=doc(collection(db,'listings')),uid=user.uid,photos=[];
 try{
  for(let i=0;i<PICS.length;i++){const b=await shrink(PICS[i]),r=ref(bucket,`listings/${uid}/${ref0.id}/${i}.jpg`);await uploadBytes(r,b,{contentType:'image/jpeg'});photos.push(await getDownloadURL(r))}
  const d={kind,status:kind==='job'||kind==='room'?'pending':'live',market:M.key,title:v.title.trim(),desc:v.desc.trim(),area:v.area,photos,ownerId:uid,ownerName:(user.displayName||'Member').slice(0,60),createdAt:serverTimestamp()};
  if(kind==='job')Object.assign(d,{employer:v.employer.trim(),cat:v.cat,rate:+v.rate,hrs:+v.hrs,shift:v.shift});
  if(kind==='room')Object.assign(d,{roomType:v.roomType,rent:+v.rent,available:v.available,sharing:Math.round(+v.sharing),bills:!!v.bills,furnished:!!v.furnished,video:!!v.video});
  if(kind==='item')Object.assign(d,{cat:v.cat,cond:v.cond,price:+v.price,leaving:!!v.leaving});
  if(kind==='free')Object.assign(d,{cat:v.cat,collectBy:v.collectBy});
  const b=writeBatch(db);b.set(ref0,d);if(kind!=='free')b.set(doc(db,'listings',ref0.id,'private','contact'),{email:cemail,phone:cphone});await b.commit();
  dlg.close();
  if(d.status==='pending'){toast('Thanks! Our team will check it, usually within a day.');location.hash='mine';loadMine().then(()=>S.page==='mine'&&render())}
  else{toast('Your listing is live.');location.hash=KSEC[kind]}
 }catch(e){console.error(e);err.textContent=e.message==='image'?'One of the photos couldn\'t be read. Try a JPG or PNG.':msg(e);err.hidden=false;btn.disabled=false;btn.textContent='Try again';
  for(let i=0;i<photos.length;i++)deleteObject(ref(bucket,`listings/${uid}/${ref0.id}/${i}.jpg`)).catch(()=>{})}
}
async function removeListing(x){
 const b=writeBatch(db);
 if(x.kind!=='free')b.delete(doc(db,'listings',x.id,'private','contact'));
 if(x.kind==='free')(REQS[x.id]||[]).forEach(r=>b.delete(doc(db,'listings',x.id,'requests',r.uid)));
 b.delete(doc(db,'listings',x.id));await b.commit();
 if(x.ownerId===user?.uid)try{const l=await listAll(ref(bucket,`listings/${user.uid}/${x.id}`));await Promise.all(l.items.map(i=>deleteObject(i)))}catch(e){}
}

/* ---------- free requests, reports ---------- */
async function claim(id){
 const x=find(id);if(!x)return;const had=requested().includes(id);
 if(!had){if(!needUser(()=>claim(id)))return;if(x.ownerId===user.uid){toast('This is your own listing.');return}
  if(requested().length>=3){toast('You have 3 open requests. Cancel one to ask for this.');return}
  open(`<form class="dbody pf" id="claimF" data-id="${id}"><h2>Ask for "${esc(x.t)}"</h2><p class="sm soft">The giver will see your name and email (${esc(user.email)}), and email you if they pick you.</p><label>Message <small>optional: when you could collect</small><textarea name="msg" maxlength="500" style="min-height:80px"></textarea></label><p class="err" id="claimErr" hidden></p><div class="acts"><button class="btn" type="submit">Send request</button><button class="btn o" type="button" data-close>Cancel</button></div></form>`,'Free to collect');return}
 try{await deleteDoc(doc(db,'listings',id,'requests',user.uid));profile.requested=requested().filter(i=>i!==id);await saveProfile({requested:profile.requested});dlg.close();toast('Request cancelled');softRender()}catch(e){toast(msg(e))}
}
async function sendClaim(f){
 const id=f.dataset.id,m=new FormData(f).get('msg')||'';
 try{await setDoc(doc(db,'listings',id,'requests',user.uid),{name:(user.displayName||'Member').slice(0,60),email:user.email,msg:String(m).trim().slice(0,500),createdAt:serverTimestamp()});
  profile.requested=[...requested(),id];await saveProfile({requested:profile.requested});dlg.close();toast('Request sent. The giver will email you if they pick you.');softRender()}
 catch(e){const er=$('claimErr');er.textContent=msg(e);er.hidden=false}
}
function reportForm(id){
 const x=find(id);if(!x)return;if(!needUser(()=>reportForm(id),false))return;
 open(`<form class="dbody pf" id="repF" data-id="${id}"><h2>Report this listing</h2><p class="sm soft">"${esc(x.t)}". Our team will check it. Your report is private.</p>
  ${fsel('reason','What\'s wrong?',['Looks like a scam','Asks for money up front','Misleading or fake','Already gone','Offensive or illegal','Pay below minimum wage','Other'])}
  <label>Details <small>optional</small><textarea name="details" maxlength="1000" style="min-height:80px"></textarea></label><p class="err" id="repErr" hidden></p>
  <div class="acts"><button class="btn" type="submit">Send report</button><button class="btn o" type="button" data-close>Cancel</button></div></form>`,'Report');
}
async function sendReport(f){
 const id=f.dataset.id,x=find(id),v=Object.fromEntries(new FormData(f));
 try{await addDoc(collection(db,'reports'),{listingId:id,listingTitle:x.t.slice(0,100),reason:v.reason,details:String(v.details||'').trim().slice(0,1000),reporterId:user.uid,createdAt:serverTimestamp(),status:'open'});dlg.close();toast('Thanks. Our team will check this listing.')}
 catch(e){const er=$('repErr');er.textContent=msg(e);er.hidden=false}
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
 const t=e.target.closest('button,[data-open],a[data-post],a[data-close]');if(!t)return;const ds=t.dataset;
 if(ds.save){e.stopPropagation();const id=ds.save;saved=isS(id)?saved.filter(i=>i!==id):[...saved,id];localStorage.setItem('lr-saved',JSON.stringify(saved));if(profile){profile.saved=saved;saveProfile({saved})}toast(isS(id)?'Saved':'Removed from saved');
  document.querySelectorAll(`[data-save="${id}"]`).forEach(b=>b.classList.contains('heart')?b.setAttribute('aria-pressed',isS(id)):b.textContent=isS(id)?'Saved':'Save');
  savedCount();if(S.page==='saved'&&!dlg.open)render();return}
 if(ds.post){e.preventDefault();ds.post==='choose'?postChoose():postForm(ds.post);return}
 if(ds.hs){S.hs=ds.hs;render();return}
 if(ds.who){S.who=ds.who;render();return}
 if(ds.tog){const [k,f]=ds.tog.split('.');S[k][f]=!S[k][f];t.setAttribute('aria-pressed',S[k][f]);renderRes();return}
 if(ds.cat){const [k,c]=ds.cat.split('.');S[k].cat=c;document.querySelectorAll(`[data-cat^="${k}."]`).forEach(b=>b.setAttribute('aria-pressed',b===t));renderRes();return}
 if(ds.claim){claim(ds.claim);return}
 if(ds.reveal){reveal(ds.reveal);return}
 if(ds.share){const u=location.origin+'/#l/'+ds.share;navigator.clipboard.writeText(u).then(()=>toast('Link copied'),()=>prompt('Copy this link',u));return}
 if(ds.report){reportForm(ds.report);return}
 if(ds.del){const x=find(ds.del);if(!x||!confirm(`Remove "${x.t}"? This can't be undone.`))return;try{await removeListing(x);toast('Removed');await loadMine();render()}catch(er){toast(msg(er))}return}
 if(ds.mod){const [id,s]=ds.mod.split('|');try{await updateDoc(doc(db,'listings',id),{status:s});toast(s==='live'?'Approved and live':'Rejected');await loadAdmin();render()}catch(er){toast(msg(er))}return}
 if(ds.hide){const [id,r]=ds.hide.split('|');try{await updateDoc(doc(db,'listings',id),{status:'hidden'});await updateDoc(doc(db,'reports',r),{status:'closed'});dlg.close();toast('Listing hidden');await loadAdmin();render()}catch(er){toast(msg(er))}return}
 if(ds.dismiss){try{await updateDoc(doc(db,'reports',ds.dismiss),{status:'closed'});toast('Report dismissed');await loadAdmin();render()}catch(er){toast(msg(er))}return}
 const a=ds.act;
 if(a==='signin'){authForm('in');return}
 if(a==='signup'){authForm('up');return}
 if(a==='reset'){authForm('reset');return}
 if(a==='google'){google();return}
 if(a==='account'){location.hash='mine';return}
 if(a==='signout'){await signOut(auth);saved=[];localStorage.removeItem('lr-saved');toast('Signed out');location.hash='home';return}
 if(a==='resend'){try{await sendEmailVerification(auth.currentUser);toast('Sent. Check your inbox and spam folder.')}catch(er){toast(msg(er))}return}
 if(a==='recheck'){await auth.currentUser?.reload();await auth.currentUser?.getIdToken(true);user=auth.currentUser;if(user?.emailVerified){dlg.close();toast('Email verified. Thanks!');render();runAfterAuth()}else toast('Not verified yet. Click the link in the email first.');return}
 if(a==='delacct'){if(!confirm('Delete your account, your listings and your saved items? This can\'t be undone.'))return;
  try{await loadMine();for(const x of MINE)await removeListing(x);await deleteDoc(doc(db,'users',user.uid));await deleteUser(auth.currentUser);localStorage.removeItem('lr-saved');saved=[];toast('Your account has been deleted.');location.hash='home'}
  catch(er){toast(er.code==='auth/requires-recent-login'?'For safety, sign out and in again, then delete your account.':msg(er))}return}
 if('close' in ds){dlg.close();return}
 if(ds.open)detail(ds.open);
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset?.open&&e.target.tagName!=='BUTTON'){e.preventDefault();detail(e.target.dataset.open)}});
document.addEventListener('input',e=>{const k=e.target.dataset.k;if(e.target.id==='fq'&&k){S[k].q=e.target.value;renderRes()}});
document.addEventListener('change',e=>{const s=e.target.dataset.set;if(s){const [k,f]=s.split('.');S[k][f]=e.target.value;renderRes();return}
 if(e.target.id==='pics'){PICS=[...e.target.files].slice(0,6);if(e.target.files.length>6)toast('Only the first 6 photos will be used.');$('thumbs').innerHTML=PICS.map(p=>`<img src="${URL.createObjectURL(p)}" alt="">`).join('')}
 if(e.target.id==='cvc'){S.cvc=e.target.value;render()}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
 if(f.id==='authF')doAuth(f);else if(f.id==='postF')submitPost(f);else if(f.id==='claimF')sendClaim(f);else if(f.id==='repF')sendReport(f);
 else if(f.id==='heroSearch'){const k={jobs:'j',rentals:'r',market:'m',free:'f'}[S.hs];S[k].q=$('hq').value;if(location.hash==='#'+S.hs)route();else location.hash=S.hs}
});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
const PAGES=['home','jobs','rentals','market','free','saved','cv','mine','admin',...Object.keys(DOCS)];
async function route(){
 const h=decodeURIComponent(location.hash.slice(1));
 if(h.startsWith('l/')){const id=h.slice(2);const x=find(id);S.page=x?KSEC[x.kind]:S.page==='home'||!PAGES.includes(S.page)?'home':S.page;render();detail(id);return}
 S.page=PAGES.includes(h)?h:'home';if(dlg.open)dlg.close();
 if(S.page==='mine'&&user){$('app').innerHTML='<div class="spin"></div>';await loadMine()}
 if(S.page==='admin'&&isAdmin){$('app').innerHTML='<div class="spin"></div>';await loadAdmin()}
 render();scrollTo(0,0)}
addEventListener('hashchange',route);
addEventListener('resize',setHH);
addEventListener('claude:export',e=>{if(LIST.length)e.detail.setRows('#app',LIST.map(x=>({Listing:x.t,Section:SEC[KSEC[x.kind]][0],Type:x.cat,Area:x.area})))});
listen();route();
