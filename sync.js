/* مزامنة Firebase + إشعارات */
(()=>{
const CFG='msr_sync_cfg',QUE='msr_sync_queue',SEEN='msr_seen';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let cfg=read(CFG,null),q=read(QUE,{ops:{},notes:[]}),es=null,chain=Promise.resolve();
q.notes=q.notes.filter(n=>n.id); /* رسائل النسخة القديمة */
const record=x=>{const{receipt,...o}=x;if(receipt!==undefined)o.hasReceipt=!!receipt||!!x.hasReceipt;return o};
const sig=x=>JSON.stringify(record(x));
const snap=()=>({budget:S.budget,...Object.fromEntries(LISTS.map(l=>[l,new Map(S[l].map(x=>[x.id,sig(x)]))]))});
let shadow=snap();
const url=(p,query='')=>`${cfg.db}/families/${cfg.code}${p}.json${query}`;
async function api(p,opt,query){const r=await fetch(url(p,query),{cache:'no-store',...opt});if(!r.ok)throw new Error(r.status);return r.json()}

const NOTE={
 expenses:(a,x)=>`${a} مصروف «${x.desc}» بمبلغ ${money(x.amount)}${x.off?' (موقوف)':''}`,
 incomes:(a,x)=>`${a} فلوس (${x.source}) ${money(x.amount)}`,
 visapays:(a,x)=>`${a} سداد فيزا ${money(x.amount)}`,
 lends:(a,x)=>`${a} تحصيل «${x.service}» من ${x.who} ${money(x.amount)}${x.got?' (اتحصلت)':''}`,
 plans:(a,x)=>`${a} مشتريات بالدفعات «${x.item}» من ${x.shop} ${money(x.amount)}`,
 planpays:(a,x)=>`${a} دفعة ${money(x.amount)} لـ «${S.plans.find(p=>p.id===+x.planId)?.shop||''}»`,
 later:(a,x)=>`${a} مصروف مؤجل «${x.desc}» بمبلغ ${money(x.amount)}`,
 credit:(a,x)=>x.name?`${a} حد ائتماني «${x.name}» ${money(x.amount)} × ${x.count}`:null,
 insts:(a,x)=>`${a} قسط «${x.name}»`,
 recur:(a,x)=>`${a} مصروف شهري «${x.name}»`,
 goals:(a,x)=>`${a} هدف تحويش «${x.name}»`,
 paydays:(a,x)=>a==='أضاف'?`سجل قبض ${money(x.amount)}`:null,
 shop:(a,x)=>`${a} في المشتريات «${x.name}»`,
 savings:(a,x)=>`${a} تحويش «${x.name}» ${money(x.amount)}`,
 notes:(a,x)=>`${a} ملاحظة «${x.title}»`,
 chat:(a,x)=>a==='أضاف'?(x.audio?'بعت رسالة صوتية 🎤':'بعت رسالة: '+x.text):null
};
function collect(notify){
  const now=snap(),note=m=>{if(notify&&m)q.notes.push({id:uid(),msg:`${cfg.name}: ${m}`})};
  if(now.budget!==shadow.budget){q.ops.budget=S.budget;note('عدّل رصيد البيت إلى '+money(S.budget))}
  for(const l of LISTS){
    for(const x of S[l]){const old=shadow[l].get(x.id);if(old===now[l].get(x.id))continue;
      q.ops[l+'/'+x.id]=record(x);if(x.receipt)q.ops['receipts/'+x.id]=x.receipt;else if((l==='expenses'||l==='later')&&old&&!x.hasReceipt&&JSON.parse(old).hasReceipt)q.ops['receipts/'+x.id]=null;
      if(x.audio&&!old)q.ops['audio/'+x.id]='local';
      const onlyFav=old&&JSON.stringify({...JSON.parse(old),fav:0})===JSON.stringify({...record(x),fav:0});
      if(NOTE[l]&&!onlyFav)note(NOTE[l](old?'عدّل':'أضاف',x))}
    for(const[id,j]of shadow[l])if(!now[l].has(id)){q.ops[l+'/'+id]=null;if(l==='expenses'||l==='later')q.ops['receipts/'+id]=null;if(l==='chat')q.ops['audio/'+id]=null;if(NOTE[l])note(NOTE[l]('حذف',JSON.parse(j)))}
  }
  shadow=now;write(QUE,q);
}
async function push(){
  const sent={...q.ops};
  if(Object.keys(sent).length){
    const body={...sent};
    for(const k in body)if(body[k]==='local')body[k]=await getAudio(+k.split('/')[1]);
    body.rev={'.sv':'timestamp'};
    await api('',{method:'PATCH',body:JSON.stringify(body)});
    for(const k in sent)if(q.ops[k]===sent[k])delete q.ops[k];
    write(QUE,q);
  }
  while(q.notes.length){
    const n=q.notes[0];
    await api('/events/'+n.id,{method:'PUT',body:JSON.stringify({msg:n.msg,dev:DEV})});
    q.notes.shift();write(QUE,q);
    if(cfg.ntfy)ntfy(n.msg); /* اختياري، وفشله ما يوقفش المزامنة */
  }
}
const ntfy=msg=>fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:'msr-'+cfg.code,title:'مصروفات البيت',message:msg})}).then(r=>r.ok,()=>false);

