(function(){
'use strict';
const T=THREE,{add,merge,cube,ball}=Art,PI=Math.PI;
function sign(root,txt,color,bg,w,h,x,y,z,size=.68,angle=0){
  let c=document.createElement('canvas');c.height=128;c.width=Math.min(3000,Math.round(w/h*128));
  let ctx=c.getContext('2d');
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,128)}
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.font='900 '+Math.floor(128*size)+'px "Microsoft Yahei", "Noto Sans CJK SC", sans-serif';
  ctx.fillText(txt,c.width/2,63,c.width*.94);ctx.strokeText(txt,c.width/2,63,c.width*.94);
  let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  let s=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:!bg,side:T.DoubleSide}));
  s.position.set(x,y,z);s.rotation.y=angle;root.add(s);return s
}
function stadium(scene){
  let seed=520;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  let p=[],box=(...a)=>add(p,cube,...a),leaf=new T.IcosahedronGeometry(1,0),bush=(...a)=>add(p,leaf,...a);
  const turf=0x66c471, white=0xfffbe6, navy=0x224e67,red=0xe55d43;
  function paint(g,c,x,y,z,rx=0,ry=0){
    let o=new T.Mesh(g,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));
    o.position.set(x,y,z);o.rotation.set(rx,ry,0);scene.add(o);return o
  }
  function plane(c,x,z,w,d,h){paint(new T.PlaneGeometry(w,d),c,x,h,z,-PI/2)}
  plane(0x64b988,0,0,184,150,-.074);
  const track=document.createElement('canvas');track.width=2048;track.height=1024;
  const ink=track.getContext('2d');ink.scale(25.6,25.6);ink.translate(40,20);
  ink.fillStyle='#64b988';ink.fillRect(-40,-20,80,40);
  function oval(r,col){
    ink.fillStyle=col;ink.beginPath();ink.moveTo(-16,-r);ink.lineTo(16,-r);
    ink.arc(16,0,r,-PI/2,PI/2);ink.lineTo(-16,r);ink.arc(-16,0,r,PI/2,PI*1.5);ink.fill()
  }
  oval(19.8,'#438890');oval(18.9,'#ffeddc');
  for(let i=0;i<8;i++){
    oval(18.8-i*1.07,i%2?'#e66552':'#d75842');oval(17.81-i*1.07,'#ffeddc')
  }
  oval(10.21,'#66c471');
  let map=new T.CanvasTexture(track);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const terrain=new T.Mesh(new T.PlaneGeometry(80,40),new T.MeshLambertMaterial({map}));
  terrain.rotation.x=-PI/2;terrain.position.y=.013;scene.add(terrain);
  for(let i=-6;i<=6;i+=2)box(0x58b96a,i*3,.035,0,3,.006,17.7);
  function line(x,z,w,d){box(white,x,.043,z,w,.007,d)}
  for(let side of [-1,1]){
    line(0,side*8.9,38,.076);line(19*side,0,.08,17.88);
    line(15.32*side,0,.08,10);line(17.45*side,0,.08,5);
    for(let d of [-1,1]){
      line(17.15*side,d*5,3.7,.08);line(18.22*side,d*2.5,1.6,.08)
    }
    for(let i=0;i<8;i++){
      line(8.5,side*14.53,.14,8.48);
      let z=side*(10.78+i*1.07);
      box(i%2?white:0x283947,8.7,.046,z,.26,.01,1.06);
      box(i%2?0x283947:white,8.96,.046,z,.26,.01,1.06)
    }
  }
  line(0,0,.081,17.9);
  paint(new T.RingGeometry(2.9,3,64),white,0,.049,0,-PI/2);
  paint(new T.CircleGeometry(.15,16),white,0,.0495,0,-PI/2);
  // Long blue-and-white grandstand and the shaded roof.
  box(0x93acae,0,.3,-23.48,51,.716,6.82);
  for(let row=0;row<8;row++){
    let z=-20.97-row*.76,y=.47+.46*row;
    box(0xdfdfcf,0,y*.5,z,49,y,.78);
    for(let x=-23;x<=23;x++){
      if(x%8===0)continue;
      let c=(row+Math.abs(x-3))%9<2?white:(x>5&&x<10||x< -9&&x> -15)?0x1699bb:0x397ac0;
      box(c,x,y+.13,z,.86,.25,.56);
      box(c,x,y+.36,z-.265,.86,.47,.1,-.12)
    }
  }
  for(let x=-24;x<=24;x+=6){
    box(navy,x,5,-26.8,.25,10,.29);
    box(0x436d80,x,8.69,-24,.189,.25,6.96,.13);
    box(white,x,8.956,-23.79,5.997,.21,7.9,.127)
  }
  box(0x1f6380,0,8.45,-19.84,54,.569,.26);
  box(white,0,8.76,-19.73,54.12,.14,.32);
  box(0x225677,0,6.48,-25.72,30,3.56,.41);
  sign(scene,'重庆邮电大学  ·  太极运动场','#fff8d9','#1f5772',29.6,3.38,0,6.5,-25.491,.54);
  sign(scene,'体 测 可 以 补 考     鸡 腿 只 有 一 只','#fff4d5','#d9432e',25.8,1.42,0,1.1,-20.24,.64);
  for(let x of [-18.6,18.6]){
    sign(scene,'友谊第一   开饭要紧','#ffd95b','#233857',10.25,1.41,x,1.1,-20.24,.64);
    for(let j=0;j<3;j++){
      box(white,x+j*1.31,5.42,-26,.063,9,.064);
      box([red,0x36c1bf,0xffc332][j],x+j*1.31+.69,9.44,-26,1.38,.81,.095)
    }
  }
  for(let side of [-1,1]){
    for(let i=-3;i<=3;i++){
      let x=side*38;
      box(0x306c70,x,1.19,i*3.4,.12,2.41,.106);
      for(let j=1;j<=3;j++)box(0x397c79,x,j*.69,0,.09,.063,21);
    }
    box(0xf9f4dc,side*21,.53,20.08,13,1.03,.49);
    sign(scene,'C Q U P T    /    4 0 0 0 6 5','#fbf7de','#247387',12.93,.97,side*21,.56,19.82,.62,PI);
    for(let z of [-18,18]){
      let x=side*31;
      box(0x587678,x,7.3,z,.284,14.6,.284);
      box(navy,x,14.52,z,3.5,1.967,.36);
      for(let i=0;i<5;i++)for(let j=0;j<3;j++)box(white,x+i*.665-1.33,13.966+j*.55,z-Math.sign(z)*.23,.536,.383,.24)
    }
  }
  // A condensed south-mountain skyline behind the stands.
  function block(x,z,w,h){
    box(0xeee6ce,x,h/2,z,w,h,8);
    let f=z<0?1:-1;
    for(let y=1;y<h-1.2;y+=2.32){
      box(0x579ba9,x,y,z+4.043*f,w-.843,1.408,.105);
      for(let u=-w*.5+1.6;u<w*.5;u+=2.16)box(0xc8ddda,x+u,y,z+4.116*f,.128,1.437,.126)
    }
    box(0xbd5c42,x,h,z,w+.416,.535,8.53);
  }
  for(let side of [-1,1]){
    block(-28,side*39,19,15);block(1,side*49,30,12.92);block(34,side*44,19,10.9);
    const x=side*20,z=-41;
    if(side===1){
      box(0x418e9b,x,10.4,z,11.3,20.85,8.5);
      for(let i=0;i<9;i++)box(0xfff7dd,x,3.74+i*1.84,z+.13,12.01,.606,9.06);
      box(0xe3e8d7,x-5.11,11.45,z,2.42,22.9,10.16);
      box(white,x,21.4,z,12,1.56,9.75);
      sign(scene,'CQUPT','#166561','#f0f4df',7.4,1.568,x+.8,21.449,z+4.902,.83)
    }
    for(let i=0;i<30;i++){
      let x=-67+i*4.71,z=side*(29+rand()*4);
      tree(x,z,rand()<.24)
    }
    for(let i=-7;i<=7;i++)tree(side*(39.45+rand()*2.5),i*3.9,rand()<.35);
    for(let i=-6;i<=6;i++){
      bush(i%3?0x659f84:0x7ba590,i*13,1,side*(62+rand()*12),18+rand()*11,10+rand()*19,16);
      bush(0x6aab8c,side*66,-2,i*13,17,13+rand()*19,19)
    }
  }
  function tree(x,z,pink){
    let h=3.26+rand()*3.8;
    box(0x78533b,x,h*.36,z,.433,h*.74,.391);
    for(let j=0;j<4;j++){
      let tint=(pink?[0xffa0b0,0xffc3ca,0xffd7cd,0xffb1ba]:[0x3a9867,0x79b84e,0x94ce5f,0x55a353])[j];
      bush(tint,x+Math.sin(j*2)*1.269,h+j*.452,z+Math.cos(j)*1.33,2.833,2.41,2.52)
    }
  }
  scene.add(new T.Mesh(merge(p),new T.MeshLambertMaterial({vertexColors:true})));
  let sky=new T.Mesh(new T.SphereGeometry(154,36,25),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v; void main(){float f=smoothstep(0.,.61,normalize(v).y); gl_FragColor=vec4(mix(vec3(.98,.98,.86),vec3(.20,.69,.99),pow(f,.56)),1.);}'
  }));sky.renderOrder=-5;scene.add(sky);
  let cloud=[];
  for(let j=0;j<16;j++){
    let a=j*PI/8;
    for(let k=0;k<4;k++)add(cloud,leaf,0xfffff5,Math.sin(a)*85+(k-2)*4,22+7*Math.cos(j*5)+(k%2)*2,Math.cos(a)*84,8,2.1+k%3,5)
  }
  scene.add(new T.Mesh(merge(cloud),new T.MeshBasicMaterial({vertexColors:true})));
  scene.background=new T.Color(0x9ce4ff);
  scene.fog=new T.FogExp2(0xceeeff,.0117);
  let amb=new T.HemisphereLight(0xfff8f0,0xffdebd,1.89),sun=new T.DirectionalLight(0xfff3cf,2.21);
  sun.position.set(-13,21,13);scene.add(amb,sun)
}
function chicken(){
  let p=[];
  for(let side of [-1,1])add(p,ball,0xfff2ce,.27*side,1.51,0,.328,.361,.35);
  add(p,new T.CylinderGeometry(.231,.247,1.47,12),0xfff1ce,0,.778,0);
  add(p,ball,0xcc4f16,0,-.376,0,.881,1.133,.862);
  add(p,ball,0xf28721,0,-.105,0,.797,.943,.822);
  for(let j=0;j<5;j++)add(p,ball,0xffde88,.444*Math.sin(j*6.91),-.61+j*.221,.807,.08,.046,.044);
  return new T.Mesh(merge(p),new T.MeshStandardMaterial({vertexColors:true,roughness:.46}))
}
window.Stadium={stadium,chicken};
})();
