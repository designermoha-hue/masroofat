const $=id=>document.getElementById(id),KEY='masroofat_house_web_v1';
const LISTS=['expenses','places','incomes','cats','presets','notes','insts','visapays','chat','recur','shop','savings','goals','favs','skips','paydays','seen','bank','debts','lends','plans','planpays','later','credit'];
let S={budget:0};for(const k of LISTS)S[k]=[];
const money=n=>Number(n||0).toLocaleString('ar-EG',{maximumFractionDigits:2})+' ج.م';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'),ymd=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const sum=a=>a.reduce((s,x)=>s+(+x.amount||0),0),find=(l,id)=>S[l].find(x=>x.id===+id);
const okImg=v=>typeof v==='string'&&/^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+\/=]+$/.test(v);
let lastId=0;const uid=()=>lastId=Math.max(Date.now(),lastId+1);
function normalize(v){const o={budget:+v?.budget||0};for(const k of LISTS)o[k]=(Array.isArray(v?.[k])?v[k]:[]).filter(Boolean).map(x=>({...x,id:+x.id}));
  for(const k of['expenses','incomes','visapays','savings','recur','favs','paydays','debts','lends','plans','planpays','later','credit'])o[k].forEach(x=>{x.amount=+x.amount||0;x.date=/^\d{4}-\d\d-\d\d$/.test(x.date)?x.date:''});
  o.expenses.forEach(x=>{if(!okImg(x.receipt))x.receipt=null});return o}
