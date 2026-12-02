const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S={cats:[],items:[],offers:[],orders:[],settings:{}},tab='items',oq='';
const EMO='🍔 🍕 🍗 🥩 🍟 🥗 🍝 🌮 🍣 🥪 🥞 🍱 🍰 🍩 🧁 🍦 🥤 ☕ 🧋 🍽️'.split(' ');
const api=async(m,p,b,h)=>{const r=await fetch('/api/'+p,{method:m,headers:h||{'content-type':'application/json'},body:b===undefined?undefined:(b instanceof File?b:JSON.stringify(b))});const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||r.status);e.status=r.status;throw e}return j};
async function boot(){try{S=await api('GET','admin/all');$('#lo').hidden=false;render()}catch(e){login()}}
function login(){$('#lo').hidden=true;$('#app').innerHTML=`<div class="login"><h2>تسجيل الدخول</h2><input id="pw" type="password" placeholder="كلمة المرور" autocomplete="current-password"><div id="le" class="err"></div><button class="btn" style="width:100%;margin-top:8px" id="lb">دخول</button></div>`;
 const go=async()=>{try{await api('POST','login',{password:$('#pw').value});boot()}catch(e){$('#le').textContent=e.message}};$('#lb').onclick=go;$('#pw').onkeydown=e=>e.key==='Enter'&&go()}
$('#lo').onclick=async()=>{await api('POST','logout',{});login()};
const F={cats:[['nameAr','الاسم عربي'],['nameEn','Name EN'],['emoji','Emoji','emoji'],['order','الترتيب','number'],['show','ظاهر','check']],
items:[['cat','القسم','cat'],['nameAr','الاسم عربي'],['nameEn','Name EN'],['descAr','الوصف عربي'],['descEn','Description EN'],['price','السعر','number'],['disc','السعر بعد الخصم (0 = لا خصم)','number'],['emoji','Emoji','emoji'],['img','صورة','img'],['sizes','الأحجام (صغير:0,كبير:5)'],['extras','الإضافات (جبنة:3,صوص:2)'],['order','الترتيب','number'],['avail','متوفر','check'],['show','ظاهر','check']],
offers:[['nameAr','الاسم عربي'],['nameEn','Name EN'],['descAr','الوصف عربي'],['descEn','Description EN'],['oldPrice','السعر الأصلي','number'],['newPrice','سعر العرض','number'],['end','ينتهي في','date'],['img','صورة','img'],['show','ظاهر','check']]};
const TABN={items:'🍔 الأصناف',cats:'📂 الأقسام',offers:'🎁 العروض',orders:'📋 الطلبات',tables:'🪑 QR',set:'⚙️ الإعدادات'};
function render(){const body={items:()=>crud('items'),cats:()=>crud('cats'),offers:()=>crud('offers'),orders:ordersV,tables:tablesV,set:setV}[tab]();
 $('#app').innerHTML=`<div class="tabs nop">${Object.entries(TABN).map(([k,v])=>`<button class="btn ${tab===k?'':'g'}" onclick="tab='${k}';${k==='orders'?'refresh()':'render()'}">${v}</button>`).join('')}</div>${body}`}
const fail=e=>{if(e.status===401)login();else alert(e.message)};
async function refresh(){try{S=await api('GET','admin/all');render()}catch(e){fail(e)}}
function crud(c){return `<button class="btn" onclick="editF('${c}')">＋ جديد</button>${S[c].map(x=>`<div class="li"><span>${esc(x.emoji)} ${esc(x.nameAr)} / ${esc(x.nameEn)} ${x.price?`· ${esc(x.price)}`:''}${x.newPrice?`· ${esc(x.newPrice)}`:''} ${x.show===false?'🙈':''}</span><button class="btn g" onclick="editF('${c}','${esc(x.id)}')">تعديل</button><button class="btn r" onclick="delD('${c}','${esc(x.id)}')">حذف</button></div>`).join('')}`}
async function delD(c,id){if(confirm('هل أنت متأكد من الحذف؟'))try{await api('DELETE',`admin/${c}/${id}`);refresh()}catch(e){fail(e)}}
function field(f,v,pre){const[k,l,ty]=f,id=pre+k;
 if(ty==='check')return `<label><input type="checkbox" id="${id}" ${v!==false?'checked':''}> ${l}</label>`;
 if(ty==='emoji')return `<label>${l}<input id="${id}" value="${esc(v)}"></label><div>${EMO.map(e=>`<span style="cursor:pointer;font-size:24px" onclick="document.getElementById('${id}').value='${e}'">${e}</span>`).join('')}</div>`;
 if(ty==='cat')return `<label>${l}<select id="${id}">${S.cats.map(c=>`<option value="${esc(c.id)}" ${c.id===v?'selected':''}>${esc(c.emoji)} ${esc(c.nameAr||c.nameEn)}</option>`).join('')}</select></label>`;
 if(ty==='img')return `<label>${l}<input id="${id}" value="${esc(v)}" placeholder="/api/img/… أو https://…"><input type="file" accept="image/*" onchange="upl(this,'${id}')"></label>`;
 return `<label>${l}<input id="${id}" type="${ty||'text'}" value="${esc(v)}"></label>`}
