/* Local fixed-case demo. Legacy storage modes render inside one stable page. */
(function(){
 'use strict';
 const M=window.OneStep,persistence=M.createPersistence(()=>localStorage),loaded=persistence.load();
 let state=loaded.state,storageNotice=loaded.notice,noticeTimer;
 const ui={plan:state.view==='plan',add:state.view==='add',focus:false,pane:'current',overview:false,estimate:false,reason:'smaller',resumed:false,breakFor:null};
 const drafts=new Map(),app=document.getElementById('app');
 let lastTaskAction='';
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const button=(label,action,cl='quiet',attrs='')=>`<button type="button" class="${cl}" data-action="${action}" ${attrs}>${label}</button>`;
 const date=d=>`${Number(d.slice(5,7))} 月 ${Number(d.slice(8,10))} 日`;
 // In the desktop-pet demo everything happens in one popup, with two panes.
 const petDemo=Boolean(document.body.dataset.petDemo);
 const onCurrent=()=>petDemo&&ui.pane==='current';
 // The "add an assignment" pages live in flow.js and take over the popup while they are open.
 let flow=null;
 const inFlow=()=>Boolean(flow?.active());
 const both=(zh,en)=>`<span data-en="${esc(en)}">${esc(zh)}</span>`;
 // A student's own wording is shown as written, never translated.
 const named=(title,own)=>`<span${own?' data-verbatim':''}>${esc(title)}</span>`;
 const ownTitle=(task,title)=>!!task.plan?.steps.some(step=>!step.key&&step.title===title);
 const planned=task=>!!task.plan&&!task.aux;
 const circle=task=>planned(task)?Math.max(task.plan.length,M.estimate(state,task.id)[1]):15;
 const spoken=range=>range[0]===range[1]?String(range[0]):range.join('–');
 function stepLabel(task,step){
  if(step.auxiliary)return '辅助小动作';
  if(!task.plan)return both(`第 ${task.index+1}/3 步`,`Step ${task.index+1} of 3`);
  const n=M.total(task),i=task.index+1;
  return both(`第 ${i}/${n} 步`,`Step ${i} of ${n}`)+' · '+both(...window.OneStepAssignment.STAGES[task.plan.steps[task.index].phase]);
 }
 const resting=()=>['support','activity','recover'].includes(state.view);
 // The step page shows one started step on its own, including its break and "stuck" moments.
 const canFocus=()=>{if(resting())return !!state.supportTask;const task=M.displayedTask(state);return !!task&&!task.stoppedOn&&(state.view==='help'||(state.view==='step'&&task.started));};
 function notify(message){clearTimeout(noticeTimer);document.getElementById('toast').textContent=message;noticeTimer=setTimeout(()=>document.getElementById('toast').textContent='',3500);}
 function persist(){const result=persistence.save(state);if(result.notice)storageNotice=result.notice;const box=document.getElementById('storage-notice');box.hidden=!storageNotice;box.textContent=storageNotice;}
 function disk(range,full=15,planned=false){
  const point=n=>{const a=Math.min(n,full-.001)/full*Math.PI*2;return `${(30+24*Math.sin(a)).toFixed(3)} ${(30-24*Math.cos(a)).toFixed(3)}`;};
  const sector=(a,b)=>`M30 30 L${point(a)} A24 24 0 ${b-a>full/2?1:0} 1 ${point(b)} Z`;
  return `<svg class="estimate-dial" viewBox="0 0 60 60" role="img" data-range="${range}" ${planned?`aria-label="预计 ${range[0]} 分钟" data-en-aria-label="Estimated ${range[0]} min"`:`aria-label="预计 ${range[0]} 到 ${range[1]} 分钟，一圈 15 分钟，斜纹表示浮动范围"`}><defs><pattern id="range-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="3" height="3" fill="#ddd2e9"/><path d="M0 0V3" stroke="#ad98c6" stroke-width="1"/></pattern></defs><circle cx="30" cy="30" r="24" fill="#eee9f4"/><path d="${sector(0,range[0])}" fill="#a18bbf"/><path d="${sector(range[0],range[1])}" fill="url(#range-hatch)"/><circle cx="30" cy="30" r="1.2" fill="#776087"/></svg>`;
 }
 function planning(){
  const plan=M.dailyAdvice(state);
  if(!ui.plan)return '';
  return `<section id="plan-panel" class="inline-panel"><h3>今天想留多少时间？</h3><p>先安排一两个工作时段，不用承诺做完任务。</p><div class="chips">${[15,30,60].map(n=>button(n+' 分钟','capacity:'+n,'chip',`aria-pressed="${plan?.capacity===n}"`)).join('')}</div>${plan?`<p>工作 ${plan.blocks.reduce((n,b)=>n+b.minutes,0)} 分钟 · 缓冲 ${plan.buffer} 分钟${plan.free?' · 留白 '+plan.free+' 分钟':''}</p>${plan.excluded.map(t=>`<p class="excluded">${esc(M.info(state,t.id).short)}：${t.reason}。${M.deadlineLabel(state,t.id)}，截止时间不变。</p>`).join('')}`:'<p class="small-copy">15 分钟留 5 分缓冲；30 分钟留 5 分；60 分钟留 10 分。时段是尝试工作的时间，不是整个任务的估计。</p>'}<p class="small-copy">建议随任务和停下状态更新，截止时间不变。</p></section>`;
 }
 function taskList(){
  const tasks=M.orderedTasks(state),rec=M.recommendation(state),plan=M.dailyAdvice(state);
  return `<header class="today-heading"><h1 id="today-title" tabindex="-1">我的任务</h1><time datetime="${state.date}">${both(`${date(state.date)} ${new Intl.DateTimeFormat('zh-CN',{weekday:'short',timeZone:'UTC'}).format(new Date(state.date+'T12:00:00Z'))}`,new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(state.date+'T12:00:00Z')))}</time></header><div class="list-tools"><span>${plan?`今天留 ${plan.capacity} 分钟`:''}</span>${button(plan?'调整安排':'安排今天','plan','text-button',`aria-expanded="${ui.plan}" aria-controls="plan-panel"`)}</div>${planning()}<div id="task-list" aria-label="今天的任务">${tasks.map(t=>{const block=plan?.blocks.find(b=>b.id===t.id);return `<button class="task-row ${state.selected===t.id?'selected':''}" data-id="${t.id}" data-action="pick:${t.id}" ${state.selected===t.id?'aria-current="true"':''}><span class="task-dot" aria-hidden="true"></span><span class="task-copy"><b>${esc(t.short)}</b>${state.selected===t.id?'<span class="recommend-tag chosen">已选</span>':rec?.id===t.id?'<span class="recommend-tag">建议先做</span>':''}${petDemo?`<small>${t.plan?(M.finished(t)?'全部步骤已完成':both(`第 ${t.index+1}/${M.total(t)} 步`,`Step ${t.index+1} of ${M.total(t)}`)):t.index===3?'三个示例步骤已完成':both(`第 ${t.index+1}/3 步`,`Step ${t.index+1} of 3`)}${t.timing.runningSince!==null?' · 计时进行中':''}</small>`:''}${t.stoppedOn===state.date?'<small>今天已停下</small>':M.finished(t)&&!petDemo?'<small>示例进度已保留</small>':''}${block?`<small class="block-time">今天先做 ${block.minutes} 分钟</small>`:''}</span><span class="task-date ${state.date>t.due?'overdue':''}">${M.deadlineLabel(state,t.id)}</span><span class="task-chevron" aria-hidden="true">›</span></button>`;}).join('')}</div>${!tasks.length?'<p class="empty-state">还没有任务。先加入一个例子，或休息一会儿。</p>':''}<div class="add-row">${petDemo?button('＋ '+both('添加任务','Add task'),'flow:new','text-button'):button('＋ 添加示例任务','add','text-button',`aria-expanded="${ui.add}"`)}</div>${ui.add&&!petDemo?`<section class="inline-panel sample-panel"><span class="small-copy">固定演示案例</span><h3>1500 字课程论文</h3><p>教育心理学 · 11 月 3 日 23:59 截止<br>题目已选好，还没开始。</p>${tasks.some(t=>t.id==='paper')?'<p>已经加入，进度会保留。</p>':button('加入这个示例任务','confirm-add','small-primary')}${button('收起','add','text-button')}</section>`:''}`;
 }
 function timeChips(task,range,unit){
  const options=planned(task)?M.MINUTES.map(m=>[m,m]):M.RANGES;
  return options.map(r=>button(spoken(r)+unit,'range:'+r,'chip',`aria-pressed="${String(r)===String(range)}"`)).join('');
 }
 function estimate(task){const range=M.estimate(state,task.id);return `<button class="time-summary" data-action="estimate" aria-expanded="${ui.estimate}">${disk(range,circle(task),planned(task))}<span><strong>${spoken(range)} 分钟</strong><small>调整预计用时 <span aria-hidden="true">⌄</span></small></span></button>${ui.estimate?`<div class="estimate-editor"><p class="small-copy">按你的节奏调整；圆盘不是倒计时。</p><div class="chips">${timeChips(task,range,' 分')}</div></div>`:''}`;}
 function noteEditor(task){return `<h3><label for="resume-note">给下次的便签</label></h3><textarea id="resume-note" maxlength="160" rows="2" placeholder="例如：下次从第二句继续。">${esc(drafts.has(task.id)?drafts.get(task.id):task.note)}</textarea><div class="note-actions"><span class="small-copy">最多 160 字 · 保存在这个浏览器</span>${button('保存便签','save-note','small-primary')}</div>`;}
 function overview(task){if(task.plan)return '';const meta=M.CATALOG[task.id];return `<div class="overview"><p><b>最终交付：</b>${{paper:'一篇 1500 字课程论文',stats:'完成并提交统计学练习',reading:'完成指定文章阅读'}[task.id]}</p><p>目前未标记完成或提交。</p><h4>已经走过的小步</h4>${task.index?'<ul>'+meta.steps.slice(0,task.index).map(([t])=>`<li>${esc(t)}</li>`).join('')+'</ul>':'<p>还没有完成原步骤，准备工作也有价值。</p>'}<h4>下一处落点</h4><p>${esc(task.aux?task.remainder||meta.steps[task.index][0]:task.index<3?meta.steps[task.index+1][0]:'已到本轮演示边界，后续任务流程尚未开放。')}</p></div>`;}
 function details(task){const whole=task.plan?(flow?button(both('查看或修改步骤','Check or change steps'),'flow:steps','quiet steps-link'):''):`<details class="overview-box inline-panel" ${ui.overview?'open':''}><summary>这个任务的全貌</summary>${overview(task)}</details>`;return `<div class="task-details">${whole}<section class="inline-panel">${noteEditor(task)}</section></div>`;}
 function sectorPath(minutes,r,full=15){
  if(minutes<=0)return '';
  const a=Math.min(minutes,full-.001)/full*Math.PI*2;
  return `M30 30 L30 ${30-r} A${r} ${r} 0 ${a>Math.PI?1:0} 1 ${(30+r*Math.sin(a)).toFixed(3)} ${(30-r*Math.cos(a)).toFixed(3)} Z`;
 }
 function timer(task){
  const range=M.estimate(state,task.id),running=task.timing.runningSince!==null,used=M.elapsed(state,task.id)>0;
  const full=circle(task),dialLabel=`aria-label="浅色是预计时间，深色是已经过的时间，一圈 ${full} 分钟"`+(planned(task)?` data-en-aria-label="Light shows the estimate, dark shows time passed. One circle is ${full} minutes."`:'');
  const dial=`<svg class="timer-dial" viewBox="0 0 60 60" role="img" data-circle="${full}" ${dialLabel}><circle class="dial-face" cx="30" cy="30" r="26"/><path class="dial-estimate" d="${sectorPath(range[1],26,full)}"/><path id="elapsed-sector" class="dial-elapsed" d=""/><circle class="dial-pin" cx="30" cy="30" r="1.4"/></svg>`;
  const editor=ui.estimate?`<div class="estimate-editor"><div class="chips">${timeChips(task,range,' 分')}</div></div>`:'';
  return `<div class="step-timer">${dial}<div class="timer-controls"><p id="elapsed-time" class="elapsed" ${running||used?'':'hidden'}></p><button type="button" class="text-button estimate-link" data-action="estimate" aria-expanded="${ui.estimate}">预计 ${spoken(range)} 分钟 <span aria-hidden="true">⌄</span></button>${editor}${running?button('暂停计时','timer-pause','quiet timer-button'):button(used?'继续计时':'开始计时','timer-start','quiet timer-button')}${running||used?'':'<p class="small-copy">不想计时也没关系。</p>'}<p id="time-overrun" class="small-copy" hidden>比预计久一些也可以。继续、调整估计或休息，由你决定。</p></div></div>`;
 }
 function stepPage(task){const step=M.currentStep(state,task.id);return `${task.note?`<p class="resume-note"><b>给自己的便签</b><span data-verbatim>${esc(task.note)}</span></p>`:''}<p class="kicker">${stepLabel(task,step)}</p><h2 id="work-title" tabindex="-1">${named(step.title,step.custom)}</h2>${timer(task)}${button('标记这一步完成','finish','primary')}<div class="secondary-row">${button('卡住了','help')}${button('休息一下','rest')}</div>${button('今天先到这里','stop','text-button stop-link')}`;}
 function restPanel(){const kind=state.support?.kind||'rest',linked=state.supportTask?M.currentStep(state,state.supportTask):null;
  const content={rest:['先停一会儿。','放下屏幕，看看远处。<br>这会儿不用做什么。'],walk:['让身体活动一下。','方便的话，起身走一小段。<br>不方便离开，也可以坐着轻轻舒展。'],mindful:['把注意力带回此刻。','不用清空思绪，也不要求立刻平静。']}[kind];
  const resumeTask=linked?state.tasks.find(t=>t.id===state.supportTask):null,minutes=state.support?.minutes;
  // A break taken after finishing a step leads straight on to the next one.
  const goOn=Boolean(minutes&&resumeTask&&!resumeTask.started&&!M.finished(resumeTask));
  const returnPlace=linked?`<p class="return-context">休息后接着做<b>${named(linked.title,linked.custom)}</b></p>`:'<p class="small-copy rest-independent">这次只为自己休息，不需要先选任务。</p>';
  const activities=[['rest','安静休息'],['walk','走走 / 舒展'],['mindful','一分钟正念']].map(([k,label])=>button(label,'activity:'+k,'chip',`aria-pressed="${kind===k}"`)).join('');
  const mindful=kind==='mindful'?'<div class="mindful-lines"><p class="mindful-line">感觉脚底或身体与椅子的接触，睁着眼也可以。</p><p class="mindful-line">留意一次自然呼吸，或者身边的一个声音。</p><p class="mindful-line">发现走神，就轻轻回到刚才的感觉。不舒服时可以直接结束。</p></div>':'';
  return `<section class="rest-panel"><p class="kicker">休息中</p><h2 id="work-title" tabindex="-1">${content[0]}</h2><p class="rest-copy">${content[1]}</p>${minutes?'<p id="break-count" class="break-count"></p>':''}${returnPlace}${goOn?button(both('开始下一步','Start the next step'),'return-start','primary'):button(linked?'回到刚才这一步':petDemo?'结束休息':'回到任务清单','return','primary')}<div class="rest-activities"><div class="activity-choices" aria-label="休息方式">${activities}</div>${mindful}</div>${minutes?'':'<p class="small-copy rest-foot"><span id="break-time"></span></p>'}</section>`;
 }
 function helpPanel(task){
  const suggestion=M.suggestion(state,task.id,ui.reason);
  const reasons=[['smaller','再小一点'],['unclear','没看懂'],['time','时间不够']].map(([reason,label])=>button(label,'reason:'+reason,'chip',`aria-pressed="${ui.reason===reason}"`)).join('');
  const choices=suggestion&&!task.helpAttempts?`<div class="help-reasons" role="group" aria-label="帮助方法">${reasons}</div>`:'';
  return `<section class="help-panel">${choices}<div class="suggestion" aria-live="polite"><h3 id="work-title" tabindex="-1">${suggestion?named(suggestion.title,suggestion.custom):'带着这个问题，找人聊聊。'}</h3></div>${suggestion?button('开始这个小动作','adopt','primary'):button('先休息一下','rest','primary')}${button('返回原步骤','return','text-button')}${suggestion?button('休息一下','rest','text-button'):''}${button('今天先到这里','stop','text-button stop-link')}</section>`;
 }
 function pausedPanel(task){const saved=!!task.stoppedOn;return `<section class="stopped-panel">${saved?'':'<p class="kicker">当前步骤已保留</p>'}<h2 id="work-title" tabindex="-1">${saved?'已保存，下次继续。':'准备停下？'}</h2><p class="step-detail">${named(M.currentStep(state,task.id).title,M.currentStep(state,task.id).custom)}</p>${saved?'':'<p class="small-copy">还没有标记今天停下，可以继续，也可以先到这里。</p>'}${M.finished(task)?(task.plan?'':'<p class="demo-boundary">三个示例动作已体验完。下一步和任务仍然保留。</p>'):button('接着这一小步','begin','primary')}${!saved?button('今天先到这里','stop','quiet'):''}<div class="saved-note">${noteEditor(task)}</div></section>`;}
 function breakPrompt(task){
  const n=task.plan.rest,step=M.currentStep(state,task.id);
  return `<section class="break-prompt"><p class="kicker">${both('做完一步了','Step done')}</p><h2 id="work-title" tabindex="-1">${both(`要休息 ${n} 分钟吗？`,`Take a ${n}-minute break?`)}</h2><p class="return-context">${both('下一步','Next step')}<b>${named(step.title,step.custom)}</b></p>${button(both(`休息 ${n} 分钟`,`Rest for ${n} min`),'break-start','primary')}${button(both('不休息，看下一步','Skip the break'),'break-skip','quiet')}</section>`;
 }
 function work(){const task=M.displayedTask(state),isRest=resting();
  if(!task&&!isRest)return `<section id="work-area" class="work-area empty-work"><h2 id="work-title" tabindex="-1">给今天一个小起点。</h2><p class="step-detail">加入一个示例任务，或先给自己一点空间。</p>${button('先休息一下','rest','quiet')}</section>`;
  const meta=task?M.info(state,task.id):null,linked=isRest?state.supportTask:task?.id;
  const context=linked?M.info(state,linked).short:'给自己一点空间';
  let content;
  const offerBreak=!isRest&&task?.plan&&ui.breakFor===task.id&&state.view==='step'&&!task.started&&!task.stoppedOn;
  if(isRest)content=restPanel();
  else if(offerBreak)content=breakPrompt(task);
  else if(state.view==='help')content=helpPanel(task);
  else if(task.stoppedOn||state.view==='pause')content=pausedPanel(task);
  else if(ui.focus)content=stepPage(task);
  else {const step=M.currentStep(state,task.id);content=`${task.note?`<p class="resume-note"><b>给自己的便签</b><span data-verbatim>${esc(task.note)}</span></p>`:''}${task.lastDone?`<p class="last-done">刚才已完成：${named(task.lastDone,ownTitle(task,task.lastDone))}</p>`:''}<p class="kicker">${step.continuation?(task.plan?'全部步骤已完成':'三个示例步骤已完成'):stepLabel(task,step)}</p><h2 id="work-title" tabindex="-1">${named(step.title,step.custom)}</h2>${step.continuation&&step.detail?`<p class="step-detail">${esc(step.detail)}</p>`:''}${step.continuation?(task.plan?'':'<div class="demo-boundary">三个示例动作已体验完。<br>这是后续的起点，不代表整个任务已经完成。</div>'):estimate(task)+button(task.started?'回到这一步 →':'开始这一小步 →',task.started?'enter-step':'begin','primary')+(task.timing.runningSince!==null?'<p class="small-copy running-note">计时进行中 · <span id="elapsed-time"></span></p>':'')}<div class="secondary-row">${task.plan&&step.continuation?'':button('卡住了','help')}${button('休息一下','rest')}</div>${task.plan&&step.continuation?'':button('今天先到这里','stop','text-button stop-link')}`;}
  return `<section id="work-area" class="work-area">${ui.focus&&!petDemo?button('← 返回任务清单','leave-step','text-button leave-step'):''}<div id="work-context" class="work-context"><span>${esc(context)}</span>${!ui.focus&&!onCurrent()&&!isRest&&state.tasks.length>1?button('换任务','choose-task','text-button'):''}</div>${ui.resumed?'<p class="resume-feedback" role="status">已回到休息前的位置。</p>':''}${!isRest&&meta&&state.date>meta.due?`<p class="deadline-warning">原截止时间 ${date(meta.due)} ${task.plan?.time||'23:59'} 已过，请查看课程的补交要求。</p>`:''}${content}${onCurrent()&&task&&!isRest&&M.finished(task)&&state.tasks.length>1?button('换任务','choose-task',task.plan?'primary':'quiet'):''}${(petDemo||!ui.focus)&&!isRest&&!offerBreak&&state.view!=='help'&&!(task.stoppedOn||state.view==='pause')?details(task):''}</section>`;
 }
 function render(focusSelector){
  // Former navigation routes are now the same work surface. Preserve the task
  // while making completion/timer intents valid after reload or a date change.
  if(state.selected&&['today','add','plan','overview'].includes(state.view))state=M.companion(state,{type:'RESUME_WORK'});
  persist();
  if(petDemo)ui.focus=!inFlow()&&onCurrent()&&canFocus();
  else if(ui.focus&&!canFocus())ui.focus=false;
  app.classList.toggle('focus-mode',ui.focus);
  app.classList.toggle('current-pane',onCurrent()&&!inFlow());
  app.classList.toggle('flow-mode',inFlow());
  // Pet popup: the list is only for choosing, the current-step pane is for working.
  if(petDemo)app.innerHTML=inFlow()?flow.html():onCurrent()?work():taskList();
  else app.innerHTML=ui.focus?work():taskList()+work()+'<a class="task-shop-link" href="shop.html?from=list">Lv.'+M.growth(state).level+' · 宠物商店 →</a>';
  document.getElementById('demo-date').textContent=state.date;document.getElementById('demo-date').dateTime=state.date;
  document.querySelector('[data-action="tomorrow"]').disabled=state.date>='2099-12-31';
  updateClocks();
  if(document.body.dataset.petDemo)window.dispatchEvent(new Event('one-step-change'));
  if(focusSelector){
   const target=document.querySelector(focusSelector);
   if(!target)return;
   target.focus({preventScroll:true});
   const area=target.closest('#work-area');
   if(focusSelector==='#work-title')area.scrollIntoView({block:'start'});
   else target.scrollIntoView({block:'nearest'});
   if(area&&(focusSelector==='#work-title'||target.closest('.help-reasons'))){
    // Localized text can wrap after render. Keep the instruction and its action in view together.
    requestAnimationFrame(()=>{
     if(!target.isConnected||target!==document.activeElement)return;
     const primary=area.querySelector('.primary'), pane=area.closest('.window-scroll');
     if(!primary)return;
     const top=pane?.getBoundingClientRect().top??document.querySelector('.mast')?.getBoundingClientRect().bottom??0;
     const bottom=pane?.getBoundingClientRect().bottom??innerHeight;
     const excess=primary.getBoundingClientRect().bottom-bottom+6;
     const room=target.getBoundingClientRect().top-top-4;
     if(excess>0&&room>0)(pane||window).scrollBy(0,Math.min(excess,room));
    });
   }
  }
 }
 function dispatch(type,extra={},focus='#work-title'){
  const before=M.growth(state);
  ui.resumed=type==='RESUME_WORK'&&resting()&&Boolean(state.supportTask);
  state=M.companion(state,{type,...extra});render(focus);
  if(type==='FINISH'){
   const after=M.growth(state), gain=after.xp-before.xp;
   const coins=after.earned-before.earned;
   if(gain>0)notify((after.level>before.level?'小伴升级到 Lv.'+after.level+' · ':'')+'+'+gain+' XP'+(coins?' · +'+coins+' 爪币':''));
  }
 }
 function clearWorkOptions(){ui.estimate=false;ui.overview=false;ui.reason='smaller';}
 function scrollToTop(){const pane=app.closest('.window-scroll');if(pane)pane.scrollTop=0;else window.scrollTo(0,0);}
 function updateClocks(){const task=M.displayedTask(state),elapsed=document.getElementById('elapsed-time');if(elapsed&&task){const seconds=Math.floor(M.elapsed(state,task.id)/1000),text=`已用 ${Math.floor(seconds/60)} 分 ${String(seconds%60).padStart(2,'0')} 秒`;if(elapsed.dataset.text!==text){elapsed.dataset.text=text;elapsed.textContent=text;}const sector=document.getElementById('elapsed-sector');sector?.setAttribute('d',sectorPath(seconds/60,26,Number(sector.closest('svg').dataset.circle)));const over=document.getElementById('time-overrun');if(over)over.hidden=seconds<=M.estimate(state,task.id)[1]*60;}
  const countdown=document.getElementById('break-count');
  if(countdown&&state.support?.minutes){const left=Math.ceil(state.support.minutes*60-Math.max(0,Date.now()-state.support.startedAt)/1000),clock=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;const [zh,en]=left>0?[`还剩 ${clock}`,`${clock} left`]:['休息时间到了。','Break time is up.'];if(countdown.dataset.zh!==zh){countdown.dataset.zh=zh;countdown.innerHTML=both(zh,en);}}
  const rest=document.getElementById('break-time');if(rest&&state.support){const mins=Math.floor(Math.max(0,Date.now()-state.support.startedAt)/60000);rest.textContent=mins>0?` 已休息 ${mins} 分钟。`:'';}
 }
 function startStep(){clearWorkOptions();ui.breakFor=null;ui.focus=true;dispatch('START');scrollToTop();}
 function setResetPrompt(open) {
  const prompt=document.getElementById('reset-confirm');
  prompt.hidden=!open;
  document.querySelector('[data-action="ask-reset"]').setAttribute('aria-expanded',String(open));
  if(open) prompt.querySelector('button').focus();
 }
 document.getElementById('demo-tools').addEventListener('toggle',event=>{
  if(!event.currentTarget.open)setResetPrompt(false);
 });
 // Remember whether the assignment overview is open while the page redraws.
 app.addEventListener('toggle',event=>{if(event.target.classList.contains('overview-box'))ui.overview=event.target.open;},true);
 app.addEventListener('click',event=>{
  const box=event.target.closest('.overview-box>summary')?.parentElement;
  if(box)requestAnimationFrame(()=>{if(box.open)box.scrollIntoView({block:'nearest'});});
 });
 app.addEventListener('input',event=>{if(event.target.id==='resume-note')drafts.set(M.displayedTask(state).id,event.target.value);else if(inFlow())flow.input(event.target);});
 app.addEventListener('change',event=>{if(inFlow())flow.input(event.target,true);});
 document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled){lastTaskAction='';return;}
  const action=el.dataset.action;
  // Touch browsers may count Pick followed by Start as a double-tap after the view scrolls.
  const startingSelection=action==='begin'&&lastTaskAction.startsWith('pick:')&&event.pointerType==='touch';
  if(event.detail>1&&!startingSelection&&!action.startsWith('flow:nudge:'))return;
  lastTaskAction=action;
  event.preventDefault();
  if(action.startsWith('flow:')){flow?.click(action.slice(5));return;}
  if(action.startsWith('pick:')){
   const id=action.slice(5);
   clearWorkOptions();
   if(petDemo){
    ui.pane='current';ui.breakFor=null;
    // Reopening the selected assignment keeps its timer, break or help page as it was.
    if(id===state.selected)render('#work-title');else dispatch('PICK',{id});
    scrollToTop();return;
   }
   dispatch('PICK',{id});return;
  }
  if(action.startsWith('capacity:')){ui.plan=false;dispatch('SET_CAPACITY',{capacity:Number(action.slice(9))},'[data-action="plan"]');return;}
  if(action.startsWith('reason:')){ui.reason=action.slice(7);render(`[data-action="${action}"]`);return;}
  if(action.startsWith('activity:')){dispatch('REST',{kind:action.slice(9)});return;}
  if(action.startsWith('range:')){ui.estimate=false;dispatch('ESTIMATE',{range:action.slice(6).split(',').map(Number)},'[data-action="estimate"]');return;}
  switch(action){
   case 'choose-task':{if(onCurrent()){ui.pane='list';render('#today-title');scrollToTop();break;}const heading=document.getElementById('today-title');heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});break;}
   case 'plan':ui.plan=!ui.plan;ui.add=false;render('[data-action="plan"]');break;
   case 'add':ui.add=!ui.add;ui.plan=false;render('[data-action="add"]');break;
   case 'confirm-add':ui.add=false;dispatch('ADD_SAMPLE',{},'[data-action="add"]');notify('论文示例已加入，任务按原截止时间排序。');break;
   case 'begin':startStep();break;
   case 'enter-step':clearWorkOptions();ui.focus=true;render('#work-title');scrollToTop();break;
   case 'leave-step':clearWorkOptions();ui.focus=false;dispatch('TIMER_PAUSE',{},'#today-title');scrollToTop();break;
   case 'finish':{const task=M.displayedTask(state);clearWorkOptions();ui.focus=false;drafts.delete(state.selected);
    ui.breakFor=petDemo&&task?.plan&&!task.aux&&task.plan.rest&&task.index+1<M.total(task)?task.id:null;dispatch('FINISH');break;}
   case 'break-start':{const minutes=M.displayedTask(state).plan.rest;ui.breakFor=null;dispatch('REST',{minutes});break;}
   case 'break-skip':ui.breakFor=null;render('#work-title');break;
   case 'return-start':clearWorkOptions();dispatch('RESUME_WORK',{},null);startStep();break;
   case 'help':clearWorkOptions();ui.breakFor=null;dispatch('ASSIST');break;
   case 'adopt':ui.estimate=false;ui.focus=true;dispatch('ADOPT_START',{reason:ui.reason});scrollToTop();break;
   case 'rest':clearWorkOptions();ui.breakFor=null;dispatch('REST');break;
   case 'return':{const focus=resting()&&!state.supportTask&&!petDemo?'#today-title':'#work-title';clearWorkOptions();dispatch('RESUME_WORK',{},focus);break;}
   case 'stop':clearWorkOptions();dispatch('STOP_HERE');break;
   case 'save-note':{const id=M.displayedTask(state).id,note=document.getElementById('resume-note').value;drafts.delete(id);dispatch('SAVE_NOTE',{note},'#resume-note');notify('便签已保存。');break;}
   case 'estimate':ui.estimate=!ui.estimate;render('[data-action="estimate"]');break;
   case 'timer-start':dispatch('TIMER_START',{},'[data-action="timer-pause"]');break;
   case 'timer-pause':dispatch('TIMER_PAUSE',{},'[data-action="timer-start"]');break;
   case 'tomorrow':ui.focus=false;clearWorkOptions();ui.plan=false;dispatch('ADVANCE',{},'#today-title');notify('已到第二天，进度和原截止时间都保留。');break;
   case 'overdue':ui.focus=false;clearWorkOptions();ui.plan=false;dispatch('OVERDUE',{},'#today-title');break;
   case 'ask-reset':setResetPrompt(true);break;
   case 'cancel-reset':setResetPrompt(false);el.closest('details').querySelector('[data-action="ask-reset"]').focus();break;
   case 'reset':setResetPrompt(false);flow?.reset();ui.breakFor=null;ui.focus=false;clearWorkOptions();ui.plan=false;ui.add=false;drafts.clear();dispatch('RESET',{},'#today-title');notify('已恢复最初的两个示例。');break;
  }
 });
 function showPane(pane,focus){ui.pane=pane;clearWorkOptions();ui.focus=false;render(focus);scrollToTop();}
 if(petDemo&&window.OneStepFlow)flow=window.OneStepFlow({
  esc,notify,render,top:scrollToTop,show:showPane,state:()=>state,
  dispatch:(type,extra,focus)=>dispatch(type,extra,focus),
  added(){ui.breakFor=null;drafts.delete('paper');},
  start(id){
   ui.pane='current';ui.breakFor=null;clearWorkOptions();
   const task=state.tasks.find(t=>t.id===id);
   if(state.selected===id&&task.started&&!task.stoppedOn&&state.view==='step'){render('#work-title');scrollToTop();return;}
   dispatch('OPEN',{id},null);
   if(state.tasks.find(t=>t.id===id).started){render('#work-title');scrollToTop();}else{startStep();scrollToTop();}
  }
 });
 if(document.body.dataset.petDemo)window.OneStepCompanion=Object.freeze({
  snapshot:()=>JSON.parse(JSON.stringify(state)),
  act(type){if(['START','FINISH','ASSIST','REST','RESUME_WORK','STOP_HERE'].includes(type))dispatch(type,{},null);},
  pane:()=>ui.pane,
  inFlow,
  show(pane){flow?.leave();showPane(pane);}
 });
 window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  const saved=persistence.load();
  if (!saved.notice && JSON.stringify(saved.state)!==JSON.stringify(state)) {state=saved.state;render();}
 });
 render();setInterval(updateClocks,500);document.addEventListener('visibilitychange',updateClocks);
})();
