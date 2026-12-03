// Önnur ferð: vefapp tengt Supabase
{
const IC={
 all:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
 skidi:'<path d="M7 21 17 3M11 21 21 3"/>',
 skor:'<path d="M6 3h6l1 9 6 3v4H5z"/>',
 skidabunadur:'<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M3 11H2M22 11h-1"/>',
 fatnadur:'<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c0 2-2 3-4 3S8 5 8 3z"/>',
 hlaup:'<circle cx="14" cy="4" r="2"/><path d="m6 21 4-6 3 2 1 4M10 15l1-6 4 2 3 1M11 9 7 10l-2 3"/>',
 utivist:'<path d="M3 20 12 4l9 16zM12 4v16M8 20l4-6 4 6"/>',
 hjol:'<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="m6 16 4-8h5l3 8M10 8h-2M12 16l3-8"/>',
 annad:'<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>'};
const CATS=[['skidi','Skíði og bretti'],['skor','Skíðaskór'],['skidabunadur','Skíðabúnaður'],['fatnadur','Skeljar og fatnaður'],['hlaup','Hlaupabúnaður'],['utivist','Göngur og útivist'],['hjol','Hjól'],['annad','Annað']];
const CATN=Object.fromEntries(CATS);
const COND={A:'Eins og nýtt',B:'Gott',C:'Notað'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const kr=n=>String(Math.round(Number(n)||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' kr.';
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[k]||IC.annad}</svg>`;
const pist=c=>`<i class="pist p${esc(c||'B')}" title="${esc(COND[c]||'')}"></i>`;

const CFG=window.ONNUR_FERD||{};
const configured=/^https:\/\/.+\.supabase\.co\/?$/.test(CFG.supabaseUrl||'')&&(CFG.supabaseAnonKey||'').length>20;
const sb=configured&&window.supabase?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey):null;
const img=path=>path?sb.storage.from('photos').getPublicUrl(path).data.publicUrl:'';

const S={listings:[],profiles:{},msgs:[],me:null,email:'',cat:'all',q:'',view:'browse',loaded:false,seed:Math.random(),photos:[],editing:null,thread:null,seller:null,ptab:'sale',pedit:false,authMode:'in',up:false,avUp:false};

function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}
function when(t){if(!t)return'';const d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString('is-IS',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('is-IS',{day:'numeric',month:'short'})}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}
const norm=r=>({id:r.id,uid:r.seller,title:r.title,cat:r.cat,size:r.size||'',cond:r.cond,price:r.price,loc:r.loc||'',desc:r.descr||'',photos:r.photos||[],status:r.status,created:Date.parse(r.created_at)});

/* ---------- data ---------- */
const profOf=uid=>S.profiles[uid]||{};
const nameOf=uid=>profOf(uid).name||'Notandi';
const itemsOf=uid=>S.listings.filter(i=>i.uid===uid);
const findItem=id=>S.listings.find(i=>i.id===id);
function avatar(uid,px){const p=profOf(uid);const ini=esc(nameOf(uid).trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase());
  return `<span class="av" style="width:${px}px;height:${px}px;font-size:${Math.round(px/2.6)}px">${p.avatar?`<img src="${esc(img(p.avatar))}" alt="">`:ini}</span>`}
async function loadProfiles(ids){const miss=[...new Set(ids)].filter(id=>id&&!S.profiles[id]);if(!miss.length)return;
  const {data}=await sb.from('profiles').select('*').in('id',miss);for(const p of data||[])S.profiles[p.id]=p}
async function loadListings(){const {data,error}=await sb.from('listings').select('*').order('created_at',{ascending:false}).limit(1000);
  if(error){$('#bstate').innerHTML='<div class="empty"><h3>Villa</h3>Ekki tókst að sækja auglýsingar.</div>';return}
  S.listings=(data||[]).map(norm);await loadProfiles(S.listings.map(i=>i.uid));S.loaded=true;rerender()}
async function loadMsgs(){if(!S.me){S.msgs=[];return}
  const {data}=await sb.from('messages').select('*').order('created_at',{ascending:true}).limit(3000);
  S.msgs=data||[];await loadProfiles(S.msgs.flatMap(m=>[m.sender,m.recipient]));rerender()}
async function refreshMe(){if(!S.me)return;const {data}=await sb.from('profiles').select('*').eq('id',S.me).maybeSingle();
  if(data)S.profiles[S.me]=data;else{await sb.from('profiles').insert({id:S.me,name:''});S.profiles[S.me]={id:S.me,name:''}}}

/* ---------- navigation ---------- */
const needsLogin=new Set(['sell','msgs','thread']);
function show(v){if(needsLogin.has(v)&&!S.me){S.after=v;v='profile';toast('Skráðu þig inn fyrst')}
  S.view=v;for(const s of ['browse','sell','msgs','thread','profile','seller'])$('#v-'+s).hidden=s!==v;
  const tab=v==='thread'?'msgs':v==='seller'?'browse':v;
  document.querySelectorAll('nav.tabs button').forEach(b=>{if(b.dataset.v===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  $('#compose').hidden=v!=='thread';
  if(v==='sell'&&!S.editing)resetForm();
  if(v==='msgs')renderThreads();if(v==='profile')renderProfile();if(v==='thread')renderThread();if(v==='seller')renderSeller();
  window.scrollTo(0,v==='thread'?document.body.scrollHeight:0)}
document.querySelectorAll('nav.tabs button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.v==='sell')S.editing=null;closeModal();show(b.dataset.v)}));
$('#home').addEventListener('click',e=>{e.preventDefault();S.cat='all';S.q='';$('#q').value='';renderBrowse();show('browse')});

/* ---------- drawer ---------- */
function openDrawer(o){$('#drawer').classList.toggle('open',o);$('#scrim').classList.toggle('open',o);$('#drawer').setAttribute('aria-hidden',!o);$('#menu').setAttribute('aria-expanded',o);if(o){renderDrawer();$('#drawer button')?.focus()}}
$('#menu').addEventListener('click',()=>openDrawer(true));
$('#scrim').addEventListener('click',()=>openDrawer(false));
function renderDrawer(){const live=S.listings.filter(i=>i.status!=='selt');
  $('#dcats').innerHTML=[['all','Allt'],...CATS].map(([k,n])=>`<button class="dcat" data-c="${k}" aria-current="${S.cat===k}"><span class="dot">${svg(k)}</span>${n}<span class="n">${k==='all'?live.length:live.filter(i=>i.cat===k).length}</span></button>`).join('')}
$('#dcats').addEventListener('click',e=>{const b=e.target.closest('.dcat');if(!b)return;S.cat=b.dataset.c;openDrawer(false);renderBrowse();show('browse')});

/* ---------- browse ---------- */
$('#f-cat').innerHTML=CATS.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('#q').addEventListener('input',e=>{S.q=e.target.value.trim().toLowerCase();renderBrowse()});
$('#crail').addEventListener('click',e=>{const b=e.target.closest('.ct');if(b){S.cat=b.dataset.c;renderBrowse()}});
$('#shuffle').addEventListener('click',()=>{S.seed=Math.random();renderBrowse()});
function card(it){const p=(it.photos||[])[0];const fresh=it.created&&Date.now()-it.created<48*3600e3;
  return `<button class="card" data-id="${esc(it.id)}"><div class="ph">${p?`<img src="${esc(img(p))}" alt="" loading="lazy">`:'<span class="noimg">Engin mynd</span>'}${fresh&&it.status!=='selt'?'<span class="new">Nýtt</span>':''}${it.status==='selt'?'<span class="sold">SELT</span>':''}</div><div class="cb"><div class="pr">${esc(kr(it.price))}</div><h3>${esc(it.title)}</h3><p>${pist(it.cond)}${esc([it.size,it.loc].filter(Boolean).join(' · ')||COND[it.cond]||'')}</p></div></button>`}
function renderBrowse(){
  let list=S.listings.filter(i=>i.status!=='selt');const live=list;
  if(S.cat!=='all')list=list.filter(i=>i.cat===S.cat);
  if(S.q)list=list.filter(i=>[i.title,i.size,i.desc,i.loc,CATN[i.cat]].join(' ').toLowerCase().includes(S.q));
  const random=S.cat==='all'&&!S.q;
  list=[...list];if(random)list.sort((a,b)=>hash(a.id+S.seed)-hash(b.id+S.seed));else list.sort((a,b)=>b.created-a.created);
  $('#bh').textContent=S.q?'Leitarniðurstöður':S.cat==='all'?'Valið fyrir þig':CATN[S.cat];
  $('#shuffle').hidden=!random||list.length<2;
  $('#grid').innerHTML=list.map(card).join('');
  $('#crail').innerHTML=[['all','Allt'],...CATS].map(([k,n])=>`<button class="ct" data-c="${k}" aria-pressed="${S.cat===k}"><span class="ci">${svg(k)}</span>${n}</button>`).join('');
  $('#hstats').innerHTML=S.loaded&&live.length?`<span><b>${live.length}</b>til sölu</span><span><b>${new Set(live.map(i=>i.uid)).size}</b>seljendur</span>`:'';
  const st=$('#bstate');
  if(!sb)st.innerHTML='<div class="empty"><h3>Vantar tengingu</h3>Settu inn Supabase-slóð og lykil í config.js.</div>';
  else if(!S.loaded)st.innerHTML='<div class="empty"><h3>Hleð markaðnum…</h3></div>';
  else if(!list.length)st.innerHTML=S.q||S.cat!=='all'?'<div class="empty"><h3>Ekkert fannst</h3>Prófaðu aðra leit eða annan flokk.</div>':'<div class="empty"><h3>Engar auglýsingar enn</h3><p>Vertu fyrst/ur til að setja inn hlut.</p><button class="btn acc" data-go="sell">Selja hlut</button></div>';
  else st.innerHTML='';
}
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){S.editing=null;show(g.dataset.go)}
  const c=e.target.closest('.card');if(c)openItem(c.dataset.id)});

/* ---------- item detail ---------- */
function openItem(id){const it=findItem(id);if(!it)return;const ph=it.photos||[];const mine=it.uid===S.me;
  $('#sheet').innerHTML=`<button class="close" id="mclose" aria-label="Loka">×</button>
  <div class="gal" id="gal">${ph.length?ph.map(p=>`<img src="${esc(img(p))}" alt="">`).join(''):'<div style="margin:auto;color:var(--quiet)">Engin mynd</div>'}</div>
  ${ph.length>1?'<div class="gnav"><button id="gp" aria-label="Fyrri mynd">‹</button><button id="gn" aria-label="Næsta mynd">›</button></div>':''}
  <div class="det"><div class="pr">${esc(kr(it.price))}</div><h2>${esc(it.title)}</h2>
  <div class="facts"><span>${esc(CATN[it.cat]||'Annað')}</span>${it.size?`<span>Stærð ${esc(it.size)}</span>`:''}<span>${pist(it.cond)}Ástand ${esc(it.cond)} · ${esc(COND[it.cond]||'')}</span>${it.loc?`<span>${esc(it.loc)}</span>`:''}${it.status==='selt'?'<span>Selt</span>':''}</div>
  ${it.desc?`<p class="desc">${esc(it.desc)}</p>`:''}
  <button class="seller" id="mseller">${avatar(it.uid,44)}<span><b>${esc(nameOf(it.uid))}</b><small>${mine?'Þetta er þín auglýsing':'Skoða prófíl seljanda'}</small></span></button>
  ${mine?'<button class="btn ghost" id="medit">Breyta auglýsingu</button>':(it.status==='selt'?'':'<button class="btn acc" id="mmsg">Senda skilaboð</button>')}</div>`;
  $('#modal').classList.add('open');$('#mclose').focus();$('#mclose').onclick=closeModal;
  const g=$('#gal');const step=d=>g.scrollBy({left:d*g.clientWidth,behavior:'smooth'});
  if($('#gp')){$('#gp').onclick=()=>step(-1);$('#gn').onclick=()=>step(1)}
  $('#mseller').onclick=()=>{closeModal();if(mine)show('profile');else{S.seller=it.uid;show('seller')}};
  if($('#medit'))$('#medit').onclick=()=>{closeModal();fillForm(it);show('sell')};
  if($('#mmsg'))$('#mmsg').onclick=()=>{closeModal();S.thread={other:it.uid,item:it.id};show('thread')};
}
function closeModal(){$('#modal').classList.remove('open')}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();openDrawer(false)}if(!$('#modal').classList.contains('open'))return;if(e.key==='ArrowRight')$('#gn')?.click();if(e.key==='ArrowLeft')$('#gp')?.click()});

/* ---------- images ---------- */
async function shrink(file,m){const bmp=await createImageBitmap(file);const r=Math.min(1,m/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*r);c.height=Math.round(bmp.height*r);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(ok=>c.toBlob(ok,'image/jpeg',.82))}
async function upload(file,m){const b=await shrink(file,m);const path=`${S.me}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}.jpg`;
  const {error}=await sb.storage.from('photos').upload(path,b,{contentType:'image/jpeg',cacheControl:'31536000'});if(error)throw error;return path}

/* ---------- sell ---------- */
function renderPhotos(){$('#ph').innerHTML=S.photos.map((p,i)=>`<div class="p"><img src="${esc(img(p))}" alt=""><button type="button" data-i="${i}" aria-label="Fjarlægja mynd">×</button></div>`).join('')+(S.photos.length<6?`<label class="add" for="file"><div><span>+</span>${S.up?'Hleð upp…':'Bæta við mynd'}</div></label>`:'')}
$('#ph').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b){S.photos.splice(+b.dataset.i,1);renderPhotos()}});
$('#file').addEventListener('change',async e=>{const files=[...e.target.files].slice(0,6-S.photos.length);e.target.value='';if(!S.me)return;
  S.up=true;renderPhotos();
  for(const f of files){try{S.photos.push(await upload(f,1400));renderPhotos()}catch{$('#ferr').textContent='Ekki tókst að hlaða upp mynd.'}}
  S.up=false;renderPhotos()});
function resetForm(){$('#sf').reset();S.photos=[];S.editing=null;$('#sfh').textContent='Seldu búnaðinn þinn';$('#fsave').textContent='Setja á sölu';$('#fcancel').hidden=true;$('#ferr').textContent='';if(profOf(S.me).loc)$('#f-loc').value=profOf(S.me).loc;renderPhotos()}
function fillForm(it){S.editing=it.id;S.photos=[...(it.photos||[])];$('#f-title').value=it.title;$('#f-cat').value=it.cat;$('#f-size').value=it.size;$('#f-price').value=it.price;$('#f-loc').value=it.loc;$('#f-desc').value=it.desc;
  const r=document.querySelector(`#conds input[value="${it.cond||'B'}"]`);if(r)r.checked=true;$('#sfh').textContent='Breyta auglýsingu';$('#fsave').textContent='Vista breytingar';$('#fcancel').hidden=false;$('#ferr').textContent='';renderPhotos()}
$('#fcancel').addEventListener('click',()=>{resetForm();show('profile')});
$('#sf').addEventListener('submit',async e=>{e.preventDefault();const err=$('#ferr');err.textContent='';if(!S.me)return show('profile');
  const title=$('#f-title').value.trim(),price=parseInt($('#f-price').value.replace(/\D/g,''),10);
  if(!title){err.textContent='Settu inn titil.';$('#f-title').focus();return}
  if(!(price>=0)){err.textContent='Settu inn verð í krónum.';$('#f-price').focus();return}
  if(S.up){err.textContent='Bíddu þar til myndirnar eru komnar inn.';return}
  const row={title,cat:$('#f-cat').value,size:$('#f-size').value.trim(),cond:(document.querySelector('#conds input:checked')||{}).value||'B',price,loc:$('#f-loc').value.trim(),descr:$('#f-desc').value.trim(),photos:[...S.photos]};
  $('#fsave').disabled=true;const was=S.editing;
  const {error}=was?await sb.from('listings').update(row).eq('id',was):await sb.from('listings').insert({...row,seller:S.me});
  $('#fsave').disabled=false;
  if(error){err.textContent='Ekki tókst að vista. Reyndu aftur.';return}
  toast(was?'Breytingar vistaðar':'Komið á sölu');resetForm();S.ptab='sale';await loadListings();show('profile')});

/* ---------- messages ---------- */
function threads(){if(!S.me)return[];const map={};
  for(const m of S.msgs){const other=m.sender===S.me?m.recipient:m.sender;const k=other+'|'+(m.listing||'');(map[k]=map[k]||{other,item:m.listing||'',key:k,list:[]}).list.push(m)}
  return Object.values(map).map(t=>{t.last=t.list.at(-1);t.unread=t.list.some(m=>m.recipient===S.me&&!m.read_at);return t}).sort((a,b)=>Date.parse(b.last.created_at)-Date.parse(a.last.created_at))}
function updBadge(){const n=threads().filter(t=>t.unread).length;const b=$('#mbadge');b.hidden=!n;b.textContent=n}
function renderThreads(){const box=$('#threads');const ts=threads();
  if(!ts.length){box.innerHTML='<div class="empty"><h3>Engin skilaboð enn</h3><p>Þegar þú sendir seljanda skilaboð, eða einhver hefur samband við þig, birtast samtölin hér.</p><button class="btn acc" data-go="browse">Skoða búnað</button></div>';return}
  box.innerHTML=ts.map(t=>{const it=findItem(t.item);return `<button class="row trow${t.unread?' unread':''}" data-k="${esc(t.key)}">${avatar(t.other,52)}<div><h3>${esc(nameOf(t.other))}</h3><p>${esc(it?it.title+' · ':'')}${t.last.sender===S.me?'Þú: ':''}${esc(t.last.body)}</p></div><span class="when">${esc(when(t.last.created_at))}</span></button>`}).join('')}
$('#threads').addEventListener('click',e=>{const r=e.target.closest('.trow');if(!r)return;const [other,item]=r.dataset.k.split('|');S.thread={other,item};show('thread')});
function renderThread(){const t=S.thread;if(!t)return;const it=findItem(t.item);
  $('#tav').innerHTML=avatar(t.other,40);$('#twho').textContent=nameOf(t.other);$('#tit').textContent=it?it.title+' · '+kr(it.price):'';
  const list=S.msgs.filter(m=>(m.listing||'')===(t.item||'')&&((m.sender===S.me&&m.recipient===t.other)||(m.sender===t.other&&m.recipient===S.me)));
  $('#chat').innerHTML=list.length?list.map(m=>`<div class="bub${m.sender===S.me?' me':''}">${esc(m.body)}<time>${esc(when(m.created_at))}</time></div>`).join(''):`<div class="empty"><h3>Byrjaðu samtalið</h3>${it?'Spurðu t.d. hvort '+esc(it.title)+' sé enn til sölu.':''}</div>`;
  const unread=list.filter(m=>m.recipient===S.me&&!m.read_at);
  if(unread.length){const now=new Date().toISOString();for(const m of unread)m.read_at=now;updBadge();
    sb.from('messages').update({read_at:now}).in('id',unread.map(m=>m.id)).then(()=>{})}}
$('#tback').addEventListener('click',()=>show('msgs'));
$('#cf').addEventListener('submit',async e=>{e.preventDefault();const inp=$('#cin');const body=inp.value.trim();if(!body||!S.thread||!S.me)return;
  inp.value='';const {data,error}=await sb.from('messages').insert({recipient:S.thread.other,listing:S.thread.item||null,body,sender:S.me}).select().single();
  if(error){inp.value=body;toast('Ekki tókst að senda');return}
  if(!S.msgs.some(m=>m.id===data.id))S.msgs.push(data);renderThread();window.scrollTo(0,document.body.scrollHeight)});

/* ---------- profile ---------- */
function itemRows(items,own){return items.map(i=>`<div class="row${own?' own':''}"><div class="th">${(i.photos||[])[0]?`<img src="${esc(img(i.photos[0]))}" alt="">`:''}</div><div><h3>${esc(i.title)}</h3><p>${esc(kr(i.price))} · ${i.status==='selt'?'Selt':'Til sölu'}</p></div>${own?`<div class="acts"><button class="btn ghost sm" data-a="edit" data-id="${esc(i.id)}">Breyta</button><button class="btn ghost sm" data-a="sold" data-id="${esc(i.id)}">${i.status==='selt'?'Aftur á sölu':'Merkja selt'}</button><button class="btn danger sm" data-a="del" data-id="${esc(i.id)}">Eyða</button></div>`:''}</div>`).join('')}
function infoBlock(p){const rows=[['Netfang',p.email],['Sími',p.phone],['Staður',p.loc]].filter(r=>r[1]);
  return rows.length||p.bio?`<div class="info">${p.bio?`<p style="margin:0 0 6px">${esc(p.bio)}</p>`:''}${rows.map(r=>`<div><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join('')}</div>`:''}
function renderAuth(box){const up=S.authMode==='up';
  box.innerHTML=`<form class="f" id="af" novalidate><h2>${up?'Stofna aðgang':'Skráðu þig inn'}</h2>
    <div class="seg" role="group" aria-label="Innskráning"><button type="button" data-m="in" aria-pressed="${!up}">Innskrá</button><button type="button" data-m="up" aria-pressed="${up}">Nýskrá</button></div>
    ${up?'<div class="field"><label for="a-name">Nafn</label><input id="a-name" maxlength="60" autocomplete="name"></div>':''}
    <div class="field"><label for="a-email">Netfang</label><input id="a-email" type="email" autocomplete="email"></div>
    <div class="field"><label for="a-pw">Lykilorð</label><input id="a-pw" type="password" minlength="8" autocomplete="${up?'new-password':'current-password'}">${up?'<small>Minnst 8 stafir.</small>':''}</div>
    <p class="err" id="aerr" role="alert"></p>
    <button class="btn acc" type="submit">${up?'Stofna aðgang':'Skrá inn'}</button>
    ${up?'':'<button class="linkb" type="button" id="aforgot" style="justify-self:start">Gleymt lykilorð?</button>'}</form>`;
  box.querySelector('.seg').onclick=e=>{const b=e.target.closest('button');if(b){S.authMode=b.dataset.m;renderProfile()}};
  $('#aforgot')?.addEventListener('click',async()=>{const email=$('#a-email').value.trim();if(!email){$('#aerr').textContent='Settu inn netfangið fyrst.';return}
    await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});toast('Hlekkur sendur ef netfangið er skráð')});
  $('#af').onsubmit=async e=>{e.preventDefault();const err=$('#aerr');err.textContent='';const email=$('#a-email').value.trim(),password=$('#a-pw').value;
    if(!email||password.length<8){err.textContent='Settu inn netfang og lykilorð (minnst 8 stafir).';return}
    if(up){const name=$('#a-name').value.trim();const {data,error}=await sb.auth.signUp({email,password,options:{data:{name},emailRedirectTo:location.origin}});
      if(error){err.textContent=error.message.includes('registered')?'Þetta netfang er þegar skráð.':'Ekki tókst að stofna aðgang.';return}
      if(!data.session){box.innerHTML='<div class="empty" style="margin-top:20px"><h3>Staðfestu netfangið</h3>Við sendum þér tölvupóst. Smelltu á hlekkinn í honum og þá ertu komin/n inn.</div>'}}
    else{const {error}=await sb.auth.signInWithPassword({email,password});if(error)err.textContent='Rangt netfang eða lykilorð.'}}}
function renderProfile(){const box=$('#v-profile');
  if(!sb){box.innerHTML='<div class="empty" style="margin-top:20px"><h3>Vantar tengingu</h3>Settu inn Supabase-slóð og lykil í config.js.</div>';return}
  if(!S.me){renderAuth(box);return}
  const p=profOf(S.me);const items=itemsOf(S.me);const sale=items.filter(i=>i.status!=='selt'),sold=items.filter(i=>i.status==='selt');
  if(S.pedit){box.innerHTML=`<form class="f" id="pf" novalidate><h2>Breyta prófíl</h2>
    <div class="avedit">${avatar(S.me,84)}<label class="btn ghost sm" for="pfile" style="display:inline-grid;place-items:center">${S.avUp?'Hleð upp…':'Skipta um mynd'}</label><input type="file" id="pfile" accept="image/*" hidden></div>
    <div class="field"><label for="p-name">Nafn</label><input id="p-name" maxlength="60" value="${esc(p.name||'')}"></div>
    <div class="two"><div class="field"><label for="p-email">Netfang á prófíl</label><input id="p-email" type="email" maxlength="80" value="${esc(p.email||'')}" placeholder="${esc(S.email)}"></div>
    <div class="field"><label for="p-phone">Sími</label><input id="p-phone" inputmode="tel" maxlength="20" value="${esc(p.phone||'')}"></div></div>
    <div class="field"><label for="p-loc">Staðsetning</label><input id="p-loc" maxlength="40" value="${esc(p.loc||'')}" placeholder="t.d. Reykjavík"></div>
    <div class="field"><label for="p-bio">Um mig</label><textarea id="p-bio" maxlength="300" placeholder="Stutt lýsing, t.d. hvað þú stundar">${esc(p.bio||'')}</textarea><small>Allt á prófílnum er sýnilegt öðrum. Netfang og sími birtast aðeins ef þú fyllir þau inn hér.</small></div>
    <p class="err" id="perr" role="alert"></p>
    <div style="display:flex;gap:10px"><button class="btn acc" type="submit">Vista</button><button class="btn ghost" type="button" id="pcancel">Hætta við</button></div></form>`;
    $('#pcancel').onclick=()=>{S.pedit=false;renderProfile()};
    $('#pfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;S.avUp=true;renderProfile();
      try{const path=await upload(f,600);const {error}=await sb.from('profiles').update({avatar:path}).eq('id',S.me);if(error)throw error;S.profiles[S.me]={...profOf(S.me),avatar:path}}catch{toast('Ekki tókst að hlaða upp mynd')}
      S.avUp=false;renderProfile()};
    $('#pf').onsubmit=async e=>{e.preventDefault();const np={name:$('#p-name').value.trim(),email:$('#p-email').value.trim()||null,phone:$('#p-phone').value.trim()||null,loc:$('#p-loc').value.trim()||null,bio:$('#p-bio').value.trim()||null};
      const {error}=await sb.from('profiles').update(np).eq('id',S.me);if(error){$('#perr').textContent='Ekki tókst að vista.';return}
      S.profiles[S.me]={...profOf(S.me),...np};S.pedit=false;toast('Prófíll vistaður');renderProfile()};
    return}
  const list=S.ptab==='sale'?sale:sold;
  box.innerHTML=`<div class="phead">${avatar(S.me,84)}<div><h2>${esc(nameOf(S.me))}</h2><p>${esc(p.loc||S.email)}</p></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" id="pedit">Breyta prófíl</button><button class="btn ghost sm" id="pout">Skrá út</button></div>
    ${infoBlock(p)||'<p class="warn">Bættu við nafni, mynd og samskiptaupplýsingum svo kaupendur viti hver þú ert.</p>'}
    <div class="stats"><div><b>${sale.length}</b><span>Til sölu</span></div><div><b>${sold.length}</b><span>Selt</span></div></div>
    <div class="seg" role="group" aria-label="Auglýsingar"><button data-t="sale" aria-pressed="${S.ptab==='sale'}">Til sölu (${sale.length})</button><button data-t="sold" aria-pressed="${S.ptab==='sold'}">Selt (${sold.length})</button></div>
    <div class="list">${list.length?itemRows(list,true):`<div class="empty"><h3>${S.ptab==='sale'?'Ekkert til sölu':'Ekkert selt enn'}</h3>${S.ptab==='sale'?'<button class="btn acc" data-go="sell">Selja hlut</button>':''}</div>`}</div>`;
  $('#pedit').onclick=()=>{S.pedit=true;renderProfile()};
  $('#pout').onclick=async()=>{await sb.auth.signOut();toast('Þú ert skráð/ur út')};
  box.querySelector('.seg').onclick=e=>{const b=e.target.closest('button');if(b){S.ptab=b.dataset.t;renderProfile()}};
}
$('#v-profile').addEventListener('click',async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const it=findItem(b.dataset.id);if(!it)return;
  if(b.dataset.a==='edit'){fillForm(it);show('sell');return}
  let q;
  if(b.dataset.a==='del'){if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Staðfesta eyðingu';setTimeout(()=>{if(b.isConnected){b.dataset.sure='';b.textContent='Eyða'}},3500);return}
    q=sb.from('listings').delete().eq('id',it.id)}
  else{const sold=it.status!=='selt';q=sb.from('listings').update({status:sold?'selt':'til sölu',sold_at:sold?new Date().toISOString():null}).eq('id',it.id)}
  b.disabled=true;const {error}=await q;
  if(error){toast('Ekki tókst að vista');b.disabled=false;return}
  if(b.dataset.a==='del'&&it.photos.length)sb.storage.from('photos').remove(it.photos).then(()=>{});
  toast(b.dataset.a==='del'?'Auglýsingu eytt':'Uppfært');await loadListings()});

/* ---------- seller ---------- */
function renderSeller(){const uid=S.seller;const box=$('#v-seller');if(!uid){box.innerHTML='';return}
  const p=profOf(uid);const sale=itemsOf(uid).filter(i=>i.status!=='selt');const sold=itemsOf(uid).length-sale.length;
  box.innerHTML=`<div class="phead"><button class="icon" id="sback" aria-label="Til baka"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>${avatar(uid,72)}<div><h2>${esc(nameOf(uid))}</h2><p>${esc(p.loc||'')}</p></div></div>
    ${infoBlock(p)}
    <div class="stats"><div><b>${sale.length}</b><span>Til sölu</span></div><div><b>${sold}</b><span>Selt</span></div></div>
    <button class="btn acc" id="smsg">Senda skilaboð</button>
    <div class="meta"><h2>Til sölu</h2></div>
    <div class="grid">${sale.map(card).join('')}</div>${sale.length?'':'<div class="empty">Ekkert til sölu núna.</div>'}`;
  $('#sback').onclick=()=>show('browse');
  $('#smsg').onclick=()=>{S.thread={other:uid,item:''};show('thread')}}

function rerender(){renderBrowse();if(S.view==='profile'&&!S.pedit)renderProfile();if(S.view==='msgs')renderThreads();if(S.view==='thread')renderThread();if(S.view==='seller')renderSeller();updBadge()}

/* ---------- boot ---------- */
renderPhotos();renderBrowse();
if(sb){
  let lt;const relist=()=>{clearTimeout(lt);lt=setTimeout(loadListings,400)};
  sb.auth.onAuthStateChange((ev,session)=>{const id=session?.user?.id||null;const changed=id!==S.me;S.me=id;S.email=session?.user?.email||'';
    if(!changed)return;
    if(id){refreshMe().then(()=>{loadMsgs();rerender();if(S.view==='profile'&&S.after){const a=S.after;S.after=null;show(a)}})}
    else{S.msgs=[];S.pedit=false;rerender()}});
  loadListings();
  sb.channel('live')
    .on('postgres_changes',{event:'*',schema:'public',table:'listings'},relist)
    .on('postgres_changes',{event:'*',schema:'public',table:'messages'},async p=>{const m=p.new;if(!m||!m.id)return;
      const i=S.msgs.findIndex(x=>x.id===m.id);if(i>=0)S.msgs[i]=m;else{S.msgs.push(m);if(m.recipient===S.me&&S.view!=='thread')toast('Ný skilaboð frá '+nameOf(m.sender))}
      await loadProfiles([m.sender,m.recipient]);rerender()})
    .subscribe();
}
}
