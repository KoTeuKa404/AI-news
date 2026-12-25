import * as THREE from 'three';
import workflowData from './workflows.json';
import './styles.css';

type Category = 'source'|'ai'|'decision'|'api'|'logic'|'other';
type NodeInfo = {id:number;name:string;category:Category;type:string;x:number;y:number};
type LinkInfo = {from:number;to:number;branch:number;auxiliary:boolean};
type Workflow = {id:string;title:string;nodes:NodeInfo[];edges:LinkInfo[]};
const flows = workflowData as Workflow[];
const colors:Record<Category,number> = {
  source:0x56d7c5, ai:0xbf8cff, decision:0xf5bd69,
  api:0x68b6ff, logic:0xf18f9d, other:0xa6b2c9
};
const labels:Record<Category,string> = {
  source:'TRIGGERS & SOURCES', ai:'AI PROCESSING', decision:'DECISIONS',
  api:'HTTP & SERVICES', logic:'LOGIC & TRANSFORM', other:'OTHER'
};
const $ = <T extends HTMLElement>(id:string) => {
  const el=document.getElementById(id);
  if (!el) throw new Error('Missing element '+id);
  return el as T;
};
const canvasHost=$<HTMLDivElement>('canvas');
const scene= new THREE.Scene();
scene.background=new THREE.Color(0xf4f4f5);
const camera = new THREE.PerspectiveCamera(50,1,0.1,3000);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
canvasHost.append(renderer.domElement);
scene.add(new THREE.AmbientLight(0xffffff,1.6));
const light=new THREE.PointLight(0x68b6ff,80,160);
light.position.set(0,0,32);
scene.add(light);
const group=new THREE.Group();
scene.add(group);
const raycaster=new THREE.Raycaster();
const mouse=new THREE.Vector2();
const clickables:THREE.Object3D[]=[];
const nodeObjects=new Map<number,THREE.Mesh>();
const links:{curve:THREE.CatmullRomCurve3;particle:THREE.Mesh;offset:number}[]=[];
const starPoints=Float32Array.from({length:900},(_,i)=>{
  const n=Math.sin(i*31.68+13.4)*19231.278;
  return (n-Math.floor(n)-0.5)*220;
});
const starsGeometry=new THREE.BufferGeometry();
starsGeometry.setAttribute('position',new THREE.BufferAttribute(starPoints,3));
const stars=new THREE.Points(starsGeometry,new THREE.PointsMaterial({color:0x304364,size:0.11,transparent:true,opacity:0.75}));
stars.position.z=-24;

