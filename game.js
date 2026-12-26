const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const roleBanner = document.getElementById('roleBanner');
const roleTitle = document.getElementById('roleTitle');
const roleText = document.getElementById('roleText');
const timerEl = document.getElementById('timer');
const hidersEl = document.getElementById('hiders');
const foundToast = document.getElementById('foundToast');
const foundName = document.getElementById('foundName');
const interact = document.getElementById('interact');
const gameOver = document.getElementById('gameOver');

let W=0,H=0,scale=1,gameTime=60,last=0,running=false,round=1,won=false;
const keys={};
const player={x:260,y:300,r:12,role:'hider',angle:0};
let hiders=[],obstacles=[],decor=[],particles=[];
const names=['Milo','Nova','Bean','Lulu','Otis','Ziggy','Pip','Bibi','Teddy','Mochi','Cleo','Finn','Poppy','Bo','Nico','Wren','Juno','Ivy'];

function resize(){
  const dpr=Math.min(devicePixelRatio||1,2); const r=canvas.getBoundingClientRect();
  W=r.width;H=r.height;canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
  buildMap();
}
function rect(x,y,w,h,c){obstacles.push({x,y,w,h,c});}
function buildMap(){
  obstacles=[];decor=[];
  rect(0,0,W,22,'#68765f'); rect(0,H-22,W,22,'#68765f'); rect(0,0,22,H,'#68765f'); rect(W-22,0,22,H,'#68765f');
  const mw=Math.max(420,Math.min(W*.72,900)); const mh=Math.max(300,Math.min(H*.72,560));
  const ox=(W-mw)/2,oy=(H-mh)/2;
  rect(ox,oy,mw,12,'#bfaa82'); rect(ox,oy+mh-12,mw,12,'#bfaa82'); rect(ox,oy,12,mh,'#bfaa82'); rect(ox+mw-12,oy,12,mh,'#bfaa82');
  rect(ox+150,oy+70,210,16,'#cbb98f'); rect(ox+150,oy+70,16,150,'#cbb98f');
  rect(ox+430,oy+55,130,16,'#cbb98f'); rect(ox+430,oy+55,16,210,'#cbb98f');
  rect(ox+240,oy+300,220,16,'#cbb98f'); rect(ox+444,oy+300,16,130,'#cbb98f');
  rect(ox+650,oy+150,190,16,'#cbb98f'); rect(ox+824,oy+150,16,160,'#cbb98f');
  rect(ox+80,oy+270,110,16,'#cbb98f'); rect(ox+80,oy+270,16,120,'#cbb98f');
  rect(ox+550,oy+380,150,16,'#cbb98f');
  for(let i=0;i<30;i++) decor.push({x:30+Math.random()*(W-60),y:40+Math.random()*(H-80),r:2+Math.random()*5,c:Math.random()>.5?'#7f916f':'#b7b58c'});
  if(!hiders.length) return;
}
function reset(){
  player.x=W*.5;player.y=H*.58;player.role=Math.random()<.5?'hider':'seeker';
  hiders=[];
  const count=18;
  for(let i=0;i<count;i++){
    let x,y,tries=0;
    do{x=70+Math.random()*Math.max(100,W-140);y=70+Math.random()*Math.max(100,H-140);tries++}while(collides({x,y,r:12})&&tries<100);
    hiders.push({x,y,r:10,name:names[i],alive:true,angle:Math.random()*6.28,phase:Math.random()*6.28});
  }
  gameTime=60;won=false;running=false;gameOver.classList.remove('show');roleBanner.classList.remove('hidden');
  roleTitle.innerHTML=player.role==='seeker'?'YOU ARE A <em>SEEKER</em>':'YOU ARE A <em>HIDER</em>';
  roleText.textContent=player.role==='seeker'?'Find every hider before the clock reaches zero.':'Stay hidden and avoid the seekers until time runs out.';
  updateHud();
  setTimeout(()=>{roleBanner.classList.add('hidden');running=true;last=performance.now()},2200);
}
function collides(o){for(const r of obstacles){if(o.x+o.r>r.x&&o.x-o.r<r.x+r.w&&o.y+o.r>r.y&&o.y-o.r<r.y+r.h)return true}return o.x-o.r<0||o.x+o.r>W||o.y-o.r<0||o.y+o.r>H}
function update(dt,t){
  if(!running)return;
  gameTime-=dt;if(gameTime<=0){gameTime=0;endGame(false)}
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(dx||dy){const l=Math.hypot(dx,dy);dx/=l;dy/=l;player.angle=Math.atan2(dy,dx);const nx=player.x+dx*190*dt,ny=player.y+dy*190*dt; if(!collides({x:nx,y:player.y,r:player.r}))player.x=nx;if(!collides({x:player.x,y:ny,r:player.r}))player.y=ny}
  let nearest=Infinity,nearHider=null;
  for(const h of hiders){if(!h.alive)continue;
    h.angle+=((t*.00025+h.phase)%6.28-h.angle)*.01;
    const d=Math.hypot(player.x-h.x,player.y-h.y);if(d<nearest){nearest=d;nearHider=h}
  }
  interact.classList.toggle('show',player.role==='seeker'&&nearest<38&&nearHider);
  updateHud();
}
function tag(){
  if(!running||player.role!=='seeker')return;
  let found=null,best=50;
  for(const h of hiders){if(h.alive){const d=Math.hypot(player.x-h.x,player.y-h.y);if(d<best){best=d;found=h}}}
  if(found){found.alive=false;for(let i=0;i<18;i++)particles.push({x:found.x,y:found.y,vx:(Math.random()-.5)*150,vy:(Math.random()-.5)*150,life:1});foundName.textContent=found.name;foundToast.classList.add('show');setTimeout(()=>foundToast.classList.remove('show'),1400);updateHud();if(hiders.every(h=>!h.alive))endGame(true)}
}
function updateHud(){const alive=hiders.filter(h=>h.alive).length;hidersEl.textContent=String(alive).padStart(2,'0');const m=Math.floor(gameTime/60),s=Math.ceil(gameTime%60);timerEl.textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function endGame(seekerWin){running=false;won=seekerWin;document.getElementById('overKicker').textContent=seekerWin?'ROUND COMPLETE':'TIME IS UP';document.getElementById('overTitle').textContent=seekerWin?'ALL HIDERS FOUND':'HIDERS ESCAPED';document.getElementById('overText').textContent=seekerWin?'The seekers win this round.':'The hiders win this round.';gameOver.classList.add('show')}
function drawCharacter(x,y,role,angle,active=true){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle||0);
  ctx.fillStyle='rgba(23,32,53,.18)';ctx.beginPath();ctx.ellipse(0,13,13,5,0,0,Math.PI*2);ctx.fill();
  ctx.rotate(-(angle||0));
  ctx.fillStyle=role==='seeker'?'#ef5a43':'#f2bd59';ctx.strokeStyle='#172035';ctx.lineWidth=3;
  ctx.beginPath();ctx.roundRect(-11,-14,22,28,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f1d2a8';ctx.beginPath();ctx.arc(0,-13,9,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#172035';ctx.beginPath();ctx.arc(-3,-15,1.4,0,7);ctx.arc(3,-15,1.4,0,7);ctx.fill();
  ctx.restore();
}
function draw(t){
  ctx.clearRect(0,0,W,H);ctx.fillStyle='#9fac91';ctx.fillRect(0,0,W,H);
  // subtle ground grid
  ctx.strokeStyle='rgba(23,32,53,.07)';ctx.lineWidth=1;for(let x=25;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=25;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
  for(const d of decor){ctx.fillStyle=d.c;ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,7);ctx.fill()}
  for(const r of obstacles){ctx.fillStyle=r.c;ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeStyle='#172035';ctx.lineWidth=3;ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(r.x+5,r.y+5,Math.max(0,r.w-10),4)}
  for(const h of hiders)if(h.alive)drawCharacter(h.x,h.y,'hider',h.angle);
  drawCharacter(player.x,player.y,player.role,player.angle);
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=.025;p.x+=p.vx*.016;p.y+=p.vy*.016;ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle='#ffcf67';ctx.fillRect(p.x,p.y,5,5);ctx.globalAlpha=1;if(p.life<=0)particles.splice(i,1)}
}
function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt,t);draw(t);requestAnimationFrame(loop)}
window.addEventListener('resize',()=>{resize();if(!hiders.length)reset()});
window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.code==='Space'){e.preventEvent;tag()}});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
document.querySelectorAll('.dpad button').forEach(b=>{const k=b.dataset.key;const on=e=>{e.preventDefault();keys[k]=true};const off=e=>{e.preventDefault();keys[k]=false};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off)});
document.getElementById('actionBtn').addEventListener('pointerdown',tag);
document.getElementById('restartBtn').addEventListener('click',()=>{round++;document.getElementById('roundNum').textContent=round;reset()});
document.getElementById('soundBtn').addEventListener('click',e=>{e.currentTarget.textContent=e.currentTarget.textContent==='♪'?'×':'♪'});
resize();reset();requestAnimationFrame(loop);
