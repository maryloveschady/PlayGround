import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import { Crosshair, Users, Timer, Shield, Zap, RotateCcw, RotateCw, Target } from 'lucide-react';
import './style.css';

function App(){
 const host=useRef(null), game=useRef(null);
 const [hud,setHud]=useState({hp:100,ammo:30,reserve:90,score:0,kills:0,deaths:0,time:150,weapon:'RIFLE'});
 const [paused,setPaused]=useState(true),[started,setStarted]=useState(false),[over,setOver]=useState(false);
 const [feedback,setFeedback]=useState(''),[damage,setDamage]=useState(false),[hit,setHit]=useState(false);

 useEffect(()=>{
  const el=host.current;
  const scene=new THREE.Scene(); scene.background=new THREE.Color(0x91a0a5); scene.fog=new THREE.Fog(0x91a0a5,35,75);
  const camera=new THREE.PerspectiveCamera(74,el.clientWidth/el.clientHeight,.1,100); camera.rotation.order='YXZ';
  const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setSize(el.clientWidth,el.clientHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; el.appendChild(renderer.domElement);
  const hemi=new THREE.HemisphereLight(0xddeeff,0x4a5147,2); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff1d2,2.4); sun.position.set(-15,30,10); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);

  const mat=(c,r=.0)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(70,70),mat(0x77766d)); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
  for(let i=-30;i<=30;i+=5){const g=new THREE.Mesh(new THREE.PlaneGeometry(.06,70),mat(i%10===0?0x9a9a90:0x85867d));g.rotation.x=-Math.PI/2;g.position.set(i,.012,0);scene.add(g);const g2=g.clone();g2.geometry=new THREE.PlaneGeometry(70,.06);g2.position.set(0,.013,i);scene.add(g2)}
  const walls=[]; const collider=(mesh)=>{scene.add(mesh);walls.push(mesh);};
  function box(x,y,z,w,h,d,c,rot=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.rotation.y=rot;m.castShadow=true;m.receiveShadow=true;collider(m);return m}
  box(0,2.5,-35,70,5,1,0x62675f); box(0,2.5,35,70,5,1,0x62675f); box(-35,2.5,0,1,5,70,0x62675f); box(35,2.5,0,1,5,70,0x62675f);
  box(-17,2,-13,11,4,9,0xb4aa92); box(-17,4,-13,11,.8,9,0x6d715f);
  box(16,2,12,12,4,9,0x9d9b8c); box(16,4,12,12,.8,9,0x62685d);
  box(0,1.7,-8,5,3.4,5,0xaaa68f); box(0,3.5,-8,5,.5,5,0x696b60);
  box(-8,1.2,5,5,2.4,2,0x777f78); box(8,1.2,-1,5,2.4,2,0x777f78);
  for(const [x,z] of [[-25,10],[25,-12],[13,-24],[-5,20],[21,24]])box(x,1,z,3,2,3,0x987247);
  const bombPad=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,.12,32),mat(0xc89a3b));bombPad.position.set(25,.07,24);bombPad.receiveShadow=true;scene.add(bombPad);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(5,2,.15),mat(0xb7b1a1));sign.position.set(25,1,26.4);scene.add(sign);

  const bots=[]; const botColors=[0x5a3d31,0x714b38,0x4e4540];
  function spawnBot(i){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.9,1.3,.6),mat(botColors[i%3]));body.position.y=1.35;body.castShadow=true;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.35,12,8),mat(0xb69a78));head.position.y=2.35;g.add(head);g.position.set(-22+i*8,0,-24+(i%2)*6);g.userData={hp:100,alive:true,dir:Math.random()*6};scene.add(g);bots.push(g)}
  for(let i=0;i<6;i++)spawnBot(i);

  const player={pos:new THREE.Vector3(0,1.7,28),yaw:Math.PI,pitch:0,keys:{},hp:100,ammo:30,reserve:90,kills:0,deaths:0,fireCd:0,recoil:0,damageTimer:0};camera.position.copy(player.pos);
  const weapon=new THREE.Group();
  const rifle=new THREE.Mesh(new THREE.BoxGeometry(.12,.14,.85),mat(0x242826));rifle.position.set(.42,-.38,-.75);weapon.add(rifle);
  const stock=new THREE.Mesh(new THREE.BoxGeometry(.18,.22,.45),mat(0x3a403c));stock.position.set(.42,-.34,-.25);weapon.add(stock);
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.55,10),mat(0x171a19));barrel.position.set(.42,-.33,-1.18);barrel.rotation.x=Math.PI/2;weapon.add(barrel);
  const muzzle=new THREE.Mesh(new THREE.ConeGeometry(.11,.25,8),new THREE.MeshBasicMaterial({color:0xffd75a,transparent:true,opacity:0}));muzzle.position.set(.42,-.33,-1.48);muzzle.rotation.x=-Math.PI/2;weapon.add(muzzle);camera.add(weapon);scene.add(camera);

  let ray=new THREE.Raycaster(), elapsed=150, last=performance.now(), frame, feedbackTimer;
  function collides(p){for(const w of walls){const b=new THREE.Box3().setFromObject(w);if(b.expandByScalar(.38).containsPoint(p))return true}return p.x<-33||p.x>33||p.z<-33||p.z>33}
  function reload(){if(player.reserve<=0||player.ammo===30)return;const n=Math.min(30-player.ammo,player.reserve);player.ammo+=n;player.reserve-=n;setFeedback('RELOADED');clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>setFeedback(''),700)}
  function shoot(){if(player.fireCd>0||player.ammo<=0)return;player.fireCd=.09;player.ammo--;player.recoil=.045;muzzle.material.opacity=1;setHit(false);
   const dir=new THREE.Vector3();camera.getWorldDirection(dir);ray.set(camera.position,dir);const hits=ray.intersectObjects(bots.filter(b=>b.userData.alive).map(b=>b.children).flat(),false);
   if(hits.length){const bot=hits[0].object.parent;bot.userData.hp-=34;setHit(true);setTimeout(()=>setHit(false),130);
    if(bot.userData.hp<=0){bot.userData.alive=false;bot.visible=false;player.kills++;setFeedback('ELIMINATION');clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>setFeedback(''),900);setTimeout(()=>{bot.visible=true;bot.userData.alive=true;bot.userData.hp=100;bot.position.set((Math.random()-.5)*50,0,-20-Math.random()*10)},3000)}
   }
  }
  const kd=e=>{player.keys[e.code]=true;if(e.code==='KeyR')reload();if(e.code==='Escape')setPaused(p=>!p)};const ku=e=>player.keys[e.code]=false;
  window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);
  const mouse=e=>{if(document.pointerLockElement===el&&!over){player.yaw-=e.movementX*.0022;player.pitch=Math.max(-1.2,Math.min(1.2,player.pitch-e.movementY*.0018))}};document.addEventListener('mousemove',mouse);
  const click=e=>{if(document.pointerLockElement===el)shoot()};renderer.domElement.addEventListener('mousedown',click);el.addEventListener('click',()=>{if(!over&&!paused)el.requestPointerLock()});

  function animate(now){frame=requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;
   if(!paused&&!over){elapsed-=dt;if(elapsed<=0){elapsed=0;setOver(true)}
    const speed=(player.keys.ShiftLeft?7:4.5)*dt;const f=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));const r=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));let move=new THREE.Vector3();if(player.keys.KeyW)move.add(f);if(player.keys.KeyS)move.sub(f);if(player.keys.KeyD)move.add(r);if(player.keys.KeyA)move.sub(r);if(move.length())move.normalize().multiplyScalar(speed);
    const np=player.pos.clone().add(new THREE.Vector3(move.x,0,move.z));if(!collides(np))player.pos.copy(np);camera.position.copy(player.pos);camera.rotation.set(player.pitch,player.yaw,0);
    player.fireCd-=dt;player.recoil=Math.max(0,player.recoil-dt*.12);muzzle.material.opacity=Math.max(0,muzzle.material.opacity-dt*8);
    weapon.position.y=Math.sin(now*.012)*.008-player.recoil;weapon.rotation.z=(player.keys.KeyA?-.02:player.keys.KeyD?.02:0);
    bots.forEach((b,i)=>{if(!b.userData.alive)return;const d=b.position.distanceTo(player.pos);if(d<18&&Math.random()<dt*.8){const to=player.pos.clone().sub(b.position).setY(0).normalize();b.position.add(to.multiplyScalar(dt*.65));if(d<10&&Math.random()<dt*.35){player.hp-=5;player.damageTimer=.18;setDamage(true);setTimeout(()=>setDamage(false),180);if(player.hp<=0){player.deaths++;player.hp=100;player.pos.set(0,1.7,28);setFeedback('RESPAWNED');clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>setFeedback(''),900)}}}else{b.userData.dir+=dt*.3;b.position.x+=Math.cos(b.userData.dir)*dt*.5;b.position.z+=Math.sin(b.userData.dir)*dt*.5}b.lookAt(player.pos.x,b.position.y,player.pos.z)});
   }else{camera.position.copy(player.pos);camera.rotation.set(player.pitch,player.yaw,0)}
   setHud({hp:player.hp,ammo:player.ammo,reserve:player.reserve,score:player.kills*100-player.deaths*50,kills:player.kills,deaths:player.deaths,time:Math.ceil(elapsed),weapon:'RIFLE'});renderer.render(scene,camera)
  }
  game.current={shoot,reload,setMove:(code,on)=>player.keys[code]=on,setAim:(x,y)=>{player.yaw-=x*.004;player.pitch=Math.max(-1.2,Math.min(1.2,player.pitch-y*.003))},reset(){elapsed=150;player.hp=100;player.ammo=30;player.reserve=90;player.kills=0;player.deaths=0;player.pos.set(0,1.7,28);setOver(false);setPaused(false)}};animate(performance.now());
  const resize=()=>{camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight)};window.addEventListener('resize',resize);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('resize',resize);renderer.dispose();el.removeChild(renderer.domElement)};
 },[]);

 function begin(){setStarted(true);setPaused(false);if(!matchMedia('(pointer: coarse)').matches)host.current.requestPointerLock()}
 function movePad(e){const r=e.currentTarget.getBoundingClientRect();const t=e.touches[0];const dx=(t.clientX-(r.left+r.width/2))/(r.width/2);const dy=(t.clientY-(r.top+r.height/2))/(r.height/2);game.current.setMove('KeyW',dy<-.25);game.current.setMove('KeyS',dy>.25);game.current.setMove('KeyA',dx<-.25);game.current.setMove('KeyD',dx>.25)}
 function aimZone(e){const t=e.touches[0];const d=e.currentTarget;if(d._last){game.current.setAim(t.clientX-d._last.x,t.clientY-d._last.y)}d._last={x:t.clientX,y:t.clientY}}
 function stopAim(e){e.currentTarget._last=null}

 return <main>
  <div ref={host} className="game"></div>
  {damage&&<div className="damageFlash"/>}{hit&&<div className="hitMarker"><Crosshair size={38}/></div>}{feedback&&<div className="feedback">{feedback}</div>}
  {started&&<><div className="topbar"><div className="team blue"><Shield size={16}/> STRIKE</div><div className="timer"><Timer size={16}/>{String(Math.floor(hud.time/60)).padStart(2,'0')}:{String(hud.time%60).padStart(2,'0')}</div><div className="team red">HOSTILES <Users size={16}/></div></div>
   <div className="cross"><Crosshair size={28}/></div>
   <div className="hud"><div className="stat hp"><span>HP</span><b>{hud.hp}</b><i style={{width:`${hud.hp}%`}}/></div><div className="ammo"><b>{hud.ammo}</b><span>/ {hud.reserve}</span><small>{hud.weapon}</small></div></div>
   <div className="score"><span><b>{hud.kills}</b> KILLS</span><span><b>{hud.deaths}</b> DEATHS</span></div>
   <div className="touchControls">
    <div className="movePad" onTouchMove={movePad} onTouchEnd={()=>['KeyW','KeyA','KeyS','KeyD'].forEach(k=>game.current.setMove(k,false))}><div><span/></div></div>
    <div className="touchActions"><button className="reload" onPointerDown={()=>game.current.reload()}><RotateCw size={21}/></button><button className="fire" onPointerDown={()=>game.current.shoot()}><Target size={30}/></button></div>
   </div>
   <div className="aimZone" onTouchMove={aimZone} onTouchEnd={stopAim}/>
  </>}
  {!started&&<section className="menu"><div className="brand"><small>TACTICAL SIMULATION</small><h1>STRIKE<br/><i>ARENA</i></h1></div><div className="menuCard"><div className="mode"><span>01</span><div><small>GAME MODE</small><b>TEAM ELIMINATION</b></div></div><div className="mode"><span>02</span><div><small>MAP</small><b>DUSTOUT POST</b></div></div><button onClick={begin}>DEPLOY <Zap size={18}/></button><p>WASD Move · Mouse Aim · Click Fire · R Reload · Shift Sprint</p></div></section>}
  {paused&&started&&!over&&<div className="pause" onClick={()=>{setPaused(false);if(!matchMedia('(pointer: coarse)').matches)host.current.requestPointerLock()}}><span>CLICK TO RESUME</span></div>}
  {over&&<section className="menu end"><div className="brand"><small>MATCH COMPLETE</small><h1>ROUND<br/><i>OVER</i></h1></div><div className="menuCard"><h2>{hud.kills} ELIMINATIONS</h2><div className="result"><span><b>{hud.score}</b>SCORE</span><span><b>{hud.deaths}</b>DEATHS</span></div><button onClick={()=>game.current.reset()}><RotateCcw size={18}/> PLAY AGAIN</button></div></section>}
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
