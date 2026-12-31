'use strict'
const $=id=>document.getElementById(id), page=$('page'),sheet=$('sheet'),nav=$('nav'),toast=$('toast')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const meals=['Breakfast','Lunch','Dinner','Snacks'],names=['Calories','Protein','Carbs','Fat','Fibre'],colors=['','#8053e5','#e6912b','#db6088','#2caa82']
const fmt=n=>Number(n.toFixed(1)),dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),today=()=>dateKey(new Date()),date=d=>new Date(d+'T12:00:00'),shift=(d,n)=>{let x=date(d);x.setDate(x.getDate()+n);return dateKey(x)}
const pretty=d=>date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',...(d.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})})
let day=today(),lastDay=day,view=0,timer,undo,results=[],meal=0,query='',request,editing,selection,units,mode=0
const key='sprig-v1',blank={days:{},saved:[],recent:[]}
let data=JSON.parse(localStorage.getItem(key)||'null')||blank
const photo={roti:'flatbread','rice-white':'cooked_rice','dal-toor':'pot',tea:'hot_beverage',egg:'cooking',banana:'banana',apple:'red_apple','milk-full':'glass_of_milk',curd:'bowl_with_spoon',oats:'bowl_with_spoon'}
const home=FOODS.map(({id,name,aliases,per100,units,category})=>{
let opts=Object.entries(units||{}),[u,g]=opts[0]||['100 g',100]
return {n:name,u,g,a:['kcal','protein','carbs','fat','fiber'].map(k=>per100[k]*g/100),s:'Home estimate',id,aliases,opts,i:photo[id]||({Grains:'bread',Fruits:'red_apple',Drinks:'glass_of_milk',Dals:'pot'}[category])}
})
const db=[...home,...india,...usda.map(([n,k,p,c,f,b,opts])=>({n,a:[k,p,c,f,b??null],g:100,u:'100 g',opts,s:'USDA'}))]
const base=['roti','dal-toor','rice-white','tea','curd','egg','banana','oats'].map(id=>home.find(x=>x.id===id))
const log=()=>data.days[day]||[], unique=arr=>[...new Map(arr.slice().reverse().map(x=>[x.n,x])).values()].reverse()
function save(change,msg){
let prev=JSON.stringify(data)
change()
try{localStorage.setItem(key,JSON.stringify(data))}catch{data=JSON.parse(prev);alert('Could not save. Check browser storage, then try again.');return}
sheet.close();render();clearTimeout(timer);undo=prev;toast.innerHTML=esc(msg)+'<button onclick="restoreUndo()">Undo</button>';timer=setTimeout(()=>toast.innerHTML='',5200)
}
function restoreUndo(){localStorage.setItem(key,undo);data=JSON.parse(undo);toast.innerHTML='';render()}
function modal(title,html){sheet.innerHTML=`<div class="spread top"><h2>${title}</h2><button class="round" aria-label="Close" onclick="sheet.close()">${icons.x}</button></div>${html}`;if(!sheet.open)sheet.showModal();sheet.scrollTop=0}
sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close()}
function totals(items){
return names.map((_,i)=>{let sum=items.reduce((t,x)=>t+(x.a[i]??0)*(x.q??1),0),missing=items.filter(x=>x.a[i]==null).length;return missing===items.length&&missing?'—':(i?fmt(sum):Math.round(sum))+(missing?'*':'')})
}
function stats(arr){let t=totals(arr);return `<div class="stats">${names.slice(1).map((n,j)=>`<div style="--c:${colors[j+1]}"><small>${n}</small><b>${t[j+1]}<span class="unit"> g</span></b></div>`).join('')}</div>${t.some(n=>n==='—'||String(n).includes('*'))?'<small>— unavailable · * partial total</small>':''}`}
const amount=x=>x.unit||((x.q||1)+' '+x.u),cal=x=>totals([x])[0]
function go(d,v=0){day=d;view=v;sheet.close();render();window.scrollTo(0,0)}
function calendar(){modal('Choose date',`<input type="date" value="${day}" onchange="if(this.value)go(this.value)"><p><button class="soft wide" onclick="go(today())">Today</button></p>`)}
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue){data=JSON.parse(e.newValue);sheet.close();toast.innerHTML='';render()}})
let metric=1,spanDays=7,periodEnd=null,inspected=null
function openTrends(){
  periodEnd=day; inspected=day; go(day,1)
}
function period(n,end){
  spanDays=n;periodEnd=end;inspected=end;render()
}
function series(end,n,k){
  const values=Array.from({length:n},(_,i)=>{
    const d=shift(end,i+1-n),items=data.days[d]||[]
    const known=items.filter(x=>x.a[k]!=null)
    return {d,logged:items.length>0,partial:known.length!==items.length,
      value:known.length?known.reduce((sum,x)=>sum+x.a[k]*x.q,0):null}
  })
  const complete=values.filter(v=>v.logged&&!v.partial)
  return {values,count:complete.length,mean:complete.length?complete.reduce((s,v)=>s+v.value,0)/complete.length:null}
}
function trends(){
  const end=periodEnd||day,n=spanDays,k=metric
  const {values,count,mean}=series(end,n,k)
  const selected=values.find(v=>v.d===inspected)||values[n-1]
  const unit=k?'g':'kcal',round=k?fmt:Math.round
  const max=Math.max(1,...values.map(v=>v.value||0))
  const step=10**Math.floor(Math.log10(max))
  const top=Math.ceil(max/step*2)*step/2
  const color=colors[k]||'#5365d5'
  const label=v=>v.value==null?(v.logged?'Unavailable':'No entry'):round(v.value)+' '+unit+(v.partial?' · partial':'')
  const dates=Object.keys(data.days).filter(d=>data.days[d].length).sort().reverse()
  return `<section class="trends" style="--metric:${color}">
  <div class="spread"><h2>Trends</h2><div class="range">${[7,30].map(n=>`<button aria-pressed="${n===spanDays}" onclick="period(${n},periodEnd)">${n} days</button>`).join('')}</div></div>
  <div class="metrics">${names.map((m,i)=>`<button aria-pressed="${k===i}" onclick="metric=${i};render()">${m}</button>`).join('')}</div>
  <div class="card pad">
  <div class="spread"><button aria-label="Earlier period" class="round" onclick="period(spanDays,shift(periodEnd,-spanDays))">${icons['chevron-left']}</button><button onclick="choosePeriod()">${pretty(values[0].d)} – ${pretty(end)}</button><button aria-label="Later period" class="round" ${end>=today()?'disabled':''} onclick="period(spanDays,shift(periodEnd,spanDays)>today()?today():shift(periodEnd,spanDays))">${icons['chevron-right']}</button></div>
  <small>${names[k]} · Daily average</small>
  <div class="spread"><strong class="average">${mean==null?'—':round(mean)} <span class="unit">${unit}</span></strong><small>${count} of ${n} days counted</small></div>
  <div class="plot">
  ${[100,50,0].map(p=>`<div class="tick" style="bottom:${p}%"><span>${fmt(top*p/100)}</span></div>`).join('')}
  ${mean==null?'':`<div class="mean" style="bottom:${100*mean/top}%"></div>`}
  ${values.map((v,i)=>`<button aria-label="${pretty(v.d)}, ${label(v)}" aria-pressed="${v.d===selected.d}" onclick="inspectDay('${v.d}')" class="bar ${v.partial?'partial':''} ${n===30?'dense':''}">
    ${v.value==null?`<i>${v.logged?'?':'·'}</i>`:`<span style="height:max(3px,${v.value*100/top}%)"></span>`}
    ${n===7||[0,6,12,18,24,29].includes(i)?`<small>${n===7?date(v.d).toLocaleDateString('en',{weekday:'short'}):date(v.d).getDate()}</small>`:''}</button>`).join('')}
  </div>
  <button class="row focusday" onclick="go('${selected.d}')"><span class="grow">${pretty(selected.d)}<small>Open diary</small></span>${label(selected)}${icons['chevron-right']}</button>
  <small class="hint">${!values.some(v=>v.logged)?'Log food to see your first bar. Days without entries stay blank.':'Tap a day to see its total. The dashed line shows the average of logged days with complete '+names[k].toLowerCase()+' data.'}</small>
  ${values.some(v=>v.partial)?'<small class="hint">Striped bars are partial. A question mark means no value was supplied. Both are excluded from the average.</small>':''}
  </div>
  ${end!==today()?'<button class="soft wide" onclick="period(spanDays,today())">Back to today</button>':''}
  ${dates.length?`<details><summary>Daily logs (${dates.length})</summary>${dates.map(d=>`<button class="card pad wide grow" onclick="go('${d}')"><div class="spread"><b>${pretty(d)}</b>${totals(data.days[d])[0]} kcal</div>${stats(data.days[d])}</button>`).join('')}</details>`:''}
  </section>`
}
function inspectDay(d){inspected=d;render()}
function choosePeriod(){
  modal('Period ending',`<input type="date" value="${periodEnd}" onchange="if(this.value){sheet.close();period(spanDays,this.value)}"><p><button class="soft wide" onclick="sheet.close();period(spanDays,today())">Today</button></p>`)
}

