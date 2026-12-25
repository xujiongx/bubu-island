import * as T from 'three';
import { Sculpture } from './art.js';
import { seed, smooth } from './land.js';
import { keepInView } from './sight.js';

const { sin, cos, hypot, PI } = Math;
const cx = 127, cz = -48, half = 20, count = 160, step = 2 * half / count;
const plateau = 1.36;

// Independent grid so the mainland's terrain and trail generation remain unchanged.
function relief(x, z) {
  const radius = hypot(x,z);
  if (radius >= half) return -3;
  const a = Math.atan2(z,x);
  const shore = 15 + .81*sin(4*a) + 1.18*sin(3*a) + .49*sin(9*a);
  const depth = shore - radius;
  if (depth <= 0) return Math.max(-3,depth*.87, -3) * (1-(radius > 19 ? radius-19 : 0)) - 3 * Math.max(0,radius-19);
  const sand = Math.min(plateau,depth*.145 + Math.max(0,depth-4)*.105);
  const dunes = (.15*sin(x*.81+z*.52)+.15*cos(1.1*z-x*.24)) * Math.min(1,depth*.3) * Math.min(1,Math.abs(z)*.37);
  const t = Math.min(1, Math.max(0,(hypot(x-3,z)-4)/2.6));
  return plateau + (Math.max(.008,sand+dunes)-plateau)*t*t*(3-2*t);
}
const samples = new Float32Array((count+1)**2);
for (let i=0; i<samples.length; ++i) samples[i] = relief((i%(count+1))*step-half,Math.floor(i/(count+1))*step-half);

export function isletGround(x,z) {
  const u = (x-cx+half)/step, v = (z-cz+half)/step;
  if (u<0 || u>=count || v<0 || v>=count || (x-cx)**2 + (z-cz)**2 >= half**2) return -3;
  const i = Math.floor(u) + Math.floor(v)*(count+1);
  const a = u%1, b = v%1, A=samples[i], B=samples[i+1], C=samples[i+count+1], D=samples[i+count+2];
  return a+b <= 1 ? A+(B-A)*a+(C-A)*b : D+(C-D)*(1-a)+(B-D)*(1-b);
}

function groundMesh(rand, shadows) {
  const geo = new T.PlaneGeometry(2*half,2*half,count,count).rotateX(-PI/2);
  const pos=geo.attributes.position, colors = new Float32Array(pos.count*3);
  const grass = new T.Color(0x82c03a), sand = new T.Color(0xffce7d), wet = new T.Color(0xeaa96b);
  const col = new T.Color();
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),h=samples[i];
    pos.setY(i,h);
    const d=hypot(x-3,z),grain=rand()-.5;
    const variation=.19*sin(.61*x+.44*z)+.23*sin(x*.78-z*.6)+.075*sin(x*2.5+z*1.1)+grain*.2;
    const path=Math.min(d-3.68,Math.max(Math.abs(z+.24*sin(x*.94))-1.85,x-2.5));
    const fringe=smooth(.52,.84,h+variation*.55)*smooth(-.45,.45,path+variation*.84);
    const shellRing=1-smooth(.07,.29,Math.abs(d-3.48));
    col.copy(sand).lerp(wet,1-smooth(.0,.21,h)).lerp(grass,fringe);
    col.multiplyScalar(1+variation*.21+grain*.05+shellRing*.27);
    for (const [sx,sz,r,amount] of shadows) {
      const rr=((x-sx)**2+(z-sz)**2)/(r*r);
      if (rr<1) col.multiplyScalar(1-amount*(1-rr)**2);
    }
    col.toArray(colors,3*i);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const m = new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));
  m.receiveShadow=true;
  return m;
}

// Five-pointed carved star. Two pyramidal fans meet around a faceted gold rim.
function star(x,y,z,r,tilt,flat=false){
  const b=new Sculpture();
  const point=(u,v,w,color)=>{b.pos.push(u,v,w);b.col.push(...new T.Color(color).toArray());};
  point(0,0,.33,0xffff8e);point(0,0,-.33,0xff9534);
  for(let i=0;i<10;i++){
    const a=i*PI/5, d=i%2?.52:1;
    point(d*sin(a),d*cos(a),.078,flat?0xff672e:0xffc421);
    point(d*sin(a),d*cos(a),-.078,flat?0xff5424:0xe77b1c);
    const p=2+i*2,q=2+((i+1)%10)*2;
    b.idx.push(0,q,p,1,p+1,q+1,p,q,q+1,p,q+1,p+1);
  }
  const g=b.geo().toNonIndexed();g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({vertexColors:true,emissive:flat?0x0:0xffb119,emissiveIntensity:.15});
  const mesh=new T.Mesh(g,mat);mesh.position.set(x,y,z);mesh.scale.setScalar(r);
  mesh.rotation.set(flat?-PI/2:0,flat?0:-PI/2,tilt,'YXZ');
  mesh.castShadow=mesh.receiveShadow=true;return mesh;
}