try{S=normalize(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
/* تراجع: بنحفظ العناصر اللي اتغيرت في كل خطوة بس، عشان ما نلغيش تغييرات التليفون التاني */
let base=JSON.stringify(S);const undos=[];
function changes(){const old=JSON.parse(base),out=[];if(old.budget!==S.budget)out.push({budget:old.budget});
  for(const l of LISTS){const a=new Map(old[l].map(x=>[x.id,x])),b=new Map(S[l].map(x=>[x.id,x]));
    for(const id of new Set([...a.keys(),...b.keys()]))if(JSON.stringify(a.get(id))!==JSON.stringify(b.get(id)))out.push({l,id,was:a.get(id)})}
  return out}
const undoState=()=>{const b=$('undo');if(b)b.disabled=!undos.length};
function undo(){const step=undos.pop();if(!step)return;
  for(const c of step){if(!c.l){S.budget=c.budget;continue}const i=S[c.l].findIndex(x=>x.id===c.id);
    if(!c.was){if(i>=0)S[c.l].splice(i,1)}else if(i>=0)S[c.l][i]=c.was;else S[c.l].push(c.was)}
  $('budget').blur();persist();onSave();render();undoState()}
const stored=new Map(); /* الصور اللي اتأكد إنها اتحفظت في IndexedDB */
function writeLocal(){const light={...S,expenses:S.expenses.map(x=>x.receipt&&stored.get(x.id)===x.receipt?{...x,receipt:null,hasReceipt:true}:x)};
  try{localStorage.setItem(KEY,JSON.stringify(light));return true}catch(e){return false}}
function keepReceipts(){const todo=S.expenses.filter(x=>x.receipt&&stored.get(x.id)!==x.receipt);
  return Promise.all(todo.map(x=>{const img=x.receipt;return putAudio('r'+x.id,img).then(()=>stored.set(x.id,img))})).then(()=>todo.length)}
function persist(){base=JSON.stringify(S);const ok=writeLocal();
  keepReceipts().then(n=>{if(n)writeLocal()},()=>{if(!ok)alert('التخزين ممتلئ. صدّر نسخة احتياطية.')})}
let onSave=()=>{};
/* مين سجل المصروف: بيتكتب على المصروفات الجديدة بس */
function stamp_by(){let n='';try{n=JSON.parse(localStorage.getItem('msr_sync_cfg'))?.name||''}catch(e){}
  if(!n)return;const had=new Set(JSON.parse(base).expenses.map(x=>x.id));for(const x of S.expenses)if(!x.by&&!had.has(x.id)&&x.id>Date.now()-6e4){x.by=n;x.dev=DEV}}
function save(){stamp_by();const c=changes();if(c.length){undos.push(c);if(undos.length>20)undos.shift();undoState()}persist();onSave();render()}

/* تصنيفات: الأساسية + تعديلاتك */
const BASE=['سوبر ماركت','طعام ومشروبات','فواتير','مواصلات','مدارس وأطفال','صحة وأدوية','ملابس','ترفيه','منزل','أقساط','أخرى'];
function cats(){const m=new Map(BASE.map((n,i)=>[i+1,n]));for(const c of S.cats)c.removed?m.delete(c.id):m.set(c.id,String(c.name));return[...m]}
function setCat(id,data){S.cats=S.cats.filter(c=>c.id!==id);S.cats.push({id,...data})}
const hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const pname=id=>find('places',id)?.name||'';
const placeCat=id=>find('places',id)?.category||'';
function applyPlaceCat(p){if(!p.category)return;for(const l of['expenses','favs'])S[l].forEach(x=>{if(+x.placeId===p.id)x.category=p.category})}
function linkPlace(place,cat){if(place&&cat)place.addEventListener('change',()=>{const c=placeCat(place.value);if(c)cat.value=c})}

/* نافذة تعديل عامة */
function form(title,fields,done){const d=$('dlg');
  d.innerHTML=`<form method="dialog"><h2>${esc(title)}</h2>${fields.map(f=>`<label>${f.label}</label>`+(f.type==='image'?`<div data-img-field="${f.k}"></div>`:f.type==='select'?`<select name="${f.k}" ${f.req?'required':''}>${f.options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(f.v??'')?'selected':''}>${esc(t)}</option>`).join('')}</select>`:f.type==='textarea'?`<textarea name="${f.k}" rows="4">${esc(f.v)}</textarea>`:`<input name="${f.k}" type="${f.type||'text'}" step="any" value="${esc(f.v)}">`)).join('')}<div class="row" style="margin-top:14px"><button value="ok">حفظ</button><button value="no" class="s" formnovalidate>إلغاء</button></div></form>`;
  const pics=fields.filter(f=>f.type==='image').map(f=>[f.k,picker(d.querySelector(`[data-img-field="${f.k}"]`),f.v)]);
  linkPlace(d.querySelector('[name=placeId]'),d.querySelector('[name=category]'));
  d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok'){const v=Object.fromEntries(new FormData(d.querySelector('form')));for(const[k,get]of pics)v[k]=get();if(done(v)!==false)save()}};d.showModal()}
const catOpts=cur=>{const l=cats().map(([,n])=>[n,n]);if(cur&&!l.some(x=>x[0]===cur))l.push([cur,cur]);return l};
const placeOpts=()=>[['','بدون مكان'],...S.places.map(p=>[p.id,p.name])];
const payOpts=[['cash','💵 كاش'],['visa','💳 فيزا']];
const bad=()=>{alert('اكتب البيانات صح');return false};

const EDIT={
 expenses:x=>form('تعديل مصروف',[...(x.recId||x.instId?[{k:'cut',label:'يتخصم من الرصيد؟',type:'select',options:cutOpts,v:x.noCut?0:1}]:[]),{k:'desc',label:'البيان',v:x.desc},{k:'amount',label:'المبلغ',type:'number',v:x.amount},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:x.pay||'cash'},{k:'category',label:'التصنيف',type:'select',options:catOpts(x.category),v:x.category},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:x.placeId||''},{k:'date',label:'التاريخ',type:'date',v:x.date},{k:'time',label:'الوقت (سيبه فاضي لو مش عايزه)',type:'time',v:x.time},{k:'notes',label:'ملاحظات',type:'textarea',v:x.notes},{k:'receipt',label:'صورة الإيصال',type:'image',v:x.receipt}],v=>{if(!v.desc.trim()||!(+v.amount>0))return bad();const e=find('expenses',x.id),img=v.receipt;delete v.receipt;if(v.cut!==undefined){e.noCut=+v.cut?0:1;delete v.cut}Object.assign(e,v,{amount:+v.amount,placeId:v.placeId?+v.placeId:null});if(img!==x.receipt){e.receipt=img;e.receiptV=uid();delete e.hasReceipt}}),
 incomes:x=>form('تعديل مبلغ مضاف',[{k:'source',label:'إيه هي الفلوس؟',v:x.source},{k:'amount',label:'المبلغ',type:'number',v:x.amount},{k:'date',label:'التاريخ',type:'date',v:x.date},{k:'notes',label:'تفاصيل',v:x.notes}],v=>{if(!(+v.amount>0))return bad();Object.assign(find('incomes',x.id),v,{amount:+v.amount})}),
 visapays:x=>form('تعديل سداد',[{k:'amount',label:'المبلغ',type:'number',v:x.amount},{k:'date',label:'التاريخ',type:'date',v:x.date}],v=>{if(!(+v.amount>0))return bad();Object.assign(find('visapays',x.id),v,{amount:+v.amount})}),
 places:x=>form('تعديل مكان',[{k:'name',label:'الاسم',v:x.name},{k:'emoji',label:'الرمز (أي إيموجي)',v:x.emoji},{k:'category',label:'التصنيف (بيتعدل في المصروفات القديمة كمان)',type:'select',options:[['','من غير تصنيف ثابت'],...catOpts(x.category)],v:x.category||''}],v=>{if(!v.name.trim())return bad();const p=find('places',x.id);Object.assign(p,v);applyPlaceCat(p)}),
 favs:x=>form('تعديل',[{k:'desc',label:'البيان',v:x.desc},{k:'amount',label:'المبلغ',type:'number',v:x.amount},{k:'category',label:'التصنيف',type:'select',options:catOpts(x.category),v:x.category},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:x.placeId||''}],v=>{if(!v.desc.trim()||!(+v.amount>0))return bad();Object.assign(find('favs',x.id),v,{amount:+v.amount,placeId:+v.placeId||null})}),
 notes:x=>noteForm(x),insts:x=>instForm(x),recur:x=>recurForm(x),savings:x=>saveForm(x),lends:x=>lendForm(x),plans:x=>planForm(x),later:x=>laterForm(x),credit:x=>creditForm(x),planpays:x=>planPay(+x.planId,x),
 shop:x=>form('تعديل',[{k:'name',label:'الصنف',v:x.name},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:x.placeId||''}],v=>{if(!v.name.trim())return bad();Object.assign(find('shop',x.id),{name:v.name.trim(),placeId:+v.placeId||null})}),
 chat:x=>form(x.audio?'اكتب اللي في التسجيل':'تعديل رسالة',[{k:'text',label:'النص',type:'textarea',v:x.text}],v=>{find('chat',x.id).text=v.text.trim()}),
 cats:(x,id)=>{const old=cats().find(c=>c[0]===id)[1];form('تعديل تصنيف',[{k:'name',label:'الاسم',v:old}],v=>{const n=v.name.trim();if(!n)return bad();setCat(id,{name:n});for(const l of['expenses','favs','recur','places'])S[l].forEach(e=>{if(e.category===old)e.category=n})})}
};
function noteForm(x){form(x?'تعديل ملاحظة':'ملاحظة جديدة',[{k:'title',label:'العنوان',v:x?.title},{k:'body',label:'الملاحظة',type:'textarea',v:x?.body}],v=>{if(!v.title.trim()&&!v.body.trim())return false;x?Object.assign(find('notes',x.id),v):S.notes.unshift({id:uid(),date:ymd(),...v})});noteMic()}
/* إملاء الملاحظة: اللي تقوله بيتكتب ورا الموجود، ويفضل يسمع لحد ما تدوس وقف أو تسكت */
function noteMic(){const R=window.SpeechRecognition||window.webkitSpeechRecognition,d=$('dlg'),box=d.querySelector('[name=body]');
  const b=document.createElement('button');b.type='button';b.className='s wide';b.style.marginTop='8px';b.textContent='🎤 إملاء صوتي';box.after(b);
  let r=null,on=false;const stop=()=>{on=false;b.textContent='🎤 إملاء صوتي';if(r){const x=r;r=null;x.onresult=x.onend=x.onerror=null;try{x.abort()}catch(e){}}};
  const listen=()=>{let got=false;r=new R();r.lang='ar-EG';
    r.onresult=e=>{got=true;box.value=(box.value+(box.value&&!/\s$/.test(box.value)?' ':'')+e.results[0][0].transcript).trimStart()};
    r.onerror=e=>{if(e.error==='not-allowed'){stop();alert('اسمح للتطبيق باستخدام المايك')}};
    r.onend=()=>{if(on&&got)listen();else stop()};
    try{r.start()}catch(e){stop()}};
  b.onclick=()=>{if(!R)return alert('المتصفح مش بيدعم الإملاء');if(on){/* وقف: سيب آخر جملة توصل */on=false;b.textContent='🎤 إملاء صوتي';try{r.stop()}catch(e){stop()}}else{stopAutoSend();on=true;b.textContent='⏹️ وقف (بسمعك...)';box.blur();listen()}};
  d.addEventListener('close',stop,{once:true})}

/* المصاريف الشهرية */
const paidThisMonth=r=>live().find(e=>+e.recId===r.id&&e.date.startsWith(ymd().slice(0,7)));
/* أول شهر يتدفع فيه المصروف الشهري. القديم اللي من غير اختيار: من تاريخ إضافته */
const monthKey=(add=0)=>{const n=new Date();return ymd(new Date(n.getFullYear(),n.getMonth()+add,1)).slice(0,7)};
const recDate=(r,m)=>{const[y,mo]=m.split('-').map(Number);return ymd(new Date(y,mo-1,Math.min(+r.day||1,new Date(y,mo,0).getDate())))};
const recFrom=r=>{if(r.from)return r.from;const c=new Date(r.id);return ymd(new Date(c.getFullYear(),c.getMonth()+(c.getDate()>+r.day?1:0),1)).slice(0,7)};
const waiting=r=>recFrom(r)>monthKey();
function askStart(x){const d=$('dlg'),day=d.querySelector('[name=day]'),sel=d.querySelector('[name=from]');let touched=!!x;
  const paint=()=>{const n=Math.min(31,Math.max(1,Math.round(+day.value)||1));[...sel.options].forEach((o,i)=>o.textContent=(i?'الشهر الجاي':'الشهر ده')+' · '+recDate({day:n},o.value));if(!touched)sel.value=monthKey(new Date().getDate()>n?1:0)};
  day.addEventListener('input',paint);sel.addEventListener('change',()=>touched=true);paint()}
function recurForm(x){form(x?'تعديل مصروف شهري':'مصروف شهري ثابت',[{k:'name',label:'الاسم',v:x?.name},{k:'amount',label:'المبلغ',type:'number',v:x?.amount},{k:'day',label:'بيتدفع يوم كام في الشهر',type:'number',v:x?.day||1},{k:'from',label:'هتبدأ الدفع امتى؟',type:'select',options:[[monthKey(),'الشهر ده'],[monthKey(1),'الشهر الجاي']],v:x&&waiting(x)?monthKey(1):monthKey()},{k:'category',label:'التصنيف',type:'select',options:catOpts(x?.category),v:x?.category||'فواتير'},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:x?.pay||'cash'}],v=>{if(!v.name.trim()||!(+v.amount>0))return bad();const o={...v,name:v.name.trim(),amount:+v.amount,day:Math.min(31,Math.max(1,Math.round(+v.day)||1))};x?Object.assign(find('recur',x.id),o):S.recur.push({id:uid(),...o})});askStart(x)}
function payRecur(id){const r=find('recur',id);form('دفع '+r.name,[{k:'amount',label:'المبلغ',type:'number',v:r.amount},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'cut',label:'يتخصم من الرصيد؟ (ولو كاش من المحفظة كمان)',type:'select',options:cutOpts,v:1}],v=>{if(!(+v.amount>0))return bad();S.expenses.unshift({id:uid(),...(+v.cut?{}:{noCut:1}),desc:r.name,amount:+v.amount,pay:r.pay,category:r.category,placeId:null,date:v.date||ymd(),notes:'',receipt:null,recId:r.id})})}
/* المشتريات */
function buyShop(id){const i=find('shop',id);form('سجّل '+i.name+' كمصروف',[{k:'amount',label:'المبلغ',type:'number',v:i.price||''},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:'cash'},{k:'category',label:'التصنيف',type:'select',options:catOpts(),v:placeCat(i.placeId)||'سوبر ماركت'},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:i.placeId||''}],v=>{if(!(+v.amount>0))return bad();S.expenses.unshift({id:uid(),desc:i.name,amount:+v.amount,pay:v.pay,category:v.category,placeId:+v.placeId||null,date:ymd(),notes:'',receipt:null});S.shop=S.shop.filter(x=>x.id!==i.id)})}
/* التحويش */
const goalNames=()=>[...new Set([...S.goals.map(g=>g.name),...S.savings.map(x=>x.name)])];
const cutOpts=[[0,'لأ'],[1,'أيوه']];
const addEntry=(name,amount,date,cut)=>S.savings.push({id:uid(),name,amount,date:date||ymd(),cut:+cut});
function saveForm(x){form('تعديل تحويش',[{k:'amount',label:'المبلغ (السحب بالسالب)',type:'number',v:x.amount},{k:'name',label:'الهدف',type:'select',options:goalNames().map(n=>[n,n]),v:x.name},{k:'date',label:'التاريخ',type:'date',v:x.date},{k:'cut',label:'يتخصم من رصيد البيت؟',type:'select',options:cutOpts,v:+x.cut||0}],v=>{if(!+v.amount)return bad();Object.assign(find('savings',x.id),v,{amount:+v.amount,cut:+v.cut})})}
function moveSave(name,sign){form((sign>0?'حوّش في ':'اسحب من ')+name,[{k:'amount',label:'المبلغ',type:'number'},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'cut',label:sign>0?'يتخصم من رصيد البيت؟':'يتضاف لرصيد البيت؟',type:'select',options:cutOpts,v:1}],v=>{if(!(+v.amount>0))return bad();addEntry(name,sign*v.amount,v.date,v.cut)})}
function goalForm(old){const g=S.goals.find(x=>x.name===old);form(old?'تعديل الهدف':'هدف جديد',[{k:'name',label:'بتحوش لإيه؟',v:old},{k:'target',label:'محتاج كام؟ (اختياري)',type:'number',v:g?.target||''}],v=>{const n=v.name.trim();if(!n||(n!==old&&goalNames().includes(n)))return bad();
  if(old)for(const l of['savings','debts'])S[l].forEach(x=>{if(x.name===old)x.name=n});const o={name:n,target:+v.target||0};g?Object.assign(g,o):S.goals.push({id:uid(),...o})})}
function splitForm(){const names=goalNames();if(!names.length)return alert('ضيف هدف الأول');form('قسّم مبلغ على الأهداف',[...names.map((n,i)=>({k:'g'+i,label:'نصيب '+esc(n),type:'number'})),{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'cut',label:'يتخصم من رصيد البيت؟',type:'select',options:cutOpts,v:1}],v=>{const parts=names.map((n,i)=>[n,+v['g'+i]||0]).filter(p=>p[1]>0);if(!parts.length)return bad();parts.forEach(([n,a])=>addEntry(n,a,v.date,v.cut))})}
function goals(){const open=new Set([...document.querySelectorAll('#goalList details[open]')].map(d=>d.dataset.g));
  $('saveTotal').textContent=money(sum(S.savings));
  $('goalList').innerHTML=goalNames().map(n=>{const a=S.savings.filter(x=>x.name===n).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),t=+S.goals.find(g=>g.name===n)?.target||0,have=sum(a),k=esc(n);
    return`<div class="card"><div class="item"><div class="main"><h2 style="margin:0">🎯 ${k}</h2></div><button class="s mini" data-gedit="${k}">✏️</button><button class="d mini" data-gdel="${k}">🗑️</button></div><div class="big">${money(have)}</div>${t?`<div class="bar"><i style="width:${Math.max(0,Math.min(100,have/t*100))}%"></i></div><small>الهدف ${money(t)} · ${have>=t?'✅ وصلت':'فاضل '+money(t-have)}</small>`:''}<div class="row" style="margin-top:8px"><button data-gadd="${k}">➕ حوّش</button><button class="s" data-gtake="${k}">➖ اسحب</button></div><details data-g="${k}" ${open.has(n)?'open':''}><summary>السجل (${a.length})</summary>${a.map(x=>item(`<small>${x.date}${+x.cut?' · من/إلى الرصيد':' · من غير تأثير على الرصيد'}</small><small>المتبقي بعدها: ${money(goalAfter(x))}</small>`,`<span class="amt">${money(x.amount)}</span>`,'savings',x.id)).join('')}</details></div>`}).join('')||empty('ضيف أول هدف: مصيف، تلاجة، طوارئ...')}
document.addEventListener('click',e=>{const t=e.target.closest('[data-gadd],[data-gtake],[data-gedit],[data-gdel]');if(!t)return;const d=t.dataset;
  if(d.gadd)moveSave(d.gadd,1);else if(d.gtake)moveSave(d.gtake,-1);else if(d.gedit)goalForm(d.gedit);
  else if(confirm('حذف هدف «'+d.gdel+'» وكل المبالغ المسجلة فيه؟')){S.goals=S.goals.filter(g=>g.name!==d.gdel);S.savings=S.savings.filter(x=>x.name!==d.gdel);S.debts=S.debts.filter(x=>x.name!==d.gdel);save()}});
function toggleStar(id){const x=find('expenses',id);x.fav=x.fav?0:1;save()}
function useFav(id){const f=find('expenses',id);form('سجّل '+f.desc+' تاني',[{k:'amount',label:'المبلغ',type:'number',v:f.amount},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:f.pay||'cash'},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'time',label:'الوقت (اختياري)',type:'time'}],v=>{if(!(+v.amount>0))return bad();S.expenses.unshift({id:uid(),time:v.time,desc:f.desc,amount:+v.amount,pay:v.pay,category:f.category,placeId:f.placeId,date:v.date||ymd(),notes:'',receipt:null})})}
function favorites(){const words_=plain($('favQuery').value).split(/\s+/).filter(Boolean);
  const a=S.expenses.filter(x=>x.fav&&words_.every(w=>plain([x.desc,pname(x.placeId),x.category,x.notes,x.amount,x.date].join(' ')).includes(w))).sort(byDate);
  $('favList').innerHTML=a.map(x=>row(x)+`<button class="s mini" data-fav="${x.id}" style="margin:6px 0">➕ سجّله تاني</button>`).join('')||empty('لسه مفيش')}
/* البحث السريع: المتكررة أولاً وبعدها أي مصروف اتسجل قبل كده */
const plain=s=>String(s??'').toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
function choices(byPrice){const seen=new Set(),out=[];
  for(const[list,star]of[[S.expenses.filter(x=>x.fav),'★ '],[S.recur.map(r=>({...r,desc:r.name})),'📅 '],[[...S.expenses].sort((a,b)=>b.id-a.id),'']])for(const x of list){
    const key=plain(x.desc)+'|'+(x.placeId||'')+(byPrice?'|'+x.amount:'');if(!seen.has(key)){seen.add(key);out.push({...x,star})}}
  return out}
let found=[];
function quickSearch(){const words=plain($('quick').value).split(/\s+/).filter(Boolean);
  /* الرقم في البحث يعني السعر: لازم يساويه بالظبط (50 مش 150 ولا رقم جوه الملاحظات) */
  const isNum=w=>/^\d+(\.\d+)?$/.test(w),byPrice=words.some(isNum);
  found=words.length?choices(byPrice).filter(x=>{const h=plain([x.desc,pname(x.placeId),x.category,byPrice?'':x.notes].join(' '));return words.every(w=>isNum(w)?+x.amount===+w:h.includes(w))}).slice(0,byPrice?20:8):[];
  $('quickList').innerHTML=found.map((x,i)=>`<div class="item" data-pick="${i}" style="cursor:pointer"><div class="main">${x.star}<b>${esc(x.desc)}</b><small>${esc(x.category)}${x.placeId?' · '+esc(pname(x.placeId)):''}</small></div><b>${money(x.amount)}</b></div>`).join('')||(words.length?'<div class="empty">مفيش نتيجة</div><button class="s wide" data-pick="new">➕ سجّله كمصروف جديد</button>':'')}
function pick(i){if(i==='new'){const t=$('quick').value.trim();clearQuick();go('add');$('desc').value=t;return}
  const x=found[+i];if(!x)return;form('تسجيل مصروف',[{k:'desc',label:'اسم المصروف',v:x.desc},{k:'amount',label:'السعر',type:'number',v:x.amount},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'time',label:'الوقت (اختياري)',type:'time'},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:x.pay||'cash'},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:x.placeId||''},{k:'category',label:'التصنيف',type:'select',options:catOpts(x.category),v:x.category}],v=>{if(!v.desc.trim()||!(+v.amount>0))return bad();S.expenses.unshift({id:uid(),desc:v.desc.trim(),amount:+v.amount,pay:v.pay,category:v.category,placeId:+v.placeId||null,date:v.date||ymd(),time:v.time,notes:'',receipt:null});clearQuick()})}
function clearQuick(){$('quick').value='';quickSearch()}
$('quick').addEventListener('input',quickSearch);
document.addEventListener('click',e=>{const t=e.target.closest('[data-pick]');if(t)pick(t.dataset.pick)});

/* التذكير: أقساط ومصاريف شهرية ميعادها خلال 3 أيام أو فات */
const skipped=key=>S.skips.some(s=>s.key===key);
const daysTo=d=>Math.round((new Date(d+'T00:00')-new Date(ymd()+'T00:00'))/864e5);
function dueList(ahead=3,all){const out=[];
  for(const i of S.insts){const rows=schedule(i).filter(r=>!r.done&&daysTo(r.date)<=ahead);for(const r of rows)out.push({key:'i'+i.id+'|'+r.n+r.part,name:i.name+' · '+rowName(r),amount:r.left,date:r.date,attr:`data-payinst="${i.id}"`,first:r===rows[0]})}
  const now=new Date();
  for(const r of S.recur){const due=m=>{const last=new Date(now.getFullYear(),now.getMonth()+m+1,0).getDate();return ymd(new Date(now.getFullYear(),now.getMonth()+m,Math.min(+r.day,last)))};
    let date=waiting(r)?recDate(r,recFrom(r)):paidThisMonth(r)?due(1):due(0);if(daysTo(date)<=ahead)out.push({key:'r'+r.id+'|'+date,name:r.name,amount:r.amount,date,attr:paidThisMonth(r)?'data-go="recur"':`data-payrec="${r.id}"`,first:true})}
  return out.filter(x=>all||!skipped(x.key)).sort((a,b)=>a.date.localeCompare(b.date))}
document.addEventListener('click',e=>{const t=e.target.closest('[data-skip]');if(t&&confirm('تتخطى التذكير ده من غير ما تدفع؟')){S.skips.push({id:uid(),key:t.dataset.skip});save()}});
const when=d=>{const n=daysTo(d);return n<0?'⚠️ متأخر '+(-n)+' يوم':n===0?'النهارده':n===1?'بكرة':'بعد '+n+' أيام'};
function reminders(){const a=dueList();
  $('reminders').innerHTML=a.length?`<div class="card" style="border-color:#ffc53d"><h2>🔔 تذكير (${a.length})</h2>${a.map(x=>`<div class="item"><div class="main"><b>${esc(x.name)}</b><small>${money(x.amount)} · ${x.date} · ${when(x.date)}</small></div>${x.first?`<button class="mini" ${x.attr}>ادفع</button>`:''}<button class="s mini" data-skip="${esc(x.key)}" aria-label="تخطي">✖</button></div>`).join('')}</div>`:''}
async function remindNotify(){const a=dueList();let last;try{last=localStorage.getItem('msr_reminded')}catch(e){}
  if(!a.length||last===ymd()||!window.Notification||Notification.permission!=='granted')return;
  try{const reg=await navigator.serviceWorker.ready;await reg.showNotification('🔔 عندك '+a.length+' تذكير',{body:a.slice(0,3).map(x=>x.name+' - '+when(x.date)).join('\n'),icon:'mr-192.png',tag:'reminder'});localStorage.setItem('msr_reminded',ymd())}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){reminders();remindNotify()}});

/* «اللي عليا» جنب مصروفات الشهر: الفايت والجاي خلال شهر والمسحوب من التحويش */
let oweOpen=false;
function oweItems(visa){const list=dueList(31,true).map(x=>({...x,group:daysTo(x.date)<0?0:1,note:x.date+' · '+when(x.date),btn:x.first?`<button type="button" class="mini" ${x.attr}>ادفع</button>`:''}));
  for(const x of S.debts.filter(x=>debtLeft(x)>0))list.push({group:2,name:'اتسحب من «'+x.name+'»',amount:debtLeft(x),note:x.date,btn:`<button type="button" class="mini" data-dpay="${x.id}">سداد</button>`,drop:x.id});
  const p=lastPay();for(const x of S.savings.filter(x=>x.amount<0&&since(x,p)&&!S.skips.some(k=>k.done&&k.key==='s'+x.id)))list.push({group:2,key:'s'+x.id,name:'اتسحب من «'+x.name+'»',amount:-x.amount,note:x.date,btn:`<button type="button" class="mini" data-owepay="${x.id}">سداد</button>`});
  for(const x of S.plans.filter(x=>planLeft(x)>0))list.push({group:3,key:'p'+x.id,name:[x.shop,x.item].filter(Boolean).join(' · ')||'مشتريات على دفعات',amount:planLeft(x),note:'من غير ميعاد',btn:'<button type="button" class="mini" data-go="plans">ادفع</button>'});
  if(visa>0.005)list.push({group:3,key:'v|'+ymd().slice(0,7),name:'💳 فيزا المشتريات',amount:Math.round(visa*100)/100,note:'متخصمة من الرصيد بالفعل',btn:'<button type="button" class="mini" data-owevisa>سداد</button>'});
  return list}
function oweBox(visa){const every=oweItems(visa),list=every.filter(x=>x.drop||!skipped(x.key)),hidden=every.length-list.length,late=list.filter(x=>x.group===0).length;
  $('stats').insertAdjacentHTML('beforeend',`<div class="stat" id="oweTile" role="button" tabindex="0" aria-expanded="${oweOpen}" style="cursor:pointer;border:1px solid #ffc53d"><small>${late?'⚠️':'🧾'} اللي عليا (${list.length}) ${oweOpen?'▲':'▼'}</small><b>${money(sum(list))}</b></div>`);
  const titles=['⚠️ الفايت','🗓️ الجاي خلال شهر','💲 مسحوب من التحويش','🛍️ غيره'];
  $('oweList').innerHTML=!oweOpen?'':`<div class="stat" style="margin-top:8px">${titles.map((t,g)=>{const a=list.filter(x=>x.group===g);return a.length?`<b style="display:block;font-size:14px;margin-top:8px">${t} · ${money(sum(a))}</b>`+a.map(x=>`<div class="item"><div class="main"><b>${esc(x.name)}</b><small>${money(x.amount)} · ${esc(x.note)}</small></div>${x.btn}<button type="button" class="s mini" ${x.drop?`data-ddrop="${x.drop}"`:`data-owex="${esc(x.key)}"`} aria-label="تجاهل">✖</button></div>`).join(''):''}).join('')||'<small>مفيش حاجة عليك 🎉</small>'}${hidden?`<button type="button" class="s wide" data-oweback style="margin-top:8px">↩️ رجّع اللي اتجاهلته (${hidden})</button>`:''}</div>`}
document.addEventListener('click',e=>{const t=e.target.closest('#oweTile,[data-owex],[data-oweback],[data-owepay],[data-owevisa]');if(!t)return;const d=t.dataset;
  if(t.id==='oweTile'){oweOpen=!oweOpen;render()}
  else if(d.owex){if(confirm('تتجاهل البند ده من اللي عليك؟')){S.skips.push({id:uid(),key:d.owex});save()}}
  else if('oweback'in d){const keys=new Set(oweItems(1).map(x=>x.key));S.skips=S.skips.filter(s=>!keys.has(s.key));save()}
  else if('owevisa'in d)$('visaPay').click();
  else{const x=find('savings',d.owepay),id=uid();S.debts.push({id,payId:0,name:x.name,amount:-x.amount,date:x.date,n:1});S.skips.push({id:uid(),key:'s'+x.id,done:1});save();payDebt(id)}});

/* القبض: كل فترة من قبض للي بعده */
/* المسحوب من التحويش: مع كل قبض بيتعمل تذكير بيه، يتسدد مرة واحدة أو يتجدول على كام قبضة */
const debtPaid=x=>sum(S.savings.filter(s=>+s.debtId===x.id));
const debtLeft=x=>Math.max(0,Math.round((x.amount-debtPaid(x))*100)/100);
function debtDue(x){const n=+x.n||1,base=+x.base||0,anchor=+x.anchor||+x.payId,steps=Math.max(0,Math.min(n,S.paydays.filter(p=>p.id>=anchor).length-(+x.wait||0)));
  return Math.max(0,Math.min(debtLeft(x),Math.round((base+(x.amount-base)/n*steps-debtPaid(x))*100)/100))}
const debtRow=x=>{const left=debtLeft(x),due=debtDue(x),n=+x.n||1;
  return`<div class="item" style="flex-wrap:wrap"><div class="main"><b>اتسحب من «${esc(x.name)}»: ${money(x.amount)}</b><small>فاضل ${money(left)}${n>1?' · على '+n+' قبضات':''}</small><small>${due>0?'المطلوب دلوقتي '+money(due):'القسط الجاي مع القبض الجاي'}</small></div><button class="mini" data-dpay="${x.id}">سداد</button><button class="s mini" data-dplan="${x.id}">📅 جدولة</button><button class="s mini" data-ddrop="${x.id}" aria-label="إلغاء">✖</button></div>`};
function debts(){const open=S.debts.filter(x=>debtLeft(x)>0),now=open.filter(x=>debtDue(x)>0),card=(a,t)=>a.length?`<div class="card" style="border-color:#ffc53d"><h2>${t}</h2>${a.map(debtRow).join('')}</div>`:'';
  $('debts').innerHTML=card(now,'💲 رجّع للتحويش ('+now.length+')');$('debtList').innerHTML=card(open,'🔁 مسحوب ولسه ما رجعش · '+money(open.reduce((s,x)=>s+debtLeft(x),0)))}
function payDebt(id){const x=find('debts',id);form('سداد لـ «'+x.name+'»',[{k:'amount',label:'المبلغ',type:'number',v:debtDue(x)||debtLeft(x)},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'pay',label:'طريقة الدفع',type:'select',options:METHODS.filter(m=>m[0]!=='visa'),v:'cash'},{k:'cut',label:'يتخصم من رصيد البيت؟ (ولو كاش من المحفظة كمان)',type:'select',options:cutOpts,v:1}],v=>{const a=+v.amount;if(!(a>0))return bad();if(a>debtLeft(x)){alert('الفاضل '+money(debtLeft(x))+' بس');return false}
  S.savings.push({id:uid(),name:x.name,amount:a,date:v.date||ymd(),cut:+v.cut,pay:v.pay,debtId:x.id})})}
function planDebt(id){const x=find('debts',id);form('جدولة '+money(debtLeft(x))+' لـ «'+x.name+'»',[{k:'n',label:'على كام قبضة؟',type:'select',options:[1,2,3,4,5,6,8,10,12].map(n=>[n,n===1?'مرة واحدة':n+' قبضات · '+money(Math.ceil(debtLeft(x)/n*100)/100)]),v:2},{k:'wait',label:'أول دفعة',type:'select',options:[[0,'دلوقتي'],[1,'مع القبض الجاي']],v:0}],v=>{const last=lastPay();Object.assign(find('debts',id),{n:+v.n,wait:+v.wait,base:debtPaid(x),anchor:last?last.id:x.payId})})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-dpay],[data-dplan],[data-ddrop]');if(!t)return;const d=t.dataset;
  if(d.dpay)payDebt(+d.dpay);else if(d.dplan)planDebt(+d.dplan);else if(confirm('تشيل التذكير ده ومش هترجّع المبلغ للتحويش؟')){S.debts=S.debts.filter(x=>x.id!==+d.ddrop);save()}});

/* رسم الفترة: الدخل والخارج، المصروف يوم بيوم، وحسب التصنيف */
function chartData(from,to,ex,income,save_){const days={};ex.forEach(x=>days[x.date]=(days[x.date]||0)+x.amount);const g={};ex.forEach(x=>g[x.category]=(g[x.category]||0)+x.amount);
  return{from,to,days,cats:Object.entries(g).sort((a,b)=>b[1]-a[1]),income,out:sum(ex),saved:sum(save_.filter(x=>x.amount>0)),taken:-sum(save_.filter(x=>x.amount<0))}}
function chartHtml(c){if(!c)return'';
  const bar=(label,v,max,color)=>`<div style="margin:7px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${esc(label)}</span><b>${money(v)}</b></div><div style="height:9px;background:var(--line);border-radius:9px;overflow:hidden"><div style="height:100%;width:${max?Math.min(100,v/max*100):0}%;background:${color};border-radius:9px"></div></div></div>`;
  const list=[];for(let t=new Date(c.from+'T12:00'),n=0;ymd(t)<=c.to&&n<62;t.setDate(t.getDate()+1),n++)list.push([ymd(t),(c.days||{})[ymd(t)]||0]);
  const top=Math.max(1,...list.map(x=>x[1])),flow=Math.max(c.income,c.out,c.saved,c.taken),cats=c.cats||[],most=cats[0]?.[1]||0,short=d=>d.slice(8)+'/'+d.slice(5,7);
  return`<div data-chart style="white-space:normal"><h3 style="margin:6px 0">💰 دخل وخرج</h3>${bar('الدخل',c.income,flow,'#42d39a')}${bar('المصروفات',c.out,flow,'#ff7480')}${c.saved?bar('تحويش',c.saved,flow,'#ffc53d'):''}${c.taken?bar('مسحوب من التحويش',c.taken,flow,'#a78bfa'):''}
  <h3 style="margin:14px 0 6px">📅 المصروف يوم بيوم</h3><small>أعلى يوم: ${money(Math.max(0,...list.map(x=>x[1])))}</small><div style="display:flex;align-items:flex-end;gap:2px;height:110px;margin-top:6px;border-bottom:1px solid var(--line)">${list.map(([d,v])=>`<div title="${d}: ${v}" style="flex:1;height:${v?Math.max(3,v/top*100):0}%;background:#60a5fa;border-radius:3px 3px 0 0"></div>`).join('')}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--m)"><span>${short(c.from)}</span><span>${short(c.to)}</span></div>
  ${cats.length?'<h3 style="margin:14px 0 6px">🗂️ حسب التصنيف</h3>'+cats.map(([k,v])=>bar(k,v,most,'#60a5fa')).join(''):''}</div>`}

