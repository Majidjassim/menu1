const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeImg=u=>/^(\/api\/img\/|https:\/\/)/.test(u||'')?u:'';
const TX={ar:{menu:'المنيو',offers:'العروض',all:'الكل',search:'ابحث عن صنف…',add:'أضف إلى الطلب',cart:'عرض الطلب',total:'الإجمالي',send:'تأكيد وإرسال عبر واتساب',qty:'الكمية',note:'ملاحظات',size:'الحجم',extras:'الإضافات',table:'طاولة',cur:'ر.س',order:'طلب',empty:'لا توجد أصناف بعد.',na:'غير متوفر',until:'ينتهي',hours:'ساعات العمل',dir:'الاتجاهات',cancel:'إغلاق',fail:'تعذر إرسال الطلب، حاول مرة أخرى'},
en:{menu:'Menu',offers:'Offers',all:'All',search:'Search…',add:'Add to order',cart:'View order',total:'Total',send:'Confirm & send via WhatsApp',qty:'Quantity',note:'Notes',size:'Size',extras:'Extras',table:'Table',cur:'SAR',order:'Order',empty:'No items yet.',na:'Unavailable',until:'Ends',hours:'Opening hours',dir:'Directions',cancel:'Close',fail:'Could not send the order, please retry'}};
let lang=localStorage.getItem('lang')||'ar',S={cats:[],items:[],offers:[],settings:{}},cart=[],catSel='',q='';
const table=(location.hash.match(/^#t(\d{1,3})$/)||[])[1]||'';
const t=k=>TX[lang][k]||k,pick=(o,k)=>(lang==='ar'?o[k+'Ar']:o[k+'En'])||o[k+'Ar']||o[k+'En']||'';
const parse=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.lastIndexOf(':');return i<0?{n:x,p:0}:{n:x.slice(0,i).trim(),p:+x.slice(i+1)||0}});
const price=i=>+i.disc>0?+i.disc:+i.price;
function setLang(l){lang=l;localStorage.setItem('lang',l);document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';$('#bl').textContent=l==='ar'?'EN':'عربي';render()}
$('#bl').onclick=()=>setLang(lang==='ar'?'en':'ar');
async function load(){try{S=await(await fetch('/api/public')).json()}catch(e){}setLang(lang)}
function render(){const s=S.settings;document.title=s.name||'Menu';$('#hn').textContent=(s.logo||'🍽️')+' '+(s.name||'');
 if(/^#[0-9a-fA-F]{6}$/.test(s.color||''))document.documentElement.style.setProperty('--ac',s.color);
 const offs=S.offers;const cats=[...S.cats].sort((a,b)=>(a.order||0)-(b.order||0));
 const list=[...S.items].sort((a,b)=>(a.order||0)-(b.order||0)).filter(i=>(!catSel||i.cat===catSel)&&(!q||(i.nameAr+' '+i.nameEn).toLowerCase().includes(q.toLowerCase())));
 const bg=u=>safeImg(u)?`background-image:url(${esc(u)})`:'';
 $('#app').innerHTML=`<div class="hero" style="${safeImg(s.hero)?`background-image:linear-gradient(#0006,#0006),url(${esc(s.hero)})`:''}"><h1>${esc(s.name)}</h1><div>${esc(lang==='ar'?s.welcomeAr:s.welcomeEn)}</div>${table?`<div style="margin-top:8px">🪑 ${t('table')} ${esc(table)}</div>`:''}</div>
 ${offs.length?`<h2>🔥 ${t('offers')}</h2><div class="off">${offs.map(o=>`<div class="card" onclick="addOffer('${esc(o.id)}')"><div class="im" style="${bg(o.img)}">${safeImg(o.img)?'':'🎁'}</div><div class="bd"><h3>${esc(pick(o,'name'))}</h3><div class="mut">${esc(pick(o,'desc'))}</div><span class="pr">${o.newPrice} ${t('cur')}</span><span class="old">${o.oldPrice}</span> <b>-${Math.round(100-o.newPrice/o.oldPrice*100)}%</b>${o.end?`<div class="mut">${t('until')} ${esc(o.end)}</div>`:''}</div></div>`).join('')}</div>`:''}
 <h2>${t('menu')}</h2><input id="q" placeholder="${t('search')}" value="${esc(q)}">
 <div class="chips"><div class="chip ${catSel?'':'on'}" onclick="catSel='';render()"><i>🍽️</i>${t('all')}</div>${cats.map(c=>`<div class="chip ${catSel===c.id?'on':''}" onclick="catSel='${esc(c.id)}';render()"><i>${esc(c.emoji)}</i>${esc(pick(c,'name'))}</div>`).join('')}</div>
 <div class="grid">${list.map(i=>`<div class="card" onclick="openItem('${esc(i.id)}')"><div class="im" style="${bg(i.img)}">${safeImg(i.img)?'':esc(i.emoji||'🍽️')}</div><div class="bd"><h3>${esc(i.emoji)} ${esc(pick(i,'name'))}</h3><div class="mut">${esc(pick(i,'desc'))}</div><span class="pr">${price(i)} ${t('cur')}</span>${+i.disc>0?`<span class="old">${i.price}</span>`:''}${i.avail===false?`<div class="mut">${t('na')}</div>`:''}</div></div>`).join('')||`<p class="mut">${t('empty')}</p>`}</div>
 <footer class="mut" style="padding:20px 0 90px;text-align:center">${s.hours?`${t('hours')}: ${esc(s.hours)}<br>`:''}${esc(s.address)}<br>${/^https:\/\//.test(s.maps||'')?`<a href="${esc(s.maps)}" target="_blank" rel="noopener">📍 ${t('dir')}</a> `:''}${s.phone?`<a href="tel:${esc(s.phone)}">📞 ${esc(s.phone)}</a> `:''}${['instagram','snapchat','tiktok','x'].filter(k=>/^https:\/\//.test(s[k]||'')).map(k=>`<a href="${esc(s[k])}" target="_blank" rel="noopener">${k}</a>`).join(' · ')}</footer>`;
 const qi=$('#q');qi.oninput=()=>{q=qi.value;const p=qi.selectionStart;render();const n=$('#q');n.focus();n.setSelectionRange(p,p)};
 const n=cart.reduce((a,c)=>a+c.qty,0);$('#bar').innerHTML=n?`<button class="btn" onclick="openCart()">🛒 ${t('cart')} (${n}) · ${sum()} ${t('cur')}</button>`:''}
function modal(h){$('#mo').innerHTML=`<div class="modal" onclick="if(event.target===this)closeM()"><div class="sheet">${h}</div></div>`}
function closeM(){$('#mo').innerHTML=''}
function openItem(id){const i=S.items.find(x=>x.id===id);if(!i||i.avail===false)return;const sz=parse(i.sizes),ex=parse(i.extras);
 modal(`<h2>${esc(i.emoji)} ${esc(pick(i,'name'))}</h2>${safeImg(i.img)?`<img src="${esc(i.img)}" alt="" style="width:100%;border-radius:14px">`:''}<p class="mut">${esc(pick(i,'desc'))}</p><b class="pr">${price(i)} ${t('cur')}</b>
 ${sz.length?`<h4>${t('size')}</h4>${sz.map((s,k)=>`<label><input type="radio" name="sz" value="${k}" ${k?'':'checked'}> ${esc(s.n)} ${s.p?'+'+s.p:''}</label>`).join('')}`:''}
 ${ex.length?`<h4>${t('extras')}</h4>${ex.map((s,k)=>`<label><input type="checkbox" class="ex" value="${k}"> ${esc(s.n)} +${s.p}</label>`).join('')}`:''}
 <label>${t('qty')}<input id="mq" type="number" min="1" max="50" value="1"></label><label>${t('note')}<textarea id="mn" maxlength="200"></textarea></label>
 <div class="row"><button class="btn" id="ma">${t('add')}</button><button class="btn g" onclick="closeM()">${t('cancel')}</button></div>`);
 $('#ma').onclick=()=>{const si=document.querySelector('[name=sz]:checked'),z=si?+si.value:null,xs=[...document.querySelectorAll('.ex:checked')].map(e=>+e.value);
  cart.push({id:i.id,name:pick(i,'name'),qty:Math.min(50,Math.max(1,+$('#mq').value||1)),note:$('#mn').value,size:z,extras:xs,unit:price(i)+(z!==null?sz[z].p:0)+xs.reduce((a,k)=>a+ex[k].p,0),label:(z!==null?` (${sz[z].n})`:'')+(xs.length?' + '+xs.map(k=>ex[k].n).join(', '):'')});closeM();render()}}
function addOffer(id){const o=S.offers.find(x=>x.id===id);cart.push({offer:id,name:pick(o,'name'),qty:1,note:'',unit:+o.newPrice,label:''});render()}
const sum=()=>cart.reduce((a,c)=>a+c.qty*c.unit,0);
function openCart(){modal(`<h2>🛒 ${t('order')}</h2>${cart.map((c,k)=>`<div class="li"><span>${c.qty}× ${esc(c.name)}${esc(c.label)}<br><small class="mut">${esc(c.note)}</small></span><b>${c.qty*c.unit}</b><button class="btn r" onclick="cart.splice(${k},1);cart.length?openCart():closeM();render()">✕</button></div>`).join('')}
 <h3>${t('total')}: ${sum()} ${t('cur')}</h3>${table?'':`<input id="tb" maxlength="20" placeholder="${t('table')} #">`}<textarea id="gn" maxlength="300" placeholder="${t('note')}"></textarea><div id="er" class="err"></div>
 <div class="row"><button class="btn" id="go">${t('send')}</button><button class="btn g" onclick="closeM()">${t('cancel')}</button></div>`);$('#go').onclick=send}
async function send(){const btn=$('#go');btn.disabled=true;
 const body={table:table||($('#tb')&&$('#tb').value)||'-',note:$('#gn').value,lines:cart.map(c=>c.offer?{offer:c.offer,qty:c.qty}:{id:c.id,qty:c.qty,size:c.size,extras:c.extras,note:c.note})};
 let o;try{const r=await fetch('/api/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});o=await r.json();if(!r.ok)throw 0}catch(e){$('#er').textContent=t('fail');btn.disabled=false;return}
 const L=o.lines.map(l=>`• ${l.qty}× ${lang==='ar'?l.nameAr:l.nameEn}${l.size?` (${l.size})`:''}${l.extras.length?` + ${l.extras.join(', ')}`:''}${l.note?` [${l.note}]`:''} = ${l.qty*l.unit}`);
 const msg=`*${S.settings.name||''}*\n${t('table')}: ${o.table}\n${t('order')} #${o.no}\n\n${L.join('\n')}\n\n${o.note?t('note')+': '+o.note+'\n':''}*${t('total')}: ${o.total} ${t('cur')}*`;
 const w=String(S.settings.wa||'').replace(/\D/g,'');cart=[];closeM();render();
 location.href=`https://wa.me/${w}?text=${encodeURIComponent(msg)}`}
load();