function palms(b,leaves,rand,block,x,y,z,h,bend){
  const trunk=(t)=>[x+.38*sin(t*PI),y-.16+h*t,z+bend*(.63*t+.37*t*t)];
  const n=Math.round(h*2.3);
  for(let i=0;i<n;i++){
    const t=i/n;
    b.beam('beam',[0xad6036,0xbf7846,0xce824b][i%3],trunk(t),trunk((i+1.44)/n),.35-.16*t);
  }
  b.part('ball',0x9d592d,x,y+.12,z,.48,.43,.47);
  block(x,z,.35,y+h+1.4,1.45,y+h-1.3);
  const [u,v,w] = trunk(1);
  for(let k=0;k<12;k++){
    const a=k*2.4+.13*x,p=k>6?1:0;
    const length=(p?2.24:3.08)*(.96+rand()*.24);
    const pitch=.85+p*.4+rand()*.38;
    const hue=[0x247e4d,0x369a45,0x52ad3f,0x4aab43,0x84c73c,0x9bd941][Math.floor(rand()*3)+p*3];
    const start=leaves.pos.length/3;
    for(let j=0;j<=9;j++){
      const t=j/9, s=length*t, width=.23*length*Math.sin(t*PI)**.7*(j%2?.89:1);
      const mid=v+.18+pitch*sin(t*2.91)+t*t*(p?.23:-.97),light=1.28-.55*t;
      for(const side of [-1,0,1]){
        const extent=s+Math.abs(side)*width*.42;
        leaves.pos.push(u+sin(a)*extent+cos(a)*width*side,mid-.46*width*Math.abs(side),w+cos(a)*extent-sin(a)*width*side);
        leaves.col.push(...new T.Color(hue).multiplyScalar(light*(side?.75:1.36)).toArray());
      }
      if(j===0) continue;
      const f=start+j*3;
      leaves.idx.push(f-3,f,f+1,f-3,f+1,f-2,f-2,f+1,f+2,f-2,f+2,f-1);
    }
  }
  for(let k=0;k<5;k++){
    const a=2.4*k;
    b.part('ball',k%2?0xb56a21:0x95501e,u+.35*sin(a),v-.1+.13*cos(a*4),w+.39*cos(a),.31,.4,.31,.32,a);
  }
}

function shell(b,x,y,z,s,yaw,open=0){
  const pink=[0xf68487,0xffa19c,0xffb8b0,0xffc7b4];
  for(let i=-4;i<=4;i++){
    const a=i*.26;
    const r=s*(.59-.07*Math.abs(a));
    const u=sin(a)*r,v=cos(a)*r;
    const q=new T.Quaternion().setFromEuler(new T.Euler(open-PI/2,yaw,-a,'YXZ'));
    b.part('ball',pink[(4-Math.abs(i))%4],x+u*cos(yaw)-v*cos(open)*sin(yaw),y+v*sin(open),z-u*sin(yaw)-v*cos(open)*cos(yaw),.196*s,r,.157*s,q);
  }
  b.part('ball',0xffd7b8,x,y,z,.39*s,.18*s,.25*s,0,yaw);
}

function gate(b,root,block,shadows){
  const x=7.34, y=1.21,r=3.57,top=y+2.06;
  const colors=[0xffac9e,0xf9918a,0xffc0a7],gold=0xf9b641,ivory=0xffedc4;
  for(const side of [-1,1]){
    const z=side*r;
    block(x,z,.62,top+1.1);shadows.push([x,z,1.82,.38]);
    b.part('disc',0xe0956d,x,y-.14,z,.82,.94,.82);
    b.part('disc',ivory,x,y+.34,z,.85,.24,.85);
    b.part('disc',gold,x,y+.52,z,.71,.16,.71);
    b.part('disc',colors[0],x,y+1.25,z,.585,1.44,.58);
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      b.part('disc',colors[2],x+.505*sin(a),y+1.2,z+.505*cos(a),.118,1.37,.118);
    }
    b.part('disc',gold,x,top-.24,z,.71,.15,.71);
    b.part('disc',ivory,x,top-.085,z,.79,.23,.79);
    shell(b,x-.61,y+.24,z,1.17,-PI/2,1.28);
    b.part('orb',0xffefe0,x-.94,y+.58,z,.214);
  }
  const n=15;
  for(let i=0;i<n;i++){
    const a=(i+.5)*PI/n, vy=sin(a),vz=cos(a);
    for(const [radius,thick,breadth,color] of [[r,.89,1.01,colors[i%3]],[r+.46,.22,1.14,ivory],[r-.476,.15,1.1,gold]]){
      b.part('box',color,x,top+vy*radius,vz*radius,breadth,2.16*radius*Math.tan(.5*PI/n),thick,-a);
    }
    b.part('orb',ivory,x-.51,top+r*vy,r*vz,.2,.206,.206);
  }
  const crest=top+r;
  shell(b,x-.55,crest-.88,0,2.18,-PI/2,1.34);
  const charm=star(x-.96,crest+.09,0,1.1,0);
  root.add(charm);
  return charm;
}