/* 📥 تحصيل: فلوس دفعتها لحد (خدمة) ومستنيها ترجع. كل حركة ليها اختيار تأثيرها على الرصيد */
const onVisa=x=>x.pay==='visa'&&+(x.addVisa??1)===1; /* القديم من غير اختيار: على الفيزا */
const lendVisa=()=>sum(S.lends.filter(onVisa));
const lendNet=(list=S.lends)=>sum(list.filter(x=>x.got&&+x.gotCut))-sum(list.filter(x=>+x.cut));
const askCut=[['','اختار...'],[1,'أيوه، يأثر على الرصيد'],[0,'لأ، من غير تأثير']];
function lendForm(x){form(x?'تعديل':'فلوس عند حد',[{k:'who',label:'اسم الشخص',v:x?.who},{k:'service',label:'اسم الخدمة (مثلاً: شحن نت)',v:x?.service},{k:'amount',label:'المبلغ',type:'number',v:x?.amount},{k:'date',label:'اديتهاله امتى؟',type:'date',v:x?.date||ymd()},{k:'pay',label:'اديتهاله إزاي؟',type:'select',options:METHODS,v:x?.pay||'cash'},{k:'addVisa',label:'تأثر على فيزة المشتريات؟',type:'select',options:yesNo,v:x?.pay==='visa'?x.addVisa??1:''},{k:'cut',label:'تتخصم من الرصيد؟',type:'select',options:askCut,v:x?x.cut:'',req:1},
  ...(x?.got?[{k:'got',label:'اتحصلت امتى؟ (امسح التاريخ لو لسه)',type:'date',v:x.got},{k:'gotCut',label:'التحصيل يتضاف للرصيد؟',type:'select',options:askCut.slice(1),v:x.gotCut}]:[])],v=>{
  if(!v.who.trim()||!v.service.trim()||!(+v.amount>0))return bad();if(v.cut===''){alert('اختار: تتخصم من الرصيد ولا لأ');return false}
  const o={who:v.who.trim(),service:v.service.trim(),amount:+v.amount,date:v.date||ymd(),cut:+v.cut,pay:v.pay,addVisa:v.pay==='visa'?+v.addVisa:0};if(x?.got){o.got=v.got||'';o.gotCut=+v.gotCut}
  x?Object.assign(find('lends',x.id),o):S.lends.push({id:uid(),got:'',gotCut:0,...o})});payAsk('amount')}
function lendGot(id){const x=find('lends',id);form('تحصيل '+money(x.amount)+' من '+x.who,[{k:'got',label:'اتحصلت امتى؟',type:'date',v:ymd()},{k:'gotPay',label:'استلمتها إزاي؟ (الكاش بيدخل المحفظة)',type:'select',options:METHODS.filter(m=>m[0]!=='visa'),v:'cash'},{k:'gotCut',label:+x.cut?'يتضاف للرصيد؟':'يتضاف للرصيد؟ (ما اتخصمتش وقت ما اديتها، فاختار لأ)',type:'select',options:askCut,v:'',req:1}],v=>{
  if(v.gotCut===''){alert('اختار: يتضاف للرصيد ولا لأ');return false}Object.assign(find('lends',id),{got:v.got||ymd(),gotCut:+v.gotCut,gotPay:v.gotPay,gotAt:uid()})})}
function lends(){const all=[...S.lends].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),open=all.filter(x=>!x.got),done=all.filter(x=>x.got);
  const line=x=>item(`<b>${esc(x.service)} · ${esc(x.who)}</b><small>📤 اديتها ${x.date}· ${methodName(x.pay)}${x.pay==='visa'?(onVisa(x)?' · على فيزة المشتريات':' · مش على فيزة المشتريات'):''}${+x.cut?' · اتخصمت من الرصيد':' · من غير تأثير'}</small><small>${x.got?'📥 اتحصلت '+x.got+(+x.gotCut?' · اتضافت للرصيد':' · من غير تأثير'):'⏳ لسه ما اتحصلتش'}</small>`,`<span class="amt" style="color:var(--${x.got?'g':'r'})">${money(x.amount)}</span>`,'lends',x.id)+(x.got?'':`<button type="button" class="wide" data-got="${x.id}" style="margin:6px 0">✅ اتحصلت</button>`);
  $('lendTotal').textContent=money(sum(open));
  $('lendOpen').innerHTML=open.map(line).join('')||empty('مفيش فلوس مستنية');$('lendDone').innerHTML=done.map(line).join('')||empty('لسه مفيش')}
$('addLend').onclick=()=>lendForm();
document.addEventListener('click',e=>{const t=e.target.closest('[data-got]');if(t)lendGot(+t.dataset.got)});

/* ⏳ مصروف مؤجل: متسجل بس ما بيتخصمش من أي حاجة لحد ما تدوس «مؤكد» */
function laterForm(x){form(x?'تعديل مصروف مؤجل':'مصروف مؤجل',[{k:'desc',label:'اسم المصروف',v:x?.desc},{k:'amount',label:'المبلغ',type:'number',v:x?.amount},{k:'pay',label:'طريقة الدفع',type:'select',options:payOpts,v:x?.pay||'cash'},{k:'category',label:'التصنيف',type:'select',options:catOpts(x?.category),v:x?.category||'أخرى'},{k:'placeId',label:'المكان',type:'select',options:placeOpts(),v:x?.placeId||''},{k:'date',label:'التاريخ',type:'date',v:x?.date||ymd()},{k:'time',label:'الوقت',type:'time',v:x?x.time:hm(new Date())},{k:'notes',label:'ملاحظات (اختياري)',type:'textarea',v:x?.notes},{k:'receipt',label:'صورة الإيصال (اختياري)',type:'image',v:x?.receipt}],v=>{
  if(!v.desc.trim()||!(+v.amount>0))return bad();const o={desc:v.desc.trim(),amount:+v.amount,pay:v.pay,category:v.category,placeId:+v.placeId||null,date:v.date||ymd(),time:v.time,notes:v.notes.trim(),receipt:v.receipt||null};
  if((o.receipt||null)!==(x?.receipt||null))o.receiptV=uid();if(!o.receipt)o.hasReceipt=false;
  x?Object.assign(find('later',x.id),o):S.later.push({id:uid(),by:myName(),...o})})}
function laterOk(id){const x=find('later',id);if(!x)return;if(x.hasReceipt&&!x.receipt)return alert('صورة الإيصال لسه بتتحمل، جرّب كمان شوية');
  form('تأكيد خصم «'+x.desc+'»',[{k:'amount',label:'المبلغ',type:'number',v:x.amount},{k:'date',label:'التاريخ',type:'date',v:x.date||ymd()},{k:'time',label:'الوقت',type:'time',v:x.time},{k:'pay',label:'طريقة الدفع',type:'select',options:payOpts,v:x.pay||'cash'}],v=>{
  if(!(+v.amount>0))return bad();const y=find('later',id);if(!y)return;
  S.expenses.unshift({id:uid(),desc:y.desc,amount:+v.amount,pay:v.pay,category:y.category,placeId:y.placeId||null,date:v.date||ymd(),time:v.time,notes:y.notes||'',receipt:y.receipt||null,...(y.receipt?{receiptV:uid()}:{}),by:y.by||myName()});S.later=S.later.filter(e=>e.id!==id)})}
function later(){const list=[...S.later].sort((a,b)=>b.id-a.id);$('laterTotal').textContent=money(sum(list));
  $('laterList').innerHTML=list.map(x=>`<div class="card">${item(`<b>${esc(x.desc)}</b><small>${esc(x.category)}${x.placeId?' · '+esc(pname(x.placeId)):''} · ${methodName(x.pay||'cash')}</small><small>${x.date}${x.time?' · 🕒 '+esc(x.time):''}</small>${x.notes?`<small>${esc(x.notes)}</small>`:''}${x.by?`<small style="font-size:10px;opacity:.75">التسجيل بواسطة ${esc(x.by)}</small>`:''}`,`<span class="amt">${money(x.amount)}</span>`,'later',x.id)}${x.receipt?`<img src="${esc(x.receipt)}" alt="الإيصال" onclick="this.style.maxHeight=this.style.maxHeight==='none'?'110px':'none'" style="width:100%;object-fit:contain;border-radius:10px;margin-top:6px;max-height:110px">`:''}<button type="button" class="wide" data-laterok="${x.id}" style="margin-top:6px">✔ مؤكد (اخصمه)</button></div>`).join('')||empty('مفيش مصروفات مؤجلة')}
/* 💳 الحد الائتماني: الأقساط اللي بتكتبها + فيزا المشتريات المتغيرة. الصف رقم 1 هو حد الكارت */
function creditForm(x){form(x?'تعديل قسط':'قسط جديد',[{k:'name',label:'الاسم',v:x?x.name:'قسط الموبايل'},{k:'amount',label:'قيمة القسط',type:'number',v:x?.amount},{k:'count',label:'عدد الأقساط اللي باقية',type:'number',v:x?.count}],v=>{
  if(!v.name.trim()||!(+v.amount>0)||!(+v.count>0))return bad();const o={name:v.name.trim(),amount:+v.amount,count:+v.count};
  x?Object.assign(find('credit',x.id),o):S.credit.push({id:uid(),...o})})}
function credit(due){const rows=S.credit.filter(x=>x.id!==1).sort((a,b)=>a.id-b.id),inst=rows.reduce((s,x)=>s+x.amount*(+x.count||0),0),total=Math.round((inst+due)*100)/100,limit=+find('credit',1)?.limit||0;
  $('creditTotal').textContent=money(total);$('creditLeft').textContent=limit?`الحد ${money(limit)} · المتاح ${money(limit-total)}`:'';
  $('creditList').innerHTML=rows.map(x=>item(`<b>${esc(x.name)}</b><small>${money(x.amount)} × ${+x.count} قسط</small>`,`<span class="amt">${money(x.amount*x.count)}</span>`,'credit',x.id)).join('')||empty('لسه ما ضفتش أقساط');
  $('creditVisa').textContent=money(due);if(document.activeElement!==$('creditLimit'))$('creditLimit').value=limit||''}
$('addLater').onclick=()=>laterForm();$('addCredit').onclick=()=>creditForm();
$('saveLimit').onclick=()=>{const limit=+$('creditLimit').value||0,r=find('credit',1);r?r.limit=limit:S.credit.push({id:1,limit});save();toast_('اتحفظ')};
document.addEventListener('click',e=>{const t=e.target.closest('[data-laterok]');if(t)laterOk(+t.dataset.laterok)});

/* 🛍️ مشتريات على دفعات: مبلغ كلي، وكل دفعة بتاريخها وطريقتها لحد ما يخلص */
const planPaid=p=>sum(S.planpays.filter(x=>+x.planId===p.id)),planLeft=p=>Math.max(0,Math.round((p.amount-planPaid(p))*100)/100);
const planCut=(list=S.planpays)=>sum(list.filter(x=>+x.cut)),planVisa=()=>sum(S.planpays.filter(x=>x.pay==='visa'&&+x.addVisa));
const METHODS=[['cash','💵 كاش'],['visa','💳 فيزا'],['insta','📲 إنستاباي']],methodName=m=>(METHODS.find(x=>x[0]===m)||METHODS[0])[1];
const yesNo=[['','اختار...'],[1,'أيوه'],[0,'لأ']];
const payFields=(x,amountLabel,key)=>[{k:key,label:amountLabel,type:'number',v:x?.amount??''},{k:'pay',label:'طريقة الدفع',type:'select',options:METHODS,v:x?.pay||'cash'},{k:'cut',label:'يتخصم من الرصيد؟',type:'select',options:yesNo,v:x?x.cut:''},{k:'addVisa',label:'يتضاف لفيزا المشتريات؟',type:'select',options:yesNo,v:x?.pay==='visa'?x.addVisa:''}];
/* سؤال الفيزا بيظهر بس لو الدفع فيزا، والأسئلة مطلوبة بس لو فيه مبلغ */
function payAsk(key){const d=$('dlg'),q=n=>d.querySelector(`[name=${n}]`),paint=()=>{const has=+q(key).value>0,visa=q('pay').value==='visa',v=q('addVisa');q('cut').required=has;v.required=has&&visa;v.style.display=v.previousElementSibling.style.display=visa?'':'none'};
  q(key).addEventListener('input',paint);q('pay').addEventListener('change',paint);paint()}
const payData=v=>({pay:v.pay,cut:+v.cut,addVisa:v.pay==='visa'?+v.addVisa:0});
function planForm(p){form(p?'تعديل':'مشتريات على دفعات',[{k:'shop',label:'المحل / الشخص (مثلاً: الحج أحمد)',v:p?.shop},{k:'item',label:'اشتريت إيه؟',v:p?.item},{k:'amount',label:'المبلغ الكلي',type:'number',v:p?.amount},{k:'date',label:'تاريخ الشرا',type:'date',v:p?.date||ymd()},...(p?[]:payFields(null,'المقدم (سيبه فاضي لو مفيش)','down'))],v=>{
  const total=+v.amount;if(!v.shop.trim()||!v.item.trim()||!(total>0))return bad();const o={shop:v.shop.trim(),item:v.item.trim(),amount:total,date:v.date||ymd()};
  if(p){if(total<planPaid(p)){alert('المبلغ الكلي أقل من اللي اتدفع');return false}Object.assign(find('plans',p.id),o);return}
  const down=+v.down||0;if(down>total){alert('المقدم أكبر من المبلغ الكلي');return false}
  const id=uid();S.plans.push({id,...o});if(down>0)S.planpays.push({id:uid(),planId:id,amount:down,date:o.date,down:1,...payData(v)})});if(!p)payAsk('down')}
function planPay(planId,x){const p=find('plans',planId);if(!p)return;const max=Math.round((planLeft(p)+(x?x.amount:0))*100)/100;
  form((x?'تعديل دفعة':'دفعة')+' · '+p.item+' (فاضل '+money(max)+')',[...payFields(x,'المبلغ','amount'),{k:'date',label:'التاريخ',type:'date',v:x?.date||ymd()}],v=>{const a=+v.amount;if(!(a>0))return bad();if(a>max){alert('الفاضل '+money(max)+' بس');return false}
    const o={amount:a,date:v.date||ymd(),...payData(v)};x?Object.assign(find('planpays',x.id),o):S.planpays.push({id:uid(),planId,...o})});payAsk('amount')}
function plans(){const all=[...S.plans].sort((a,b)=>b.id-a.id),open=all.filter(p=>planLeft(p)>0),done=all.filter(p=>!planLeft(p)),month=ymd().slice(0,7);
  const card=p=>{const pays=S.planpays.filter(x=>+x.planId===p.id).sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id),paid=planPaid(p),left=planLeft(p);
    return`<div class="card">${item(`<b>${esc(p.item)} · ${esc(p.shop)}</b><small>${p.date} · الكلي ${money(p.amount)}</small><small>دفعت ${money(paid)}</small>${left&&!pays.some(x=>x.date.startsWith(month))?'<small style="color:#ffc53d">لسه ما دفعتش حاجة الشهر ده</small>':''}`,`<span class="amt" style="color:var(--${left?'r':'g'})">${left?'فاضل '+money(left):'خالص ✅'}</span>`,'plans',p.id)}
    <div style="height:9px;background:var(--line);border-radius:9px;overflow:hidden;margin:8px 0"><div style="height:100%;width:${Math.min(100,paid/p.amount*100)}%;background:var(--g)"></div></div>
    ${pays.map(x=>item(`<b>${x.down?'المقدم':'دفعة'} · ${x.date}</b><small>${methodName(x.pay)}${+x.cut?' · اتخصمت من الرصيد':' · من غير خصم'}${x.pay==='visa'?(+x.addVisa?' · على فيزة المشتريات':' · مش على الفيزا'):''}</small>`,`<span class="amt">${money(x.amount)}</span>`,'planpays',x.id)).join('')}
    ${left?`<button type="button" class="wide" data-ppay="${p.id}">💵 ادفع دفعة</button>`:''}</div>`};
  $('planTotal').textContent=money(open.reduce((s,p)=>s+planLeft(p),0));
  $('planList').innerHTML=open.map(card).join('')+(done.length?'<h2>✅ خلصت</h2>'+done.map(card).join(''):'')||empty('مفيش مشتريات بالدفعات')}
$('addPlan').onclick=()=>planForm();
document.addEventListener('click',e=>{const t=e.target.closest('[data-ppay]');if(t)planPay(+t.dataset.ppay)});

const lastPay=()=>[...S.paydays].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id).pop();
const since=(x,p)=>!p||x.date>p.date||(x.date===p.date&&x.id>p.id);
/* مصروف اتقال عليه «ميتخصمش من الرصيد» بيتسجل عادي بس من غير ما ينقص الرصيد ولا المحفظة */
const noCutSum=()=>sum(live().filter(x=>x.noCut));
const balance=()=>S.budget+sum(S.incomes)-sum(live())+noCutSum()-sum(S.savings.filter(x=>+x.cut))+lendNet()-planCut();
const takenIn=a=>{const g={};a.filter(x=>x.amount<0).forEach(x=>g[x.name]=(g[x.name]||0)-x.amount);return Object.entries(g)};
const period=date=>{const p=lastPay(),ex=live().filter(x=>since(x,p)&&x.date<=date),save_=S.savings.filter(x=>since(x,p)&&x.date<=date);
  const from=p?p.date:([...ex,...save_].map(x=>x.date).sort()[0]||date),income=(p?p.amount:0)+sum(S.incomes.filter(x=>since(x,p)&&x.date<=date&&!x.payId));
  return{p,ex,save_,from,chart:chartData(from,date,ex,income,save_)}};
