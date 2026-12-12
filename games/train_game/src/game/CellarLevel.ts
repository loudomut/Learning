import * as THREE from 'three';
import {
  createCaveFloorTexture, createCaveRockBumpTexture, createCaveRockTexture,
  createCobwebTexture, createLightConeTexture, createWoodBumpTexture, createWoodTexture,
} from './ProceduralTextures';
import { InteractiveTarget } from './types';

export interface CellarSegment { ax: number; az: number; bx: number; bz: number; halfWidth: number }
export interface CellarPropObstacle { minX: number; maxX: number; minZ: number; maxZ: number }
export interface CellarFindSpec { id: string; reward: number; labelRu: string; labelEn: string; toastRu: string; toastEn: string; isDiary?: boolean }
export interface CellarRig {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  syncCollectibles: (collectedIds: string[], harvestedNodes: number[]) => void;
  triggerCaveInDust: () => void;
  update: (dt: number, elapsedSec: number) => void;
  dispose: () => void;
}

export const CELLAR_FINDS: readonly CellarFindSpec[] = [
  { id: 'flask', reward: 450, labelRu: 'Ржавая фляга обходчика (взять)', labelEn: "Old Switchman's Flask (Take)", toastRu: 'Найдена старая фляга путевого обходчика (+450 ₽ за редкую находку)!', toastEn: "Found an old switchman's flask (+450 ₽ antique reward)!" },
  { id: 'coins', reward: 1200, labelRu: 'Мешочек старых монет (забрать)', labelEn: 'Pouch of Old Coins (Take)', toastRu: 'Под гнилой бочкой лежал кожаный мешочек со старыми монетами (+1 200 ₽)!', toastEn: 'Found a leather pouch of old silver coins under the barrel (+1,200 ₽)!' },
  { id: 'lantern', reward: 900, labelRu: 'Старинный путевой фонарь (взять)', labelEn: 'Brass Railway Lantern (Take)', toastRu: 'Найден латунный железнодорожный фонарь из прошлого века (+900 ₽)!', toastEn: 'Recovered a vintage brass railway lantern (+900 ₽)!' },
  { id: 'diary', reward: 800, labelRu: 'Тетрадь прошлого диспетчера (прочитать)', labelEn: "Previous Dispatcher's Diary (Read)", toastRu: 'Прочитана потрёпанная тетрадь прежнего диспетчера (+800 ₽)!', toastEn: "Read the previous dispatcher's tattered diary (+800 ₽)!", isDiary: true },
  { id: 'strongbox', reward: 2500, labelRu: 'Замурованный сейф-шкатулка (вскрыть)', labelEn: 'Buried Railway Strongbox (Open)', toastRu: 'В глубине подземелья вскрыта старая касса переезда (+2 500 ₽)!', toastEn: 'Cracked open the buried crossing strongbox (+2,500 ₽)!' },
];

// A single entrance shaft leads through the old work tunnels to the sealed vault.
// The west cache and lantern loop rejoin the main path; neither is an exit.
export const CELLAR_CORRIDORS: readonly CellarSegment[] = [
  { ax: 0, az: -1.8, bx: 0.5, bz: -4.6, halfWidth: 1.55 },
  { ax: 0.5, az: -4.6, bx: 2.35, bz: -6.5, halfWidth: 1.46 },
  { ax: 2.35, az: -6.5, bx: 3.25, bz: -9.3, halfWidth: 1.5 },
  { ax: 3.1, az: -9.6, bx: 1.25, bz: -12.4, halfWidth: 1.5 },
  { ax: 0, az: -13.1, bx: -3.2, bz: -14.0, halfWidth: 1.38 },
  { ax: -3.2, az: -14, bx: -6, bz: -15.65, halfWidth: 1.34 },
  { ax: -6, az: -15.65, bx: -8.1, bz: -16.2, halfWidth: 1.48 },
  { ax: -7.7, az: -15.4, bx: -6.8, bz: -12.8, halfWidth: 1.24 },
  { ax: -6.8, az: -12.8, bx: -4.2, bz: -11.4, halfWidth: 1.24 },
  { ax: -4.2, az: -11.4, bx: -1.6, bz: -12, halfWidth: 1.24 },
  { ax: -1.2, az: -15.8, bx: -2, bz: -19.4, halfWidth: 1.42 },
  { ax: -2, az: -19.4, bx: -1.2, bz: -22.7, halfWidth: 1.42 },
  { ax: -1.2, az: -22.7, bx: 1.35, bz: -24.6, halfWidth: 1.48 },
  { ax: -1.7, az: -18.4, bx: 1.4, bz: -19.4, halfWidth: 1.25 },
  { ax: 1.4, az: -19.4, bx: 2.65, bz: -22.1, halfWidth: 1.25 },
  { ax: 2.65, az: -22.1, bx: 2, bz: -24.2, halfWidth: 1.3 },
  { ax: 0.8, az: -26.7, bx: 2, bz: -29.3, halfWidth: 1.46 },
  { ax: 2, az: -29.3, bx: 1.05, bz: -32.6, halfWidth: 1.43 },
  { ax: 1.05, az: -32.6, bx: -0.7, bz: -35.3, halfWidth: 1.48 },
  { ax: -0.7, az: -35.3, bx: -1.4, bz: -37.8, halfWidth: 1.55 },
];