async function pull(){
  const[b,...data]=await Promise.all([api('/budget'),...LISTS.map(l=>api('/'+l))]);
  const remote={};LISTS.forEach((l,i)=>remote[l]=new Map(Object.values(data[i]||{}).filter(Boolean).map(o=>[+o.id,o])));
  const have=new Map([...S.expenses,...S.later].map(x=>[x.id,x])),img=new Map();
  for(const[id,o]of[...remote.expenses,...remote.later])if(o.hasReceipt&&!(have.get(id)?.receipt&&have.get(id).receiptV===o.receiptV)){const v=await api('/receipts/'+id);if(okImg(v))img.set(id,v)}
  collect(true); /* أي تغيير حصل أثناء التحميل */
  let budget=b===null?S.budget:+b||0;
  for(const[k,v]of Object.entries(q.ops)){const[t,id]=k.split('/');
    if(t==='budget')budget=+v||0;else if(remote[t])v?remote[t].set(+id,v):remote[t].delete(+id)}
  const local=new Map([...S.expenses,...S.later].map(x=>[x.id,x])),next={budget};
  const pic=o=>{const l=local.get(+o.id);return img.get(+o.id)||(l&&l.receiptV===o.receiptV?l.receipt:null)};
  for(const l of LISTS)next[l]=[...remote[l].values()].sort((a,b)=>a.id-b.id);
  const withPic=({hasReceipt,...o})=>{const receipt=hasReceipt?pic(o):null;return{...o,receipt,...(hasReceipt&&!receipt?{hasReceipt:true}:{})}};
  next.expenses=next.expenses.map(withPic).reverse();next.later=next.later.map(withPic);
  S=normalize(next);shadow=snap();persist();render();
}
function toast(t){const el=$('toast');el.textContent=t;el.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>el.style.display='none',6000)}
async function show_(msg){toast('🔔 '+msg);
  if(window.Notification&&Notification.permission==='granted')try{(await navigator.serviceWorker.ready).showNotification('مصروفات البيت',{body:msg,icon:'icon-192.png',tag:msg})}catch(e){}}
async function events(){
  const ev=await api('/events',{},'?orderBy=%22%24key%22&limitToLast=15')||{};
  const seen=read(SEEN,null),ids=Object.keys(ev).sort();
  if(seen)for(const id of ids)if(!seen.includes(id)&&ev[id].dev!==DEV&&!/ مصروف متكرر /.test(ev[id].msg))await show_(String(ev[id].msg));
  addEvents(ev);feed();
  write(SEEN,[...(seen||[]),...ids.filter(i=>!seen?.includes(i))].slice(-60));
}
window.fetchFeed=async()=>cfg?await api('/events')||{}:{};
const status=t=>$('syncStatus').textContent=t;
function sync(){
  if(!cfg)return chain;
  return chain=chain.then(async()=>{if(!cfg)return;await push();await pull();await push();await events();status('✅ متزامن — '+new Date().toLocaleTimeString('ar-EG'))})
    .catch(e=>status(/40[13]/.test(e.message)?'⚠️ قاعدة البيانات رافضة الدخول. راجع الـ Rules.':'⏳ مش قادر أوصل لقاعدة البيانات، هيتبعت لما النت يرجع.'));
}
function listen(){es?.close();es=null;if(!cfg)return;es=new EventSource(url('/rev'));es.addEventListener('put',()=>sync())}
onSave=()=>{if(cfg){collect(true);sync()}};
fetchAudio=async id=>cfg?api('/audio/'+id):null;