function render(){
let items=log(),y=data.days[shift(day,-1)]||[]
nav.innerHTML=`<button class="${!view?'active':''}" onclick="go(today())">${icons['book-open']}Diary</button><button class="primary" onclick="add()">${icons.plus} Add food</button><button class="${view?'active':''}" onclick="openTrends()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4v16h17M9 15v-4m5 4V5m5 10V8"/></svg>Trends</button>`
page.innerHTML=`<header><div class="flex"><span class="logo">${icons.sprout}</span><h1>Sprig</h1></div><div class="flex"><button class="round" aria-label="Settings" onclick="settings()">${icons.settings}</button></div></header>`
if(view){page.innerHTML+=trends();return}
let t=totals(items)
page.innerHTML+=`<div class="dates"><button aria-label="Previous day" onclick="go(shift(day,-1))">${icons['chevron-left']}</button><button onclick="calendar()">${icons['calendar-days']} ${day===today()?'Today, ':day===shift(today(),-1)?'Yesterday, ':date(day).toLocaleDateString('en',{weekday:'short'})+', '}${pretty(day)}</button><button aria-label="Next day" onclick="go(shift(day,1))">${icons['chevron-right']}</button></div>
<div class="hero"><img src="green_salad.png" alt=""><div class="label">${icons.flame} Calories</div><span class="num">${t[0]}</span> <b class="unit">kcal</b>${stats(items)}</div>
<div class="section spread"><h2>Quick add</h2><button class="link" onclick="add()">All foods</button></div><div class="tiles">${quick().slice(0,4).map((x,i)=>`<div class="tile"><button onclick="detail(quick()[${i}])"><img src="${Object.values(photo).concat(['bread','green_salad','pot']).includes(x.i)?x.i:'bowl_with_spoon'}.png" alt=""><b>${esc(({roti:'Roti','dal-toor':'Toor dal','rice-white':'Rice',tea:'Chai'})[x.id]||x.n.split(' (')[0])}</b><small>${esc(amount(x))}</small></button><button class="add" aria-label="Add ${esc(x.n)}" onclick="instant(${i})">${icons.plus}</button></div>`).join('')}</div>
<div class="spread section"><h2>Meals</h2>${y.length?'<button class="link" onclick="repeat()">'+icons.copy+' Yesterday</button>':`<span class="label">${items.length} item${items.length===1?'':'s'}</span>`}</div>
${meals.map((m,j)=>{let group=items.filter(x=>x.m===j);return `<div class="card"><button class="row" onclick="add(${j})"><span class="mealicon m${j}">${icons[['sunrise','sun','moon','cookie'][j]]}</span><span class="grow">${m}</span><small>${totals(group)[0]} kcal</small><span class="add">${icons.plus}</span></button>${group.map(x=>`<button class="row" onclick="edit(${items.indexOf(x)})"><span class="grow">${esc(x.n)}<small>${esc(amount(x))} · ${fmt(x.g*x.q)} g</small></span><small>${cal(x)} kcal</small>${icons.pencil}</button>`).join('')}</div>`}).join('')}`
}
function quick(){return unique([...data.recent,...base])}
function current(){let h=new Date().getHours();return h<11?0:h<16?1:h<19?3:2}
function instant(i){let x=quick()[i];commit([{...x,q:x.q||1,m:current()}])}
function commit(entries,index){
save(()=>{let a=data.days[day]??=[];if(index!=null)a[index]=entries[0];else a.push(...entries)
for(let x of entries)if(x.s==='Custom'||x.s==='Open Food Facts')data.saved=unique([x,...data.saved])
data.recent=unique([...entries,...data.recent]).slice(0,45);view=0},index!=null?'Updated':entries.length+' added to '+meals[entries[0].m])
}
function repeat(){let a=data.days[shift(day,-1)];modal('Copy from yesterday',meals.map((n,j)=>{let group=a.filter(x=>x.m===j);return group.length?`<button class="row" onclick="copyMeal(${j})"><span class="grow">${n}<small>${esc(group.map(x=>x.n).join(', '))}</small></span>${icons.plus}</button>`:''}).join('')+'<p>Copies are added to this day. Existing entries stay in place.</p><button class="primary wide" onclick="copyMeal(-1)">Copy whole day</button>')}
function copyMeal(j){let a=data.days[shift(day,-1)].filter(x=>j<0||x.m===j).map(x=>({...x}));save(()=>{(data.days[day]??=[]).push(...a)},'Copied '+a.length+' items')}
function chooser(){return `<div class="pills">${meals.map((n,j)=>`<button type="button" class="${meal===j?'on':''}" onclick="meal=${j};this.parentElement.outerHTML=chooser()">${n}</button>`).join('')}</div>`}