interface Chamber { x: number; z: number; radius: number; ceiling: number }
const CHAMBERS: readonly Chamber[] = [
  { x: 0, z: -0.1, radius: 2.75, ceiling: 4.2 },
  { x: 3.25, z: -9.65, radius: 2.45, ceiling: 3.45 },
  { x: 0.35, z: -13.35, radius: 3.35, ceiling: 4.05 },
  { x: -8.75, z: -16.25, radius: 2.5, ceiling: 3.5 },
  { x: 1.5, z: -24.7, radius: 2.65, ceiling: 4.2 },
  { x: -1.5, z: -38.1, radius: 3.25, ceiling: 4.45 },
];

const SUPPORTS: readonly [number, number][] = [
  [0.3,-3.1],[2.6,-7.5],[2.1,-11.4],[-3.1,-14.1],[-6.4,-13],[-1.5,-18],[0.7,-21],[1,-27.8],[1.2,-31.2],[-0.8,-35.8],
];

const pointSegmentDistance = (x:number,z:number,s:CellarSegment):number => {
  const vx=s.bx-s.ax, vz=s.bz-s.az, len=vx*vx+vz*vz;
  const t=len>1e-8?THREE.MathUtils.clamp(((x-s.ax)*vx+(z-s.az)*vz)/len,0,1):0;
  return Math.hypot(x-(s.ax+vx*t),z-(s.az+vz*t));
};
const smoothMin=(a:number,b:number,k:number):number=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*0.25;};

/** Negative is walkable. This same field builds the visible shell and drives player collision. */
export function sampleCellarSdf(x:number,z:number):number {
  let d=Infinity;
  for(const s of CELLAR_CORRIDORS)d=smoothMin(d,pointSegmentDistance(x,z,s)-s.halfWidth,0.42);
  for(const room of CHAMBERS)d=smoothMin(d,Math.hypot(x-room.x,z-room.z)-room.radius,0.48);
  return d+Math.sin(x*1.05+z*0.7)*0.075+Math.cos(x*2.2-z*1.5)*0.045+Math.sin(x*3.4+z*2.8)*0.025;
}

export const CELLAR_PROP_OBSTACLES: readonly CellarPropObstacle[] = [
  {minX:-1.85,maxX:-1.05,minZ:0.4,maxZ:1.25}, // spawn crates
  {minX:1.05,maxX:1.92,minZ:-25.1,maxZ:-24.1}, // lantern boulder
  {minX:-9.45,maxX:-8.65,minZ:-15.95,maxZ:-15.15}, // barrel
  {minX:-2.05,maxX:-1.05,minZ:-38.45,maxZ:-37.55}, // vault table
  ...SUPPORTS.flatMap(([x,z])=>[-1,1].map(side=>({minX:x+side*1.08-0.12,maxX:x+side*1.08+0.12,minZ:z-0.13,maxZ:z+0.13}))),
  ...[[-1.95,-2],[2.8,-5.8],[4.25,-10.6],[-2.3,-13.7],[-10.4,-17.2],[-2.5,-21.4],[3.25,-22.8],[2.9,-28.6],[2.8,-33.5],[-3.7,-39.8]].map(([x,z])=>({minX:x-0.28,maxX:x+0.28,minZ:z-0.28,maxZ:z+0.28})),
];

const MIN_X=-12,MAX_X=7.4,MIN_Z=-42,MAX_Z=4.8;