const card=document.createElement('div');card.className='card';
card.innerHTML=`<h2>🔄 المزامنة بين الموبايلات</h2>
<label>رابط قاعدة البيانات (Firebase)</label><input id="syncDb" dir="ltr">
<label>كود العيلة (نفس الكود على الموبايلين)</label><input id="syncCode" dir="ltr">
<div class="row" style="margin-top:8px"><button class="s" id="syncGen">إنشاء كود جديد</button><button class="s" id="syncCopy">نسخ الكود</button></div>
<label>اسمك</label><input id="syncName">
<div class="row" style="margin-top:12px"><button id="syncOn">تشغيل المزامنة</button><button class="s" id="syncOff">إيقاف</button></div>
<p class="hint" id="syncStatus">المزامنة متوقفة.</p>
<h2>🔔 الإشعارات</h2><button id="notifOn" class="wide" style="margin:0">تفعيل إشعارات التطبيق</button>
<p class="hint">بتوصل والتطبيق مفتوح أو في الخلفية. لو قفلته خالص ممكن ما توصلش.</p>
<label><input type="checkbox" id="useNtfy" style="width:auto"> ابعت كمان على تطبيق ntfy (اختياري)</label>
<button class="s wide" id="syncPing">تجربة ntfy</button><p class="hint" id="syncTopic"></p>`;
$('syncHome').appendChild(card);
function show(){
  $('syncDb').value=cfg?.db||'';$('syncCode').value=cfg?.code||'';$('syncName').value=cfg?.name||'';$('useNtfy').checked=!!cfg?.ntfy;
  $('syncTopic').textContent=cfg?'قناة ntfy: msr-'+cfg.code:'';
}
$('syncGen').onclick=()=>{if($('syncCode').value&&!confirm('الكود الجديد هيفصلك عن التليفون التاني لحد ما تكتبه عنده. متأكد؟'))return;const a='abcdefghjkmnpqrstuvwxyz23456789';$('syncCode').value=[...crypto.getRandomValues(new Uint8Array(24))].map(n=>a[n%a.length]).join('')};
$('syncCopy').onclick=()=>navigator.clipboard?.writeText($('syncCode').value).then(()=>alert('تم النسخ'),()=>alert('انسخ الكود يدويًا'));
$('syncOn').onclick=()=>{
  const db=$('syncDb').value.trim().replace(/\/+$/,''),code=$('syncCode').value.trim(),name=$('syncName').value.trim()||'حد في البيت';
  if(!/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(db)){alert('رابط قاعدة البيانات غير صحيح');return}
  if(!/^[a-z0-9]{20,50}$/.test(code)){alert('الكود لازم 20 حرف أو رقم على الأقل');return}
  const fresh=!cfg||cfg.code!==code||cfg.db!==db;cfg={db,code,name,ntfy:$('useNtfy').checked};write(CFG,cfg);
  if(fresh){q={ops:{},notes:[]};localStorage.removeItem(SEEN);shadow={budget:0,...Object.fromEntries(LISTS.map(l=>[l,new Map()]))};collect(false)}
  show();status('جاري المزامنة...');listen();sync();
};
$('syncOff').onclick=()=>{cfg=null;es?.close();localStorage.removeItem(CFG);localStorage.removeItem(QUE);q={ops:{},notes:[]};show();status('المزامنة متوقفة.')};
$('useNtfy').onchange=e=>{if(cfg){cfg.ntfy=e.target.checked;write(CFG,cfg)}};
$('notifOn').onclick=async()=>{if(!window.Notification)return alert('المتصفح مش بيدعم الإشعارات');if(await Notification.requestPermission()==='granted')show_('الإشعارات اتفعلت ✅');else alert('الإشعارات مقفولة. افتحها من إعدادات التليفون للتطبيق أو Chrome.')};
$('syncPing').onclick=async()=>{if(!cfg)return alert('شغّل المزامنة الأول');$('syncTopic').textContent='جاري الإرسال...';$('syncTopic').textContent=(await ntfy('تجربة من '+cfg.name)?'✅ اتبعت على القناة: msr-':'⚠️ التليفون مش قادر يوصل لـ ntfy. استخدم إشعارات التطبيق. القناة: msr-')+cfg.code};
addEventListener('online',()=>{listen();sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){listen();sync()}});
setInterval(sync,30000);
chain=ready.then(()=>{shadow=snap()});
show();if(cfg){listen();sync()}
})();