async function upl(inp,id){const f=inp.files[0];if(!f)return;try{const r=await api('POST','admin/upload',f,{'content-type':f.type});document.getElementById(id).value=r.url}catch(e){fail(e)}}
function modal(h){$('#mo').innerHTML=`<div class="modal" onclick="if(event.target===this)closeM()"><div class="sheet">${h}</div></div>`}
function closeM(){$('#mo').innerHTML=''}
function editF(c,id){const x=S[c].find(y=>y.id===id)||{};
 modal(`<h3>${id?'تعديل':'جديد'}</h3>${F[c].map(f=>field(f,x[f[0]],'f_')).join('')}<div class="row"><button class="btn" id="sv">حفظ</button><button class="btn g" onclick="closeM()">إغلاق</button></div>`);
 $('#sv').onclick=async()=>{const d={id};F[c].forEach(([k,,ty])=>{const e=document.getElementById('f_'+k);d[k]=ty==='check'?e.checked:ty==='number'?(+e.value||0):e.value});
  try{await api('POST','admin/'+c,d);closeM();refresh()}catch(e){fail(e)}}}
function ordersV(){const st=['new','prep','ready','done','cancel'],lb={new:'جديد',prep:'قيد التجهيز',ready:'جاهز',done:'مكتمل',cancel:'ملغي'};
 return `<input id="oq" placeholder="رقم الطلب أو الطاولة" value="${esc(oq)}" oninput="oq=this.value;render();const n=$('#oq');n.focus();n.setSelectionRange(99,99)">${S.orders.filter(o=>!oq||(o.id+' '+o.table_no).includes(oq)).map(o=>`<div class="li" style="align-items:flex-start"><span><b>#${o.id}</b> · 🪑 ${esc(o.table_no)} · ${new Date(o.created_at).toLocaleString()}<br>${o.lines.map(l=>`${l.qty}× ${esc(l.nameAr||l.nameEn)}${l.size?` (${esc(l.size)})`:''}${l.extras.length?' + '+esc(l.extras.join(', ')):''}`).join('<br>')}${o.note?`<br><i>${esc(o.note)}</i>`:''}<br><b>${o.total}</b></span><select style="width:auto" onchange="api('PATCH','admin/orders/${o.id}',{status:this.value}).then(refresh).catch(fail)">${st.map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${lb[s]}</option>`).join('')}</select></div>`).join('')||'<p class="mut">لا توجد طلبات</p>'}<button class="btn g" onclick="refresh()">↻</button>`}
function tablesV(){const n=Math.min(200,+S.settings.tables||0);setTimeout(()=>{const base=location.origin+'/';for(let i=1;i<=n;i++){const e=document.getElementById('qr'+i);if(e&&!e.firstChild&&window.QRCode)new QRCode(e,{text:base+'#t'+i,width:130,height:130})}},50);
 return `<label class="nop">عدد الطاولات<input type="number" id="tn" value="${n}" min="0" max="200"></label><div class="row nop"><button class="btn" onclick="saveSet({tables:$('#tn').value})">حفظ</button><button class="btn g" onclick="print()">🖨️ طباعة</button></div>${Array.from({length:n},(_,i)=>`<div class="qr"><div id="qr${i+1}"></div>طاولة ${i+1}</div>`).join('')}`}
const SF=[['name','اسم المطعم'],['logo','شعار (إيموجي)'],['hero','صورة الغلاف','img'],['welcomeAr','ترحيب عربي'],['welcomeEn','Welcome EN'],['color','لون الهوية','color'],['wa','واتساب (966…)'],['phone','الهاتف'],['maps','رابط Google Maps'],['instagram','Instagram URL'],['snapchat','Snapchat URL'],['tiktok','TikTok URL'],['x','X URL'],['hours','أوقات العمل'],['address','العنوان']];
function setV(){return SF.map(f=>field(f,S.settings[f[0]]??(f[0]==='color'?'#b8862b':''),'s_')).join('')+`<button class="btn" onclick="saveSet()">حفظ</button>`}
async function saveSet(extra){const d=extra||{};if(!extra)SF.forEach(([k])=>d[k]=document.getElementById('s_'+k).value);try{await api('PUT','admin/settings',d);await refresh();alert('✓ تم الحفظ')}catch(e){fail(e)}}
boot();
setInterval(()=>{if(tab==='orders'&&!document.hidden&&!$('#mo').firstChild&&!oq)refresh()},15000);