const normal=s=>s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim()
function search(q){
let z=normal(q),parts=z.split(' '),hits=[]
for(let x of [...data.saved,...data.recent,...db]){
let n=normal(x.n),a=(x.aliases||[]).map(normal),all=n+' '+a.join(' ')
if(parts.every(p=>all.includes(p)))hits.push([x,n===z||a.includes(z)?0:n.startsWith(z)?1:a.some(s=>s.startsWith(z))?2:3])
}
return unique(hits.sort((a,b)=>a[1]-b[1]).map(a=>a[0]))
}
function add(j=current(),q=''){
meal=j;query=q;editing=null
modal('Add food · '+pretty(day),chooser()+`<form id="find" class="flex"><input type="search" id="q" aria-label="Food name or barcode" placeholder="Search roti, dahi, barcode…" value="${esc(q)}"><button class="round" aria-label="Find">${icons.search}</button></form>
<div class="pills"><button onclick="online()">${icons.globe} Web</button><button onclick="custom()">${icons.plus} Custom</button><button onclick="multi()">Type meal</button><button onclick="listSaved()">Saved</button></div><div id="res"></div>`)
$('q').oninput=e=>{query=e.target.value;localResults()};$('find').onsubmit=e=>{e.preventDefault();if(/^\d{8,14}$/.test(query.trim()))online();else localResults();$('q').blur()};localResults();$('q').focus()
}
function localResults(){request=null;let q=query.trim();show(q?search(q):unique([...data.recent,...data.saved,...base,...home]),q?'Food matches':'Recent & common')}
function listSaved(){request=null;show(data.saved,'Saved foods','Tap the bookmark on a food to save it here.')}
function show(arr,title,empty='No matches. Try Web or create a custom food.',limit=30){
results=arr
$('res').innerHTML=`<p>${esc(title)}</p>`+ (arr.slice(0,limit).map((x,i)=>`<button class="row" onclick="detail(results[${i}])"><span class="grow">${esc(x.n)}<small>${esc(x.s)} · ${esc(amount(x))} (${fmt(x.g*(x.q||1))} g)</small></span><strong>${cal(x)} kcal</strong>${icons['chevron-right']}</button>`).join('')||`<p>${esc(empty)}</p>`)+(arr.length>limit?'<button id="more" class="soft wide">Show more</button>':'')
if($('more'))$('more').onclick=()=>show(arr,title,empty,limit+40)
}
async function online(){
let q=query.trim();if(!q){$('res').innerHTML='<p>Enter a product name or barcode, then tap Web.</p>';$('q').focus();return}
let id=request={},barcode=/^\d{8,14}$/.test(q),fields='code,product_name,brands,nutriments,nutrition_data_per'
$('res').innerHTML='<p>Searching Open Food Facts…</p>'
try{
let r=await fetch('https://world.openfoodfacts.org/'+(barcode?'api/v2/product/'+q+'.json?':'cgi/search.pl?search_terms='+encodeURIComponent(q)+'&search_simple=1&action=process&json=1&page_size=30&')+'fields='+fields,{signal:AbortSignal.timeout(14000),referrerPolicy:'no-referrer'})
if(!r.ok&&r.status!==404)throw Error()
let json=await r.json();if(request!==id||!$('res'))return
let list=(barcode?[json.product]:json.products||[]).filter(x=>x?.product_name&&x.nutriments).map(x=>{
let a=['energy-kcal','proteins','carbohydrates','fat','fiber'].map(k=>{let v=x.nutriments[k+'_100g'];return v!=null&&v!==''&&Number.isFinite(+v)&&+v>=0?+v:null})
return {n:x.product_name+(x.brands?' · '+x.brands:''),a,u:'100 g',g:100,s:'Open Food Facts',aliases:[String(x.code)]}
}).filter(x=>x.a[0]!=null&&x.a[0]<=950)
show(list,'Open Food Facts · check against the label','No products with calories found. Try a different name or Custom.')
}catch{if(id===request&&$('res'))$('res').innerHTML='<p>Web search unavailable. Check your connection, try again later or use Custom to enter the label.</p>'}
}
function edit(i){meal=log()[i].m;detail(log()[i],i)}
function detail(x,index=null){
selection=x;editing=index;meal=index==null?(sheet.open?meal:current()):x.m
units=[[x.u,x.g],['g',1],...(x.opts||[])]
if(x.s==='INDB'&&!units.some(([u])=>u==='katori'))units.push(['katori',150])
units=units.filter(([u,g],i)=>g>0&&units.findIndex(v=>u===v[0])===i)
modal(index==null?'Portion':'Edit entry',`<h2>${esc(x.n)}</h2><p>${esc(x.s)} · ${pretty(day)}</p>${chooser()}
<div class="flex"><button class="round" aria-label="Less" onclick="stepQty(-1)">${icons.minus}</button><input aria-label="Quantity" type="number" id="qty" min="0.01" step="any" inputmode="decimal" value="${Number(x.count)||1}" oninput="preview()"><button class="round" aria-label="More" onclick="stepQty(1)">${icons.plus}</button></div>
<label>Serving<select id="unit" onchange="changeUnit()">${units.map(([u,g],i)=>`<option value="${i}" ${u===x.chosen?'selected':''}>${esc(u)}${u==='g'?' · grams':' · '+g+' g'}</option>`).join('')}</select></label>
<div class="pills">${[.5,1,2,3].map(n=>`<button onclick="$('qty').value=${n};preview()">${n}×</button>`).join('')}<button onclick="$('unit').value=1;$('qty').value=100;preview()">100 g</button></div>
<div id="measure" class="card pad"></div><button class="primary wide" id="submit" onclick="commit([entry()],editing)">${index==null?'Add food':'Save changes'}</button>
<div class="spread"><button class="link" onclick="bookmark()">${icons.bookmark}${data.saved.some(y=>y.n===x.n)?'Unsave':'Save food'}</button>${index!=null?'<button class="danger" onclick="removeEntry()">Remove</button>':'<button class="link" onclick="add(meal,query)">Search</button>'}<button class="link" onclick="custom(entry())">Customise</button></div>`);preview()
}
function entry(){let count=+$('qty').value,[chosen,g]=units[+$('unit').value];return {...selection,m:meal,count,chosen,q:count*g/selection.g,unit:count+' '+chosen}}
function stepQty(n){$('qty').value=Math.max(.5,+$('qty').value+n*($('unit').value==='1'?10:1));preview()}
function changeUnit(){$('qty').value=$('unit').value==='1'?selection.g:1;preview()}
function preview(){let x=entry();$('submit').disabled=!(x.q>0&&x.q*x.g<100000);$('measure').innerHTML=`<div class="spread"><b>${cal(x)} kcal</b><small>${fmt(x.g*x.q)} g</small></div>${stats([x])}`}
function bookmark(){let x=entry(),exists=data.saved.some(y=>y.n===x.n);if(!exists&&$('submit').disabled)return
save(()=>{data.saved=data.saved.filter(y=>y.n!==x.n);if(!exists)data.saved.unshift(x)},exists?'Removed from saved':'Saved for later')}
function removeEntry(){save(()=>log().splice(editing,1),'Removed')}
function custom(x){
modal('Custom food',`<form id="newfood"><label>Food name<input name="food" maxlength="120" required value="${esc(x?.n||query)}"></label><div class="grid"><label>Portion name<input name="portion" required value="serving"></label><label>Weight in grams<input name="grams" required type="number" min=".01" max="99999" step="any" value="${x&&x.q>0?fmt(x.q*x.g):100}"></label></div><p>Nutrition for this portion. Leave unknown grams blank.</p><div class="grid">${names.map((n,i)=>`<label>${n} (${i?'g':'kcal'})<input type="number" name="a${i}" inputmode="decimal" min="0" step="any" max="99999" ${i?'':'required'} value="${x&&x.a[i]!=null?fmt(x.a[i]*x.q):''}"></label>`).join('')}</div><button class="primary wide">Review portion</button></form>`)
$('newfood').onsubmit=e=>{e.preventDefault();let d=new FormData(e.target);detail({n:d.get('food'),u:d.get('portion'),g:+d.get('grams'),a:names.map((_,i)=>d.get('a'+i)===''?null:+d.get('a'+i)),s:'Custom'},editing)}
}

