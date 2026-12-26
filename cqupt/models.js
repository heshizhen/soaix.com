// One shared running mesh per outfit, with per-instance poses. No external GLTF requests.
(function(){
'use strict';
const T=THREE,PI=Math.PI, V=T.Vector3,rot=T.Euler, M=T.Matrix4,C=T.Color;
const ball=new T.SphereGeometry(1,12,8), cube=new T.BoxGeometry(1,1,1);
function add(parts,geometry,c,x=0,y=0,z=0,w=1,h=1,d=1,rx=0,ry=0,rz=0){
  const m=new M().makeRotationFromEuler(new rot(rx,ry,rz)).scale(new V(w,h,d)).setPosition(x,y,z);
  parts.push({geometry,c,m})
}
function merge(parts){
  let pos=[],idx=[],col=[],nrm=[];
  let v=new V();
  for(const {geometry:g,c,m} of parts){
    const p=g.attributes.position,n=g.attributes.normal,base=pos.length/3,nm=new T.Matrix3().getNormalMatrix(m);
    const color=typeof c==='function'?null:new C(c);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
      let rgb=color||c(v);
      col.push(rgb.r,rgb.g,rgb.b);
      v.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      nrm.push(v.x,v.y,v.z)
    }
    if(g.index)for(const i of g.index.array)idx.push(i+base);
    else for(let i=0;i<p.count;i++)idx.push(i+base);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);
  return g
}
function unpack(s){return new Int16Array(Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)).buffer)}
let body=new T.BufferGeometry();
body.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(unpack(NAIWA[0]),x=>x/10000),3));
body.setIndex(new T.Uint16BufferAttribute(unpack(NAIWA[1]),1));body.computeVertexNormals();
const ink=0x241c31,red=0xf33c35,milk=0xfffaf2,base=new C(0xffbf19),belly=new C(0xffe392),foot=new C(0x945423);
function paint(p){
  let t=(p.x/.237)**2+((p.y-.473)/.226)**2;
  if(p.y<.119)return base.clone().lerp(foot,T.MathUtils.smoothstep(.119-p.y,0,.07));
  return base.clone().lerp(belly,p.z>.108?1-T.MathUtils.smoothstep(t,.82,1.12):0)
}
let lowBody=new T.BufferGeometry();
lowBody.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(unpack(NAIWA_LOW[0]),x=>x/10000),3));
lowBody.setIndex(new T.Uint16BufferAttribute(unpack(NAIWA_LOW[1]),1));lowBody.computeVertexNormals();
const mini=new T.IcosahedronGeometry(1,0);
function costume(kind,low){
  let a=[];
  const o=(...args)=>add(a,low?mini:ball,...args),box=(...args)=>add(a,cube,...args);
  const cyl=(x,y,z,r,s,h,color)=>add(a,new T.CylinderGeometry(r,s,h,low?7:18),color,x,y,z);
  add(a,low?lowBody:body,paint);
  for(let side of [-1,1]){
    let x=side*.071;
    if(low){o(ink,x,.865,.113,.06,.061,.056);continue}
    o(0x9bc43e,x,.863,.096,.054,.062,.044);
    o(milk,x,.866,.115,.048,.054,.042);
    o(0x253422,x+side*.008,.86,.148,.031,.034,.019);
    o(0xffffff,x+side*.008-.011,.874,.165,.009,.009,.005);
    o(0xff8c4f,side*.10,.795,.08,.032,.013,.017)
  }
  if(!low)o(0xec8d30,0,.799,.108,.079,.021,.039);
  o(0x582c23,0,.795,.143,.064,.005,.004);
  if(kind===0 || kind===1){
    const color=kind===0?red:0x04adb3;
    cyl(0,.926,0,.107,.132,.046,color);
    o(milk,0,.926,.121,.023,.023,.006);
    for(let side of [-1,1])box(color,side*.051,.926,-.151,.068,.018,.19,side*.29,.34*side,.16);
    if(kind===1)for(let side of [-1,1])o(color,side*.147,.046,.054,.109,.056,.12)
  }
  if(kind===2){
    o(milk,0,.987,0,.21,.038,.177);
    o(0xff8416,0,1.021,0,.084,.051,.081);
    for(let side of [-1,1])o(milk,.116*side,.985,-.042,.107,.032,.133)
  }
  if(kind===3){
    for(let side of [-1,1]){
      box(ink,side*.083,.862,.168,.155,.096,.042,0,side*.08,side*.065);
      box(0x75c5cf,side*.083-.022,.868,.193,.018,.056,.007,0,0,-.54);
      box(ink,side*.147,.871,.06,.019,.018,.21);
      o(ink,side*.046,.8,.15,.069,.021,.022,0,0,side*.18)
    }
    box(ink,0,.89,.177,.08,.02,.025);
  }
  if(kind===4){
    for(let side of [-1,1])o(0xf53c86,side*.09,.997,.02,.109,.078,.047,0,0,side*.38);
    o(0xffb4d4,0,.989,.04,.057,.049,.062);
    cyl(0,.349,-.01,.274,.41,.097,0xfb78a9);
    cyl(0,.303,-.01,.415,.431,.027,0xffcee3);
  }
  if(kind===5){
    cyl(0,1.043,0,.015,.021,.195,0x288246);
    for(let side of [-1,1])o(0x75d342,side*.094,1.141,0,.132,.049,.068,0,0,side*.43);
    o(milk,0,.934,.081,.044,.044,.041);o(ink,.01,.934,.115,.024,.024,.023)
  }
  if(kind===6){
    box(0xff5a14,0,.972,0,.338,.037,.33);
    cyl(0,1.122,0,.024,.136,.287,0xff5613);cyl(0,1.116,0,.067,.094,.065,milk);
  }
  if(kind===7){
    for(let side of [-1,1]){
      o(0xf42c36,side*.269,.456,.219,.119,.127,.134);
      o(0xc62026,side*.193,.425,.276,.064,.065,.073)
    }
    o(0x4e2558,0,.94,-.065,.165,.104,.132);
    o(0x4e2558,0,1.074,-.065,.073,.081,.077)
  }
  return merge(a)
}
const geometry=Array.from({length:16},(_,i)=>costume(i%8,i>=8));
class Crowd{
 constructor(scene){
  this.dummy=new T.Object3D();this.f=new T.Object3D();
  this.mat=new T.MeshLambertMaterial({vertexColors:true});
  this.mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 gait;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float side=position.x>0.0?1.0:-1.0;
     float leg=1.0-smoothstep(.05,.296,position.y);
     float knee=1.0-smoothstep(.08,.278,position.y);
     float stepPhase=sin(gait.x)*side;
     float pull=max(0.0,-cos(gait.x)*side);
     transformed.z+=leg*stepPhase*.196;
     transformed.y+=leg*(.058*abs(stepPhase)+.072*pull)*gait.y + gait.y*(1.0-knee);
     transformed.y+=knee*(.099*pull+.046*abs(stepPhase));
     transformed.z+=sin(gait.x*2.0+.5)*.038*smoothstep(.24,.42,position.y)*(1.0-smoothstep(.53,.73,position.y));
     transformed.x*=1.0+.037*sin(2.0*gait.x)*smoothstep(.1,.35,position.y);
     transformed.x+=.045*sin(gait.x+.8)*smoothstep(.45,.92,position.y);
     transformed.z-=stepPhase*.06*smoothstep(.19,.28,abs(position.x))*smoothstep(.23,.42,position.y);
     transformed.x*=gait.z;
     transformed.y*=gait.w;
    `)
  };
  this.batches=geometry.map((g)=>{
    let attr=new T.InstancedBufferAttribute(new Float32Array(4*32),4);
    g.setAttribute('gait',attr);
    let m=new T.InstancedMesh(g,this.mat,32);
    m.frustumCulled=false;m.count=0;scene.add(m);
    return m
  });
  this.shadow=new T.InstancedMesh(new T.CircleGeometry(1,14).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x442326,transparent:true,opacity:.24,depthWrite:false}),128);
  this.shadow.frustumCulled=false;scene.add(this.shadow);
  this.mark=new T.InstancedMesh(new T.RingGeometry(.78,.98,20).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xfff58a}),128);
  this.mark.frustumCulled=false;scene.add(this.mark)
 }
 begin(){for(const m of this.batches)m.count=0;this.shadow.count=this.mark.count=0}
 put(kind,x,z,yaw,t,size,opts={}){
  const m=this.batches[kind+(opts.low?8:0)],j=m.count++,d=this.dummy;
  const scale=size*(kind===5?.82:1)*(opts.wave===4&&kind===2?1.69:1);
  let jump=opts.air||0,ext=kind===1?.39:0,wide=kind===2?1.49:kind===7?1.16:1;
  if(opts.wave===1)ext+=.31;if(opts.wave===2)wide*=1.47;
  let high=kind===2?.75:kind===1?.84:1;
  let b=Math.abs(Math.sin(t)),rise=(opts.wave===3?.45:kind===4?.204:.077)*b;
  let tilt=.09*Math.sin(t),spin=opts.flip&&jump>0?PI*2*(1-Math.min(1,jump/.65)):0;
  d.rotation.order='YXZ';d.rotation.set(.105+.085*Math.cos(t*2),yaw,tilt+spin);
  d.position.set(x,scale*(rise+.018+Math.abs(tilt)*.11),z);
  d.scale.setScalar(scale);
  if(jump>0)d.position.y+=scale*(opts.flip?1.39:.56)*Math.sin(Math.min(1,jump/(opts.flip?.65:.46))*PI);
  if(spin){d.position.x+=.53*scale*Math.sin(spin)*Math.cos(yaw);d.position.z-=.53*scale*Math.sin(spin)*Math.sin(yaw);d.position.y+=scale*.53*(1-Math.cos(spin))}
  d.updateMatrix();m.setMatrixAt(j,d.matrix);
  m.geometry.attributes.gait.setXYZW(j,t,ext,wide,high*(1-.05*Math.cos(2*t)));
  d.position.set(x+.073*scale,.062,z+.041*scale);d.rotation.set(0,yaw,0);
  d.scale.set(scale*.312*wide,1,.239*scale);d.updateMatrix();this.shadow.setMatrixAt(this.shadow.count++,d.matrix);
  if(opts.bound){d.position.set(x,.075,z);d.scale.setScalar(scale*.445);d.updateMatrix();this.mark.setMatrixAt(this.mark.count++,d.matrix)}
 }
 end(){
  for(let m of this.batches){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.gait.needsUpdate=true}
  this.shadow.instanceMatrix.needsUpdate=this.mark.instanceMatrix.needsUpdate=true
 }
}
window.Art={Crowd,merge,add,ball,cube};
})();
