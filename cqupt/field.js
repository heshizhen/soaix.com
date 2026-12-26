/* Simulation lives in metres on the X/Z plane. One camera-independent field on phones and desktops. */
(function(root){
'use strict';
const TAU=Math.PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), half=16;
const WINDOWS=[[-16,10],[19,-5],[-17,-8],[11,10]];
const MENUS=['鸡腿窗口','小面窗口','冰粉窗口','火锅窗口'];
const EVENTS=['','长腿补考','横向发展','全场烫脚','大胃王觉醒'];
const LAP=4*half+2*Math.PI*14;
function lane(distance,r=14){
  let s=(distance%LAP+LAP)%LAP;
  if(s<32)return {x:s-16,z: r,yaw:Math.PI/2};
  s-=32;
  if(s<14*Math.PI){let a=s/14;return {x:16+Math.sin(a)*r,z:Math.cos(a)*r,yaw:a+Math.PI/2}}
  s-=14*Math.PI;
  if(s<32)return {x:16-s,z:-r,yaw:-Math.PI/2};
  let a=(s-32)/14;
  return {x:-16-Math.sin(a)*r,z:-Math.cos(a)*r,yaw:a-Math.PI/2};
}
function keepInside(p,rad){
  let base=clamp(p.x,-half,half),dx=p.x-base,d=Math.hypot(dx,p.z);
  if(d>rad){p.x=base+dx*rad/d;p.z*=rad/d}
}
class Race{
  constructor(seed=42){
    this.rng=seed|0;this.time=0;this.score=0;this.count=0;this.peak=0;this.follow=0;this.streak=0;this.longest=0;
    this.last=-10;this.cool=0;this.pulse=0;this.combo=0;this.stage=0;this.window=0;this.wave=0;
    this.leg={x:0,z:0};this.aim={x:0,z:0};this.deliveries=[0,0,0,0];
    this.list=Array.from({length:96},(_,i)=>{
      let r=10.9+(i%6)*1.39,s=(Math.floor(i/6)+this.random()*.82)*LAP/16;
      let p=lane(s,r),k=this.random();
      let a={i,s,r,phase:this.random()*TAU,v:5.3+3*k,scale:.79+.35*this.random(),kind:(i+Math.floor(i/6))%8,
        vx:0,vz:0,bound:0,air:0,far:0,wait:0,spin:0,turn:0,lock:0,...p};
      if(i>=76){a.x=-19+38*this.random();a.z=-8+16*this.random();a.cross=true;a.sign=i%2?1:-1;a.line=a.z}
      return a;
    })
  }
  random(){this.rng=(Math.imul(1664525,this.rng)+1013904223)>>>0;return this.rng/4294967296}
  get goal(){let [x,z]=WINDOWS[this.stage];return {x,z}}
  get left(){return Math.max(0,48-this.time)}
  get event(){return (this.time%12>=5 && this.time%12<10.8)?this.stage+1:0}
  aimAt(x,z){this.aim={x,z};keepInside(this.aim,17.7)}
  join(a){
    if(a.bound||a.wait>0)return;
    a.bound=1;a.air=.46;a.far=0;a.lock=.55;
  }
  call(){
    if(this.cool>0||!this.left)return false;
    this.cool=6;this.pulse=.64;this.origin={...this.leg};
    for(let a of this.list){
      if(Math.hypot(a.x-this.leg.x,a.z-this.leg.z)<16){
        this.join(a);a.air=.65;a.spin=1;a.lock=1.7;
      }
    }
    return true
  }
  free(a){
    a.bound=0;a.far=0;
    // Rejoin the nearest section instead of teleporting to the old route.
    if(a.cross){a.sign=a.x>0?-1:1;return}
    let q=Infinity;
    for(let j=0;j<40;j++){
      let p=lane(j*LAP/40,a.r),d=(p.x-a.x)**2+(p.z-a.z)**2;
      if(d<q){q=d;a.s=j*LAP/40}
    }
  }
  step(dt,notify=()=>{}){
    if(!this.left)return;
    this.time=Math.min(48,this.time+dt);
    if(48-this.time<1e-8)this.time=48;
    let stage=Math.min(3,Math.floor(this.time/12));
    if(stage!==this.stage){this.stage=stage;notify('switch',stage)}
    let event=this.event;
    if(event!==this.wave){this.wave=event;if(event)notify('wave',event)}
    this.cool=Math.max(0,this.cool-dt);this.pulse=Math.max(0,this.pulse-dt);
    let l=this.leg,dx=this.aim.x-l.x,dz=this.aim.z-l.z,k=Math.min(1,dt*17,dt*23/(Math.hypot(dx,dz)||1));
    l.x+=k*dx;l.z+=k*dz;
    let goal=this.goal,n=0;
    this.recruiting=Math.hypot(l.x-goal.x,l.z-goal.z)>7.6;
    if(this.time-this.last>1.65)this.streak=0;
    for(let a of this.list){
      a.wait=Math.max(0,a.wait-dt);a.air=Math.max(0,a.air-dt);a.lock=Math.max(0,a.lock-dt);
      if(!a.air)a.spin=0;
      let d=Math.hypot(l.x-a.x,l.z-a.z);
      if(d<6.6 && this.recruiting)this.join(a);
      let tx,tz,speed=a.v;
      if(a.bound){
        a.far=d>20?a.far+dt:0;
        if(a.far>1.75){this.free(a);continue}
        n++;
        let ang=a.i*2.4+this.time*.67;
        let radius=Math.min(3.7,.54+.6*(a.i%6));
        tx=l.x+Math.cos(ang)*radius;tz=l.z+Math.sin(ang)*radius;
        speed=(d>7?13.6:10.5)+a.v*.35+(a.lock>0?3:0);
      }else if(a.cross){
        if(a.x*a.sign>20)a.sign*=-1;
        tx=a.sign*22;tz=a.line+Math.sin(this.time*2+a.i)*2.2;
      }else{
        let ahead=lane(a.s,a.r);
        if(Math.hypot(ahead.x-a.x,ahead.z-a.z)<4)a.s+=speed*dt;
        let q=lane(a.s,a.r);tx=q.x;tz=q.z;
      }
      if(event===1)speed*=1.25;
      let x=tx-a.x,z=tz-a.z,m=Math.min(6,speed/Math.max(.01,Math.hypot(x,z)));
      let damp=Math.min(1,dt*(a.bound?5.4:7.1));
      a.vx+=(x*m-a.vx)*damp;a.vz+=(z*m-a.vz)*damp;
      a.x+=a.vx*dt;a.z+=a.vz*dt;keepInside(a,18.3);
      let v=Math.hypot(a.vx,a.vz);
      if(v>.3){let dif=Math.atan2(a.vx,a.vz)-a.yaw;a.yaw+=Math.atan2(Math.sin(dif),Math.cos(dif))*Math.min(1,dt*10)}
      a.phase+=dt*(6+v*1.36)*(event===3?1.58:1);
      if(a.bound&&Math.hypot(a.x-goal.x,a.z-goal.z)<4.5){
        this.count++;n--;this.streak++;this.longest=Math.max(this.longest,this.streak);this.last=this.time;
        let points=10+Math.min(10,this.streak-1);
        this.score+=points;this.deliveries[stage]++;notify('eat',points);
        a.wait=1.9;a.spin=1;a.air=.65;
        a.x=-goal.x+(this.random()-.5)*11;a.z=-goal.z+(this.random()-.5)*8;
        keepInside(a,17.9);this.free(a);a.vx=a.vz=0;
      }
    }
    // Gentle separation keeps a herd legible while allowing a big pile-up by the window.
    for(let i=0;i<this.list.length;i++){
      let a=this.list[i];
      for(let j=0;j<i;j++){
        let b=this.list[j],x=a.x-b.x,z=a.z-b.z;
        if(Math.abs(x)>2.6||Math.abs(z)>2.6)continue;
        let len=x*x+z*z,limit=(a.bound||b.bound?1.08:1.63)*(event===2?1.33:1);
        if(len>=limit*limit||!len)continue;
        let m=(limit/Math.sqrt(len)-1)*Math.min(.49,dt*6.5);
        a.x+=x*m;a.z+=z*m;b.x-=x*m;b.z-=z*m;
      }
    }
    this.follow=n;this.peak=Math.max(this.peak,n)
  }
}
root.Canteen={Race,lane,WINDOWS,MENUS,EVENTS,LAP}
})(typeof window==='undefined'?module.exports:window);