function multi(){
modal('Type a meal',chooser()+`<p>Separate foods with commas or “and”.</p><input id="sentence" placeholder="2 roti, 1 katori dal, 150 g rice"><p><button class="soft wide" onclick="review()">Review foods</button></p><div id="parsed"></div>`);$('sentence').oninput=()=>$('parsed').innerHTML='';$('sentence').focus()
}
function parsePart(part){
let s=part.trim().toLowerCase(),num=s.match(/\d+(?:\.\d+)?/),count=num?+num[0]:1
s=s.replace(/\d+(?:\.\d+)?/,' ').trim()
let match=s.match(/\b(grams?|gms?|g|kg|katoris?|cups?|bowls?|pieces?|plates?|tbsp|tsp|glass)\b/),unit=match?.[1].replace(/(?<!s)s$/,'')
if(match)s=s.replace(match[0],' ').trim()
s=s.replace(/^of /,'').replace(/\brotis\b/,'roti').replace(/\bidlis\b/,'idli')
let x=s&&search(s)[0];if(!x||count<=0||!Number.isFinite(count))return null
let g=unit?({g:1,gram:1,gm:1,kg:1000}[unit]||x.opts?.find(([u])=>u===unit)?.[1]||(x.u===unit?x.g:0)):x.g
if(!g||g*count>99999)return null
return {...x,unit:count+' '+(unit||x.u),count:g===1?count:g===1000?count*1000:count,chosen:g===1||g===1000?'g':unit||x.u,q:g*count/x.g}
}
function review(){
let parts=$('sentence').value.split(/,|\band\b|\bplus\b|\+/i).filter(s=>s.trim()),a=parts.map(parsePart)
$('parsed').innerHTML=a.map((x,i)=>`<div class="card pad"><small>${esc(parts[i])}</small>${x?esc(x.n)+' · '+fmt(x.g*x.q)+' g · '+cal(x)+' kcal':'No match. Change the name or try grams.'}</div>`).join('')
if(a.length&&a.every(Boolean)){$('parsed').innerHTML+='<button id="confirm" class="primary wide">Add '+a.length+' items · '+totals(a)[0]+' kcal</button>';$('confirm').onclick=()=>commit(a.map(x=>({...x,m:meal})))}
}
function settings(){
modal('Settings',`<h2>Your diary</h2><p>Stored in this browser only. Keep a backup before clearing site data, uninstalling or switching phones.</p><button class="soft wide" onclick="backup()">${icons.download} Download backup</button><label>Restore a Sprig backup<input type="file" accept=".json" onchange="restore(this.files[0])"></label><p>On Android, open in Chrome and choose Add to Home screen from the menu. Open the installed app online once before going offline.</p>
<h2>Food data</h2><p>Home estimates from Macro, <a href="https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-" target="_blank">Indian Nutrient Databank</a> recipes and <a href="https://fdc.nal.usda.gov/" target="_blank">USDA SR Legacy</a>. Recipes and cup sizes vary. Use grams or customise the portion when you know the weight.</p><p>Web searches send your query to <a href="https://world.openfoodfacts.org/data" target="_blank">Open Food Facts (ODbL)</a>. Check packaging, especially products listed per 100 ml. Missing values show — or a partial total marked *.</p><small>Art by Microsoft Fluent Emoji · Lucide icons · Nunito Sans</small>`)
}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='Sprig-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function restore(file){
if(!file)return
try{let d=JSON.parse(await file.text())
let valid=x=>typeof x.n==='string'&&typeof x.u==='string'&&Number.isFinite(x.g)&&x.g>0&&Array.isArray(x.a)&&x.a.length===5&&x.a.every(n=>n===null||Number.isFinite(n))&&Number.isFinite(x.q)&&x.q>0&&[0,1,2,3].includes(x.m)&&(!x.opts||Array.isArray(x.opts)&&x.opts.every(v=>Array.isArray(v)&&Number.isFinite(v[1])))&&(!x.aliases||Array.isArray(x.aliases)&&x.aliases.every(v=>typeof v==='string'))
if(!d.days||Array.isArray(d.days)||typeof d.days!=='object'||!Object.keys(d.days).every(k=>/^\d{4}-\d\d-\d\d$/.test(k)&&dateKey(date(k))===k)||![d.saved,d.recent,...Object.values(d.days)].every(a=>Array.isArray(a)&&a.every(valid)))throw Error()
if(confirm('Replace this diary with '+Object.keys(d.days).length+' days from your backup?'))save(()=>data=d,'Restored')
}catch{alert('Unable to read this Sprig backup.')}}
function rollover(){let t=today();if(t!==lastDay&&!sheet.open){if(periodEnd===lastDay){periodEnd=t;if(inspected===lastDay)inspected=t}if(day===lastDay)day=t;lastDay=t;render()}}
document.addEventListener('visibilitychange',rollover);setInterval(rollover,60000)
render()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.storage?.persist?.()).catch(console.warn)

