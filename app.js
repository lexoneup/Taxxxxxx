(() => {
  "use strict";
  const KEY = "zarabotok_tracker_v1";
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2}).format(Number(n)||0) + " ₽";
  const kmfmt = n => new Intl.NumberFormat("ru-RU",{maximumFractionDigits:1}).format(Number(n)||0);
  const num = v => Number(String(v).replace(",","."));
  const dateKey = d => { const x=new Date(d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`; };
  const dateLabel = key => { const [y,m,d]=key.split("-"); return `${d}.${m}.${y}`; };
  const todayKey = () => dateKey(new Date());
  const makeId = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  let state = load();
  let activeTab = "work";
  let selectedDayId = null;

  function fresh(){return {settings:{consumption:"",price:""},active:null,days:[]};}
  function load(){try{return Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){return fresh();}}
  function save(){localStorage.setItem(KEY,JSON.stringify(state));}
  function totalOrders(day){return (day.orders||[]).reduce((s,o)=>s+Number(o.amount||0),0);}
  function distance(day){return day.endMileage==null?null:Math.max(0,Number(day.endMileage)-Number(day.startMileage));}
  function fuelCost(day){const km=distance(day);return km==null?0:(km*Number(day.consumption||0)/100*Number(day.price||0));}
  function dayNet(day){return totalOrders(day)-fuelCost(day);}
  function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function showTab(tab){
    activeTab=tab;
    ["work","stats","history","settings"].forEach(t=>$(t+"View").classList.toggle("hidden",t!==tab));
    document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
    if(tab==="work")renderWork(); if(tab==="stats")renderStats(); if(tab==="history")renderHistory(); if(tab==="settings")renderSettings();
  }
  document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.tab)));

  function renderWork(){
    const a=state.active;
    $("notStarted").classList.toggle("hidden",!!a);
    $("activeDay").classList.toggle("hidden",!a);
    if(!a){renderLastResult();return;}
    const sum=totalOrders(a);
    $("todayIncome").textContent=money(sum);
    $("todayCount").textContent=a.orders.length;
    $("todayDistance").textContent=a.currentMileage!=null?kmfmt(Math.max(0,a.currentMileage-a.startMileage))+" км":"— км";
    const km=a.currentMileage!=null?Math.max(0,a.currentMileage-a.startMileage):0;
    $("todayFuel").textContent=a.currentMileage!=null?money(km*Number(a.consumption||0)/100*Number(a.price||0)):"— ₽";
    $("activeStartMileage").textContent=kmfmt(a.startMileage)+" км";
    $("currentMileage").value=a.currentMileage??"";
    $("ordersLabel").textContent=a.orders.length+" шт.";
    $("ordersList").innerHTML=a.orders.length?a.orders.map((o,i)=>`<div class="order"><div><div class="num">Заказ №${i+1}${o.note?" · "+esc(o.note):""}</div><strong>${money(o.amount)}</strong></div><div class="actions"><button class="iconbtn" data-edit-order="${o.id}" aria-label="Изменить">✎</button><button class="iconbtn" data-delete-order="${o.id}" aria-label="Удалить">×</button></div></div>`).join(""):'<div class="empty">Заказов пока нет</div>';
    $("ordersList").querySelectorAll("[data-edit-order]").forEach(b=>b.onclick=()=>editOrder(b.dataset.editOrder));
    $("ordersList").querySelectorAll("[data-delete-order]").forEach(b=>b.onclick=()=>deleteOrder(b.dataset.deleteOrder));
  }
  function renderLastResult(){
    const d=state.days.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
    $("lastResult").innerHTML=d?`<strong>${dateLabel(d.date)}</strong><div class="summary">${money(totalOrders(d))} · ${kmfmt(distance(d))} км · топливо ${money(fuelCost(d))}</div>`:"Пока нет завершённых рабочих дней";
  }
  $("startDayBtn").onclick=()=>{
    const v=num($("startMileage").value);
    if($("startMileage").value.trim()===""||!Number.isFinite(v)||v<0){alert("Введи корректный начальный пробег.");return;}
    if(!state.settings.consumption||!state.settings.price){if(!confirm("Расход топлива и цена литра ещё не настроены. Начать день без расчёта топлива?"))return;}
    state.active={id:makeId(),date:todayKey(),startMileage:v,currentMileage:null,endMileage:null,orders:[],consumption:Number(state.settings.consumption)||0,price:Number(state.settings.price)||0,startedAt:new Date().toISOString()};
    save();$("startMileage").value="";renderWork();
  };
  $("addOrderBtn").onclick=()=>{
    const raw=$("orderAmount").value, amount=num(raw);
    if(raw.trim()===""||!Number.isFinite(amount)||amount<=0){alert("Введи сумму заказа больше нуля.");return;}
    state.active.orders.push({id:makeId(),amount,note:$("orderNote").value.trim()});
    $("orderAmount").value="";$("orderNote").value="";save();renderWork();
  };
  $("orderAmount").addEventListener("keydown",e=>{if(e.key==="Enter")$("addOrderBtn").click();});
  $("saveCurrentMileage").onclick=()=>{
    const raw=$("currentMileage").value,v=num(raw);
    if(raw.trim()===""||!Number.isFinite(v)||v<state.active.startMileage){alert("Текущий пробег должен быть не меньше начального.");return;}
    state.active.currentMileage=v;save();renderWork();alert("Текущий пробег сохранён.");
  };
  function editOrder(id){
    const o=state.active.orders.find(x=>x.id===id);if(!o)return;
    openModal("Изменить заказ",`<div class="field"><label>Сумма, ₽</label><input id="mAmount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${o.amount}"></div><div class="field"><label>Комментарий</label><input id="mNote" maxlength="80" value="${esc(o.note||"")}"></div>`,()=>{
      const v=num($("mAmount").value);if(!Number.isFinite(v)||v<=0){alert("Сумма должна быть больше нуля.");return false;}
      o.amount=v;o.note=$("mNote").value.trim();save();renderWork();return true;
    });
  }
  function deleteOrder(id){
    if(!confirm("Удалить этот заказ?"))return;
    state.active.orders=state.active.orders.filter(o=>o.id!==id);save();renderWork();
  }
  $("finishDayBtn").onclick=()=>{
    const raw=prompt("Введи конечный пробег автомобиля, км:",state.active.currentMileage??"");
    if(raw===null)return;
    const end=num(raw);
    if(raw.trim()===""||!Number.isFinite(end)||end<state.active.startMileage){alert("Конечный пробег должен быть не меньше начального.");return;}
    const day={...state.active,endMileage:end,completedAt:new Date().toISOString()};
    state.days.push(day);state.active=null;save();renderWork();alert(`День завершён.\nВыручка: ${money(totalOrders(day))}\nПробег: ${kmfmt(distance(day))} км\nТопливо: ${money(fuelCost(day))}\nПосле топлива: ${money(dayNet(day))}`);
  };

  function editDay(day){
    selectedDayId=day.id;
    const orders=day.orders.map((o,i)=>`<div class="order"><div><div class="num">Заказ №${i+1}${o.note?" · "+esc(o.note):""}</div><strong>${money(o.amount)}</strong></div><div class="actions"><button class="iconbtn" data-hist-edit="${o.id}">✎</button><button class="iconbtn" data-hist-del="${o.id}">×</button></div></div>`).join("")||'<div class="empty">Нет заказов</div>';
    openModal(`Рабочий день · ${dateLabel(day.date)}`,`
      <div class="two"><div class="field"><label>Начальный пробег</label><input id="dStart" type="number" inputmode="decimal" value="${day.startMileage}"></div><div class="field"><label>Конечный пробег</label><input id="dEnd" type="number" inputmode="decimal" value="${day.endMileage}"></div></div>
      <div class="statline"><span>Выручка</span><strong id="dIncome">${money(totalOrders(day))}</strong></div>
      <div class="statline"><span>Пробег</span><strong id="dKm">${kmfmt(distance(day))} км</strong></div>
      <div class="statline"><span>Топливо</span><strong id="dFuel">${money(fuelCost(day))}</strong></div>
      <div class="statline"><span>После топлива</span><strong id="dNet">${money(dayNet(day))}</strong></div>
      <div class="section-title">Заказы · нажми ✎ для исправления</div><div id="histOrders">${orders}</div>
      <button class="btn light small" id="histAddOrder">+ Добавить заказ задним числом</button>
      <div class="hint topspace">Параметры топлива, действовавшие в этот день: ${day.consumption} л/100 км · ${money(day.price)} за литр.</div>`,()=>{
        const s=num($("dStart").value),e=num($("dEnd").value);
        if(!Number.isFinite(s)||!Number.isFinite(e)||s<0||e<s){alert("Проверь начальный и конечный пробег.");return false;}
        day.startMileage=s;day.endMileage=e;save();renderHistory();return true;
      },()=>{
        const root=$("modalRoot");
        root.querySelectorAll("[data-hist-edit]").forEach(b=>b.onclick=()=>{
          const o=day.orders.find(x=>x.id===b.dataset.histEdit);if(!o)return;
          const val=prompt("Новая сумма заказа, ₽:",o.amount);if(val===null)return;
          const n=num(val);if(!Number.isFinite(n)||n<=0){alert("Некорректная сумма.");return;}
          o.amount=n;save();editDay(day);
        });
        root.querySelectorAll("[data-hist-del]").forEach(b=>b.onclick=()=>{
          if(!confirm("Удалить заказ?"))return;day.orders=day.orders.filter(o=>o.id!==b.dataset.histDel);save();editDay(day);
        });
        $("histAddOrder").onclick=()=>{
          const val=prompt("Сумма нового заказа, ₽:");if(val===null)return;
          const n=num(val);if(!Number.isFinite(n)||n<=0){alert("Некорректная сумма.");return;}
          day.orders.push({id:makeId(),amount:n,note:"Добавлен задним числом"});save();editDay(day);
        };
      });
  }
  function renderHistory(){
    const list=state.days.slice().sort((a,b)=>b.date.localeCompare(a.date));
    $("historyList").innerHTML=list.length?list.map(d=>`<div class="daycard"><div class="row"><div class="date">${dateLabel(d.date)}</div><button class="btn small light" data-open-day="${d.id}">Открыть / изменить</button></div><div class="summary">${money(totalOrders(d))} выручка · ${kmfmt(distance(d))} км · ${money(fuelCost(d))} топливо · ${d.orders.length} заказов</div></div>`).join(""):'<div class="empty">История пока пустая</div>';
    $("historyList").querySelectorAll("[data-open-day]").forEach(b=>b.onclick=()=>{const d=state.days.find(x=>x.id===b.dataset.openDay);if(d)editDay(d);});
  }
  function rangeFor(period){
    const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate()),end=new Date(start);
    if(period==="day"){}
    else if(period==="week"){const wd=(start.getDay()+6)%7;start.setDate(start.getDate()-wd);end.setDate(start.getDate()+6);}
    else if(period==="month"){start.setDate(1);end.setMonth(end.getMonth()+1,0);}
    else if(period==="year"){start.setMonth(0,1);end.setMonth(11,31);}
    else return null;
    return [dateKey(start),dateKey(end)];
  }
  function renderStats(){
    const p=$("periodSelect").value,r=rangeFor(p);
    const days=state.days.filter(d=>!r||(d.date>=r[0]&&d.date<=r[1])).sort((a,b)=>b.date.localeCompare(a.date));
    const income=days.reduce((s,d)=>s+totalOrders(d),0),fuel=days.reduce((s,d)=>s+fuelCost(d),0),km=days.reduce((s,d)=>s+distance(d),0),orders=days.reduce((s,d)=>s+d.orders.length,0);
    $("statIncome").textContent=money(income);$("statNet").textContent=money(income-fuel);$("statKm").textContent=kmfmt(km)+" км";$("statOrders").textContent=orders;
    $("statFuel").textContent=money(fuel);$("statAverage").textContent=money(days.length?income/days.length:0);$("statAvgOrder").textContent=money(orders?income/orders:0);$("statPerKm").textContent=km>0?money((income-fuel)/km):"—";
    $("periodDays").innerHTML=days.length?days.map(d=>`<div class="daycard"><div class="row"><div class="date">${dateLabel(d.date)}</div><strong>${money(totalOrders(d))}</strong></div><div class="summary">${kmfmt(distance(d))} км · топливо ${money(fuelCost(d))} · после топлива ${money(dayNet(d))}</div></div>`).join(""):'<div class="empty">Нет завершённых дней за этот период</div>';
  }
  $("periodSelect").onchange=renderStats;

  function renderSettings(){
    $("fuelConsumption").value=state.settings.consumption??"";
    $("fuelPrice").value=state.settings.price??"";
  }
  $("saveSettingsBtn").onclick=()=>{
    const c=$("fuelConsumption").value.trim(),p=$("fuelPrice").value.trim();
    const cv=c===""?0:num(c),pv=p===""?0:num(p);
    if((c!==""&&(!Number.isFinite(cv)||cv<0))||(p!==""&&(!Number.isFinite(pv)||pv<0))){alert("Проверь значения расхода и цены.");return;}
    state.settings={consumption:cv,price:pv};save();alert("Настройки сохранены. Они будут применяться к новым рабочим дням.");
  };
  $("exportBtn").onclick=()=>{
    const blob=new Blob([JSON.stringify({app:"zarabotok-tracker",version:1,exportedAt:new Date().toISOString(),data:state},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`zarabotok-backup-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);
  };
  $("importBtn").onclick=()=>{
    const f=$("importFile").files[0];if(!f){alert("Сначала выбери файл резервной копии.");return;}
    const reader=new FileReader();reader.onload=()=>{try{const parsed=JSON.parse(reader.result),data=parsed.data||parsed;if(!data||!Array.isArray(data.days)||!data.settings)throw Error();if(!confirm("Импорт заменит текущие данные на телефоне. Продолжить?"))return;state=Object.assign(fresh(),data);save();showTab("work");alert("Данные восстановлены.");}catch(e){alert("Не удалось прочитать резервную копию.");}};reader.readAsText(f);
  };
  $("installHelpBtn").onclick=()=>alert("На iPhone открой сайт в Safari → нажми «Поделиться» → «На экран Домой» → «Добавить». После первого открытия приложение сможет работать офлайн.");
  function openModal(title,body,onSave,afterOpen){
    const root=$("modalRoot");root.innerHTML=`<div class="modal"><div class="sheet"><div class="row"><h2>${esc(title)}</h2><button class="iconbtn" id="modalClose">✕</button></div>${body}<div class="sheet-actions"><button class="btn gray" id="modalCancel">Закрыть</button><button class="btn" id="modalSave">Сохранить</button></div></div></div>`;
    const close=()=>root.innerHTML="";
    $("modalClose").onclick=close;$("modalCancel").onclick=close;
    $("modalSave").onclick=()=>{if(onSave()!==false)close();};
    if(afterOpen)afterOpen();
    root.querySelector(".modal").addEventListener("click",e=>{if(e.target.classList.contains("modal"))close();});
  }
  if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
  renderWork();
})();