const grid=new THREE.GridHelper(240,240,0xd8d8dc,0xe4e4e7);grid.rotation.x=Math.PI/2;grid.position.z=-1.5;scene.add(grid);
const nodeGeometry=new THREE.BoxGeometry(0.62,0.62,0.055);
const particleGeometry=new THREE.SphereGeometry(0.035,8,8);
const shellMaterial=new THREE.MeshStandardMaterial({color:0xffffff,metalness:0,roughness:1,emissive:0xffffff,emissiveIntensity:0.85});
const edgeMaterial=new THREE.LineBasicMaterial({color:0x8d929b,transparent:true,opacity:0.75});
const auxMaterial=new THREE.LineDashedMaterial({color:0x775b98,transparent:true,opacity:0.38,dashSize:0.22,gapSize:0.18});
let workflow=flows[0];
let selected:number|null=null;
let mode:'2d'|'3d'='2d';
let theta=0.32,phi=0.4,distance=70;
let target=new THREE.Vector3();
let pointerStart={x:0,y:0,moved:false};
let dragging=false;
let playing=true;
let frame=0;
function colorCSS(c:Category){return '#'+colors[c].toString(16).padStart(6,'0');}
function textureLabel(value:string) {
  const c=document.createElement('canvas');c.width=640;c.height=112;
  const context=c.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.clearRect(0,0,c.width,c.height);
  context.fillStyle='#414244';context.font='600 37px Inter, Segoe UI, Arial, sans-serif';
  const text=value.length>29?value.slice(0,27)+'…':value;
  context.textAlign='center';context.fillText(text,320,61,604);
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false});
  const sprite=new THREE.Sprite(material);
  sprite.scale.set(2.6,0.46,1);
  return sprite;
}
function position(n:NodeInfo){
  const level=n.category==='ai'?0.85:n.category==='decision'?0.48:n.category==='source'?0.26:0;
  return new THREE.Vector3(n.x/195,-n.y/195,mode==='2d'?0:level);
}
function disposeGroup(){
  group.traverse(obj=>{
    if (obj instanceof THREE.Line || obj instanceof THREE.Points) obj.geometry.dispose();
    if (obj instanceof THREE.Sprite){obj.material.map?.dispose();obj.material.dispose();}
    if (obj instanceof THREE.Mesh && obj.geometry!==nodeGeometry && obj.geometry!==particleGeometry) obj.geometry.dispose();
    if (obj instanceof THREE.Mesh && obj.material!==shellMaterial && obj.material!==edgeMaterial && obj.material!==auxMaterial){
      const m=obj.material;if (!Array.isArray(m))m.dispose();
    }
  });
  group.clear();clickables.length=0;nodeObjects.clear();links.length=0;
}
function renderWorkflow(){
  disposeGroup();selected=null;
  const normalized=new Map<number,THREE.Vector3>();
  workflow.nodes.forEach(n=>normalized.set(n.id,position(n)));
  for(const e of workflow.edges){
    const a=normalized.get(e.from), b=normalized.get(e.to);
    if(!a||!b)continue;
    const dx=b.x-a.x;
    const lift=mode==='2d'?0:Math.max(0.17,Math.min(1.35,Math.abs(dx)*0.06));
    const points=[
      a.clone().add(new THREE.Vector3(0.34,0,0)),
      a.clone().lerp(b,0.35).add(new THREE.Vector3(0,-0.16,lift)),
      a.clone().lerp(b,0.7).add(new THREE.Vector3(0,0.16,lift)),
      b.clone().add(new THREE.Vector3(-0.34,0,0))
    ];
    const curve=new THREE.CatmullRomCurve3(points);
    const geometry=new THREE.BufferGeometry().setFromPoints(curve.getPoints(25));
    const line=new THREE.Line(geometry,e.auxiliary?auxMaterial:edgeMaterial);
    if(e.auxiliary)line.computeLineDistances();
    group.add(line);
    if(!e.auxiliary){
      const particle=new THREE.Mesh(particleGeometry,new THREE.MeshBasicMaterial({color:0xff6d5a}));
      group.add(particle);
      links.push({curve,particle,offset:Math.random()});
    }
  }
  for (const n of workflow.nodes){
    const pos=normalized.get(n.id)!;
    const mesh=new THREE.Mesh(nodeGeometry,shellMaterial.clone());
    mesh.position.copy(pos);mesh.userData.node=n.id;
    const rim=new THREE.Mesh(new THREE.BoxGeometry(0.65,0.65,0.025),new THREE.MeshBasicMaterial({color:0xc9c9ce}));
    rim.position.z=-0.025;mesh.add(rim);
    const glyph=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.TextureLoader().load(import.meta.env.BASE_URL+'icons/'+n.type+'.svg',t=>{t.colorSpace=THREE.SRGBColorSpace}),transparent:true,depthTest:false}));
    glyph.position.set(0,0,0.12);glyph.scale.set(0.40,0.40,1);mesh.add(glyph);
    for(const side of [-1,1]){
      const port=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),new THREE.MeshBasicMaterial({color:0x9eafc1}));
      port.position.set(side*0.34,0,0.05);mesh.add(port);
    }
    const sprite=textureLabel(n.name);
    sprite.position.set(0,-0.48,0.12);sprite.scale.set(1.35,0.24,1);
    mesh.add(sprite);
    group.add(mesh);clickables.push(mesh);nodeObjects.set(n.id,mesh);
  }
  $('nodecount').textContent=String(workflow.nodes.length);
  $('edgecount').textContent=String(workflow.edges.length);
  const legend=$('legend');legend.replaceChildren();
  const counts=new Map<Category,number>();
  for(const n of workflow.nodes)counts.set(n.category,(counts.get(n.category)||0)+1);
  for(const [cat,count] of counts){
    const row=document.createElement('div');row.className='legendrow';
    const dot=document.createElement('span');dot.className='key';dot.style.background=colorCSS(cat);
    const caption=document.createElement('span');caption.textContent=labels[cat];
    const val=document.createElement('b');val.textContent=String(count);
    row.append(dot,caption,val);legend.append(row);
  }
  const xs=workflow.nodes.map(n=>n.x/195),ys=workflow.nodes.map(n=>-n.y/195);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  target.set((minX+maxX)/2,(minY+maxY)/2,0);
  const aspect=Math.max(0.3,canvasHost.clientWidth/Math.max(1,canvasHost.clientHeight));
  distance=Math.max(5,Math.max((maxX-minX+3)/aspect,maxY-minY+3)/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.25);
  theta=0.24;phi=mode==='2d'?0:0.16;
  showInspector();
}
function cameraUpdate(){
  const s=Math.sin(phi);
  camera.position.set(target.x+distance*s*Math.cos(theta),target.y+distance*s*Math.sin(theta),target.z+distance*Math.cos(phi));
  camera.lookAt(target);
}
function showInspector(){
  const panel=$('inspector');panel.replaceChildren();
  if(selected===null){
    const empty=document.createElement('div');empty.className='empty';
    empty.innerHTML='<div class="crosshair">⊹</div><strong>No node selected</strong><p>Select any node to see its role and graph connections.</p>';
    panel.append(empty);return;
  }
  const n=workflow.nodes.find(n=>n.id===selected);
  if(!n)return;
  const tag=document.createElement('div');tag.className='inspector-tag';tag.textContent=labels[n.category];tag.style.color=colorCSS(n.category);
  const title=document.createElement('h3');title.textContent=n.name;
  const details=document.createElement('p');details.textContent='This '+labels[n.category].toLowerCase()+' node is part of the original exported n8n architecture.';
  const incoming=workflow.edges.filter(e=>e.to===n.id).length;
  const outgoing=workflow.edges.filter(e=>e.from===n.id).length;
  const connections=document.createElement('div');connections.className='connections';
  connections.textContent=incoming+' incoming  ·  '+outgoing+' outgoing';
  panel.append(tag,title,details,connections);
}
function selectNode(id:number|null){
  selected=id;
  for(const [nodeId,mesh] of nodeObjects){
    const m=mesh.material as THREE.MeshStandardMaterial;
    m.emissive.setHex(nodeId===id?0xffe0da:0xffffff);
    m.emissiveIntensity=0.85;
  }
  showInspector();
}
function pick(event:PointerEvent){
  const r=renderer.domElement.getBoundingClientRect();
  mouse.set(((event.clientX-r.left)/r.width)*2-1,-((event.clientY-r.top)/r.height)*2+1);
  raycaster.setFromCamera(mouse,camera);
  const hit=raycaster.intersectObjects(clickables,false)[0];
  return hit?.object.userData.node as number|undefined;
}
renderer.domElement.addEventListener('pointerdown',e=>{
  dragging=true;pointerStart={x:e.clientX,y:e.clientY,moved:false};
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(!dragging)return;
  const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;
  if(Math.abs(dx)+Math.abs(dy)>3)pointerStart.moved=true;
  if(!(e.buttons & 2)||mode==='2d'){
    const factor=2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,canvasHost.clientHeight);
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    target.addScaledVector(right,-dx*factor).addScaledVector(up,dy*factor);
  }else{
    theta-=dx*0.006;
    phi=THREE.MathUtils.clamp(phi+dy*0.005,0.02,1.35);
  }
  pointerStart.x=e.clientX;pointerStart.y=e.clientY;
});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!dragging)return;
  dragging=false;
  if(!pointerStart.moved && e.button===0)selectNode(pick(e)??null);
});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{
  e.preventDefault();distance=THREE.MathUtils.clamp(distance*Math.exp(e.deltaY*0.0009),3,700);
},{passive:false});
$('workflow').addEventListener('change',()=>{
  const value=($<HTMLSelectElement>('workflow')).value;
  workflow=flows.find(f=>f.id===value)||flows[0];
  renderWorkflow();
});
function setMode(next:'2d'|'3d'){
  mode=next;
  $('mode2d').setAttribute('aria-pressed',String(mode==='2d'));
  $('mode3d').setAttribute('aria-pressed',String(mode==='3d'));
  renderWorkflow();
  $('scene').querySelector('.scene-help')!.textContent=mode==='2d'?'DRAG TO PAN · SCROLL TO ZOOM · SELECT A NODE':'LEFT DRAG TO PAN · RIGHT DRAG TO ORBIT · SCROLL TO ZOOM';
}
$('mode2d').addEventListener('click',()=>setMode('2d'));
$('mode3d').addEventListener('click',()=>setMode('3d'));
$('reset').addEventListener('click',()=>renderWorkflow());
const observer=new ResizeObserver(()=>{
  const w=Math.max(1,canvasHost.clientWidth),h=Math.max(1,canvasHost.clientHeight);
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
});observer.observe(canvasHost);
document.addEventListener('visibilitychange',()=>{playing=!document.hidden;});
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const t=clock.getElapsedTime();frame++;
  cameraUpdate();
  if(playing){
    links.forEach((l,i)=>{
      l.particle.position.copy(l.curve.getPoint((t*0.115+l.offset+i*0.013)%1));
    });
  }
  renderer.render(scene,camera);
}
setMode('2d');animate();