export function buildCellarWorld(scene:THREE.Scene,maxAnisotropy=4):CellarRig {
  const group=new THREE.Group();group.visible=false;scene.add(group);
  const disposables:{dispose:()=>void}[]=[],clickables:THREE.Object3D[]=[];
  const track=<T extends {dispose:()=>void}>(item:T):T=>{disposables.push(item);return item;};
  const rockTex=track(createCaveRockTexture(4,4,maxAnisotropy));
  const bumpTex=track(createCaveRockBumpTexture(4,4,maxAnisotropy));
  const floorTex=track(createCaveFloorTexture(5,6,maxAnisotropy));
  const woodTex=track(createWoodTexture('walnut',1.4,1.4,maxAnisotropy));
  const woodBump=track(createWoodBumpTexture(1.4,1.4,maxAnisotropy));
  const rockMat=track(new THREE.MeshStandardMaterial({color:0x817b72,map:rockTex,bumpMap:bumpTex,bumpScale:0.065,roughness:0.98,side:THREE.DoubleSide}));
  const wallMat=track(new THREE.MeshStandardMaterial({color:0x777066,map:rockTex,bumpMap:bumpTex,bumpScale:0.085,roughness:0.99,side:THREE.DoubleSide}));
  const floorMat=track(new THREE.MeshStandardMaterial({color:0x817467,map:floorTex,bumpMap:bumpTex,bumpScale:0.026,roughness:0.96,side:THREE.DoubleSide}));
  const woodMat=track(new THREE.MeshStandardMaterial({color:0x806044,map:woodTex,bumpMap:woodBump,bumpScale:0.025,roughness:0.92}));
  const darkWood=track(new THREE.MeshStandardMaterial({color:0x503a2b,map:woodTex,roughness:0.95}));
  const iron=track(new THREE.MeshStandardMaterial({color:0x43464a,metalness:0.65,roughness:0.68}));
  const rust=track(new THREE.MeshStandardMaterial({color:0x74452f,metalness:0.55,roughness:0.8}));
  const brass=track(new THREE.MeshStandardMaterial({color:0xd0a14b,metalness:0.78,roughness:0.34}));
  const crystalMat=track(new THREE.MeshStandardMaterial({color:0x7dd3fc,emissive:0x0e7490,emissiveIntensity:0.45,roughness:0.28,metalness:0.24}));
  const waterMat=track(new THREE.MeshPhysicalMaterial({color:0x283c43,roughness:0.17,metalness:0.16,transparent:true,opacity:0.78,clearcoat:0.8,clearcoatRoughness:0.16,side:THREE.DoubleSide}));
  const lightMat=track(new THREE.MeshStandardMaterial({color:0xfcd98a,emissive:0xf59e0b,emissiveIntensity:0.6,roughness:0.25}));
  const cobwebMat=track(new THREE.MeshBasicMaterial({map:track(createCobwebTexture()),color:0xc9c0ae,transparent:true,opacity:0.35,depthWrite:false,side:THREE.DoubleSide}));

  const floorY=(x:number,z:number)=>Math.sin(x*0.8+z*0.64)*0.025+Math.cos(x*1.7-z*1.3)*0.014;
  const roofY=(x:number,z:number,signedDistance:number)=>{
    let h=2.55+THREE.MathUtils.clamp(-signedDistance,0,1.35)*0.24+Math.sin(x*0.62-z*0.4)*0.1;
    for(const room of CHAMBERS){const t=THREE.MathUtils.clamp(1-Math.hypot(x-room.x,z-room.z)/room.radius,0,1);h=Math.max(h,THREE.MathUtils.lerp(2.55,room.ceiling,t*t*(3-2*t)));}
    const shaftDist=Math.hypot(x,z+0.5);
    if(shaftDist<1.38)h=THREE.MathUtils.lerp(h,9.5+Math.sin(Math.atan2(z+0.5,x)*5)*0.08,1-THREE.MathUtils.smoothstep(shaftDist,0.58,1.34));
    return floorY(x,z)+h;
  };

  // Build matching floor, vaulted ceiling and closed side walls from a clipped room-and-tunnel field.
  const step=0.18,cols=Math.ceil((MAX_X-MIN_X)/step)+1,rows=Math.ceil((MAX_Z-MIN_Z)/step)+1;
  const field=new Float32Array(cols*rows);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)field[r*cols+c]=sampleCellarSdf(MIN_X+c*step,MIN_Z+r*step);
  type P={x:number;z:number;d:number};
  const floorPos:number[]=[],floorUv:number[]=[],roofPos:number[]=[],roofUv:number[]=[],wallPos:number[]=[],wallUv:number[]=[];
  const clip=(tri:P[]):P[]=>{const out:P[]=[];for(let i=0;i<tri.length;i++){const a=tri[i],b=tri[(i+1)%tri.length],ai=a.d<=0,bi=b.d<=0;if(ai)out.push(a);if(ai!==bi){const t=a.d/(a.d-b.d);out.push({x:THREE.MathUtils.lerp(a.x,b.x,t),z:THREE.MathUtils.lerp(a.z,b.z,t),d:0});}}return out;};
  const append=(pos:number[],uv:number[],poly:P[],ceiling=false)=>{if(poly.length<3)return;for(let i=1;i<poly.length-1;i++)for(const p of [poly[0],poly[i],poly[i+1]]){pos.push(p.x,ceiling?roofY(p.x,p.z,p.d):floorY(p.x,p.z),p.z);uv.push(p.x*0.18,p.z*0.18);}};
  const addWall=(a:THREE.Vector2,b:THREE.Vector2)=>{const q=[[a.x,floorY(a.x,a.y),a.y],[a.x,roofY(a.x,a.y,0),a.y],[b.x,floorY(b.x,b.y),b.y],[b.x,roofY(b.x,b.y,0),b.y]];for(const i of [0,2,1,1,2,3]){const [x,y,z]=q[i];wallPos.push(x,y,z);wallUv.push(x*0.18,y*0.18);}};
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
    const x0=MIN_X+c*step,x1=x0+step,z0=MIN_Z+r*step,z1=z0+step;
    const p:P[]=[{x:x0,z:z0,d:field[r*cols+c]},{x:x1,z:z0,d:field[r*cols+c+1]},{x:x1,z:z1,d:field[(r+1)*cols+c+1]},{x:x0,z:z1,d:field[(r+1)*cols+c]}];
    append(floorPos,floorUv,clip([p[0],p[3],p[1]]));append(floorPos,floorUv,clip([p[1],p[3],p[2]]));
    append(roofPos,roofUv,clip([p[0],p[1],p[3]]),true);append(roofPos,roofUv,clip([p[1],p[2],p[3]]),true);
    const crossings:THREE.Vector2[]=[];
    for(let e=0;e<4;e++){const a=p[e],b=p[(e+1)%4];if((a.d<=0)!==(b.d<=0)){const t=a.d/(a.d-b.d);crossings.push(new THREE.Vector2(THREE.MathUtils.lerp(a.x,b.x,t),THREE.MathUtils.lerp(a.z,b.z,t)));}}
    if(crossings.length===2)addWall(crossings[0],crossings[1]);
    else if(crossings.length===4){const inside=p.reduce((sum,v)=>sum+v.d,0)<=0;(inside?[[0,1],[2,3]]:[[3,0],[1,2]]).forEach(([a,b])=>addWall(crossings[a],crossings[b]));}
  }
  const surface=(pos:number[],uv:number[],mat:THREE.Material,isRoof=false)=>{
    const geo=track(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const normals:number[]=[];
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],z=pos[i+2],e=0.025;
      const height=(sx:number,sz:number)=>isRoof?roofY(sx,sz,0):floorY(sx,sz);
      const dx=(height(x+e,z)-height(x-e,z))/(2*e);
      const dz=(height(x,z+e)-height(x,z-e))/(2*e);
      const n=isRoof?new THREE.Vector3(dx,-1,dz).normalize():new THREE.Vector3(-dx,1,-dz).normalize();normals.push(n.x,n.y,n.z);
    }
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;mesh.castShadow=false;if(isRoof)mesh.userData.isGroundSurface=true;group.add(mesh);
  };
  surface(floorPos,floorUv,floorMat);surface(roofPos,roofUv,rockMat,true);surface(wallPos,wallUv,wallMat);

  const box=(w:number,h:number,d:number,mat:THREE.Material,pos:[number,number,number],parent=group)=>{const m=new THREE.Mesh(track(new THREE.BoxGeometry(w,h,d)),mat);m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
  const cyl=(rt:number,rb:number,h:number,mat:THREE.Material,pos:[number,number,number],parent=group,segments=10)=>{const m=new THREE.Mesh(track(new THREE.CylinderGeometry(rt,rb,h,segments)),mat);m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
  const crystalCluster=(x:number,y:number,z:number,scale:number,parent=group)=>{for(let i=0;i<4;i++){const m=new THREE.Mesh(track(new THREE.ConeGeometry(0.12*scale,(0.42+(i%2)*0.18)*scale,6)),crystalMat);m.position.set(x+(i-1.5)*0.14*scale,y+0.18*scale,z+(i%2)*0.08*scale);m.rotation.set((i-1)*0.12,i*1.4,(i%2?1:-1)*0.18);m.castShadow=true;parent.add(m);}};

  // Original hatch and ladder position; this is the only route back to the house.
  const shaft=new THREE.Group();shaft.position.set(0,0,-0.5);group.add(shaft);
  for(const [x,z,w,d] of [[0,-0.5,1.28,0.14],[0,0.5,1.28,0.14],[-0.57,0,0.14,1.14],[0.57,0,0.14,1.14]])box(w,0.16,d,woodMat,[x,9.28,z],shaft);
  const rails=track(new THREE.BoxGeometry(0.07,9.45,0.07));for(const x of [-0.24,0.24]){const m=new THREE.Mesh(rails,darkWood);m.position.set(x,4.65,-0.2);m.castShadow=true;shaft.add(m);}
  const rung=track(new THREE.CylinderGeometry(0.023,0.023,0.52,8));for(let y=0.28;y<=9.02;y+=0.34){const m=new THREE.Mesh(rung,woodMat);m.rotation.z=Math.PI/2;m.position.set(0,y,-0.2);shaft.add(m);}
  const beamTex=track(createLightConeTexture());const beamMat=track(new THREE.MeshBasicMaterial({map:beamTex,color:0xffd18a,transparent:true,opacity:0.12,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  const shaftBeam=new THREE.Mesh(track(new THREE.CylinderGeometry(0.42,1.1,9,16,1,true)),beamMat);shaftBeam.position.set(0,4.8,0);shaft.add(shaftBeam);
  const glow=new THREE.Mesh(track(new THREE.PlaneGeometry(0.85,0.85)),track(new THREE.MeshBasicMaterial({color:0xffd28a})));glow.rotation.x=-Math.PI/2;glow.position.set(0,9.36,0);shaft.add(glow);
  const topLight=new THREE.PointLight(0xffc879,4.5,9,1.5);topLight.position.set(0,8.5,0);shaft.add(topLight);
  const footLight=new THREE.PointLight(0xffb95e,1.5,5,1.7);footLight.position.set(0,1.9,0);shaft.add(footLight);
  const ladderHit=new THREE.Mesh(track(new THREE.BoxGeometry(0.95,2.4,0.95)),track(new THREE.MeshBasicMaterial({visible:false})));
  ladderHit.position.set(0,1.2,-0.15);ladderHit.userData.interactive={type:'cellar_ladder',label:'Лестница наверх (подняться в дом)'} as InteractiveTarget;clickables.push(ladderHit);shaft.add(ladderHit);

  // Timber arches stand on both sides of the clear 2 m walking lane; each post has a matching collider.
  for(const [x,z] of SUPPORTS){const arch=new THREE.Group();arch.position.set(x,0,z);group.add(arch);for(const side of [-1,1])cyl(0.078,0.095,2.35,darkWood,[side*1.08,1.16,0],arch,8);box(2.34,0.15,0.18,woodMat,[0,2.32,0],arch);box(2.18,0.055,0.1,darkWood,[0,2.2,0],arch);}
  // A sagging cable and a slow turning pulley bring motion into the central hall.
  const cableCurve=new THREE.CatmullRomCurve3([[0,2.25,-2.3],[1.3,2.35,-7],[2.3,2.4,-10],[0,2.7,-14],[-1.8,2.35,-20],[1.1,2.9,-25],[1.6,2.5,-31],[-1.2,3,-38]].map(([x,y,z])=>new THREE.Vector3(x,y,z)));
  group.add(new THREE.Mesh(track(new THREE.TubeGeometry(cableCurve,80,0.018,6,false)),iron));
  const pulley=new THREE.Group();pulley.position.set(0.6,2.28,-13.25);group.add(pulley);
  const pulleyRing=new THREE.Mesh(track(new THREE.TorusGeometry(0.28,0.035,8,18)),rust);pulleyRing.rotation.y=Math.PI/2;pulley.add(pulleyRing);
  const axle=cyl(0.055,0.055,0.32,iron,[0,0,0],pulley,8);axle.rotation.z=Math.PI/2;
  const chain=cyl(0.025,0.025,0.72,iron,[0,-0.45,0],pulley,6);

  // Ledges and loose stone are tucked against the walls, not scattered across the route.
  const rockGeo=track(new THREE.DodecahedronGeometry(0.42,1));
  [[-1.95,0.22,-2,0.62],[1.9,0.18,-5.8,0.52],[4.25,0.2,-10.6,0.6],[-2.3,0.16,-13.7,0.55],[-10.4,0.16,-17.2,0.7],[-3.3,0.2,-21.4,0.58],[3.25,0.18,-22.8,0.56],[2.9,0.16,-28.6,0.58],[2.8,0.18,-33.5,0.62],[-3.7,0.16,-39.8,0.58]].forEach(([x,y,z,s],i)=>{const m=new THREE.Mesh(rockGeo,rockMat);m.position.set(x,y,z);m.scale.set(s*1.25,s*0.72,s);m.rotation.set(i*0.27,i*1.3,i*0.18);m.castShadow=true;group.add(m);});
  const stalGeo=track(new THREE.ConeGeometry(0.14,0.68,7));
  [[-1.7,2.9,-4.4],[4.6,2.85,-9.2],[-2.5,3.35,-13],[-10.4,2.85,-16.8],[2.8,2.85,-24.4],[-2.5,2.85,-30.8],[-2.9,3.45,-38.8]].forEach(([x,y,z],i)=>{const m=new THREE.Mesh(stalGeo,rockMat);m.position.set(x,y,z);m.rotation.x=Math.PI;m.scale.setScalar(0.7+(i%3)*0.2);m.castShadow=true;group.add(m);});
  crystalCluster(-10.45,0.12,-15.6,0.9);crystalCluster(-3.65,0.08,-37.7,1.12);crystalCluster(3.5,0.06,-37,0.78);
  const rootGeo=track(new THREE.CylinderGeometry(0.018,0.045,0.8,7));
  [[-1.7,2.6,-3.3,0.3],[2.5,2.7,-8,-0.4],[-3,2.8,-13.8,0.55],[-1.5,2.65,-30.2,-0.25]].forEach(([x,y,z,rot])=>{const m=new THREE.Mesh(rootGeo,darkWood);m.position.set(x,y,z);m.rotation.set(0.55,0,rot);group.add(m);});
  const webGeo=track(new THREE.PlaneGeometry(0.9,0.9));
  [[-1.6,2.1,-4.2,0.3],[-3.4,2,-14.2,1.1],[-10.1,2,-16.8,0.4],[2.9,2,-28.8,2.1],[-2.3,2.1,-37.8,0.5]].forEach(([x,y,z,rot])=>{const m=new THREE.Mesh(webGeo,cobwebMat);m.position.set(x,y,z);m.rotation.y=rot;group.add(m);});

  // Thin puddles are rendered as water but do not alter the level floor or movement field.
  const waterGeo=track(new THREE.CircleGeometry(0.72,28));const waters:THREE.Mesh[]=[];
  [[0.1,-5.1,1.1,0.8],[4.1,-10.5,1.3,0.75],[-1.1,-15,1.45,0.9],[-7.8,-17.6,1.1,1], [2.5,-24.9,1.45,0.9],[0.9,-33.1,1,1.1],[-2.8,-39.1,1.35,0.9]].forEach(([x,z,sx,sz],i)=>{
    const m=new THREE.Mesh(waterGeo,waterMat);m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);m.position.set(x,floorY(x,z)+0.008,z);group.add(m);waters.push(m);
    const ripple=new THREE.Mesh(track(new THREE.TorusGeometry(0.18,0.008,4,24)),track(new THREE.MeshBasicMaterial({color:0x9db8b7,transparent:true,opacity:0.2})));ripple.position.set(0,0,0.01);ripple.userData.phase=i*0.83;m.add(ripple);
  });

  // Spawn cache, alcove barrel and vault furniture retain their old coordinates and gameplay role.
  const c1=box(0.62,0.56,0.62,woodMat,[-1.45,0.28,0.82]);c1.rotation.y=0.24;
  const c2=box(0.46,0.42,0.46,darkWood,[-1.38,0.77,0.78]);c2.rotation.y=-0.35;
  const shovel=new THREE.Group();shovel.position.set(-1.12,0,1.25);shovel.rotation.set(-0.22,0.4,0.12);group.add(shovel);
  cyl(0.022,0.024,1.18,woodMat,[0,0.59,0],shovel,7);box(0.22,0.28,0.025,rust,[0,0.14,0],shovel);
  const barrel=cyl(0.31,0.29,0.78,darkWood,[-9.05,0.39,-15.55],group,14);barrel.rotation.z=0.015;
  const hoop=track(new THREE.TorusGeometry(0.305,0.015,6,18));for(const y of [0.2,0.58]){const h=new THREE.Mesh(hoop,rust);h.rotation.x=Math.PI/2;h.position.set(-9.05,y,-15.55);group.add(h);}
  const table=box(0.95,0.54,0.82,woodMat,[-1.55,0.27,-38]);table.rotation.y=0.14;
  for(const x of [-1.88,-1.22])for(const z of [-38.27,-37.73])box(0.07,0.38,0.07,darkWood,[x,0.12,z]);
  // Lantern rests on a low boulder at the old interaction point.
  const lanternBoulder=new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.48,1)),rockMat);lanternBoulder.position.set(1.48,0.33,-24.6);lanternBoulder.scale.set(1.2,0.72,1.0);group.add(lanternBoulder);

  const findGroups=new Map<string,THREE.Group>();
  const regFind=(id:string,pos:THREE.Vector3,make:(g:THREE.Group)=>void)=>{
    const g=new THREE.Group();g.position.copy(pos);make(g);const spec=CELLAR_FINDS.find(v=>v.id===id)!;
    const hit=new THREE.Mesh(track(new THREE.BoxGeometry(0.58,0.58,0.58)),track(new THREE.MeshBasicMaterial({visible:false})));
    hit.position.y=0.18;hit.userData.interactive={type:'cellar_find',id,label:spec.labelRu} as InteractiveTarget;clickables.push(hit);g.add(hit);group.add(g);findGroups.set(id,g);
  };
  regFind('flask',new THREE.Vector3(3.45,0.05,-9.7),g=>{cyl(0.095,0.09,0.23,rust,[0,0.12,0],g,12);cyl(0.032,0.032,0.06,brass,[0,0.265,0],g,10);const h=new THREE.Mesh(track(new THREE.TorusGeometry(0.055,0.012,6,12)),brass);h.position.y=0.31;g.add(h);});
  regFind('coins',new THREE.Vector3(-9.35,0.04,-16.4),g=>{const sack=new THREE.Mesh(track(new THREE.SphereGeometry(0.14,14,10)),darkWood);sack.scale.set(1.15,0.82,1);sack.position.y=0.11;g.add(sack);const geo=track(new THREE.CylinderGeometry(0.033,0.033,0.012,12));for(let i=0;i<5;i++){const m=new THREE.Mesh(geo,brass);m.position.set(0.11+(i%3)*0.04,0.02,Math.floor(i/3)*0.045);g.add(m);}});
  regFind('lantern',new THREE.Vector3(1.48,0.62,-24.6),g=>{cyl(0.12,0.13,0.065,brass,[0,0.04,0],g,14);cyl(0.08,0.08,0.18,lightMat,[0,0.16,0],g,12);const cap=new THREE.Mesh(track(new THREE.ConeGeometry(0.12,0.1,12)),brass);cap.position.y=0.3;g.add(cap);const handle=new THREE.Mesh(track(new THREE.TorusGeometry(0.11,0.012,6,16,Math.PI)),brass);handle.position.y=0.37;g.add(handle);const light=new THREE.PointLight(0xffb43c,1.1,3.4,1.7);light.position.y=0.16;g.add(light);});
  regFind('diary',new THREE.Vector3(-1.32,0.55,-37.85),g=>{const cover=box(0.25,0.035,0.3,track(new THREE.MeshStandardMaterial({color:0x6d2623,roughness:0.86})),[0,0,0],g);cover.rotation.y=0.32;const pages=box(0.22,0.025,0.27,track(new THREE.MeshStandardMaterial({color:0xd9cfb6,roughness:0.9})),[0,0.025,0],g);pages.rotation.y=0.32;box(0.012,0.04,0.3,brass,[-0.1,0.002,0],g);});
  regFind('strongbox',new THREE.Vector3(-1.76,0.55,-38.12),g=>{box(0.42,0.27,0.29,iron,[0,0.14,0],g);const lid=box(0.43,0.08,0.3,track(new THREE.MeshStandardMaterial({color:0x46505a,metalness:0.72,roughness:0.48})),[0,0.31,0],g);lid.rotation.x=-0.06;box(0.065,0.1,0.035,brass,[0,0.17,0.16],g);});

  // Keep saved harvest indices 0–5 stable; the collectible count is unchanged.
  const nodeSpecs:{pos:THREE.Vector3;kind:'ore'|'mushroom'}[]=[
    {pos:new THREE.Vector3(-9.75,0.55,-17.3),kind:'ore'},{pos:new THREE.Vector3(-2.6,0.04,-20.5),kind:'mushroom'},
    {pos:new THREE.Vector3(1.45,0.52,-25.1),kind:'ore'},{pos:new THREE.Vector3(0.5,0.04,-33.2),kind:'mushroom'},
    {pos:new THREE.Vector3(0.45,0.55,-37.8),kind:'ore'},{pos:new THREE.Vector3(-2.65,0.04,-37.2),kind:'mushroom'},
  ];
  const nodes:THREE.Group[]=[],mushMat=track(new THREE.MeshStandardMaterial({color:0x7dd3fc,emissive:0x0e7490,emissiveIntensity:0.42,roughness:0.46}));
  nodeSpecs.forEach((n,index)=>{
    const g=new THREE.Group();g.position.copy(n.pos);
    if(n.kind==='ore'){crystalCluster(0,0,0,0.72,g);const light=new THREE.PointLight(0x38bdf8,0.55,2.5,1.8);light.position.y=0.2;g.add(light);}
    else for(let j=0;j<3;j++){cyl(0.018,0.024,0.14,rockMat,[(j-1)*0.09,0.07,(j%2)*0.06],g,7);const cap=new THREE.Mesh(track(new THREE.SphereGeometry(0.07,10,8)),mushMat);cap.scale.y=0.48;cap.position.set((j-1)*0.09,0.15,(j%2)*0.06);g.add(cap);}
    const hit=new THREE.Mesh(track(new THREE.BoxGeometry(0.65,0.65,0.65)),track(new THREE.MeshBasicMaterial({visible:false})));
    hit.position.y=0.18;hit.userData.interactive={type:'cellar_node',index,label:n.kind==='ore'?'Самородная жила (добыть)':'Светящийся гриб (собрать)'} as InteractiveTarget;clickables.push(hit);g.add(hit);group.add(g);nodes.push(g);
  });

  const dustGeo=track(new THREE.DodecahedronGeometry(0.025,0)),dustMat=track(new THREE.MeshBasicMaterial({color:0xb19b7e,transparent:true,opacity:0.55}));
  const dust:{mesh:THREE.Mesh;vy:number;life:number}[]=[];for(let i=0;i<36;i++){const mesh=new THREE.Mesh(dustGeo,dustMat);mesh.visible=false;group.add(mesh);dust.push({mesh,vy:0,life:0});}
  let dustTime=0;
  const syncCollectibles=(collected:string[],harvested:number[])=>{findGroups.forEach((g,id)=>g.visible=!collected.includes(id));nodes.forEach((g,i)=>g.visible=!harvested.includes(i));};
  const triggerCaveInDust=()=>{dustTime=2.6;const points:[[number,number],[number,number],[number,number]]=[[-1,-12],[2,-25],[-1,-38]];const [cx,cz]=points[Math.floor(Math.random()*points.length)];for(const p of dust){p.mesh.position.set(cx+(Math.random()-0.5)*3.2,2+Math.random()*1.2,cz+(Math.random()-0.5)*3.2);p.vy=-1.1-Math.random()*1.8;p.life=1.2+Math.random()*1.2;p.mesh.visible=true;}};
  const update=(dt:number,t:number)=>{
    beamMat.opacity=0.1+Math.sin(t*1.2)*0.018;pulley.rotation.x=Math.sin(t*0.55)*0.08;chain.rotation.z=Math.sin(t*0.8)*0.07;
    for(const water of waters){const ring=water.children[0] as THREE.Mesh|undefined;if(!ring)continue;const pulse=0.94+0.06*Math.sin(t*1.7+Number(ring.userData.phase??0));ring.scale.setScalar(pulse);(ring.material as THREE.MeshBasicMaterial).opacity=0.12+0.12*pulse;}
    if(dustTime>0){dustTime=Math.max(0,dustTime-dt);for(const p of dust){if(!p.mesh.visible)continue;p.life-=dt;p.mesh.position.y+=p.vy*dt;p.mesh.rotation.x+=dt*3.2;p.mesh.rotation.z+=dt*2.1;if(p.life<=0||p.mesh.position.y<0.03)p.mesh.visible=false;}}
  };
  return {group,clickables,syncCollectibles,triggerCaveInDust,update,dispose:()=>disposables.forEach(v=>v.dispose())};
}
