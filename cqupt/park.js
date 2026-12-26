(function(){
'use strict';
const $=id=>document.getElementById(id);
function failure(message){
  $('load').hidden=false;$('load').innerHTML='<div class="card"><h2>跑道暂时没打开</h2><p></p><button class="cream" onclick="location.reload()">重新加载</button></div>';
  $('load').querySelector('p').textContent=message
}
try{
const T=THREE, {Race,lane,MENUS,EVENTS,LAP}=Canteen, PI=Math.PI,clamp=T.MathUtils.clamp;
let renderer=new T.WebGLRenderer({canvas:$('arena'),antialias:true,alpha:false,powerPreference:'high-performance'});
let perspective=new T.PerspectiveCamera(49,1,.12,260),aerial=new T.OrthographicCamera(-1,1,1,-1,.2,240);
let scene=new T.Scene(),crowd=new Art.Crowd(scene),chicken=Stadium.chicken(),food=new T.Group();
let w,h,portrait,aspect,cam=perspective,mode='home',race=new Race(),clock=0,cut=0,shotTime=0,notice=0,plus=0,cheer=0,seed=0;
const keys=new Set(),projected=new T.Vector3(),ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0),coord=new T.Vector3();
let stunt=0,trick=-1;
let muted=true,ctx,peak=0,now=performance.now(),fixedCarry=0;
try {peak=Number(localStorage.getItem('cqupt-feast-1'))||0}catch{}
function showBest(){$('best').textContent=peak?'本机最高 '+peak+' 分':''}
showBest();
function soundIcon(){
  $('sound').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><path d="M3 9h4l5-5v16l-5-5H3Z"/>'+(muted?'<path d="m16 10 5 5m0-5-5 5"/>':'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>')+'</svg>';
  $('sound').setAttribute('aria-label',muted?'开启音效':'静音')
}
function effect(type){
  if(muted||!ctx)return;
  let osc=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime;
  let whistle=type==='whistle',dur=whistle?.28:.118;
  osc.type=whistle?'sine':'triangle';
  osc.frequency.setValueAtTime(whistle?1110:200+Math.random()*130,start);
  osc.frequency.exponentialRampToValueAtTime(whistle?1790:536,start+dur*.47);
  osc.frequency.exponentialRampToValueAtTime(whistle?1520:81,start+dur);
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(whistle?.047:.093,start+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,start+dur);
  osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(start+dur+.01)
}
$('sound').onclick=()=>{
  try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume();muted=!muted;effect('pop')}catch{muted=true}
  soundIcon()
};soundIcon();
Stadium.stadium(scene);
scene.add(chicken,food);
function circle(parent,r,edge,color,opacity=1){
  const o=new T.Mesh(new T.RingGeometry(r-edge,r,48),new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}));
  o.rotation.x=-PI/2;parent.add(o);return o
}
const lureRange=circle(scene,6.6,.14,0xfff18a,.84);
const pulse=circle(scene,1,.06,0xfff9c9);
const base=circle(food,4.5,4.5,0x04a694,.88);
const rim=circle(food,4.55,.32,0xffffff);rim.position.y=.012;
const ripple=circle(food,3.7,.14,0x9affce);ripple.position.y=.024;
let items=[];
for(let i=0;i<6;i++)for(let j=0;j<2;j++)
  Art.add(items,Art.cube,(i+j)%2?0x113347:0xffffff,i-2.5,.03,j*.66-.32,1,.06,.66);