function periodReport(amount,date){const p=lastPay(),ex=live().filter(x=>since(x,p)&&x.date<=date),other=S.incomes.filter(x=>since(x,p)&&x.date<=date&&!x.payId),save_=S.savings.filter(x=>since(x,p)&&x.date<=date);
  const from=p?p.date:(ex.map(x=>x.date).sort()[0]||date),group=key=>{const g={};ex.forEach(x=>{const k=key(x);g[k]=(g[k]||0)+x.amount});return Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'  • '+k+': '+money(v))};
  const big=[...ex].sort((a,b)=>b.amount-a.amount).slice(0,5),visa=sum(live().filter(x=>x.pay==='visa'))+lendVisa()+planVisa()-sum(S.visapays),who=ex.some(x=>x.by)?group(x=>x.by||'غير محدد'):[],taken=takenIn(save_),old=S.debts.filter(x=>debtLeft(x)>0);
  return['📊 تقرير الفترة',`من ${from} إلى ${date}`,'',p?`قبض أول الفترة: ${money(p.amount)}`:'',other.length?`فلوس تانية دخلت: ${money(sum(other))}`:'',`💸 إجمالي المصروفات: ${money(sum(ex))} (${ex.length} عملية)`,
    ex.some(x=>x.pay==='visa')?`منها فيزا: ${money(sum(ex.filter(x=>x.pay==='visa')))}`:'',save_.some(x=>x.amount>0&&!x.debtId)?`💲 تحويش: ${money(sum(save_.filter(x=>x.amount>0&&!x.debtId)))}`:'',
    save_.some(x=>x.debtId)?`↪️ رجّعت للتحويش: ${money(sum(save_.filter(x=>x.debtId)))}`:'',
    ...(()=>{const n=sum(S.planpays.filter(x=>x.date>=(p?p.date:'')&&x.date<=date)),left=S.plans.reduce((s,x)=>s+planLeft(x),0);return[n?`🛍️ دفعات مشتريات: ${money(n)}`:'',left?`⏳ لسه عليك للمحلات: ${money(left)}`:'']})(),
    ...(()=>{const gave=sum(S.lends.filter(x=>x.date>=(p?p.date:'')&&x.date<=date)),back=sum(S.lends.filter(x=>x.got&&x.got>=(p?p.date:'')&&x.got<=date)),wait=sum(S.lends.filter(x=>!x.got));return[gave?`📤 دفعت لناس: ${money(gave)}`:'',back?`📥 حصّلت: ${money(back)}`:'',wait?`⏳ لسه ليك عند الناس: ${money(wait)}`:'']})(),
    ...(taken.length?['','🔁 اتسحب من التحويش (محتاج يرجع):',...taken.map(([k,v])=>'  • '+k+': '+money(v))]:[]),
    ...(old.length?['','⏳ مسحوبات قديمة لسه ما رجعتش:',...old.map(x=>'  • '+x.name+': '+money(debtLeft(x)))]:[]),
    ...(ex.length?['','حسب التصنيف:',...group(x=>x.category),'','أكبر المصروفات:',...big.map(x=>'  • '+x.desc+': '+money(x.amount))]:[]),...(who.length?['','مين سجل:',...who]:[]),'',
    ...(amount?[`الرصيد قبل القبض الجديد: ${money(balance())}`,`💵 القبض الجديد: ${money(amount)}`,`✅ الرصيد دلوقتي: ${money(balance()+amount)}`]:[`الرصيد دلوقتي: ${money(balance())}`]),visa>0?`💳 عليك للفيزا: ${money(visa)}`:''].filter((l,i,a)=>l!==''||a[i-1]!=='').join('\n')}
function showReport(text,chart){const d=$('dlg');d.onclose=null;d.innerHTML=`${chartHtml(chart)}<div style="white-space:pre-wrap;line-height:1.8;margin-top:14px">${esc(text)}</div><div class="row" style="margin-top:14px"><button type="button" data-share>📤 ابعت واتساب</button><button type="button" class="s" data-close>إغلاق</button></div>`;
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.querySelector('[data-share]').onclick=()=>{const copy=()=>navigator.clipboard.writeText(text).then(()=>alert('التقرير اتنسخ، الصقه في واتساب'));navigator.share?navigator.share({text}).catch(e=>{if(e.name!=='AbortError')copy()}):copy()};
  if(!d.open)d.showModal();d.scrollTop=0}
function payday(){form('تم القبض 💵',[{k:'amount',label:'قبضت كام؟',type:'number'},{k:'date',label:'تاريخ القبض',type:'date',v:ymd()}],v=>{const amount=+v.amount,date=v.date||ymd(),p=lastPay();if(!(amount>0))return bad();if(p&&date<p.date){alert('التاريخ ده قبل آخر قبض ('+p.date+')');return false}
  const report=periodReport(amount,date),{chart,save_}=period(date),id=uid();takenIn(save_.filter(x=>!skipped('s'+x.id))).forEach(([name,a])=>S.debts.push({id:uid(),payId:id,name,amount:a,date,n:1}));S.paydays.push({id,amount,date,report,chart});S.incomes.push({id:uid(),payId:id,amount,source:'مرتب',notes:'',date});addMsg({text:report});setTimeout(()=>showReport(report,chart),50)})}
function payCard(){const p=lastPay(),spent=sum(live().filter(x=>since(x,p)));
  $('payInfo').innerHTML=`<div class="row"><div class="stat"><small>${p?'آخر قبض '+p.date:'لسه ما سجلتش قبض'}</small><b>${p?money(p.amount):'—'}</b></div><div class="stat"><small>${p?'صرفت من ساعتها':'إجمالي الصرف'}</small><b>${money(spent)}</b></div></div>`;
  $('payList').innerHTML=[...S.paydays].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(x=>`<div class="item"><div class="main"><b>${x.date}</b><small>${money(x.amount)}</small></div><button class="s mini" data-report="${x.id}">📊 التقرير</button><button class="d mini" data-del="paydays" data-id="${x.id}">🗑️</button></div>`).join('')||empty('لسه مفيش')}
document.addEventListener('click',e=>{const t=e.target.closest('[data-report]');if(!t)return;if(t.dataset.report==='now'){const date=ymd();showReport(periodReport(0,date),period(date).chart)}else{const x=find('paydays',t.dataset.report);showReport(x.report,x.chart)}});

/* التخمين من الكلام: الأماكن المحفوظة، ثم المصروفات اللي قبل كده، ثم كلمات معروفة (على التليفون نفسه) */
const words=s=>plain(s).replace(/[^\u0621-\u064Aa-z0-9 ]/g,' ').split(/\s+/).map(w=>w.replace(/^(وبال|وال|بال|لل|ال)(?=..)/,'')).filter(Boolean);
const SKIP=new Set(words('من في عند على ب بـ و جنيه جنيها ج م دفعت اشتريت جبت مصروف فيزا بالفيزا كاش النهارده امبارح'));
const KEYS={1:'رز سكر زيت مكرونه لبن جبنه بيض سمنه شاي دقيق بقاله',2:'عيش فطار غدا عشا لحمه فراخ سمك خضار فاكهه مطعم اكل',3:'كهربا كهرباء ميه مياه غاز نت انترنت فاتوره تليفون رصيد ايجار',4:'بنزين سولار مواصلات تاكسي اوبر مترو اتوبيس',5:'مدرسه حضانه درس كراسه كشكول',6:'دوا دواء علاج صيدليه دكتور كشف تحليل',7:'هدوم قميص بنطلون جزمه حذاء',8:'سينما كافيه قهوه فسحه',9:'منظف صابون لمبه سباك نجار'};
function guess(text){const w=words(text),set=new Set(w),useful=w.filter(x=>!SKIP.has(x)&&!/^\d/.test(x)),g={};
  if(!w.length)return g;
  const place=S.places.filter(p=>{const n=words(p.name);return n.length&&n.every(x=>set.has(x)||set.has('و'+x)||set.has('ب'+x))}).sort((a,b)=>b.name.length-a.name.length)[0];
  const inPlace=new Set(place?words(place.name):[]),item=useful.filter(x=>!inPlace.has(x));
  let best=null,score=0;
  for(const x of[...S.favs,...[...S.expenses].sort((a,b)=>b.id-a.id)]){const d=words(x.desc).filter(k=>!SKIP.has(k)&&!/^\d/.test(k));if(!d.length)continue;
    const hit=d.filter(k=>item.includes(k)||item.includes('و'+k)).length;let s=hit/d.length;if(!hit)continue;if(place&&+x.placeId===place.id)s+=.5;if(s>score){score=s;best=x}}
  if(score<.5)best=null;
  g.placeId=place?.id||(best&&find('places',best.placeId)?best.placeId:null);
  const key=Object.entries(KEYS).find(([,l])=>words(l).some(k=>set.has(k)||set.has('و'+k)));
  const has=c=>cats().some(x=>x[1]===c)?c:'';
  g.category=has(placeCat(g.placeId))||has(best?.category)||(key&&cats().find(c=>c[0]===+key[0])?.[1])||'';
  g.pay=/فيزا/.test(plain(text))?'visa':best?.pay;
  g.from=best?.desc||'';
  return g}
/* اللي اختارته بإيدك الاقتراح ما يغيّروش أبدا */
const picked_=new Set();
['placeSelect','category','pay'].forEach(k=>$(k).addEventListener('change',()=>picked_.add(k)));
function applyGuess(text){const g=guess(text),got=[];
  if(picked_.has('placeSelect')){delete g.placeId;if(placeCat($('placeSelect').value))delete g.category}
  if(picked_.has('category')){delete g.category;if(g.placeId&&placeCat(g.placeId)!==$('category').value)delete g.placeId}
  if(picked_.has('pay'))delete g.pay;
  if(g.placeId){$('placeSelect').value=g.placeId;got.push('المكان: '+pname(g.placeId))}
  if(g.category){$('category').value=g.category;got.push('التصنيف: '+g.category)}
  if(g.pay)$('pay').value=g.pay;
  $('guessHint').textContent=got.length?'💡 اقتراح — '+got.join(' · ')+' (راجعه قبل الحفظ)':''}

/* كلام الإملاء: السعر والمكان والدفع واليوم والتصنيف بيروحوا لخاناتهم، والبيان بيفضل فيه الاسم بس */
const NUMS={واحد:1,اتنين:2,تلاته:3,اربعه:4,خمسه:5,سته:6,سبعه:7,تمانيه:8,تسعه:9,عشره:10,حداشر:11,اتناشر:12,تلتاشر:13,اربعتاشر:14,خمستاشر:15,ستاشر:16,سبعتاشر:17,تمنتاشر:18,تسعتاشر:19,عشرين:20,تلاتين:30,اربعين:40,خمسين:50,ستين:60,سبعين:70,تمانين:80,تسعين:90,ميه:100,مايه:100,مئه:100,ميت:100,ميتين:200,متين:200,مايتين:200,ميتان:200,تلتميه:300,ربعميه:400,خمسميه:500,ستميه:600,سبعميه:700,تمنميه:800,تسعميه:900,الف:1000,الفين:2000};
function speech(text){const raw=String(text).replace(/([0-9٠-٩])(?=[\u0621-\u064A])/g,'$1 ').replace(/(^|\s)(ب)(?=[0-9٠-٩])/g,'$1$2 ').split(/\s+/).filter(Boolean);
  const n=raw.map(t=>plain(t).replace(/[^\u0621-\u064Aa-z0-9.]/g,'').replace(/^\.+|\.+$/g,'')),gone=new Set(),out={amount:'',date:'',category:'',pay:'',placeId:null};
  const is=(i,re)=>i>=0&&i<n.length&&!gone.has(i)&&re.test(n[i]),CUR=/^(جنيه|جنيها|جنيهات|جني|ج|ج\.م|egp)$/,BY=/^(ب|بمبلغ|مبلغ|المبلغ|بسعر|سعر|السعر|سعره|تمنه|ثمنه)$/;
  /* المكان المتسجل */
  const bare=w=>w.replace(/^(وبال|وال|بال|لل|ال)(?=..)/,''),same=(t,p)=>bare(t)===p||t==='ب'+p||t==='و'+p;
  for(const pl of[...S.places].sort((a,b)=>b.name.length-a.name.length)){const pw=words(pl.name);if(!pw.length)continue;
    const at=n.findIndex((_,i)=>pw.every((w,j)=>i+j<n.length&&same(n[i+j],w)));if(at<0)continue;
    pw.forEach((_,j)=>gone.add(at+j));out.placeId=pl.id;let k=at-1;
    if(is(k,/^(مكان|المكان)$/))gone.add(k--);if(is(k,/^(من|عند|في|ب|محل)$/))gone.add(k--);break}
  /* السعر: رقم بعده جنيه، أو قبله ب، وإلا آخر رقم (بالأرقام أو بالكلام من غير ما تقول جنيه) */
  const nums=[],UNIT=/^(كيلو|كيلوات|جرام|لتر|علبه|علب|كيس|اكياس|حبه|حبات|قطعه|قطع|ازازه|ازايز|رغيف|ارغفه|طبق|اطباق|متر)$/,TAIL=/^((بال|ال)?(فيزا|كاش)|النهارده|انهارده|امبارح|من|عند|في)$/;
  const tail=i=>n.slice(i).every((t,j)=>gone.has(i+j)||!t||TAIL.test(t));
  for(let i=0;i<n.length;i++){if(gone.has(i))continue;
    if(/^\d+(\.\d+)?$/.test(n[i])){if(is(i+1,UNIT))continue;nums.push({from:i,to:i,v:+n[i],sure:is(i+1,CUR)?2:is(i-1,BY)?1:0});continue}
    const val=t=>{const c=t.replace(/^(و|ب)/,'');return NUMS[t]??NUMS[c]};if(val(n[i])===undefined)continue;
    let j=i,v=val(n[i]);while(j+1<n.length&&!gone.has(j+1)){const next=n[j+1],x=val(next);
      if(next==='و'&&val(n[j+2]||'')!==undefined){j++;continue}
      if(x===undefined)break;if(x===1000&&v<1000)v*=1000;else if(x===100&&v<10)v*=100;else if(next.startsWith('و')||n[j]==='و')v+=x;else break;j++}
    const sure=is(j+1,CUR)?2:is(i-1,BY)||(n[i].startsWith('ب')&&NUMS[n[i]]===undefined)?1:0;/* «ميه» لوحدها ممكن تكون مياه، والأعداد الصغيرة في نص الكلام غالبا كمية */
    const water=i===j&&/^(و)?(ميه|مايه)$/.test(n[i]);
    if(sure||!water&&!is(j+1,UNIT)&&(v>=10||tail(j+1)))nums.push({from:i,to:j,v,sure});i=j}
  const best=nums.reduce((a,b)=>!a||b.sure>=a.sure?b:a,null);
  if(best){out.amount=best.v;for(let i=best.from;i<=best.to;i++)gone.add(i);if(is(best.to+1,CUR))gone.add(best.to+1);
    let k=best.from-1;while(is(k,BY))gone.add(k--)}
  for(let i=0;i<n.length;i++){if(gone.has(i))continue;const t=n[i];
    if(/^(بال|ال)?(فيزا|كاش)$/.test(t)){out.pay=t.includes('فيزا')?'visa':'cash';gone.add(i);if(is(i-1,/^(ب|دفع|الدفع)$/))gone.add(i-1)}
    else if(/^(النهارده|انهارده|نهارده)$/.test(t))gone.add(i);
    else if(/^(امبارح|مبارح)$/.test(t)){const before=is(i-1,/^(اول|اوا?ل)$/);if(before)gone.add(i-1);const d=new Date();d.setDate(d.getDate()-(before?2:1));out.date=ymd(d);gone.add(i)}
    else if(/^(تصنيف|التصنيف)$/.test(t)){for(const[,name]of cats()){const cw=words(name);if(cw.length&&cw.every((w,j)=>i+1+j<n.length&&same(n[i+1+j],w))){out.category=name;for(let j=0;j<=cw.length;j++)gone.add(i+j);break}}}
    else if(/^(دفعت|اشتريت|جبت|صرفت|سجل|ضيف|مصروف|البيان|بيان)$/.test(t))gone.add(i)}
  const left=raw.map((t,i)=>i).filter(i=>!gone.has(i)),loose=i=>/^(من|عند|في|ب|و|علي|)$/.test(n[i]);
  while(left.length&&loose(left[0]))left.shift();while(left.length&&loose(left.at(-1)))left.pop();
  out.desc=left.map(i=>raw[i]).join(' ').replace(/[،,.]+$/,'');return out}
function fillSpeech(text){const s=speech(text);
  $('desc').value=s.desc||text;$('amount').value=s.amount;$('placeSelect').value='';$('pay').value='cash';$('category').value='أخرى';picked_.clear();
  applyGuess(text);
  if(s.placeId){$('placeSelect').value=s.placeId;picked_.add('placeSelect');$('category').value=placeCat(s.placeId)||$('category').value}
  if(s.category){$('category').value=s.category;picked_.add('category')}
  if(s.pay){$('pay').value=s.pay;picked_.add('pay')}
  if(s.date)$('date').value=s.date}

/* ✓ اتسجل · ✓✓ التليفون التاني شافه على الشاشة */
const synced=()=>{try{return !!localStorage.getItem('msr_sync_cfg')}catch(e){return false}};
function ticks(x){if(x.dev!==DEV||!synced())return'';const r=S.seen.find(s=>s.dev!==DEV&&s.ids?.includes(x.id));
  return`<small style="font-weight:700;color:${r?'#4fc3f7':'var(--m)'}">${r?'✓✓ '+esc(r.name)+' شافه':'✓ لسه ما اتشافش'}</small>`}
const fresh=new Set();let seenTimer;
const watcher=new IntersectionObserver(entries=>{if(document.hidden||!synced())return;
  for(const e of entries){if(!e.isIntersecting)continue;const x=find('expenses',e.target.dataset.off);if(x&&x.dev&&x.dev!==DEV&&!S.seen.some(s=>s.dev===DEV&&s.ids?.includes(x.id)))fresh.add(x.id)}
  if(fresh.size&&!seenTimer)seenTimer=setTimeout(markSeen,800)},{threshold:.6});
function markSeen(){seenTimer=0;if(document.hidden||!fresh.size)return;let me=S.seen.find(s=>s.dev===DEV);if(!me)S.seen.push(me={id:parseInt(DEV,36),dev:DEV,ids:[]});
  me.name=myName();me.ids=[...me.ids,...fresh].slice(-400);fresh.clear();persist();onSave();render()}
function watchSeen(){watcher.disconnect();document.querySelectorAll('#recent [data-off],#recordList [data-off]').forEach(b=>watcher.observe(b))}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)watchSeen()});

/* بحث عن المكان فوق قائمة الأماكن: اكتب واضغط على النتيجة، أو اختار من القائمة */
function placeSearch(sel,add){const box=document.createElement('div');
  box.innerHTML='<input type="search" autocomplete="off" placeholder="🔍 ابحث عن المكان" aria-label="ابحث عن المكان" style="margin-bottom:6px"><div class="chips" style="margin:0 0 6px"></div>';(add?sel.closest('.row'):sel).before(box);if(add)box.style.marginTop='10px';
  const q=box.firstChild,res=box.lastChild;let found=[];
  const choose=id=>{sel.value=id;sel.dispatchEvent(new Event('change'));q.value='';res.innerHTML='';q.blur()};
  q.addEventListener('input',()=>{const w=plain(q.value).split(/\s+/).filter(Boolean);
    found=w.length?S.places.filter(p=>w.every(x=>plain(p.name+' '+(p.category||'')).includes(x))):[];
    res.innerHTML=found.map(p=>`<button type="button" data-ps="${p.id}">${esc(p.emoji)} ${esc(p.name)}</button>`).join('')||(w.length?'<small>مفيش مكان بالاسم ده</small>':'');
    const n=q.value.trim();if(add&&n&&!taken(S.places.map(p=>p.name),n)){const b=document.createElement('button');b.type='button';b.textContent='➕ سجّل «'+n+'» كمكان جديد';b.onclick=()=>{q.value='';res.innerHTML='';add(n)};res.append(b)}});
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(found.length)choose(found[0].id);else if(add&&q.value.trim())res.querySelector('button')?.click()}});
  res.addEventListener('click',e=>{const b=e.target.closest('[data-ps]');if(b)choose(b.dataset.ps)})}

