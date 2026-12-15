(()=>{
"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const panel = $("#detail");
function run(video) { video.play().catch(()=>{}); }
const gallery=$(".gallery"), projects=$$(".case");
function move(delta){
  const step = projects[1].offsetLeft-projects[0].offsetLeft;
  const index=(Math.round(gallery.scrollLeft/step)+projects.length+delta)%projects.length;
  gallery.scrollTo({left:step*index});
  if(gallery.contains(document.activeElement))projects[index].focus({preventScroll:true});
}
$$("[data-step]").forEach(b=>b.onclick=()=>move(+b.dataset.step));
gallery.addEventListener("keydown",e=>{
  if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}
});

const clips = $$(".panel"), visible = new Set();
function updateClip(el){
  const v=$("video",el);
  const playing=!reduced.matches && visible.has(el) && el.matches(".expanded,.case") && !document.hidden && !panel.open;
  if(el.matches(".interpreting,.bio-film")) el.classList.toggle("playing",playing);
  if(!v)return;
  if(playing)run(v);
  else v.pause();
}
const watch=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(entry.intersectionRatio>=.33)visible.add(entry.target);
    else visible.delete(entry.target);
    updateClip(entry.target);
  }
},{threshold:[0,.33]});
projects.filter(el=>$("video",el)).forEach(el=>watch.observe(el));
function expand(current){
  clips.forEach(el=>{
    const active=current===el;
    const wasOpen=el.classList.contains("expanded");
    const v=$("video",el);
    if(active && v && !wasOpen && (v.ended || el.matches(".farm-story")))v.currentTime=0;
    el.classList.toggle("expanded",active);
    $("button",el).setAttribute("aria-expanded",active);
    $(".panel-copy",el).inert=!active;
    updateClip(el);
  });
}
let hover;
const preview=location.hash.match(/^#show-(ecp|agroport|bio|bilingvo)$/)?.[1] || new URLSearchParams(location.search).get("service");
const selected=clips.find(el=>el.dataset.service===preview);
function openLinkedService(target){
  const strip=target.parentElement;
  strip.classList.add("instant");
  expand(target);
  // Resolve the new accordion geometry before the browser visits a fragment.
  void target.offsetHeight;
  strip.classList.remove("instant");
}
if(selected)openLinkedService(selected);
addEventListener("hashchange",()=>{
  const target=clips.find(el=>el.id && "#"+el.id===location.hash);
  if(target)openLinkedService(target);
});
clips.forEach(el=>{
  watch.observe(el);
  const button=$("button",el);
  el.addEventListener("pointermove",ev=>{
    if(ev.pointerType!=="mouse" || !fine.matches || innerWidth<=810 || el.matches(".expanded") || hover) return;
    hover=setTimeout(()=>{
      hover=null;
      if(el.matches(":hover") && !panel.open && !document.hidden)expand(el);
    },140);
  });
  el.addEventListener("pointerleave",()=>{clearTimeout(hover);hover=null;});
  button.onclick=()=>{
    clearTimeout(hover);hover=null;
    if(innerWidth>810 || el.classList.contains("expanded"))return expand(el);
    // Keep an opened mobile heading in view when the previous panel collapses.
    const above=clips.find(p=>p.classList.contains("expanded"));
    const shift=above && above.offsetTop<el.offsetTop ? above.offsetHeight-el.offsetHeight : 0;
    const y=el.getBoundingClientRect().top-shift;
    expand(el);
    if(y<78 || y+Math.min(innerHeight-80,470)>innerHeight)
      window.scrollBy({top:y-86,behavior:reduced.matches?"instant":"smooth"});
  };
});
document.addEventListener("visibilitychange",()=>visible.forEach(updateClip));
panel.addEventListener("close",()=>visible.forEach(updateClip));
const tasks=$$("[data-task]"), illustrations=$$(".illustration img");
const taskLayout=matchMedia("(max-width:730px)");
const photo=$(".illustration"), directions=$(".directions");
function positionPhoto(){
  const selected=tasks.find(b=>b.getAttribute("aria-expanded")==="true");
  if(taskLayout.matches && selected){
    const detail=document.getElementById(selected.getAttribute("aria-controls"));
    detail.querySelector("p").after(photo);
  }else if(photo.parentElement!==directions){
    directions.append(photo);
  }
  photo.hidden=taskLayout.matches&&!selected;
}
positionPhoto();
taskLayout.addEventListener("change",positionPhoto);
tasks.forEach(button=>button.onclick=()=>{
  const opening=button.getAttribute("aria-expanded")!=="true";
  tasks.forEach((b,i)=>{
    const active=b===button && opening;
    b.setAttribute("aria-expanded",active);
    document.getElementById(b.getAttribute("aria-controls")).hidden=!active;
    if(opening)illustrations[i].classList.toggle("visible",active);
    if(active)illustrations[i].loading="eager";
  });
  positionPhoto();
  if(opening && taskLayout.matches){
    const top=button.getBoundingClientRect().top;
    if(top<80||top>innerHeight*.38) window.scrollBy({top:top-86,behavior:"instant"});
  }
});
const industries = $$("#industries [role=tab]");
function showIndustry(selected) {
  for (const button of industries) {
    const active = selected === button;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    document.getElementById(button.getAttribute("aria-controls")).hidden = !active;
  }
}
const requestedIndustry = new URLSearchParams(location.search).get("industry");
const requestedTab = industries.find(tab => tab.id === "sector-" + requestedIndustry);
if (requestedTab) showIndustry(requestedTab);
industries.forEach((tab,i) => {
  tab.addEventListener("click", () => showIndustry(tab));
  tab.addEventListener("keydown", event => {
    const next = {ArrowDown:(i+1)%industries.length, ArrowUp:(i+industries.length-1)%industries.length,
      Home:0, End:industries.length-1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showIndustry(industries[next]);
    industries[next].focus();
  });
});

const pages = {
  business: {
    title:"Бизнесу", image:"field0-1600",
    intro:"Расскажите, что хотите изменить в работе предприятия. Вместе с вашими специалистами разберем задачу и предложим варианты, даже если похожего проекта нет в нашем каталоге.",
    blocks:[["С чего начинаем","При переходе на российское ПО выясняем, какие программы можно сохранить. Если сотрудники тратят много времени на документы, проверяем на ваших данных, какую работу можно поручить ИИ."]],
    links:[
      ["Как ускорили допуск к торгам зерном","#exchange"],
      ["Передача данных во ФГИС Зерно","#grain"],
      ["ИИ-ассистент для Росагролизинга","#ral"],
      ["Биобезопасность фермы","#bio"],
      ["Каталог ИТ-решений АгроПорта","https://agroport-it.ru/marketplace/"]
    ]
  },
  government: {
    title:"Государству", image:"field2-1600",
    intro:"Помогаем ведомствам и регионам получать данные для управления отраслью. Связываем федеральные и региональные системы, чтобы аграриям не приходилось подавать одни и те же сведения несколько раз.",
    blocks:[["Сервисы Минсельхоза России","Развиваем Единую цифровую платформу АПК. В личном кабинете аграрий может посмотреть показатели своего хозяйства и перейти в отраслевые системы."]],
    links:[
      ["Единая цифровая платформа АПК","#platform"],
      ["Как вузы обучают работе с ФГИС","#academy"],
      ["Агрометеомониторинг в Татарстане","#weather"],
      ["Атлас мировых аграрных рынков","#atlas"],
      ["Селекционный учет во ВНИТИП","#selection"]
    ]
  },
  exchange: {
    title:"Допуск к торгам зерном", image:"exchange-1600",
    intro:"Национальная товарная биржа сократила срок аккредитации для участия в спот-торгах зерном с 21 дня до двух.",
    blocks:[
      ["Откуда биржа берет данные","Мы связали сервисы биржи с системами Минсельхоза России. Теперь биржа получает из них сведения, которые нужны для допуска хозяйства к торгам."],
      ["Что изменилось для хозяйства","Представитель хозяйства входит в личный кабинет с электронной подписью. Система автоматически заполняет большую часть документов."]
    ],
    links:[["Об интеграции на ПМЭФ, 3 июня 2026 года","news-spief.html#exchange"],["Как устроена ЕЦП АПК","#platform"]],
    cta:"Обсудить интеграцию"
  },
  academy: {
    title:"АгроАкадемия",image:"field3-1600",
    intro:"Мы поставили 44 аграрным вузам учебную платформу с тренажерами государственных информационных систем.",
    blocks:[["Чему учатся студенты","В тренажерах студенты работают с теми же формами, что и специалисты хозяйств во ФГИС Зерно и ФГИС Семеноводство."],["Как проходит занятие","Студент вносит учебные данные и проверяет результат. Если он ошибется, сведения реального хозяйства останутся без изменений."]],
    links:[["Карточка проекта на Global CIO","https://globalcio.ru/projectoftheyear/list/53964/"]],
    cta:"Обсудить обучение"
  },
  grain: {
    title:"Сведения об урожае во ФГИС Зерно", image:"grain-poster",
    intro:"За день с одного поля могут вывезти несколько машин зерна. Коннектор передает итоговые данные за день во ФГИС Зерно, и сотруднику не приходится вводить их повторно.",
    flow:[
      ["Весовая","По записям весовой в хозяйстве считают общую массу зерна без тары за день по каждому полю."],
      ["Универсальный коннектор","Наш коннектор берет сведения из учетной программы или файла, приводит их к нужному формату и передает во ФГИС Зерно."],
      ["ФГИС Зерно","Сотрудник хозяйства проверяет заполненную форму и подписывает сведения об урожае. Партию зерна формируют отдельно."]
    ],
    links:[["Как проходит передача данных","integrator.html"],["Универсальный коннектор","https://agroconnector.ru/"]],
    cta:"Обсудить интеграцию"
  },
  ral: {
    title:"ИИ-ассистент для Росагролизинга", image:"ral-poster",
    intro:"При изменении условий договора сотруднику Росагролизинга нужно внести одну и ту же правку сразу в несколько документов.",
    blocks:[
      ["Как работает ассистент","Сотрудник описывает задачу своими словами. Ассистент может сравнить версии договора, внести правки во весь пакет или заполнить документы по шаблону данными из Excel."],
      ["Где хранятся документы","Мы разработали ассистента и вместе с ИТ-командой Росагролизинга встроили его в системы компании. Файлы остаются внутри этих систем."]
    ]
  },
  selection: {
    title:"Селекционный учет птицы в ФНЦ ВНИТИП", image:"poultry-1600",
    intro:"Селекционерам нужна была замена программе 1993 года под MS-DOS. Ее исходный код не сохранился.",
    blocks:[
      ["Как восстановили правила учета","Вместе с селекционерами разобрали, как они ведут учет птицы в старой программе. По этим правилам спроектировали новую систему."],
      ["Что уже готово","Мы завершили первый этап проекта и создали веб-приложение для селекционного учета птицы."]
    ]
  },
  atlas: {
    title:"Атлас мировых аграрных рынков", image:"atlas-poster",
    cta:"Обсудить анализ рынков",
    intro:"Чтобы выбрать рынок сбыта, экспортер может сравнить, сколько продукции импортируют разные страны и как меняются цены.",
    blocks:[["Какие данные есть в Атласе","Вместе с МГИМО мы представили рабочую версию Атласа. В нем можно сопоставить производство и потребление продукции по странам и узнать, как менялись объемы торговли."]],
    links:[["Проект на сайте МГИМО","https://tech.mgimo.ru/atlasworld"]]
  },
  weather: {
    title:"Агрометеомониторинг в Татарстане", image:"field4-1600",
    intro:"В Татарстане Ростелеком запустил пилотный проект по наблюдению за погодой. Для него мы разработали подсистему, которая собирает и проверяет показания метеостанций на вышках сотовой связи.",
    blocks:[["Зачем эти данные хозяйствам","Показания станций помогают установить, где и когда произошло опасное погодное явление. В дальнейшем эти данные планируют использовать для подтверждения страховых случаев в сельском хозяйстве."]],
    links:[["Подробнее о пилоте","https://agropromcifra.ru/news/pri-podderzhke-agropromtsifry-sozdana-pervaya-v-rossii-kompleksnaya-sistema-agrometeomonitoringa"]]
  },
  platform: {
    title:"Единая цифровая платформа АПК", image:"platform-1600",
    intro:"Единая цифровая платформа АПК объединяет данные государственных систем и сервисы для управления хозяйством. Мы развиваем платформу для Минсельхоза России.",
    blocks:[["Для хозяйства","В одном кабинете аграрий видит показатели хозяйства, получает доступ к биржевым торгам, кадровым сервисам и обучению."],["Для ведомства","Когда ведомство запускает новый сервис, выясняем, какие сведения уже есть в государственных системах, и настраиваем обмен данными с ними."]],
    links:[["Войти в ЕЦП АПК","https://myagro.mcx.ru/"],["Аккредитация на зерновой бирже","#exchange"]],
    cta:"Обсудить интеграцию"
  },
  bio: {
    title:"БиоПульс", image:"biopulse-pasture",
    intro:"БиоПульс помогает ветеринарной службе оценивать биориски на фермах и животноводческих комплексах. В одном месте собраны результаты лабораторных исследований и сведения о профилактических мероприятиях.",
    blocks:[["Контроль по площадкам","Специалист видит, где вырос риск, какие меры запланированы, кто за них отвечает и что уже сделано."],
    ["Пилотный проект","Мы запустили пилотный проект вместе с компанией Смарт Технологии Инвест. Агропромцифра отвечает за архитектуру и разработку платформы."]]
  },
  translation: {
    title:"Билингво", image:"conference-1600",
    intro:"Участники лекций, конференций и деловых встреч слушают синхронный перевод, читают субтитры и смотрят презентацию на своем языке.",
    blocks:[["Перевод отраслевых терминов","Билингво учитывает аграрную терминологию при переводе речи и материалов выступления. Программу тестировали в Тимирязевской академии, МГИМО и ГУЗ."]],
    links:[["Перейти на сайт Билингво","https://bilingvo.ru/"]]
  }
};

function drawPanel(key, parent) {
  const page = pages[key];
  const back = parent ? '<button class="return"><svg class="icon back" aria-hidden="true"><use href="#arrow"/></svg>Назад</button>' : "";
  const flow = page.flow ? '<ol class="flow">' + page.flow.map(([name, text]) =>
    `<li>${name}<span>${text}</span></li>`).join("") + "</ol>" : "";
  const blocks = (page.blocks || []).map(([title,text]) => `<h3>${title}</h3><p>${text}</p>`).join("");
  const links = page.links ? '<div class="more">' + page.links.map(([text, url]) =>
    `<a href="${url}" ${url.startsWith("https:") ? 'target="_blank" rel="noopener"' : ""}>${text}</a>`
  ).join("") + "</div>" : "";
  const action = 
    `<a href="#contact" class="action">${page.cta || "Обсудить проект"}</a>`;
  $(".dialog-body").innerHTML = `<div class="detail-grid">
    <div class="detail-image"><img src="assets/img/${page.image}.webp" alt=""></div>
    <div class="detail-copy" data-detail="${key}">
      ${back}<h2 tabindex="-1" id="detail-title">${page.title}</h2>
      ${page.intro ? "<p>" + page.intro + "</p>" : ""}
      ${blocks}${flow}${links}${action}
    </div>
  </div>`;

  if (parent) $(".return").onclick = () => history.back();
  $(".detail-copy .action").onclick=e=>{
    e.preventDefault();
    panel.addEventListener("close",()=>{
      const gov=["government","weather","selection"].includes(key);
      const role=key==="academy" ? "partner" : gov ? "gov" : "business";
      $('.role-tab[data-role="'+role+'"]').click();
      if(key==="academy")$("#formTopic").value="Обучение специалистов";
      if(key==="atlas")$("#formTopic").value="Анализ рынков";
      if(key==="grain"||key==="platform"||key==="exchange")$("#formTopic").value="Системная интеграция";
      if(key==="ral")$("#formTopic").value="ИИ и работа с данными";
      if(key==="selection")$("#formTopic").value="Заказная разработка";
      $("#formTopic").dispatchEvent(new Event("change"));
      location.hash=innerWidth<=900?"leadForm":"contact";
      $("#leadName").focus({preventScroll:true});},{once:true});
    dismiss();
  };
  if (!panel.open) panel.showModal();
  visible.forEach(updateClip);
  panel.scrollTop = 0;
  $("#detail-title").focus({preventScroll:true});
}

// One history entry per view, including the two audience paths.
function route() {
  const key = location.hash.slice(1);
  if (Object.hasOwn(pages,key)) drawPanel(key,history.state?.parentKey);
  else if (panel.open) panel.close();
}
function dismiss() {
  const depth = history.state?.modalDepth;
  if (depth) history.go(-depth);
  else {
    history.replaceState(null,"",location.pathname + location.search);
    panel.close();
  }
}
document.addEventListener("click", event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
  const key = anchor.hash.slice(1);
  if (!Object.hasOwn(pages,key)) return;
  event.preventDefault();
  const parentKey = panel.open ? location.hash.slice(1) : null;
  history.pushState({parentKey,modalDepth:(history.state?.modalDepth || 0) + 1}, "", anchor.hash);
  route();
});
$(".close").onclick = dismiss;
panel.addEventListener("click", event => {
  if (event.target !== panel) return;
  const r = panel.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss();
});
panel.addEventListener("cancel", event => {
  event.preventDefault();
  dismiss();
});
addEventListener("popstate",route);
route();

reduced.addEventListener("change",()=>visible.forEach(updateClip));
document.querySelectorAll(".side").forEach(el=>el.addEventListener("focus",()=>el.classList.add("highlight")));

})();
