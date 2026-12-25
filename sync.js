/* مزامنة Firebase Realtime Database + إشعارات ntfy */
(()=>{
const CFG='msr_sync_cfg',QUE='msr_sync_queue';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let cfg=read(CFG,null),q=read(QUE,{ops:{},notes:[]}),es=null,chain=Promise.resolve(),shadow=snap();
function snap(){return{budget:S.budget,expenses:new Map(S.expenses.map(x=>[x.id,JSON.stringify(x)])),places:new Map(S.places.map(x=>[x.id,JSON.stringify(x)])),incomes:new Map(S.incomes.map(x=>[x.id,JSON.stringify(x)]))}}
const url=p=>`${cfg.db}/families/${cfg.code}${p}.json`;
const topic=()=>'msr-'+cfg.code;
async function api(p,opt){const r=await fetch(url(p),{cache:'no-store',...opt});if(!r.ok)throw new Error(r.status);return r.json()}

function record(x){const{receipt,...o}=x;o.hasReceipt=!!receipt;return o}
function collect(notify){
  const now=snap(),note=m=>{if(notify)q.notes.push(`${cfg.name}: ${m}`)};
  if(now.budget!==shadow.budget){q.ops.budget=S.budget;note('عدّل رصيد البيت إلى '+money(S.budget))}
  for(const x of S.expenses)if(shadow.expenses.get(x.id)!==now.expenses.get(x.id)){
    q.ops['expenses/'+x.id]=record(x);if(x.receipt)q.ops['receipts/'+x.id]=x.receipt;
    if(!shadow.expenses.has(x.id))note(`أضاف مصروف «${x.desc}» بمبلغ ${money(x.amount)}`)}
  for(const[id,j]of shadow.expenses)if(!now.expenses.has(id)){
    q.ops['expenses/'+id]=null;q.ops['receipts/'+id]=null;const o=JSON.parse(j);note(`حذف مصروف «${o.desc}» (${money(o.amount)})`)}
  for(const p of S.places)if(shadow.places.get(p.id)!==now.places.get(p.id))q.ops['places/'+p.id]=p;
  for(const id of shadow.places.keys())if(!now.places.has(id))q.ops['places/'+id]=null;
  for(const x of S.incomes)if(shadow.incomes.get(x.id)!==now.incomes.get(x.id)){
    q.ops['incomes/'+x.id]=x;if(!shadow.incomes.has(x.id))note(`أضاف فلوس (${x.source}) بمبلغ ${money(x.amount)}`)}
  for(const[id,j]of shadow.incomes)if(!now.incomes.has(id)){
    q.ops['incomes/'+id]=null;const o=JSON.parse(j);note(`حذف مبلغ (${o.source}) ${money(o.amount)}`)}
  shadow=now;write(QUE,q);
}
function shrink(src){return new Promise(res=>{const i=new Image();i.onload=()=>{const k=Math.min(1,1100/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);const out=c.toDataURL('image/jpeg',.7);res(out.length<src.length?out:src)};i.onerror=()=>res(src);i.src=src})}

async function push(){
  const sent={...q.ops};
  if(Object.keys(sent).length){
    const body={...sent};
    for(const k in body)if(k.startsWith('receipts/')&&body[k])body[k]=await shrink(body[k]);
    body.rev={'.sv':'timestamp'};
    await api('',{method:'PATCH',body:JSON.stringify(body)});
    for(const k in sent)if(q.ops[k]===sent[k])delete q.ops[k];
    write(QUE,q);
  }
  while(q.notes.length){
    const r=await fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:topic(),title:'مصروفات البيت',message:q.notes[0]})});
    if(!r.ok){$('syncTest').textContent='⚠️ الإشعار ما اتبعتش (كود '+r.status+')';break}q.notes.shift();write(QUE,q);
  }
}
const num=v=>Number(v)||0;
const okImg=v=>typeof v==='string'&&/^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+\/=]+$/.test(v);
async function pull(){
  const[b,ex,pl,inc]=await Promise.all([api('/budget'),api('/expenses'),api('/places'),api('/incomes')]);
  const I=new Map();for(const o of Object.values(inc||{}))if(o)I.set(num(o.id),o);
  const have=new Map(S.expenses.map(x=>[x.id,x.receipt])),E=new Map(),P=new Map();
  for(const o of Object.values(ex||{}))if(o)E.set(num(o.id),o);
  for(const o of Object.values(pl||{}))if(o)P.set(num(o.id),o);
  const img=new Map();
  for(const[id,o]of E)if(o.hasReceipt&&!have.get(id)){const v=await api('/receipts/'+id);if(okImg(v))img.set(id,v)}
  collect(true); /* أي تغيير حصل أثناء التحميل */
  let budget=b===null?S.budget:num(b);
  const local=new Map(S.expenses.map(x=>[x.id,x]));
  for(const[k,v]of Object.entries(q.ops)){const[t,id]=k.split('/');
    if(t==='budget')budget=num(v);
    if(t==='expenses')v?E.set(+id,v):E.delete(+id);
    if(t==='incomes')v?I.set(+id,v):I.delete(+id);
    if(t==='places')v?P.set(+id,v):P.delete(+id)}
  S={budget,
    incomes:[...I].sort((a,b)=>b[0]-a[0]).map(([id,o])=>({id,amount:num(o.amount),source:String(o.source??'أخرى'),notes:String(o.notes??''),date:/^\d{4}-\d{2}-\d{2}$/.test(o.date)?o.date:''})),
    expenses:[...E].sort((a,b)=>b[0]-a[0]).map(([id,o])=>({id,desc:String(o.desc??''),amount:num(o.amount),category:String(o.category??'أخرى'),placeId:o.placeId?num(o.placeId):null,date:/^\d{4}-\d{2}-\d{2}$/.test(o.date)?o.date:'',notes:String(o.notes??''),receipt:o.hasReceipt?(local.get(id)?.receipt||img.get(id)||null):null})),
    places:[...P].sort((a,b)=>a[0]-b[0]).map(([id,o])=>({id,name:String(o.name??''),emoji:esc(o.emoji||'🏪')}))};
  shadow=snap();baseSave();
  const el=$('budget'),typing=document.activeElement===el?el.value:null;
  const sel=['category','placeSelect','filterPlace'].map(i=>[i,$(i).value]);
  render();sel.forEach(([i,v])=>$(i).value=v);if(typing!==null)el.value=typing;
}
function status(t){$('syncStatus').textContent=t}
function sync(){
  if(!cfg)return chain;
  return chain=chain.then(async()=>{if(!cfg)return;await push();await pull();await push();status('✅ متزامن — '+new Date().toLocaleTimeString('ar-EG'))})
    .catch(e=>status(/40[13]/.test(e.message)?'⚠️ قاعدة البيانات رافضة الدخول. راجع الـ Rules.':'⏳ مفيش اتصال، هيتبعت لما النت يرجع.'));
}
function listen(){
  es?.close();es=null;if(!cfg)return;
  es=new EventSource(url('/rev'));es.addEventListener('put',()=>sync());
}
const baseSave=save;
save=function(){baseSave();if(cfg){collect(true);sync()}};