for(let side of [-1,1]){
  Art.add(items,Art.cube,0xfff2ce,side*3,1.2,0,.15,2.28,.142);
  Art.add(items,Art.cube,0xff563e,side*3+.58,1.97,0,1.168,.71,.11);
}
food.add(new T.Mesh(Art.merge(items),new T.MeshBasicMaterial({vertexColors:true})));
let sparks=new T.InstancedMesh(new T.BoxGeometry(.22,.167,.146),new T.MeshBasicMaterial(),80);
let confetti=Array.from({length:80},(_,i)=>({life:0,i})),sparkIndex=0;
scene.add(sparks);sparks.frustumCulled=false;
for(let i=0;i<80;i++)sparks.setColorAt(i,new T.Color([0xff5971,0xffed4a,0xfffffc,0x23e3f4][i%4]));
function burst(x,z,n){
  for(let i=0;i<n;i++){
    let p=confetti[sparkIndex++%80],a=Math.random()*PI*2;
    Object.assign(p,{x,z,y:1,vx:Math.cos(a)*(1+Math.random()*7),vz:Math.sin(a)*(1+Math.random()*7),vy:4+Math.random()*9,life:.88})
  }
}
const sm=new T.Object3D();
function particles(dt){
  sparks.count=0;
  for(let p of confetti)if(p.life>0){
    p.life-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=26*dt;p.y+=p.vy*dt;
    sm.position.set(p.x,p.y,p.z);sm.rotation.set(p.life*9,p.i,p.life*7);sm.updateMatrix();
    sparks.setMatrixAt(sparks.count++,sm.matrix)
  }
  sparks.instanceMatrix.needsUpdate=true;
}
function layout(){
  w=innerWidth;h=innerHeight;aspect=w/h;portrait=aspect<=1;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(1830000/(w*h))));
  renderer.setSize(w,h,false);perspective.aspect=aspect;perspective.updateProjectionMatrix();
  const angle=portrait?1.06:.98,az=portrait?PI/2:0;
  const range=portrait?Math.max(21.2,35.5*Math.sin(angle)*aspect/.732):Math.max(36.4,19.6*Math.sin(angle)*aspect/.739);
  aerial.left=-range;aerial.right=range;aerial.top=range/aspect;aerial.bottom=-range/aspect;
  aerial.position.set(Math.sin(az)*85*Math.cos(angle),85*Math.sin(angle),Math.cos(az)*85*Math.cos(angle));
  aerial.lookAt(0,0,0);aerial.updateProjectionMatrix();aerial.updateMatrixWorld();
  food.rotation.y=az
}
layout();window.addEventListener('resize',layout);
function place(el,x,y,z,offset){
  let v=projected.set(x,y,z).project(aerial);
  el.style.left=clamp((v.x+1)*w/2,el=== $('goal')?65:27,w-(el===$('goal')?65:27))+'px';
  el.style.top=clamp((1-v.y)*h/2+offset,64,h-22)+'px'
}
function aim(e){
  if(mode!=='play')return;
  const rise=e.pointerType==='touch'?Math.min(39,h*.043):0;
  ray.setFromCamera({x:e.clientX/w*2-1,y:1-(e.clientY-rise)/h*2},aerial);
  if(ray.ray.intersectPlane(ground,coord))race.aimAt(coord.x,coord.z)
}
const surface=$('arena');
surface.addEventListener('pointerdown',e=>{if(mode==='play'){surface.setPointerCapture(e.pointerId);aim(e)}});
surface.addEventListener('pointermove',e=>{if(e.isPrimary)aim(e)});
function say(txt,duration=2.1){$('broadcast').textContent=txt;notice=duration}
function whistle(){
  if(mode==='play'&&race.call()){effect('whistle');say('饭点到了！附近奶娃集体空翻',1.55)}
}
function setMode(next){
  mode=next;if(next!=='watch')stunt=0;keys.clear();$('app').dataset.mode=next;
  $('home').hidden=next!=='home';$('watching').hidden=next!=='watch';
  $('playing').hidden=next!=='play'&&next!=='pause';
  $('mask').hidden=['play','watch','home'].includes(next);
  $('how').hidden=next!=='help';$('result').hidden=next!=='end';$('paused').hidden=next!=='pause';
  $('back').href=next==='watch'?'#':'../#games';
  $('back').textContent=next==='watch'?'‹ 返回':'‹ SOAIX';
  cam=(next==='play'||next==='pause')?aerial:perspective;
  const playing=cam===aerial;
  $('sound').hidden=next==='help';
  for(let m of [food,lureRange,chicken,sparks])m.visible=playing;
  pulse.visible=false;
  scene.fog.density=playing?.0014:.0108;
  now=performance.now()
}
function start(){
  race=new Race(351+seed++);plus=0;cheer=0;fixedCarry=0;
  for(let p of confetti)p.life=0;
  setMode('play');say('带上黄圈奶娃，冲进绿色窗口！',3.2);
  effect('whistle');updateHUD(0)
}
function home(){setMode('home');showBest()}
function pause(){if(mode==='play')setMode('pause')}
function resume(){if(mode==='pause')setMode('play')}
function click(id,fn){$(id).onclick=fn}
click('help',()=>setMode('help'));click('close',home);
for(let id of ['start','ready','join','retry','reset'])click(id,start);
click('watch',()=>{stunt=0;cut=0;shotTime=0;setMode('watch');describeShot()});
click('stunt',()=>{
  trick=(trick+1)%4;stunt=2.86;shotTime=0;effect('whistle');
  $('caption').textContent=['体育老师：我只说了翻一页！','离谱！食堂阿姨手抖反了！','报告老师，腿是借的。','跑道突然变成了火锅底料！'][trick]
});
click('angle',()=>{stunt=0;cut=(cut+1)%4;shotTime=0;describeShot()});
click('call',whistle);click('pause',pause);click('resume',resume);
click('exit',home);click('quit',home);
click('back',e=>{if(mode==='watch'){e.preventDefault();home()}});
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){
    if(mode==='pause')resume();else if(mode==='play')pause();else if(mode!=='home')home()
  }
  if(mode!=='play')return;
  if(/^Arrow|^Key[WASD]$|^Space$/.test(e.code)){e.preventDefault();keys.add(e.code)}
  if(e.code==='Space'&&!e.repeat)whistle()
});
window.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();now=performance.now()});
window.addEventListener('blur',pause);
function steering(dt){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  let x=down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),z=down('ArrowDown','KeyS')-down('ArrowUp','KeyW');
  let step=dt*18/Math.max(1,Math.hypot(x,z));
  if(x||z)race.aimAt(race.aim.x+(portrait?z:x)*step,race.aim.z+(portrait?-x:z)*step)
}
function notify(type,n){
  let g=race.goal;
  if(type==='eat'){
    plus=n;cheer=.53;burst(g.x,g.z,9);
    if(race.streak%4===1)effect('pop')
  }else if(type==='switch'){
    say('换窗口啦！这次吃'+['鸡腿','小面','冰粉','火锅'][n],2.1);effect('whistle')
  }else{
    say(['','长腿补考！一步跨过半个寝室','横向发展！所有人加宽','草地烫脚！全体蹦迪','大胃王觉醒！煎蛋选手膨胀了'][n],2.75)
  }
}
function updateHUD(dt){
  const l=race.leg,g=race.goal;
  food.position.set(g.x,.102,g.z);ripple.scale.setScalar(.81+.171*Math.sin(clock*6));
  chicken.position.set(l.x,2.14+.22*Math.sin(6*clock),l.z);chicken.rotation.set(.22,portrait?PI/2:0,-.74+Math.cos(4*clock)*.23,'YXZ');
  lureRange.visible=race.recruiting!==false;chicken.scale.setScalar(1.23);lureRange.position.set(l.x,.099,l.z);
  pulse.visible=race.pulse>0;
  if(pulse.visible){pulse.position.set(race.origin.x,.095,race.origin.z);pulse.scale.setScalar(16*(1-race.pulse/.65))}
  place($('goal'),g.x,1.7,g.z,-14);
  place($('lure'),l.x,3.7,l.z,-6);
  $('lure').hidden=Math.hypot(l.x-g.x,l.z-g.z)<7;
  $('served').textContent=race.count;$('herd').textContent=race.follow;
  $('timer').textContent=Math.ceil(race.left);$('timer').style.color=race.left<=5?'#c73729':'';
  $('meal').textContent=MENUS[race.stage];$('next').textContent=Math.ceil(12-race.time%12)+'s';
  $('meterFill').style.width=(1-race.time%12/12)*100+'%';
  $('combo').textContent=race.streak>=3?race.streak+' 连饭！  '+race.score+' 分':race.score+' 分 · '+(race.follow?'冲向窗口':'去跑道招人');
  $('hint').textContent=!lureRange.visible?'窗口旁不招人，出去接下一队！':race.follow?'跟紧鸡腿，跑太快会掉队':'移动鸡腿，靠近奶娃带队';
  $('call').disabled=race.cool>0;$('call').textContent=race.cool>0?'冷却 '+Math.ceil(race.cool)+'s':'吹哨集合';
  if((notice-=dt)<=0)$('broadcast').textContent='';
  cheer-=dt;$('pop').hidden=cheer<=0;
  if(cheer>0){place($('pop'),g.x,4,g.z,-48+cheer*39);$('pop').textContent='+'+plus}
  particles(dt)
}
function finish(){
  if(race.score>peak){peak=race.score;try{localStorage.setItem('cqupt-feast-1',peak+'')}catch{}}
  $('rank').textContent=race.count>=130?'南山食堂总指挥':race.count>=75?'太极场干饭之王':race.count>=32?'干饭队长':race.count?'鸡腿见习生':'今天食堂放假';
  $('total').textContent=race.count;
  $('record').textContent=race.score+' 分  ·  最多带队 '+race.peak+' 只  ·  '+race.longest+' 连饭';
  $('remark').textContent=race.count?'广播通知：请把鸡腿交回体育部，明天还有两个学院要测。':'广播通知：奶娃跑瘦了，鸡腿还在你手里。';
  setMode('end')
}
function describeShot(){
  $('shot').textContent=['迎面冲刺','弯道超车','食堂航拍','颠勺现场'][cut];
  $('caption').textContent=['“谁说最后一名要洗锅的？”','腿长不一定快，倒腾得快才快。','体育老师点了三遍，人数还在变。','“注意看，这个煎蛋正在超车！”'][cut]
}
function distanceCamera(x,y,z,tx,ty,tz,fov){
  perspective.position.set(x,y,z);perspective.lookAt(tx,ty,tz);
  if(perspective.fov!==fov){perspective.fov=fov;perspective.updateProjectionMatrix()}
}
function odd(i){
  if(stunt<=0)return {};
  let u=2.86-stunt;
  if(trick===0){
    let k=(u-i%6*.053);
    let air=k<0?0:Math.max(0,.65-k%.91);
    return {air,flip:1}
  }
  return {wave:[0,2,1,3][trick]}
}
function parade(t,watch){
  const special=watch&&cut===3,close=watch&&cut===0;
  let centre=watch?0:portrait?0:2.72;
  let z=(portrait?10.5:9)+(watch&&stunt>0?3.7*Math.sin(Math.min(1,stunt/.5)*PI/2)*Math.min(1,(2.86-stunt)*4):0);
  distanceCamera(.35*Math.sin(t*.45),portrait?2.22:1.83,z,0,portrait?2.36:1.97,0,portrait?54:44);
  let row=[[special?2:0,centre,0,3.78],[1,centre-3.02,-1.4,3.71],[special?0:2,centre+3.19,-1.63,3.74],[3,centre-5.5,-.68,3.05],[6,centre+5.8,-2.87,3.37],[4,centre-1.76,-4.52,3.23],[5,centre+1.36,-4.79,3.6],[7,centre+6.17,-6.9,3.7]];
  for(let i=0;i<row.length;i++){
    let [kind,x,p,s]=row[i],ph=t*(i===0?9.2:10.25)+i*1.6;
    crowd.put(kind,x+.29*Math.sin(t*1.9+i),p+.38*Math.sin(t*2.2+i),-.11*x+.13*Math.sin(t*2+i),ph,s,watch&&stunt>0?odd(i):{wave:special?2:close&&t%7<2?1:0})
  }
  for(let i=8;i<96;i++){
    let row=Math.floor((i-8)/11),col=(i-8)%11;
    let x=(col-5)*2.56+Math.sin(t*1.4+i)*.77;
    let z=-5.7-((row*2.83+80-t*4.23+Math.cos(i)*.6)%22.64+22.64)%22.64;
    if(z< -19)z+=8;
    crowd.put((i+row)%8,x,z,.28*Math.cos(t+i),t*11+i,2.31+.39*Math.cos(i),{...odd(i),low:true})
  }
}
function watchField(t){
  const pos=t*7.7;
  if(cut===0||cut===3){parade(t,true);return}
  for(let i=0;i<96;i++){
    let th=pos+Math.floor(i/6)*LAP/16+Math.sin(i*19.8)*3.2;
    let p=lane(th,10.9+i%6*1.382);
    crowd.put((i+Math.floor(i/6))%8,p.x,p.z,p.yaw,t*12+i*14.33,2.42+.33*Math.sin(i),{wave:cut===1?3:2,...odd(i),low:cut===2||i>=12})
  }
  if(cut===1){
    let from=lane(pos+7.4,16.9),to=lane(pos,13.8);
    distanceCamera(from.x,1.86,from.z,to.x,1.431,to.z,portrait?69:58)
  }else{
    const az=t*.19;
    distanceCamera(36*Math.sin(az),portrait?70:43,36*Math.cos(az),0,0,0,portrait?66:51)
  }
}
let slow=0;
function frame(ts){
  if(document.hidden){now=ts;requestAnimationFrame(frame);return}
  let dt=Math.min(.12,Math.max(0,(ts-now)*.001));now=ts;
  if(mode==='pause'){requestAnimationFrame(frame);return}
  clock+=dt;crowd.begin();
  if(mode==='play'){
    steering(dt);fixedCarry+=dt;
    while(fixedCarry>=1/60){race.step(1/60,notify);fixedCarry-=1/60}
    for(let a of race.list)crowd.put(a.kind,a.x,a.z,a.yaw,a.phase,a.scale*2.28,{air:a.air,flip:a.spin,bound:a.bound,wave:race.event,low:true});
    updateHUD(dt);if(!race.left)finish()
  }else if(mode==='watch'){
    shotTime+=dt;
    if(stunt>0){stunt-=dt;if(stunt<=0)describeShot()}
    if(shotTime>7.7){shotTime=0;cut=(cut+1)%4;describeShot()}
    watchField(clock)
  }else parade(clock,false);
  crowd.end();renderer.render(scene,cam);
  if(dt>.05&&++slow>=16&&renderer.getPixelRatio()>.95){
    renderer.setPixelRatio(Math.max(.91,.78*renderer.getPixelRatio()));slow=0
  }
  requestAnimationFrame(frame)
}
function poster(){
  renderer.render(scene,perspective);
  const c=document.createElement('canvas');c.width=900;c.height=1080;
  let pen=c.getContext('2d'),im=surface;
  pen.fillStyle='#fff1c9';pen.fillRect(0,0,900,1080);
  let ratio=Math.min(im.width/900,im.height/521);
  pen.drawImage(im,(im.width-900*ratio)*(portrait?.5:.83),(im.height-521*ratio)*.49,900*ratio,521*ratio,0,0,900,521);
  pen.textAlign='center';
  function text(s,y,size,c='#261e37'){pen.fillStyle=c;pen.font='900 '+size+'px sans-serif';pen.fillText(s,450,y,810)}
  text('重邮，开饭了！',614,65);text($('rank').textContent,692,40);
  text(race.count+' 人次开饭',817,94,'#e34221');
  text($('record').textContent,911,39);
  text('SOAIX.COM / CQUPT     ·     非官方校园小游戏',1020,25);
  c.toBlob(blob=>{
    let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='重邮开饭了-'+race.score+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
}
click('save',poster);
surface.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();failure('图形上下文中断，请重新加载。')});
setMode('home');frame(now);$('load').hidden=true;
}catch(e){console.error(e);failure('请使用支持 WebGL 的浏览器打开，检查所有游戏文件是否完整。')}
})();
