const BOOKS={bukhari:'صحيح البخاري',muslim:'صحيح مسلم',abudawud:'سنن أبي داود',tirmidhi:'جامع الترمذي',nasai:'سنن النسائي',ibnmajah:'سنن ابن ماجه'};
const $=id=>document.getElementById(id);
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function el(tag,text,cls,click){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(click)e.onclick=click;return e;}
const show=(...n)=>{$('main').replaceChildren(...n);scrollTo(0,0);};
const tab=t=>document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===t));

const db=new Promise((ok,no)=>{const r=indexedDB.open('sitta',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('books');
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
async function store(mode,fn){const d=await db;return new Promise((ok,no)=>{
  const t=d.transaction('books',mode),r=fn(t.objectStore('books'));
  t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});}
const plain=s=>s.replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي');

async function load(id){
  let b=await store('readonly',s=>s.get(id));
  if(b)return b;
  const path=`editions/ara-${id}.min.json`;
  for(const base of ['https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/','https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/']){
    try{const r=await fetch(base+path);if(r.ok){b=await r.json();break;}}catch(e){}
  }
  if(!b)throw new Error('download');
  await store('readwrite',s=>s.put(b,id));navigator.storage?.persist?.();
  return b;
}

function home(){
  tab('home');
  const q=el('input');q.type='search';q.placeholder='ابحث في الكتب المحفوظة ثم اضغط بحث';
  q.onkeydown=e=>{if(e.key==='Enter'&&q.value.trim())search(q.value.trim());};
  const circles=el('div','','circles');
  for(const [id,name] of Object.entries(BOOKS)){
    const d=el('div');d.append(el('button',name.split(' ').pop(),'',()=>openBook(id)),el('span',name));circles.append(d);
  }
  const last=get('last'),card=el('div','','panel');
  card.append(el('h2','تابع القراءة'),el('small',last?`${BOOKS[last.id]}، حديث ${last.num}`:'لم تبدأ بعد'));
  card.append(el('button',last?'متابعة':'ابدأ بالبخاري','gold',()=>openBook(last?.id||'bukhari',last?.num)));
  show(el('h1','السلام عليكم'),q,el('div','','space'),circles,card);
}

async function library(){
  tab('library');
  const have=await store('readonly',s=>s.getAllKeys());
  const shelf=el('div','','shelf');
  for(const [id,name] of Object.entries(BOOKS)){
    const b=el('button',name,'book',()=>openBook(id));
    b.append(el('small',have.includes(id)?'محفوظ':'اضغط للتحميل'));shelf.append(b);
  }
  show(el('h1','المكتبة'),shelf);
}

async function openBook(id,num){
  show(el('p','جارٍ الفتح... انتظر','panel'));
  try{
    const data=await load(id),list=data.hadiths.filter(h=>h.text).map(h=>({...h,id}));
    read(list,Math.max(0,list.findIndex(h=>h.hadithnumber===num)));
  }catch(e){show(el('p','لم يكتمل التحميل. تأكد من النت ومن المساحة ثم حاول مرة أخرى.','panel'),el('button','رجوع','gold',library));}
}

function card(h){
  const a=el('article','','panel');
  a.append(el('small',`${BOOKS[h.id]}، حديث رقم ${h.hadithnumber}`),el('p',h.text));
  const g=(h.grades||[]).map(x=>`${x.name}: ${x.grade}`).join(' | ');
  if(g){const s=el('small',g);s.dir='ltr';a.append(s);}
  const same=x=>x.id===h.id&&x.hadithnumber===h.hadithnumber;
  const star=el('button');
  const label=()=>star.textContent=get('favs',[]).some(same)?'★ محفوظ':'☆ حفظ';
  star.onclick=()=>{const f=get('favs',[]);set('favs',f.some(same)?f.filter(x=>!same(x)):[...f,h]);label();};
  label();a.append(star);
  return a;
}

function read(list,i){
  const h=list[i];set('last',{id:h.id,num:h.hadithnumber});
  const prev=el('button','السابق','',()=>read(list,i-1)),next=el('button','التالي','',()=>read(list,i+1));
  prev.disabled=i===0;next.disabled=i===list.length-1;
  const nav=el('div','','row');nav.append(prev,el('span',`${i+1} / ${list.length}`),next);
  const jump=el('input');jump.type='number';jump.placeholder='اذهب إلى رقم الحديث';
  jump.onchange=()=>{const n=list.findIndex(x=>x.hadithnumber===+jump.value);if(n>=0)read(list,n);};
  show(jump,card(h),nav);
}

async function search(text){
  show(el('p','جارٍ البحث...','panel'));
  const q=plain(text),found=[];
  for(const id of await store('readonly',s=>s.getAllKeys())){
    const b=await store('readonly',s=>s.get(id));
    for(const h of b.hadiths)if(h.text&&plain(h.text).includes(q))found.push({...h,id});
  }
  if(found.length)read(found,0);
  else show(el('p','لا توجد نتائج. حمّل الكتب من المكتبة أو جرّب كلمة أخرى.','panel'));
}

function saved(){
  tab('saved');
  const f=get('favs',[]);
  show(el('h1','المحفوظات'),...(f.length?f.map(card):[el('p','اضغط ☆ على أي حديث ليظهر هنا.','panel')]));
}

async function random(){
  const ids=await store('readonly',s=>s.getAllKeys());
  if(!ids.length)return openBook('bukhari');
  const id=ids[Math.floor(Math.random()*ids.length)];
  const list=(await load(id)).hadiths.filter(h=>h.text).map(h=>({...h,id}));
  read(list,Math.floor(Math.random()*list.length));
}

function share(){
  const url=location.href.split('?')[0];
  if(navigator.share)navigator.share({title:'الكتب الستة',url}).catch(()=>{});
  else navigator.clipboard.writeText(url);
}

const GO={home,random,saved,share};
document.querySelectorAll('#nav button').forEach(b=>b.onclick=GO[b.dataset.go]);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
home();