function extras(){
  reminders();payCard();
  favorites();
  $('recurList').innerHTML=S.recur.slice().sort((a,b)=>a.day-b.day).map(r=>{const p=paidThisMonth(r),later=!p&&waiting(r),late=!p&&!later&&new Date().getDate()>r.day;return`<div class="card">${item(`<b>${esc(r.name)}</b><small>${money(r.amount)} · يوم ${+r.day} · ${esc(r.category)}</small><small>${p?'✅ اتدفع الشهر ده ('+p.date+')':later?'🗓️ أول دفعة '+recDate(r,recFrom(r)):late?'⚠️ متأخر':'⏳ لسه'}</small>`,'','recur',r.id)}${p||later?'':`<button class="wide" data-payrec="${r.id}">اتدفع</button>`}</div>`}).join('')||empty('ضيف الإيجار والنت والكهربا وغيرهم');
  const done_=S.shop.filter(i=>i.done);for(const id of[...picked])if(!done_.some(i=>i.id===id))picked.delete(id);if(!done_.length)selecting=false;
  $('selBar').hidden=!done_.length;$('selMode').textContent=selecting?'✖ إلغاء التحديد':'☑️ تحديد';$('selAll').hidden=$('selDel').hidden=!selecting;$('selDel').textContent='🗑️ مسح المحدد ('+picked.size+')';
  const line=(i,done)=>{const{price,name}=px(i);return done&&selecting?`<div class="item"><label style="margin:0;color:var(--t);font-size:16px;flex:1"><input type="checkbox" data-sel="${i.id}" ${picked.has(i.id)?'checked':''} style="width:22px;height:22px;vertical-align:middle;margin-inline-end:8px">${esc(name)}${price?' · '+money(price):''}</label></div>`:item(`<div style="display:flex;align-items:center;gap:8px"><label style="margin:0;color:var(--t);font-size:16px;min-width:0"><input type="checkbox" data-shop="${i.id}" ${done?'checked':''} style="width:auto;margin-inline-end:8px">${done?`<s>${esc(name)}</s>`:esc(name)}</label><input type="number" inputmode="decimal" min="0" step="any" data-price="${i.id}" value="${price||''}" placeholder="السعر" aria-label="سعر ${esc(name)}" style="width:76px;flex:0 0 auto;padding:8px 6px;margin:0;text-align:center"></div>`,'','shop',i.id)};
  const grouped=done=>{const g=new Map();for(const i of S.shop.filter(x=>!!x.done===done)){const p=find('places',i.placeId),k=p?p.emoji+' '+p.name:'بدون مكان';g.set(k,[...(g.get(k)||[]),i])}
    return[...g].map(([k,a])=>`<h2 style="margin:14px 0 0;color:var(--g)">${esc(k)} <small>(${a.length})</small></h2>`+a.map(i=>line(i,done)).join('')+(done&&!selecting?`<button type="button" class="wide" data-rcpt="${find('places',a[0].placeId)?.id||0}">➕ سجّل ${esc(p0(a))} مصروف${sumPrice(a)?' — '+money(sumPrice(a)):''}</button>`:'')).join('')};
  fill('shopPlace',placeOpts());
  $('shopList').innerHTML=grouped(false)||empty('مفيش حاجة ناقصة');
  $('shopDone').innerHTML=grouped(true)||empty('فاضي');
  goals()}
let selecting=false;const picked=new Set();
/* سعر الصنف: لما تكتبه الصنف يتنقل للهامش، ومن الهامش نعمل رسيت لكل مكان */
/* لو السعر متكتب في أول الاسم («30 بصل») بيتاخد كسعر، إلا لو بعده وحدة كمية */
function px(i){if(i.price==null&&i.done){const m=String(i.name).match(/^\s*([0-9٠-٩]+(?:[.٫][0-9٠-٩]+)?)\s+(?!(?:ك|كيلو|كجم|جرام|جم|لتر|علبة|علب|كيس|اكياس|أكياس|حبة|حبات|قطعة|قطع|رغيف|ربطة|كرتونة|متر|دستة)(?:\s|$))(.+)$/);
    if(m)return{price:+m[1].replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫','.'),name:m[2]}}
  return{price:+i.price||0,name:i.name}}
const sumPrice=a=>Math.round(a.reduce((s,x)=>s+px(x).price,0)*100)/100,p0=a=>find('places',a[0].placeId)?.name||'من غير مكان';
let rcptIds=[];
function receiptFor(pid){const a=S.shop.filter(i=>i.done&&(find('places',i.placeId)?.id||0)===pid);if(!a.length)return;
  const total=sumPrice(a),p=find('places',pid);go('add');
  $('desc').value=p?'مشتريات '+p.name:'مشتريات';$('amount').value=total||'';$('placeSelect').value=p?p.id:'';$('category').value=(p&&placeCat(p.id))||'سوبر ماركت';if(!$('category').value)$('category').value='أخرى';
  picked_.add('placeSelect');picked_.add('category');$('pay').value='cash';$('date').value=ymd();$('etime').value=hm(new Date());
  $('enotes').value=['🧾 رسيت '+p0(a),...a.map(i=>{const x=px(i);return'• '+x.name+': '+(x.price?money(x.price):'من غير سعر')}),'الإجمالي: '+money(total)].join('\n');
  $('enotes').rows=Math.min(12,a.length+2);rcptIds=a.map(i=>i.id);
  const no=a.filter(i=>!px(i).price).length;$('guessHint').textContent=no?'⚠️ فيه '+no+' صنف من غير سعر، راجع المبلغ.':''}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rcpt]');if(b)receiptFor(+b.dataset.rcpt)});
document.addEventListener('input',e=>{const id=e.target.dataset?.price;if(id){const i=find('shop',id);if(i){i.name=px(i).name;i.price=Math.max(0,+e.target.value||0)}}});
document.addEventListener('change',e=>{const id=e.target.dataset?.price;if(id){const i=find('shop',id);if(!i)return;i.name=px(i).name;i.price=Math.max(0,+e.target.value||0);if(i.price>0)i.done=true;save()}});
$('selMode').onclick=()=>{selecting=!selecting;picked.clear();extras()};
$('selAll').onclick=()=>{const a=S.shop.filter(i=>i.done),all=picked.size===a.length;picked.clear();if(!all)a.forEach(i=>picked.add(i.id));extras()};
$('selDel').onclick=()=>{if(!picked.size)return alert('حدد الحاجات الأول');if(!confirm('تمسح '+picked.size+' من الهامش من غير ما تسجلهم مصروف؟'))return;S.shop=S.shop.filter(i=>!picked.has(i.id));picked.clear();selecting=false;save()};
document.addEventListener('change',e=>{const s=+e.target.dataset?.sel;if(s){e.target.checked?picked.add(s):picked.delete(s);extras()}});
document.addEventListener('change',e=>{const id=e.target.dataset?.shop;if(id){find('shop',id).done=e.target.checked;save()}});

/* قص صورة الإيصال: اسحب الأركان أو حرك الإطار. بترجع null لو ألغيت */
/* كاميرا الإيصالات: معاينة + فلاش. بترجع صورة، أو 'system' لكاميرا التليفون، أو null */
function openCamera(){return new Promise(done=>{
  const d=document.createElement('dialog'),btn='border-radius:999px;background:#ffffff26;color:#fff;border:0;padding:11px 16px;font-size:15px;';
  d.style.cssText='width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:#000;color:#fff';
  d.innerHTML=`<div style="display:flex;flex-direction:column;height:100%"><div style="display:flex;justify-content:space-between;padding:12px"><button type="button" data-x style="${btn}">✕ إغلاق</button><button type="button" data-torch style="${btn}" hidden>⚡ الفلاش: مقفول</button></div><div style="position:relative;flex:1;min-height:0"><video autoplay playsinline muted style="width:100%;height:100%;object-fit:contain"></video><p data-msg style="position:absolute;inset:40% 16px auto;text-align:center">بفتح الكاميرا...</p></div><small style="text-align:center;color:#ccc;padding:8px">خلي الإيصال كله باين، والميل بيتظبط بعد التصوير</small><div style="display:flex;justify-content:space-between;align-items:center;padding:8px 18px 26px"><span style="flex:1;display:flex"><button type="button" data-sys style="${btn}font-size:13px">📱 كاميرا التليفون</button></span><button type="button" data-shot aria-label="تصوير" disabled style="width:74px;height:74px;border-radius:50%;background:#fff;border:5px solid #888;padding:0;flex:0 0 auto"></button><span style="flex:1"></span></div></div>`;
  document.body.appendChild(d);
  const video=d.querySelector('video'),shot=d.querySelector('[data-shot]'),torch=d.querySelector('[data-torch]'),msg=d.querySelector('[data-msg]');
  let stream=null,closed=false,light=false;
  const end=v=>{if(closed)return;closed=true;stream?.getTracks().forEach(t=>t.stop());document.removeEventListener('visibilitychange',hide);d.close();d.remove();done(v)};
  const hide=()=>{if(document.hidden)end(null)};document.addEventListener('visibilitychange',hide);
  d.querySelector('[data-x]').onclick=()=>end(null);
  d.querySelector('[data-sys]').onclick=()=>end('system');
  d.oncancel=e=>{e.preventDefault();end(null)};
  torch.onclick=async()=>{try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch:!light}]});light=!light;torch.textContent='⚡ الفلاش: '+(light?'شغال':'مقفول');torch.style.background=light?'#ffc53d':'#ffffff26';torch.style.color=light?'#000':'#fff'}catch(e){toast_('الفلاش مش متاح على الكاميرا دي')}};
  shot.onclick=()=>{const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;c.getContext('2d').drawImage(video,0,0);end(c.toDataURL('image/jpeg',.92))};
  d.showModal();
  navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}}).then(s=>{
    if(closed)return s.getTracks().forEach(t=>t.stop());stream=s;video.srcObject=s;
    video.onloadedmetadata=()=>{msg.hidden=true;shot.disabled=false;const t=s.getVideoTracks()[0];
      t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
      setTimeout(()=>{if(!closed&&t.getCapabilities?.().torch)torch.hidden=false},500)}},
    ()=>{msg.textContent='مقدرتش أفتح الكاميرا. اسمح للتطبيق يستخدمها، أو دوس «كاميرا التليفون».'})})}

/* فرد المنظور: بياخد 4 أركان (فوق شمال، فوق يمين، تحت يمين، تحت شمال) ويطلعهم مستطيل */
function warp(src,pts,max=1600){
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let W=Math.max(len(pts[0],pts[1]),len(pts[3],pts[2])),H=Math.max(len(pts[0],pts[3]),len(pts[1],pts[2]));
  const k=Math.min(1,max/Math.max(W,H));W=Math.max(1,Math.round(W*k));H=Math.max(1,Math.round(H*k));
  const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=pts,dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3,den=dx1*dy2-dx2*dy1;
  const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den,a=x1-x0+g*x1,b=x3-x0+h*x3,e=y1-y0+g*y1,f=y3-y0+h*y3;
  const sw=src.width,sh=src.height,s=src.getContext('2d').getImageData(0,0,sw,sh).data,out=document.createElement('canvas');out.width=W;out.height=H;
  const o=out.getContext('2d'),img=o.createImageData(W,H),p=img.data;
  for(let j=0,n=0;j<H;j++){const v=(j+.5)/H;for(let i=0;i<W;i++,n+=4){const u=(i+.5)/W,z=g*u+h*v+1;
    const x=Math.min(sw-1.001,Math.max(0,(a*u+b*v+x0)/z-.5)),y=Math.min(sh-1.001,Math.max(0,(e*u+f*v+y0)/z-.5)),xi=x|0,yi=y|0,fx=x-xi,fy=y-yi,q=(yi*sw+xi)*4,r=q+sw*4;
    for(let c=0;c<3;c++)p[n+c]=(s[q+c]*(1-fx)+s[q+4+c]*fx)*(1-fy)+(s[r+c]*(1-fx)+s[r+4+c]*fx)*fy;p[n+3]=255}}
  o.putImageData(img,0,0);return out}

/* محرر الإيصال: تدوير + تعديل الميل + 4 أركان مستقلين */
function cropImage(src){return new Promise((done,fail)=>{const pic=new Image();pic.onerror=fail;pic.onload=()=>{
  const d=document.createElement('dialog');d.style.cssText='padding:14px;width:min(96vw,520px);max-height:96vh';
  d.innerHTML=`<b>✂️ حط الأربع نقط على أركان الإيصال</b><div style="text-align:center;margin:12px 0"><div data-stage dir="ltr" style="position:relative;display:inline-block;touch-action:none;user-select:none;line-height:0"><canvas data-view style="max-width:100%;max-height:52vh"></canvas><svg viewBox="0 0 1 1" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><path data-shade fill="#000" fill-opacity=".55" fill-rule="evenodd"/><polygon data-line fill="none" stroke="#42d39a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>${[0,1,2,3].map(i=>`<i data-h="${i}" style="position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:#42d39a55;border:3px solid #fff"></i>`).join('')}<canvas data-loupe width="220" height="220" hidden style="position:absolute;top:6px;width:110px;height:110px;border-radius:50%;border:3px solid #fff;pointer-events:none"></canvas></div></div><div style="display:flex;align-items:center;gap:10px"><small style="flex:0 0 auto">ميل: <span data-deg>0°</span></small><input data-fine type="range" min="-30" max="30" step=".5" value="0" dir="ltr" style="flex:1"></div><div class="row" style="margin:10px 0"><button type="button" class="s" data-turn="-1">↺ شمال</button><button type="button" class="s" data-turn="1">↻ يمين</button><button type="button" class="s" data-reset>إعادة</button></div><div class="row"><button type="button" data-ok>✅ تمام</button><button type="button" class="s" data-full>من غير قص</button><button type="button" class="s" data-no>إلغاء</button></div>`;
  document.body.appendChild(d);
  const q=s=>d.querySelector(s),view=q('[data-view]'),stage=q('[data-stage]'),loupe=q('[data-loupe]'),fine=q('[data-fine]'),hs=[...d.querySelectorAll('[data-h]')];
  const start=()=>[[.08,.08],[.92,.08],[.92,.92],[.08,.92]];let pts=start(),turn=0,drag=null;
  const turned=max=>{const a=(turn*90+ +fine.value)*Math.PI/180,k=Math.min(1,max/Math.max(pic.width,pic.height)),w=pic.width*k,h=pic.height*k,c=document.createElement('canvas');
    c.width=Math.round(Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)));c.height=Math.round(Math.abs(w*Math.sin(a))+Math.abs(h*Math.cos(a)));
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.translate(c.width/2,c.height/2);g.rotate(a);g.drawImage(pic,-w/2,-h/2,w,h);return c};
  const paint=()=>{const p=pts.map(x=>x.join(' ')).join(' L ');q('[data-shade]').setAttribute('d',`M0 0H1V1H0Z M ${p} Z`);q('[data-line]').setAttribute('points',pts.join(' '));hs.forEach((e,i)=>{e.style.left=pts[i][0]*100+'%';e.style.top=pts[i][1]*100+'%'})};
  const draw=()=>{const c=turned(1000);view.width=c.width;view.height=c.height;view.getContext('2d').drawImage(c,0,0);q('[data-deg]').textContent=fine.value+'°';paint()};
  const zoom=i=>{const[x,y]=pts[i],g=loupe.getContext('2d'),r=view.width*.07;loupe.hidden=false;loupe.style.left=x<.5?'auto':'6px';loupe.style.right=x<.5?'6px':'auto';
    g.fillStyle='#000';g.fillRect(0,0,220,220);g.drawImage(view,x*view.width-r,y*view.height-r,r*2,r*2,0,0,220,220);g.strokeStyle='#42d39a';g.lineWidth=3;g.beginPath();g.moveTo(110,80);g.lineTo(110,140);g.moveTo(80,110);g.lineTo(140,110);g.stroke()};
  const at=e=>{const b=view.getBoundingClientRect();return[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]};
  stage.onpointerdown=e=>{const i=e.target.dataset.h;if(i===undefined)return;e.preventDefault();stage.setPointerCapture(e.pointerId);drag={i:+i,from:at(e),was:[...pts[+i]]};zoom(+i)};
  stage.onpointermove=e=>{if(!drag)return;const[x,y]=at(e);pts[drag.i]=[0,1].map(k=>Math.min(1,Math.max(0,drag.was[k]+[x,y][k]-drag.from[k])));paint();zoom(drag.i)};
  stage.onpointerup=stage.onpointercancel=()=>{drag=null;loupe.hidden=true};
  fine.oninput=draw;
  d.querySelectorAll('[data-turn]').forEach(b=>b.onclick=()=>{turn=(turn+ +b.dataset.turn+4)%4;pts=start();draw()});
  q('[data-reset]').onclick=()=>{turn=0;fine.value=0;pts=start();draw()};
  const end=v=>{d.close();d.remove();done(v)};
  q('[data-ok]').onclick=()=>{const c=turned(2600),p=pts.map(([x,y])=>[x*c.width,y*c.height]);
    const side=p.map((a,i)=>{const b=p[(i+1)%4],n=p[(i+2)%4];return(b[0]-a[0])*(n[1]-b[1])-(b[1]-a[1])*(n[0]-b[0])});
    if(!side.every(v=>v>0))return alert('النقط متلخبطة. حطها على الأركان بالترتيب، أو دوس «إعادة».');
    end(warp(c,p).toDataURL('image/jpeg',.92))};
  q('[data-full]').onclick=()=>end(turned(2600).toDataURL('image/jpeg',.92));
  q('[data-no]').onclick=()=>end(null);
  d.oncancel=e=>{e.preventDefault();end(null)};
  d.showModal();draw()};pic.src=src})}

/* اختيار صورة الإيصال: من الهاتف أو الكاميرا */
function picker(box,initial){let img=initial||null;
  box.innerHTML=`<div data-prev></div><div class="row"><button type="button" class="s" data-from="0">🖼️ من الصور</button><button type="button" class="s" data-from="1">📷 تصوير</button></div><input type="file" accept="image/*" hidden><input type="file" accept="image/*" capture="environment" hidden>`;
  const inputs=box.querySelectorAll('input'),show=()=>{const p=box.querySelector('[data-prev]');p.innerHTML=img?`<img src="${img}" style="width:100%;max-height:180px;object-fit:contain"><button type="button" class="d mini" style="margin-bottom:8px">إزالة الصورة</button>`:'';if(img)p.querySelector('button').onclick=()=>{if(confirm('تشيل صورة الإيصال من المصروف؟')){img=null;show()}}};
  const form_=()=>box.closest('form')?.querySelector('[value=ok]')||$('addExpense');
  const edit=async src=>{const ok=form_();ok.disabled=true;try{const cut=await cropImage(src);if(cut){img=await shrink(cut,1300,.45,'grayscale(1) contrast(1.2)');show()}}catch(e){alert('الصورة مش مدعومة')}ok.disabled=false};
  box.querySelectorAll('[data-from]').forEach(b=>b.onclick=async()=>{if(b.dataset.from==='0'||!navigator.mediaDevices?.getUserMedia)return inputs[+b.dataset.from].click();
    const shot=await openCamera();if(shot==='system')inputs[1].click();else if(shot)edit(shot)});
  inputs.forEach(i=>i.onchange=async()=>{const f=i.files[0];if(!f)return;try{await edit(await shrink(await readFile(f),2600,.92))}catch(e){alert('الصورة مش مدعومة')}i.value=''});
  show();return()=>img}
let addPic;const resetAddPic=()=>addPic=picker($('receiptPick'));