const card=document.createElement('div');card.className='card';
card.innerHTML=`<h2 class="title">🔄 المزامنة بين الموبايلات</h2>
<div class="field"><label>رابط قاعدة البيانات (Firebase)</label><input id="syncDb" dir="ltr" placeholder="https://xxxx.firebaseio.com"></div>
<div class="field"><label>كود العيلة (نفس الكود على الموبايلين)</label><input id="syncCode" dir="ltr"></div>
<div class="toolbar" style="margin-top:8px"><button class="ghost" id="syncGen">إنشاء كود جديد</button><button class="ghost" id="syncCopy">نسخ الكود</button></div>
<div class="field"><label>اسمك (بيظهر في الإشعار)</label><input id="syncName" placeholder="مثال: ماما"></div>
<div class="toolbar" style="margin-top:12px"><button id="syncOn">تشغيل المزامنة</button><button class="secondary" id="syncOff">إيقاف</button></div>
<button class="ghost" id="syncPing" style="width:100%;margin-top:8px">🔔 تجربة الإشعار</button><p class="hint" id="syncTest"></p><p class="hint" id="syncStatus">المزامنة متوقفة.</p><p class="hint" id="syncTopic"></p>`;
$('home').appendChild(card);
function show(){
  $('syncDb').value=cfg?.db||'';$('syncCode').value=cfg?.code||'';$('syncName').value=cfg?.name||'';
  $('syncTopic').textContent=cfg?'للإشعارات: افتح تطبيق ntfy على الموبايل التاني واشترك في: '+topic():'';
  document.querySelector('main>.hint').textContent=cfg?'بياناتك متزامنة بين الموبايلات اللي عليها نفس الكود.':'بياناتك محفوظة محليًا في هذا المتصفح.';
}
$('syncGen').onclick=()=>{const a='abcdefghjkmnpqrstuvwxyz23456789';$('syncCode').value=[...crypto.getRandomValues(new Uint8Array(24))].map(n=>a[n%a.length]).join('')};
$('syncCopy').onclick=()=>navigator.clipboard?.writeText($('syncCode').value).then(()=>alert('تم النسخ'),()=>alert('انسخ الكود يدويًا'));
$('syncOn').onclick=()=>{
  const db=$('syncDb').value.trim().replace(/\/+$/,''),code=$('syncCode').value.trim(),name=$('syncName').value.trim()||'حد في البيت';
  if(!/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(db)){alert('رابط قاعدة البيانات غير صحيح');return}
  if(!/^[a-z0-9]{20,50}$/.test(code)){alert('الكود لازم 20 حرف إنجليزي صغير أو رقم على الأقل. اضغط «إنشاء كود جديد».');return}
  const fresh=!cfg||cfg.code!==code||cfg.db!==db;cfg={db,code,name};write(CFG,cfg);
  if(fresh){q={ops:{},notes:[]};shadow={budget:0,expenses:new Map(),places:new Map(),incomes:new Map()};collect(false)}
  show();status('جاري المزامنة...');listen();sync();
};
$('syncPing').onclick=async()=>{const out=t=>$('syncTest').textContent=t;
  if(!cfg){out('شغّل المزامنة الأول.');return}out('جاري الإرسال...');
  try{const r=await fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:topic(),title:'مصروفات البيت',message:'تجربة إشعار من '+cfg.name})});
    out(r.ok?'✅ الإشعار خرج من التليفون. لو ما وصلش، راجع ntfy على التليفون المستقبل. القناة: '+topic():'⚠️ خدمة ntfy رفضت (كود '+r.status+')')}
  catch(e){out('⚠️ التليفون مش قادر يوصل لـ ntfy.sh (الشبكة أو مانع إعلانات أو VPN).')}};
$('syncOff').onclick=()=>{cfg=null;es?.close();localStorage.removeItem(CFG);localStorage.removeItem(QUE);q={ops:{},notes:[]};show();status('المزامنة متوقفة.')};
addEventListener('online',()=>{listen();sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(()=>{if(!document.hidden)sync()},60000);
show();if(cfg){listen();sync()}
})();