/* الأقساط */
const instPaid=i=>(+i.down||0)+sum(live().filter(e=>+e.instId===i.id));
function addMonths(s,n){const[y,m,d]=s.split('-').map(Number),last=new Date(y,m+n,0).getDate();return ymd(new Date(y,m-1+n,Math.min(d,last)))}
const addDays=(s,n)=>{const[y,m,d]=s.split('-').map(Number);return ymd(new Date(y,m-1,d+n))};
function schedule(i){const fin=Math.max(0,i.total-(+i.down||0)),paid=instPaid(i)-(+i.down||0);let acc=0,cum=0;const out=[];
  const add=(n,part,date,amt)=>{cum+=amt;out.push({n,part,date,amt,left:Math.round(Math.min(amt,Math.max(0,cum-paid))*100)/100,done:paid>=cum-.5})};
  for(let n=0;n<Math.min(+i.months||0,600)&&acc<fin-.001;n++){const amt=n===i.months-1?fin-acc:Math.min(+i.monthly,fin-acc),date=addMonths(i.start,n);acc+=amt;
    if(+i.halves){const h=Math.round(amt*50)/100;add(n+1,'النص الأول',date,h);add(n+1,'النص التاني',addDays(date,+i.gap||15),Math.round((amt-h)*100)/100)}else add(n+1,'',date,amt)}
  return out}
const rowName=r=>'القسط '+r.n+(r.part?' - '+r.part:'');
function instForm(x){form(x?'تعديل قسط':'قسط جديد',[{k:'name',label:'اسم القسط',v:x?.name},{k:'total',label:'المبلغ الإجمالي',type:'number',v:x?.total},{k:'down',label:'المدفوع مقدماً (قبل التطبيق)',type:'number',v:x?.down||0},{k:'monthly',label:'مبلغ القسط الشهري (سيبه فاضي يتحسب)',type:'number',v:x?.monthly},{k:'months',label:'المدة بالشهور (سيبها فاضية تتحسب)',type:'number',v:x?.months},{k:'start',label:'تاريخ أول قسط',type:'date',v:x?.start||ymd()},{k:'halves',label:'طريقة الدفع',type:'select',options:[[0,'القسط مرة واحدة'],[1,'على نصين (نص أول ونص تاني)']],v:+x?.halves||0},{k:'gap',label:'النص التاني بعد الأول بكام يوم',type:'number',v:x?.gap||15}],v=>{
  const total=+v.total,down=+v.down||0,fin=total-down;let monthly=+v.monthly,months=Math.round(+v.months);
  if(!v.name.trim()||!(fin>0)||!v.start||!(monthly>0||months>0))return bad();
  if(!(months>0))months=Math.ceil(fin/monthly);if(!(monthly>0))monthly=Math.round(fin/months*100)/100;
  const o={name:v.name.trim(),total,down,monthly,months,start:v.start,halves:+v.halves,gap:+v.gap||15};x?Object.assign(find('insts',x.id),o):S.insts.push({id:uid(),...o})})}
function payInst(id){const i=find('insts',id),next=schedule(i).find(r=>!r.done);form('دفع '+i.name+(next?' · '+rowName(next):''),[{k:'amount',label:'المبلغ',type:'number',v:next?.left??i.monthly},{k:'pay',label:'الدفع',type:'select',options:payOpts,v:'cash'},{k:'date',label:'التاريخ',type:'date',v:ymd()},{k:'cut',label:'يتخصم من الرصيد؟ (ولو كاش من المحفظة كمان)',type:'select',options:cutOpts,v:1}],v=>{if(!(+v.amount>0))return bad();S.expenses.unshift({id:uid(),...(+v.cut?{}:{noCut:1}),desc:'قسط '+i.name+(next?' ('+rowName(next)+')':''),amount:+v.amount,pay:v.pay,category:'أقساط',placeId:null,date:v.date,notes:'',receipt:null,instId:i.id})})}

/* العرض */
const btns=(l,id)=>`<button class="s mini" data-edit="${l}" data-id="${id}">✏️</button> <button class="d mini" data-del="${l}" data-id="${id}">🗑️</button>`;
const item=(main,amt,l,id,extra='')=>`<div class="item">${extra}<div class="main">${main}</div><div class="side">${amt}${btns(l,id)}</div></div>`;
const empty=t=>`<div class="empty">${t}</div>`;
const live=()=>S.expenses.filter(x=>!x.off); /* المصروفات المحسوبة (من غير الموقوفة) */
const ord=x=>x.ord??x.id;
const byDate=(a,b)=>b.date.localeCompare(a.date)||ord(b)-ord(a);
const SORT={date:byDate,old:(a,b)=>byDate(b,a),high:(a,b)=>b.amount-a.amount||byDate(a,b),low:(a,b)=>a.amount-b.amount||byDate(a,b)};
function move(id,dir){const list=shown,i=list.findIndex(x=>x.id===id),x=list[i],y=list[i+dir];if(!y||y.date!==x.date)return alert('الترتيب بيتغير بين مصروفات نفس اليوم بس. لو عايز تنقله ليوم تاني عدّل تاريخه.');const a=ord(x),b=ord(y);x.ord=b;y.ord=a;save()}
let shown=[];
/* حركة التحويش في السجل (مش مصروف) */
/* رصيد الهدف بعد الحركة دي */
const goalAfter=x=>sum(S.savings.filter(y=>y.name===x.name&&(y.date<x.date||(y.date===x.date&&y.id<=x.id))));
const moveRow=x=>{const out=x.amount<0,t=out?`تم سحب ${money(-x.amount)} من «${x.name}»${+x.cut?' وإضافته للرصيد':''}`:`تم تحويش ${money(x.amount)} في «${x.name}»${+x.cut?' وخصمه من الرصيد':''}`;
  return item(`<b>${esc(t)}</b><small style="font-weight:700;color:var(--t)">المتبقي في «${esc(x.name)}»: ${money(goalAfter(x))}</small><small>💲 تحويش · ${x.date}</small>`,`<span class="amt" style="color:${out?'var(--g)':'#ffc53d'}">${out?'↩️ ':'💲 '}${money(Math.abs(x.amount))}</span>`,'savings',x.id)};
const row=x=>item(`${x.off?'<small>⏸️ موقوف، مش محسوب</small>':''}<b style="${x.off?'text-decoration:line-through':''}">${esc(x.desc)}</b><small>${esc(x.category)} · ${x.date}${x.time?' · 🕒 '+esc(x.time):''}${x.placeId?' · '+esc(pname(x.placeId)):''}${x.pay==='visa'?' · 💳 فيزا':''}${x.noCut?' · من غير خصم من الرصيد':''}</small>${x.notes?`<small>${esc(x.notes)}</small>`:''}${x.by?`<small style="font-size:10px;opacity:.75">التسجيل بواسطة ${esc(x.by)}</small>`:''}${ticks(x)}`,`<span class="amt" style="color:var(--r)">-${money(x.amount)}</span><button class="s mini" data-star="${x.id}" style="${x.fav?'color:#ffc53d':''}">${x.fav?'★':'☆'}</button> `,'expenses',x.id,`<button data-off="${x.id}" aria-label="${x.off?'رجّعه للحساب':'وقّفه من الحساب'}" style="background:none;padding:0;font-size:22px;flex:0 0 28px">${x.off?'⚪':'🟢'}</button>`+(x.receipt?`<img class="thumb" src="${x.receipt}" data-img="${x.id}">`:''));
function fill(id,list){const el=$(id),v=el.value;el.innerHTML=list.map(([a,b])=>`<option value="${esc(a)}">${esc(b)}</option>`).join('');if(list.some(x=>String(x[0])===v))el.value=v}
/* ✓ = دور على اللي مكتوب بالظبط: كلمة كاملة مش جزء من كلمة (طعم مش طعمية ولا مطعم) */
let exactQ='';
const tokens=s=>plain(s).replace(/[^\p{L}\p{N}\s.\-\/:]/gu,' ').split(/\s+/).filter(Boolean);
const hasExact=(arr,q)=>arr.some(v=>{const h=tokens(v);return h.some((_,i)=>q.every((w,j)=>h[i+j]===w||h[i+j]==='ال'+w))});
function records(){const words_=plain($('query').value).split(/\s+/).filter(Boolean),ex=!!exactQ&&exactQ===plain($('query').value).trim(),has=arr=>{if(ex)return hasExact(arr,tokens(exactQ));const h=plain(arr.join(' '));return words_.every(w=>h.includes(w))};
  $('exact').classList.toggle('s',!ex);$('exact').setAttribute('aria-pressed',ex);const c=$('fCat').value,p=$('fPlace').value,f=$('from').value,t=$('to').value;
  const a=S.expenses.filter(x=>has([x.desc,x.category,x.amount,x.date,x.notes,pname(x.placeId),x.by,x.time,x.pay==='visa'?'فيزا':'كاش'])&&(!c||x.category===c)&&(!p||String(x.placeId)===p)&&(!f||x.date>=f)&&(!t||x.date<=t));
  a.sort(SORT[$('sort').value]||byDate);shown=a;
  const moves=c||p?[]:S.savings.filter(x=>has([x.name,x.amount,x.date,x.amount<0?'سحب':'تحويش'])&&(!f||x.date>=f)&&(!t||x.date<=t));
  const all=[...a.map(x=>({...x,exp:true})),...moves.map(x=>({...x,amount:Math.abs(x.amount),raw:x}))].sort(SORT[$('sort').value]||byDate);
  $('recordList').innerHTML=(a.length?`<div class="stat" style="margin-top:10px"><small>${a.length} عملية</small><b>${money(sum(a.filter(x=>!x.off)))}</b></div>`:'')+(ex&&!all.length?empty('مفيش حاجة بالكلمة دي بالظبط'):'')+(all.map(r=>{if(!r.exp)return moveRow(r.raw);const x=a.find(y=>y.id===r.id),h=row(x);return $('sort').value==='date'?h.replace('<div class="side">',`<div style="display:flex;flex-direction:column;gap:3px"><button class="s mini" data-up="${x.id}" aria-label="لفوق">▲</button><button class="s mini" data-down="${x.id}" aria-label="لتحت">▼</button></div><div class="side">`):h}).join('')||empty('لا توجد نتائج'));
  $('clearSearch').hidden=!(words_.length||c||p||f||t);watchSeen()}
/* فترات سريعة */
function setRange(k){const n=new Date(),d=(y,m,day)=>ymd(new Date(y,m,day)),Y=n.getFullYear(),M=n.getMonth(),D=n.getDate();
  const r={all:['',''],day:[ymd(),ymd()],week:[d(Y,M,D-6),ymd()],month:[d(Y,M,1),d(Y,M+1,0)],prev:[d(Y,M-1,1),d(Y,M,0)]}[k];
  $('from').value=r[0];$('to').value=r[1];markRange();records()}
function markRange(){const f=$('from').value,t=$('to').value;document.querySelectorAll('[data-range]').forEach(b=>b.classList.remove('on'));if(!f&&!t)document.querySelector('[data-range=all]').classList.add('on')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-range]');if(b){setRange(b.dataset.range);b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}});
$('exact').onclick=()=>{const q=plain($('query').value).trim();if(!q)return $('query').focus();exactQ=exactQ===q?'':q;$('query').blur();records()};
$('clearSearch').onclick=()=>{exactQ='';$('query').value=$('fCat').value=$('fPlace').value='';setRange('all')};
['from','to'].forEach(k=>$(k).addEventListener('input',markRange));
/* السجل في الصفحة الرئيسية */
function homeLog(){const all=[...S.expenses.map(x=>({...x,exp:x})),...S.savings.map(x=>({...x,amount:Math.abs(x.amount),raw:x}))].sort(byDate);
  $('recent').innerHTML=all.slice(0,5).map(r=>r.raw?moveRow(r.raw):row(r.exp)).join('')||empty('لا توجد مصروفات');watchSeen()}
let chatSig='';
function chat(){const sig=JSON.stringify(S.chat);if(sig===chatSig)return;chatSig=sig;
  $('chatList').innerHTML=[...S.chat].sort((a,b)=>a.id-b.id).slice(-60).map(m=>`<div class="msg ${m.dev===DEV?'me':''}"><small>${esc(m.by)} · ${new Date(m.id).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'})}</small>${m.audio?`<audio controls data-audio="${m.id}"></audio>`:''}<div style="white-space:pre-wrap">${esc(m.text)}</div><button class="s mini" data-edit="chat" data-id="${m.id}">${m.audio?'✍️ كتابة':'✏️'}</button> <button class="s mini" data-use="${m.id}">➕ سجّله مصروف</button> <button class="d mini" data-del="chat" data-id="${m.id}">🗑️</button></div>`).join('')||empty('سجّل رسالة صوتية أو اكتب');
  document.querySelectorAll('[data-audio]').forEach(async a=>{const src=await getAudio(+a.dataset.audio);if(src)a.src=src})}
/* الحسبة: (البنكين + أخرى) - (تحويش الإيجار والوثيقة + الفيزا + أي خصم تاني) ويتقارن بالرصيد المتبقي. بتتحفظ وتتزامن */
const FIXED={1:['plus','رصيد بنك مصر'],2:['plus','رصيد البنك الأهلي'],5:['plus','أخرى'],6:['plus','في المحفظة دلوقتي'],7:['plus','التحصيل (ليك عند الناس)'],3:['minus','رصيد الإيجار من التحويش',/ايجار|اجار/],4:['minus','رصيد الوثيقة من التحويش',/وثيق/]};
let calcBase={rem:0,due:0},calcSig='';
const goalBal=n=>sum(S.savings.filter(x=>x.name===n));
/* «من غير تأثير» ما ينقصش الرصيد ولا المحفظة، بس بيفضل متجمع في خانة التحصيل في الحسبة */
const owed=()=>sum(S.lends.filter(x=>!x.got&&!+x.cut));
const lendsOpen=()=>sum(S.lends.filter(x=>!x.got));
function calcRows(){const fixed=[1,2,7,6,5,3,4].map(id=>{const[kind,label,match]=FIXED[id],r=find('bank',id)||{};
    return{id,kind,label:id===5?r.label||label:label,fixed:true,rename:id===5,auto:id===7,amount:r.amount,goal:match?(r.goal??goalNames().find(n=>match.test(plain(n)))??''):r.goal||''}});
  const w=wallet();if(w)fixed.find(r=>r.id===6).amount=w.now;
  const extra=S.bank.filter(x=>!FIXED[x.id]).sort((a,b)=>a.id-b.id);return[...fixed,...extra]}
const rowValue=r=>r.goal?goalBal(r.goal):+r.amount||0;
function calcRow(r){const name=r.fixed&&!r.rename?`<label style="margin:0">${r.label}</label>`:`<label style="margin:0">📝 اسم الخانة (كلام)</label><input data-k="label" value="${esc(r.label)}" placeholder="مثلاً: المحفظة">`,
    pick=r.kind==='minus'?`<select data-k="goal" style="margin-top:6px"><option value="">✍️ أكتب المبلغ</option>${goalNames().map(n=>`<option value="${esc(n)}" ${n===r.goal?'selected':''}>تحويش «${esc(n)}»</option>`).join('')}</select>`:'';
  return`<div data-row="${r.id}" style="margin-top:12px${r.fixed?'':';border:1px solid var(--line);border-radius:14px;padding:10px'}"><div style="display:flex;gap:6px;align-items:center"><div style="flex:1">${name}</div>${r.fixed?'':'<button type="button" class="d mini" data-crm aria-label="امسح الخانة">🗑️</button>'}</div>${pick}${r.fixed?'':'<label style="margin-top:6px">💵 المبلغ (ده اللي بيتحسب)</label>'}<input data-k="amount" type="number" inputmode="decimal" step=".01" placeholder="المبلغ" style="margin-top:6px">${r.auto&&lendsOpen()>owed()?`<small>ليك عند الناس كله ${money(lendsOpen())}، منهم ${money(lendsOpen()-owed())} اتخصموا من الرصيد فمش بيتجمعوا هنا</small>`:''}${r.id===6?`<small>بتقل مع كل دفع كاش، وبتزيد لما تحصّل كاش. وتقدر تعدل الرقم في أي وقت${wallet()?.spent||wallet()?.back?` · كتبت ${money(wallet().base)} ودفعت كاش ${money(wallet().spent)}${wallet().back?' وحصّلت '+money(wallet().back):''}`:''}</small>`:''}</div>`}
function calc(rem=calcBase.rem,due=calcBase.due){calcBase={rem,due};const rows=calcRows(),box=$('calc');
  const sig=JSON.stringify([rows.map(r=>[r.id,r.kind,r.goal]),goalNames(),owed(),lendsOpen(),wallet()]);
  if(sig!==calcSig&&!(document.activeElement?.tagName==='INPUT'&&box.contains(document.activeElement))){calcSig=sig;for(const k of['plus','minus'])$('c_'+k).innerHTML=rows.filter(r=>r.kind===k).map(calcRow).join('')}
  const tot={plus:0,minus:due};
  for(const r of rows){const el=box.querySelector(`[data-row="${r.id}"]`);if(!el)continue;const amt=el.querySelector('[data-k=amount]'),lab=el.querySelector('[data-k=label]');
    const fix=r.auto?owed():r.goal?goalBal(r.goal):null;amt.readOnly=fix!==null;amt.style.opacity=fix!==null?.7:1;if(document.activeElement!==amt)amt.value=fix??r.amount??'';
    if(lab&&document.activeElement!==lab)lab.value=r.label;
    tot[r.kind]+=fix!==null?fix:document.activeElement===amt?+amt.value||0:rowValue(r)}
  const total=Math.round((tot.plus-tot.minus)*100)/100,diff=Math.round((total-rem)*100)/100;
  $('cRem').textContent=money(rem);$('cPlus').textContent=money(tot.plus);$('cVisa').textContent=money(due);$('cMinus').textContent=money(tot.minus);
  $('cTotal').textContent=money(total);$('cTotal').style.color=total<0?'var(--r)':'var(--g)';
  $('cDiff').textContent=Math.abs(diff)<.005?'✅ مطابق للرصيد المتبقي':diff>0?'⚠️ معاك زيادة '+money(diff)+' عن الرصيد المتبقي':'⚠️ ناقص '+money(-diff)+' عن الرصيد المتبقي'}
function calcSet(id,k,v){let r=find('bank',id);if(!r){r={id,kind:FIXED[id]?.[0]};S.bank.push(r)}r[k]=v;if(id===6&&k==='amount')r.at=uid()}
$('calc').addEventListener('input',e=>{if(e.target.dataset.k==='amount')calc()});
$('calc').addEventListener('change',e=>{const el=e.target.closest('[data-row]'),k=e.target.dataset.k;if(!el||!k)return;const v=e.target.value;
  calcSet(+el.dataset.row,k,k==='amount'?(v===''?'':+v||0):v.trim());if(k==='goal')e.target.blur();save()});
$('calc').addEventListener('click',e=>{const add=e.target.closest('[data-cadd]'),rm=e.target.closest('[data-crm]');
  if(add){S.bank.push({id:uid(),kind:add.dataset.cadd,label:'',amount:'',goal:''});save()}
  else if(rm&&confirm('تمسح الخانة دي؟')){const id=+rm.closest('[data-row]').dataset.row;S.bank=S.bank.filter(x=>x.id!==id);save()}});
/* 👛 المحفظة: الرقم اللي بتكتبه، ناقص كل دفع كاش اتسجل بعده */
const walletSpent=at=>{const cash=x=>(x.pay||'cash')==='cash'&&x.id>at;return sum(live().filter(x=>cash(x)&&!x.noCut))+sum(S.lends.filter(x=>cash(x)&&+x.cut))+sum(S.planpays.filter(x=>cash(x)&&+x.cut))+sum(S.savings.filter(x=>x.debtId&&+x.cut&&x.pay==='cash'&&x.id>at))};
/* الفلوس اللي اتحصلت كاش بترجع المحفظة. اللي اديتها كاش من غير تأثير ما خرجتش منها أصلاً فما بتترجعش */
const walletBack=at=>sum(S.lends.filter(x=>x.got&&x.gotPay==='cash'&&x.gotAt>at&&(+x.cut?+x.gotCut:(x.pay||'cash')!=='cash')));
function wallet(){const r=find('bank',6);if(!r||r.amount===''||r.amount==null)return null;if(!r.at)r.at=Date.now();const spent=walletSpent(r.at),back=walletBack(r.at);return{base:+r.amount,spent,back,now:Math.round((r.amount-spent+back)*100)/100}}
/* تنبيه في الرئيسية لو الحسبة مش مطابقة، وبيتمسح لحد ما الفرق يتغير */
function calcWarn(rem,due){const box=$('calcWarn');let diff=0;
  if(S.bank.some(x=>x.amount!==''&&x.amount!=null)){const t={plus:0,minus:due};for(const r of calcRows())t[r.kind]+=r.auto?owed():r.goal?goalBal(r.goal):+r.amount||0;diff=Math.round((t.plus-t.minus-rem)*100)/100}
  let hid='';try{hid=localStorage.getItem('msr_calc_hide')||''}catch(e){}
  box.innerHTML=Math.abs(diff)<.005||hid===String(diff)?'':`<div class="card" style="border-color:#ffc53d;display:flex;gap:8px;align-items:center"><div data-go="calc" style="flex:1"><b>⚠️ الحسبة مش مطابقة</b><br><small>${diff>0?'معاك زيادة '+money(diff):'ناقص '+money(-diff)} عن الرصيد المتبقي</small></div><button type="button" class="s mini" data-cwx="${diff}" aria-label="امسح التنبيه">✖</button></div>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-cwx]');if(!t)return;try{localStorage.setItem('msr_calc_hide',t.dataset.cwx)}catch(e){}$('calcWarn').innerHTML=''});

/* وإنت بتكتب تصنيف أو مكان جديد: يوريك الموجود الشبيه */
const taken=(names,n)=>names.some(x=>plain(x).trim()===plain(n).trim());
function suggest(input,anchor,names){const box=document.createElement('small');box.style.cssText='display:block;margin:6px 0';box.dataset.hint=input.id;anchor.after(box);
  const paint=()=>{const q=plain(input.value).trim(),all=names(),hit=q?all.filter(n=>plain(n).includes(q)):[];
    box.innerHTML=hit.length?(taken(all,input.value)?'<b style="color:var(--r)">⛔ موجود بالفعل</b> · ':'🔍 موجود شبيه: ')+hit.slice(0,8).map(esc).join(' ، '):''};
  input.addEventListener('input',paint);return paint}
suggest($('catName'),$('catName').parentElement,()=>cats().map(c=>c[1]));
suggest($('placeName'),$('placeName').closest('.row')||$('placeName'),()=>S.places.map(p=>p.name));
const clearHint=id=>{const b=document.querySelector(`[data-hint="${id}"]`);if(b)b.innerHTML=''};

/* 📤 مشاركة الصفحة المفتوحة كصورة، زي سكرين شوت للصفحة كلها */
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const asData=async src=>{if(src.startsWith('data:'))return src;const i=await loadImg(src),c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/jpeg',.85)};
async function pageShot(){const sec=document.querySelector('.page.active'),width=document.documentElement.clientWidth;
  const body=document.createElement('body');body.dir=document.documentElement.dir||'rtl';
  const copy=el=>{const c=el.cloneNode(true),from=el.querySelectorAll('input,select,textarea');
    c.querySelectorAll('input,select,textarea').forEach((x,i)=>{const o=from[i];if(x.tagName==='SELECT')[...x.options].forEach((p,j)=>p.toggleAttribute('selected',j===o.selectedIndex));else if(x.tagName==='TEXTAREA')x.textContent=o.value;else if(x.type!=='file')x.setAttribute('value',o.value)});return c};
  const main=document.createElement('main');main.className=document.querySelector('main').className;main.appendChild(copy(sec));
  const nav=copy(document.querySelector('.nav'));nav.style.position='static';
  body.append(copy(document.querySelector('header')),main,nav);
  body.style.cssText=`width:${width}px;margin:0;padding:0;background:none`;
  const host=document.createElement('div');host.style.cssText='position:absolute;left:-10000px;top:0';const probe=document.createElement('div');probe.style.width=width+'px';probe.append(...body.childNodes);host.appendChild(probe);document.body.appendChild(host);
  probe.querySelectorAll('*').forEach(el=>{if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.tagName!=='TEXTAREA'){el.style.maxHeight='none';el.style.height='auto'}});
  const box=probe.getBoundingClientRect(),height=Math.min(12000,Math.ceil(box.height));
  const ends=q=>[...probe.querySelectorAll(q)].map(e=>e.getBoundingClientRect()).filter(r=>r.height).map(r=>Math.ceil(r.bottom-box.top)+2);
  const cuts=[ends('.item,.card'),ends('.stat,.row,.chips,.bar,h2,small,button,tr')];const heads=[...probe.querySelectorAll('.card')].filter(e=>e.querySelector(':scope>h2')).map(e=>Math.floor(e.getBoundingClientRect().top-box.top)-6).filter(v=>v>0&&v<height).slice(1);body.append(...probe.childNodes);host.remove();
  for(const img of body.querySelectorAll('img')){try{img.setAttribute('src',await asData(img.getAttribute('src')))}catch(e){img.remove()}}
  const css=[...document.styleSheets].flatMap(s=>{try{return[...s.cssRules].map(r=>r.cssText)}catch(e){return[]}}).join('\n').replace(/url\((?!["']?data:)[^)]*\)/g,'none');
  const style=document.createElement('style');style.textContent=css;body.prepend(style);
  const root=(document.documentElement.getAttribute('style')||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" data-skin="${document.documentElement.dataset.skin||''}" style="${root}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(body)}</foreignObject></svg>`;
  const pic=await loadImg('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
  const k=Math.min(2.75,Math.sqrt(15e6/(width*height))),c=document.createElement('canvas');c.width=Math.round(width*k);c.height=Math.round(height*k);const g=c.getContext('2d');g.scale(k,k);
  g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#0b1220';g.fillRect(0,0,width,height);
  const bg=/url\("?(.*?)"?\)/.exec(document.body.style.backgroundImage);
  if(bg)try{const i=await loadImg(bg[1]),h=Math.max(innerHeight,1),s=Math.max(width/i.width,h/i.height);for(let y=0,n=0;y<height;y+=h,n++){g.save();g.beginPath();g.rect(0,y,width,h);g.clip();if(n%2){g.translate(0,2*y+h);g.scale(1,-1)}g.drawImage(i,(width-i.width*s)/2,y+(h-i.height*s)/2,i.width*s,i.height*s);g.restore()}}catch(e){}
  g.drawImage(pic,0,0,width,height);
  /* القص بين الأقسام الرئيسية، فكل قسم بعنوانه يطلع كامل. القسم الأطول من الحد بس هو اللي يتقص بين سطوره */
  const max=Math.round(width*1.9),tall=Math.round(width*2.6),edges=[0];
  for(const next of[...heads,height]){let y=edges.at(-1);
    while(next-y>tall){let end=y+max;for(const list of cuts){const fit=list.filter(v=>v>y+max*.6&&v<=y+max);if(fit.length){end=Math.max(...fit);break}}edges.push(y=end)}
    edges.push(next)}
  const parts=[];
  for(let i=0;i<edges.length-1;){const y=edges[i];let j=i+1;while(j+1<edges.length&&edges[j+1]-y<=max)j++;const end=edges[j];i=j;
    const p=document.createElement('canvas');p.width=c.width;p.height=Math.round(end*k)-Math.round(y*k);p.getContext('2d').drawImage(c,0,-Math.round(y*k));
    parts.push(await new Promise(ok=>p.toBlob(ok,'image/jpeg',.9)))}
  return parts}
$('sharePage').onclick=async()=>{const id=document.querySelector('.page.active').id;let files;
  try{files=(await pageShot()).map((b,i,all)=>new File([b],`Masroofat_${id}_${ymd()}${all.length>1?'_'+(i+1):''}.jpg`,{type:'image/jpeg'}))}catch(e){return alert('مقدرتش أعمل الصورة. خد سكرين شوت من التليفون.')}
  if(navigator.canShare?.({files})){try{await navigator.share({files})}catch(e){if(e.name!=='AbortError')saveShare(files)}}else saveShare(files)};
function saveShare(files){files.forEach((file,i)=>setTimeout(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)},i*400));toast_(files.length>1?files.length+' صور اتحفظوا في التنزيلات، ابعتهم من الواتس':'الصورة اتحفظت في التنزيلات، ابعتها من الواتس')}


function render(){
  const cash=sum(live().filter(x=>x.pay!=='visa')),visa=sum(live().filter(x=>x.pay==='visa')),paid=sum(S.visapays),inc=sum(S.incomes),all=cash+visa,due=visa+lendVisa()+planVisa()-paid;
  const rem=S.budget+inc-all+noCutSum()-sum(S.savings.filter(x=>+x.cut))+lendNet()-planCut(),month=ymd().slice(0,7);
  $('remaining').textContent=money(rem);$('remaining').style.color=rem<0?'var(--r)':'var(--g)';
  $('stats').innerHTML=[['الفلوس المضافة',inc],['إجمالي المصروفات',all],['مصروفات الشهر',sum(live().filter(x=>x.date.startsWith(month)))]].map(([a,b])=>`<div class="stat"><small>${a}</small><b>${money(b)}</b></div>`).join('');
  oweBox(due);
  if(document.activeElement!==$('budget'))$('budget').value=S.budget||'';
  $('visaDue').textContent=money(due);
  $('visaList').innerHTML=S.visapays.slice().sort((a,b)=>b.id-a.id).slice(0,5).map(x=>item(`<b>سداد</b><small>${x.date}</small>`,`<span class="amt">${money(x.amount)}</span>`,'visapays',x.id)).join('');
  $('incomeList').innerHTML=S.incomes.slice().sort((a,b)=>b.id-a.id).map(x=>item(`<b>${esc(x.source)}</b><small>${x.date} ${esc(x.notes)}</small>`,`<span class="amt" style="color:var(--g)">+${money(x.amount)}</span>`,'incomes',x.id)).join('');
  const ex=S.expenses.slice().sort(byDate);S.expenses=ex;
  homeLog();
  fill('category',catOpts());fill('placeCat',[['','من غير تصنيف ثابت'],...catOpts()]);fill('fCat',[['','الكل'],...catOpts()]);fill('placeSelect',placeOpts());fill('fPlace',[['','الكل'],...placeOpts().slice(1)]);
  $('catList').innerHTML=cats().map(([id,n])=>item(esc(n),'','cats',id)).join('');
  $('placeList').innerHTML=S.places.map(p=>{const a=live().filter(x=>+x.placeId===p.id);return`<div class="card">${item(`<b>${esc(p.emoji)} ${esc(p.name)}</b><small>${p.category?esc(p.category)+' · ':''}${a.length} تعاملات · ${money(sum(a))}</small>`,'','places',p.id)}<button class="s mini" data-place="${p.id}">عرض التعاملات</button></div>`}).join('');
  $('noteList').innerHTML=S.notes.slice().sort((a,b)=>b.id-a.id).map(n=>`<div class="card">${item(`<b>${esc(n.title)}</b><small>${esc(n.date)}</small><div style="white-space:pre-wrap">${esc(n.body)}</div>`,'','notes',n.id)}</div>`).join('')||empty('لا توجد ملاحظات');
  const open=new Set([...document.querySelectorAll('#instList details[open]')].map(d=>d.dataset.id));
  $('instList').innerHTML=S.insts.map(i=>{const p=instPaid(i),sc=schedule(i),next=sc.find(r=>!r.done);return`<div class="card">${item(`<b>${esc(i.name)}</b><small>الإجمالي ${money(i.total)} · القسط ${money(i.monthly)} · ${+i.months} شهر</small>`,'','insts',i.id)}<div class="bar"><i style="width:${Math.min(100,p/i.total*100)}%"></i></div><div class="row"><div class="stat"><small>المدفوع</small><b>${money(p)}</b></div><div class="stat"><small>المتبقي</small><b>${money(Math.max(0,i.total-p))}</b></div></div><small>${next?'الجاي: '+rowName(next)+' · '+money(next.left)+' · '+next.date+(next.date<ymd()?' ⚠️ متأخر':''):'✅ خلص'}</small>${next?`<button class="wide" data-payinst="${i.id}">${+i.halves?'دفعت '+next.part:'دفعت قسط'}</button>`:''}<details data-id="${i.id}" ${open.has(String(i.id))?'open':''}><summary>جدول الأقساط</summary>${sc.map(r=>`<div class="item"><div class="main">${rowName(r)}<small>${r.date}</small></div><div>${money(r.amt)} ${r.done?'✅':'⏳'}</div></div>`).join('')}</details></div>`}).join('')||empty('لا توجد أقساط');
  $('receiptGrid').innerHTML=ex.filter(x=>x.receipt).map(x=>`<div class="stat"><img src="${x.receipt}" data-img="${x.id}" style="width:100%;height:110px;object-fit:cover"><small>${esc(x.desc)} · ${x.date}</small></div>`).join('')||empty('لا توجد صور');
  const g={};ex.filter(x=>!x.off).forEach(x=>g[x.category]=(g[x.category]||0)+x.amount);
  $('chart').innerHTML=Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="row"><span>${esc(k)}</span><b style="text-align:end">${money(v)}</b></div><div class="bar"><i style="width:${v/all*100}%"></i></div>`).join('')||empty('لا توجد بيانات');
  calc(rem,due);calcWarn(rem,due);debts();lends();plans();later();credit(due);feed();extras();records();chat()}
let page='home';history.replaceState({p:'home'},'');
function go(id){if(id===page)return scrollTo(0,0);history.pushState({p:id},'');show(id)}
addEventListener('popstate',e=>{const d=$('dlg');if(d.open)d.close();show(e.state?.p||'home')});
$('back').onclick=()=>history.back();
$('undo').onclick=()=>{if(confirm('تتراجع عن آخر خطوة؟'))undo()};
function show(id){page=id;$('back').hidden=id==='home';document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.go===id));scrollTo(0,0)}

document.addEventListener('click',e=>{const t=e.target.closest('[data-go],[data-edit],[data-del],[data-payinst],[data-place],[data-img],[data-use],[data-emoji],[data-payrec],[data-buy],[data-star],[data-fav],[data-off],[data-up],[data-down]');if(!t)return;const d=t.dataset,id=+d.id;
  if(d.go){if(d.go==='add'&&fromChat){$('date').value=ymd();$('etime').value='';fromChat=false}go(d.go)}
  else if(d.edit)EDIT[d.edit](d.edit==='cats'?null:find(d.edit,id),id);
  else if(d.del){if(!confirm('متأكد من الحذف؟'))return;if(d.del==='cats')setCat(id,{removed:true});else{S[d.del]=S[d.del].filter(x=>x.id!==id);if(d.del==='plans')S.planpays=S.planpays.filter(x=>+x.planId!==id);if(d.del==='paydays'){S.incomes=S.incomes.filter(x=>x.payId!==id);S.debts=S.debts.filter(x=>x.payId!==id||debtPaid(x))}}save()}
  else if(d.payinst)payInst(+d.payinst);
  else if(d.payrec)payRecur(+d.payrec);
  else if(d.star)toggleStar(+d.star);
  else if(d.up)move(+d.up,-1);
  else if(d.down)move(+d.down,1);
  else if(d.off){const x=find('expenses',d.off);x.off=x.off?0:1;save()}
  else if(d.fav)useFav(+d.fav);
  else if(d.buy)buyShop(+d.buy);
  else if(d.place){go('records');$('fPlace').value=d.place;records()}
  else if(d.img){const x=find('expenses',d.img),dl=$('dlg');dl.onclose=null;dl.innerHTML=`<form method="dialog"><img src="${x.receipt}" style="width:100%"><button class="wide">إغلاق</button></form>`;dl.showModal()}
  else if(d.use){const m=find('chat',d.use);go('add');picked_.clear();$('date').value=ymd(new Date(m.id));$('etime').value=hm(new Date(m.id));fromChat=true;fillSpeech(m.text||'');if(!m.text)$('guessHint').textContent='🎤 التسجيل لسه من غير كتابة. ارجع للشات ودوس ✍️ كتابة، أو اكتب البيان هنا.'}
  else if(d.emoji)$('placeEmoji').value=d.emoji});

let fromChat=false;$('nowTime').onclick=()=>$('etime').value=hm(new Date());
$('saveBudget').onclick=()=>{S.budget=Math.max(0,+$('budget').value||0);$('budget').blur();save()};
$('addIncome').onclick=()=>{const a=+$('inAmount').value,what=$('inSource').value.trim();if(!(a>0))return bad();if(!what)return alert('اكتب إيه هي الفلوس');
  if(/^(ال)?(مرتب|قبض|راتب)$/.test(plain(what)))return alert('المرتب سجّله من «تم القبض» عشان ما يتحسبش مرتين');S.incomes.push({id:uid(),amount:a,source:what,notes:$('inNotes').value.trim(),date:ymd()});$('inAmount').value=$('inSource').value=$('inNotes').value='';save()};
$('visaPay').onclick=()=>{const due=sum(live().filter(x=>x.pay==='visa'))+lendVisa()+planVisa()-sum(S.visapays);if(!(due>0))return alert('مفيش مبلغ مستحق');form('سداد الفيزا',[{k:'amount',label:'المبلغ اللي سددته',type:'number',v:Math.round(due*100)/100}],v=>{if(!(+v.amount>0))return bad();S.visapays.push({id:uid(),amount:+v.amount,date:ymd()})})};
function shrink(src,max,q=.7,filter){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);if(filter)g.filter=filter;g.drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',q))};i.onerror=rej;i.src=src})}
const readFile=f=>new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)});
$('addExpense').onclick=async()=>{const desc=$('desc').value.trim(),a=+$('amount').value;if(!desc||!(a>0))return bad();const img=addPic();
  S.expenses.unshift({id:uid(),desc,amount:a,pay:$('pay').value,category:$('category').value,placeId:+$('placeSelect').value||null,date:$('date').value||ymd(),time:$('etime').value,notes:$('enotes').value.trim(),receipt:img});
  if(rcptIds.length&&$('enotes').value.includes('🧾 رسيت'))S.shop=S.shop.filter(i=>!rcptIds.includes(i.id));rcptIds=[];$('enotes').rows=2;
  $('etime').value='';fromChat=false;picked_.clear();$('placeSelect').value='';$('guessHint').textContent='';
  ['desc','amount','enotes'].forEach(k=>$(k).value='');resetAddPic();$('pay').value='cash';$('date').value=ymd();go('home');save()};
$('addCat').onclick=()=>{const n=$('catName').value.trim();if(!n)return;if(taken(cats().map(c=>c[1]),n))return alert('التصنيف ده موجود بالفعل');setCat(uid(),{name:n});$('catName').value='';clearHint('catName');save()};
$('addPlace').onclick=()=>{const n=$('placeName').value.trim();if(!n)return bad();if(taken(S.places.map(p=>p.name),n))return alert('المكان ده موجود بالفعل');clearHint('placeName');S.places.push({id:uid(),name:n,emoji:$('placeEmoji').value.trim()||'🏪',category:$('placeCat').value});$('placeName').value=$('placeCat').value='';save()};
$('emojiChips').innerHTML=[...'🛒💊🥬🥩🏪⛽🍞🏫🔧🍗🐟☕👕👟💡💧📱🚕🏥🎁🐱💈🧸🍕'].filter(c=>c.trim()).map(c=>`<button data-emoji="${c}">${c}</button>`).join('');
$('payday').onclick=payday;$('favQuery').addEventListener('input',favorites);$('addNote').onclick=()=>noteForm();$('addRecur').onclick=()=>recurForm();$('addGoal').onclick=()=>goalForm();$('splitSave').onclick=splitForm;
$('addShop').onclick=()=>{const n=$('shopName').value.trim();if(!n)return;S.shop.push({id:uid(),name:n,done:false,placeId:+$('shopPlace').value||null});$('shopName').value='';save()};$('addInst').onclick=()=>instForm();
linkPlace($('placeSelect'),$('category'));

/* تسجيل مكان أو تصنيف جديد من جوه شاشة المصروف من غير ما تسيبها */
const sameName=(names,n)=>names.find(x=>plain(x).trim()===plain(n).trim());
function addCategory(n){const old=sameName(cats().map(c=>c[1]),n);if(old)return old;setCat(uid(),{name:n});return n}
function newPlace(name){form('مكان جديد',[{k:'name',label:'اسم المكان',v:name||''},{k:'emoji',label:'الرمز (أي إيموجي)',v:'🏪'},{k:'category',label:'التصنيف المربوط بالمكان',type:'select',options:[['','من غير تصنيف ثابت'],...catOpts()],v:$('category').value},{k:'newCat',label:'أو اكتب تصنيف جديد (لو مش موجود فوق)',v:''}],v=>{
  const n=v.name.trim();if(!n)return bad();const cat=v.newCat.trim()?addCategory(v.newCat.trim()):v.category;
  let p=S.places.find(x=>plain(x.name).trim()===plain(n).trim());
  if(p)toast_('المكان ده متسجل قبل كده، واخترته لك');else S.places.push(p={id:uid(),name:n,emoji:v.emoji.trim()||'🏪',category:cat});
  save();$('placeSelect').value=p.id;$('category').value=p.category||cat||$('category').value;picked_.add('placeSelect');return false})}
function newCategory(){form('تصنيف جديد',[{k:'name',label:'اسم التصنيف',v:''},{k:'placeId',label:'اربطه بمكان (هيتطبق على مصاريف المكان القديمة كمان)',type:'select',options:[['','من غير ربط'],...placeOpts().slice(1)],v:$('placeSelect').value}],v=>{
  if(!v.name.trim())return bad();const cat=addCategory(v.name.trim()),p=find('places',+v.placeId);
  if(p){p.category=cat;applyPlaceCat(p)}
  save();if(p){$('placeSelect').value=p.id;picked_.add('placeSelect')}$('category').value=cat;picked_.add('category');return false});
}
$('newPlaceBtn').onclick=()=>newPlace();$('newCatBtn').onclick=newCategory;
$('desc').addEventListener('change',()=>applyGuess($('desc').value));
['query','fCat','fPlace','from','to','sort'].forEach(k=>$(k).addEventListener('input',records));

/* نسخة احتياطية */
function dl(text,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const stamp=()=>{const d=new Date();return`${ymd(d)}_${pad(d.getHours())}-${pad(d.getMinutes())}`};
$('backup').onclick=()=>dl(JSON.stringify({exportedAt:new Date().toLocaleString('ar-EG'),...S},null,2),`Masroofat_${stamp()}.json`,'application/json');
$('restoreBtn').onclick=()=>$('restoreFile').click();
$('restoreFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const v=JSON.parse(await f.text());if(!Array.isArray(v.expenses))throw 0;if(confirm('استبدال البيانات الحالية بالنسخة'+(v.exportedAt?' بتاريخ '+v.exportedAt:'')+'؟')){S=normalize(v);save()}}catch(x){alert('ملف غير صالح')}e.target.value=''};
$('csv').onclick=()=>dl('\ufeff'+[['البيان','المبلغ','الدفع','التصنيف','المكان','التاريخ','الوقت','بواسطة','ملاحظات'],...live().map(x=>[x.desc,x.amount,x.pay==='visa'?'فيزا':'كاش',x.category,pname(x.placeId),x.date,x.time,x.by,x.notes])].map(r=>r.map(v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'}).join(',')).join('\r\n'),`Masroofat_${stamp()}.csv`,'text/csv;charset=utf-8');

/* الشكل (لكل تليفون لوحده) */
const THEMES={'دهبي ليلي':['#111114','#1e1f23','#2b2d32','#43454c','#f5f3ee','#a9a8a4'],'دهبي نهاري':['#e4e5e8','#ffffff','#efede6','#d6cbb0','#1f2026','#5f6068'],'كحلي':['#0b1220','#141f31','#1d2b40','#2b3b52','#f4f7fb','#a4b1c3'],'أسود':['#000000','#101010','#1c1c1c','#303030','#f5f5f5','#a0a0a0'],'بنفسجي':['#140b24','#221338','#321d50','#482c70','#f7f2ff','#bba9d6'],'وردي':['#fff0f4','#ffffff','#ffe3ea','#f3c2cf','#3a1420','#8a5c69'],'فاتح':['#f3f5f9','#ffffff','#e9eef6','#d5dde9','#14213d','#5b6880']};
let look={};try{look=JSON.parse(localStorage.getItem('msr_look'))||{}}catch(e){}
/* الثيم الدهبي (ليلي ونهاري) هو الأساسي. مرة واحدة بننقل أي تليفون عليه */
const SKINS={'دهبي ليلي':{g:'#f2bd45',bg:'gold-night.jpg',skin:'gold'},'دهبي نهاري':{g:'#8a5f00',bg:'gold-day.jpg',skin:'gold day'},'كحلي':{g:'#42d39a',bg:'bg.jpg',skin:''}};
if(!look.gold){look={gold:1,theme:'دهبي ليلي'};try{localStorage.setItem('msr_look',JSON.stringify(look))}catch(e){}}
function applyLook(){const root=document.documentElement,r=root.style,name=THEMES[look.theme]?look.theme:'دهبي ليلي',k=SKINS[name]||{g:'#42d39a',bg:'',skin:''};
  THEMES[name].forEach((c,i)=>r.setProperty(['--bg','--p','--p2','--line','--t','--m'][i],c));r.setProperty('--g',look.accent||k.g);root.dataset.skin=k.skin;
  const bg=look.bg||k.bg;document.body.style.backgroundImage=bg?`url(${bg})`:'';document.querySelector('meta[name=theme-color]').content=THEMES[name][1];
  $('theme').value=name;$('accent').value=look.accent||k.g}
function setLook(o){look={...look,...o};try{localStorage.setItem('msr_look',JSON.stringify(look))}catch(e){alert('الصورة كبيرة، جرّب غيرها')}applyLook()}
$('theme').innerHTML=Object.keys(THEMES).map(k=>`<option>${k}</option>`).join('');
$('theme').onchange=e=>setLook({theme:e.target.value,accent:'',bg:''});$('accent').oninput=e=>setLook({accent:e.target.value});
$('bgFile').onchange=async e=>{const f=e.target.files[0];if(f)try{setLook({bg:await shrink(await readFile(f),1200,.6)})}catch(x){alert('الصورة مش مدعومة')}};
$('resetLook').onclick=()=>{look={gold:1};setLook({theme:'دهبي ليلي'})};

/* الصوت */
const DEV=(()=>{let d;try{d=localStorage.getItem('msr_dev')}catch(e){}d=d||Math.random().toString(36).slice(2,10);try{localStorage.setItem('msr_dev',d)}catch(e){}return d})();
const okAudio=v=>typeof v==='string'&&/^data:audio\/[a-z0-9]+(;codecs=[a-z0-9.]+)?;base64,[A-Za-z0-9+\/=]+$/i.test(v);
const idb=new Promise((res,rej)=>{const r=indexedDB.open('msr_audio',1);r.onupgradeneeded=()=>r.result.createObjectStore('a');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=async(mode,fn)=>{const db=await idb;return new Promise((res,rej)=>{const q=fn(db.transaction('a',mode).objectStore('a'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
let fetchAudio=async()=>null;
const putAudio=(id,v)=>tx('readwrite',s=>s.put(v,id));
async function getAudio(id){try{let v=await tx('readonly',s=>s.get(id));if(!v){v=await fetchAudio(id);if(okAudio(v))await putAudio(id,v);else v=null}return v}catch(e){return null}}
const myName=()=>{try{return JSON.parse(localStorage.getItem('msr_sync_cfg'))?.name||'أنا'}catch(e){return'أنا'}};
/* 🔔 سجل الإشعارات: إشعارات المزامنة المحفوظة (فيها التعديل والحذف) + كل العمليات المسجلة من قبلها */
const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let feedEvents=jget('msr_feed',{}),feedSeen=jget('msr_notif_seen',null),feedMax=60;
if(feedSeen===null){feedSeen=Date.now();jset('msr_notif_seen',feedSeen)}
const FEED={ /* القائمة: [كلمة بتميز إشعارها، النص] */
  expenses:['مصروف «',x=>`مصروف «${x.desc}» بمبلغ ${money(x.amount)}`],incomes:['فلوس (',x=>x.payId?null:`فلوس (${x.source}) ${money(x.amount)}`],
  paydays:['سجل قبض',x=>`قبض ${money(x.amount)}`],visapays:['سداد فيزا',x=>`سداد فيزا ${money(x.amount)}`],
  savings:['تحويش «',x=>`${x.amount<0?'سحب من':'تحويش'} «${x.name}» ${money(Math.abs(x.amount))}`],goals:['هدف تحويش',x=>`هدف تحويش «${x.name}»`],
  lends:['تحصيل «',x=>`تحصيل «${x.service}» من ${x.who} ${money(x.amount)}${x.got?' (اتحصلت)':''}`],
  plans:['مشتريات بالدفعات «',x=>`مشتريات بالدفعات «${x.item}» من ${x.shop} ${money(x.amount)}`],planpays:['دفعة ',x=>`دفعة ${money(x.amount)} لـ «${S.plans.find(p=>p.id===+x.planId)?.shop||''}»`],
  later:['مصروف مؤجل «',x=>`مصروف مؤجل «${x.desc}» بمبلغ ${money(x.amount)}`],credit:['حد ائتماني «',x=>x.name?`حد ائتماني «${x.name}» ${money(x.amount)} × ${x.count}`:null],
  insts:['قسط «',x=>`قسط «${x.name}»`],recur:['مصروف شهري',x=>`مصروف شهري «${x.name}»`],shop:['في المشتريات',x=>`في المشتريات «${x.name}»`],
  notes:['ملاحظة «',x=>`ملاحظة «${x.title}»`],chat:['بعت ',x=>x.audio?'رسالة صوتية 🎤':'رسالة: '+x.text]};
function feedList(){
  const ev=Object.entries(feedEvents).filter(([,e])=>!/: (أضاف|عدّل|حذف) مصروف متكرر /.test(e.msg)).map(([id,e])=>({t:+id,msg:String(e.msg),dev:e.dev,used:false})),out=[...ev];
  const near=new Map();for(const e of ev){const k=Math.floor(e.t/2e4);near.set(k,[...(near.get(k)||[]),e])}
  for(const[list,[mark,text]]of Object.entries(FEED))for(const x of S[list]){
    let t=+x.id;if(!(t>15e11&&t<Date.now()+864e5))t=x.date?new Date(x.date+'T12:00').getTime():0;
    const m=text(x);if(!m)continue;const k=Math.floor(t/2e4);
    const twin=[k-1,k,k+1].flatMap(i=>near.get(i)||[]).find(e=>!e.used&&Math.abs(e.t-t)<15000&&e.msg.includes(mark)&&!/: (عدّل|حذف) /.test(e.msg));
    if(twin){twin.used=true;continue}
    out.push({t,msg:(x.by?x.by+': ':'')+m,dev:x.dev,date:x.date})}
  return out.sort((a,b)=>b.t-a.t)}
function feed(){
  const all=feedList(),fresh=all.filter(x=>x.t>feedSeen&&x.dev&&x.dev!==DEV).length,badge=$('bellCount');badge.hidden=!fresh;badge.textContent=fresh>99?'99+':fresh;
  if(!$('notif').classList.contains('active'))return;
  const q=plain($('notifQuery').value),list=q?all.filter(x=>plain(x.msg).includes(q)):all;let day='';
  $('notifList').innerHTML=list.slice(0,feedMax).map(x=>{const d=new Date(x.t),k=x.t?ymd(d):'من غير تاريخ',head=k!==day?`<h3 style="margin:16px 0 4px">${k===ymd()?'النهارده':k}</h3>`:'';day=k;
    return`${head}<div class="item"><div class="main"><div style="white-space:pre-wrap;${x.t>Math.max(feedPrev,0)&&x.dev&&x.dev!==DEV?'font-weight:700':''}">${x.t>feedPrev&&x.dev&&x.dev!==DEV?'🔵 ':''}${esc(x.msg)}</div><small>${x.t?d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}):''}${x.date&&x.date!==k?' · بتاريخ '+x.date:''}</small></div></div>`}).join('')||empty('مفيش إشعارات');
  $('notifMore').hidden=list.length<=feedMax;
  const last=Math.max(Date.now(),...all.map(x=>x.t));if(last>feedSeen){feedSeen=last;jset('msr_notif_seen',last);badge.hidden=true}}
let feedPrev=feedSeen;
function addEvents(ev){Object.assign(feedEvents,ev);const keep=Object.keys(feedEvents).sort().slice(-2000);feedEvents=Object.fromEntries(keep.map(k=>[k,feedEvents[k]]));jset('msr_feed',feedEvents)}
$('bell').onclick=async()=>{feedPrev=feedSeen;feedMax=60;$('notifQuery').value='';go('notif');feed();
  if(window.fetchFeed)try{addEvents(await fetchFeed());feed()}catch(e){}};
$('notifQuery').oninput=()=>{feedMax=60;feed()};$('notifMore').onclick=()=>{feedMax+=60;feed()};

function addMsg(o){const m={id:uid(),by:myName(),dev:DEV,text:'',...o};S.chat.push(m);return m}
$('sendText').onclick=()=>{stopAutoSend();const t=$('chatText').value.trim();if(!t)return;addMsg({text:t});$('chatText').value='';save()};
let rec=null;
$('rec').onclick=async()=>{if(rec){rec.stop();return}
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[],r=new MediaRecorder(stream,{audioBitsPerSecond:24000});rec=r;
    const timer=setTimeout(()=>r.state!=='inactive'&&r.stop(),60000);r.ondataavailable=e=>parts.push(e.data);
    r.onstop=async()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());rec=null;$('rec').textContent='🎤 ابدأ التسجيل (دقيقة كحد أقصى)';
      const data=await readFile(new Blob(parts,{type:(r.mimeType||'audio/webm').split(';')[0]})),id=uid();try{await putAudio(id,data)}catch(e){return alert('مش قادر أحفظ التسجيل')}addMsg({id,audio:true});save()};
    r.start();$('rec').textContent='⏹️ إيقاف وإرسال'}catch(e){rec=null;alert('اسمح للتطبيق باستخدام الميكروفون')}};
/* إرسال تلقائي بعد 10 ثواني من الإملاء. لمس خانة الكتابة بيوقفه */
let sendTimer=null;
function stopAutoSend(){clearInterval(sendTimer);sendTimer=null;$('sendText').textContent='إرسال'}
function autoSend(){stopAutoSend();let left=10;const show=()=>$('sendText').textContent='إرسال ('+left+')';show();toast_('هيتبعت بعد 10 ثواني. دوس في خانة الكتابة لو عايز توقفه وتعدّل');
  sendTimer=setInterval(()=>{if(--left>0)return show();$('sendText').click()},1000)}
['focus','input'].forEach(ev=>$('chatText').addEventListener(ev,()=>{if(sendTimer){stopAutoSend();toast_('الإرسال التلقائي وقف')}}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&sendTimer)$('sendText').click()});
/* إلغاء الإملاء لو سمع غلط: بيوقف العد ويرجّع الخانة زي ما كانت */
let hearing=null,beforeSay='';
const cancelShow=on=>$('sayCancel').hidden=!on;
$('sayCancel').onclick=()=>{stopAutoSend();if(hearing){hearing.cancelled=true;try{hearing.abort()}catch(e){}hearing=null}$('chatText').value=beforeSay;$('dictate').textContent='🗣️';cancelShow(false);toast_('اتلغى، ومفيش حاجة اتبعتت')};
$('sendText').addEventListener('click',()=>setTimeout(()=>{if(!$('chatText').value.trim())cancelShow(false)}));
$('chatText').addEventListener('input',()=>{if(!$('chatText').value)cancelShow(false)});
function dictate(auto){stopAutoSend();const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return alert('المتصفح مش بيدعم الإملاء');
  if($('sayCancel').hidden)beforeSay=$('chatText').value;const r=new R();hearing=r;cancelShow(true);let got=false;r.lang='ar-EG';$('dictate').textContent='👂';if(auto)toast_('👂 اتكلم دلوقتي...');
  r.onresult=e=>{if(r.cancelled)return;got=true;$('chatText').value=($('chatText').value+' '+e.results[0][0].transcript).trim();autoSend()};
  r.onerror=()=>{if(!auto&&!r.cancelled)alert('ما قدرتش أسمع، جرّب تاني')};
  r.onend=()=>{if(r.cancelled)return;hearing=null;$('dictate').textContent='🗣️';if(!got&&$('chatText').value===beforeSay)cancelShow(false);if(auto&&!got)bigMic()};
  try{r.start()}catch(e){cancelShow(false);$('dictate').textContent='🗣️';if(auto)bigMic()}}
/* لو المتصفح منع التشغيل التلقائي أو ما سمعش: زرار كبير بضغطة واحدة */
function bigMic(){const d=$('dlg');d.onclose=null;d.innerHTML='<form method="dialog"><button type="button" data-say style="width:100%;font-size:22px;padding:34px">🗣️ اضغط واتكلم</button><button class="s wide">إلغاء</button></form>';
  d.querySelector('[data-say]').onclick=()=>{d.close();dictate(false)};if(!d.open)d.showModal()}
function toast_(t){const el=$('toast');el.textContent=t;el.style.display='block';setTimeout(()=>el.style.display='none',4000)}
$('dictate').onclick=()=>dictate(false);

const ready=(async()=>{
  await Promise.all(S.expenses.filter(x=>x.hasReceipt&&!x.receipt).map(async x=>{try{const v=await tx('readonly',s=>s.get('r'+x.id));if(okImg(v)){x.receipt=v;delete x.hasReceipt;stored.set(x.id,v)}}catch(e){}}));
  base=JSON.stringify(S);try{if(await keepReceipts())writeLocal()}catch(e){}render()})();
navigator.storage?.persist?.();
placeSearch($('shopPlace'));placeSearch($('placeSelect'),newPlace);
resetAddPic();$('date').value=ymd();applyLook();render();markRange();
ready.then(()=>setTimeout(remindNotify,4000));
const start=new URLSearchParams(location.search).get('go');if(start==='add'||start==='chat')go(start);
if(start==='rec'){go('chat');$('rec').click()} /* اختصار المايك: يبدأ التسجيل على طول */
if(start==='say'){go('chat');dictate(true)}
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
