(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const titleEl = document.getElementById('title');
  const descEl = document.getElementById('desc');
  const startBtn = document.getElementById('start');
  const countEl = document.getElementById('count');
  const promptEl = document.getElementById('prompt');

  let W=0,H=0,DPR=1,started=false,won=false,dead=false;
  let worldW=4200, camera=0, time=0;
  const keys={left:false,right:false,jump:false};
  const player={x:120,y:420,w:28,h:44,vx:0,vy:0,onGround:false,face:1,step:0};
  let memoriesCollected=0;

  const platforms=[
    {x:-100,y:610,w:700,h:120}, {x:690,y:610,w:520,h:120}, {x:1320,y:610,w:580,h:120},
    {x:2000,y:610,w:600,h:120}, {x:2700,y:610,w:420,h:120}, {x:3260,y:610,w:1100,h:120},
    {x:470,y:500,w:130,h:22}, {x:820,y:460,w:150,h:22}, {x:1050,y:390,w:130,h:22},
    {x:1420,y:500,w:150,h:22}, {x:1680,y:430,w:140,h:22}, {x:2100,y:480,w:170,h:22},
    {x:2380,y:395,w:150,h:22}, {x:2780,y:500,w:140,h:22}, {x:3020,y:425,w:160,h:22},
    {x:3380,y:490,w:150,h:22}, {x:3670,y:410,w:170,h:22}
  ];
  const memories=[
    {x:510,y:445,got:false}, {x:1130,y:335,got:false}, {x:1735,y:375,got:false},
    {x:2435,y:340,got:false}, {x:3740,y:355,got:false}
  ];
  const enemies=[
    {x:850,y:574,w:52,h:36,min:750,max:1160,dir:1,speed:42},
    {x:1450,y:574,w:52,h:36,min:1380,max:1810,dir:-1,speed:48},
    {x:2790,y:574,w:52,h:36,min:2740,max:3080,dir:1,speed:52}
  ];
  const gate={x:3980,y:430,w:86,h:180};

  function resize(){
    DPR=Math.min(devicePixelRatio||1,2); W=innerWidth; H=innerHeight;
    canvas.width=W*DPR; canvas.height=H*DPR; canvas.style.width=W+'px'; canvas.style.height=H+'px';
  }
  addEventListener('resize',resize); resize();

  function reset(){
    player.x=120; player.y=420; player.vx=0; player.vy=0; player.onGround=false;
    camera=0; memoriesCollected=0; countEl.textContent='0 / 5'; dead=false; won=false;
    memories.forEach(m=>m.got=false);
  }

  function rects(a,b){ return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y; }
  function worldScale(){ return H/720; }

  function update(dt){
    if(!started||won||dead) return;
    time+=dt;
    const left=keys.left, right=keys.right;
    const acc=left||right?1800:2400;
    if(left){player.vx-=acc*dt; player.face=-1}
    if(right){player.vx+=acc*dt; player.face=1}
    if(!left&&!right) player.vx*=Math.pow(.002,dt);
    player.vx=Math.max(-280,Math.min(280,player.vx));
    if(keys.jump&&player.onGround){player.vy=-620;player.onGround=false;}
    player.vy+=1450*dt;
    player.vy=Math.min(player.vy,850);

    player.x+=player.vx*dt;
    player.x=Math.max(0,Math.min(worldW-player.w,player.x));
    player.y+=player.vy*dt;
    player.onGround=false;
    for(const p of platforms){
      if(player.x+player.w>p.x&&player.x<p.x+p.w&&player.y+player.h>=p.y&&player.y+player.h-p.vy*dt<=p.y+12&&player.vy>=0){
        player.y=p.y-player.h; player.vy=0; player.onGround=true;
      }
    }
    if(player.y>760) die();

    for(const m of memories){
      if(!m.got&&Math.hypot(player.x-player.w/2-m.x,player.y+player.h/2-m.y)<55){m.got=true;memoriesCollected++;countEl.textContent=memoriesCollected+' / 5';}
    }
    for(const e of enemies){
      e.x+=e.dir*e.speed*dt;
      if(e.x<=e.min||e.x+e.w>=e.max)e.dir*=-1;
      if(rects(player,e)) die();
    }
    if(rects(player,gate)){
      if(memoriesCollected===memories.length){ win(); }
      else { promptEl.textContent='The gate needs '+(5-memoriesCollected)+' more memory'+(5-memoriesCollected===1?'':'ies'); promptEl.classList.add('show'); }
    } else promptEl.classList.remove('show');

    const target=player.x-W/(2*worldScale())*.45;
    camera+=(target-camera)*Math.min(1,dt*4);
    camera=Math.max(0,Math.min(worldW-W/worldScale(),camera));
  }

  function die(){
    dead=true; titleEl.textContent='Lost to the Memory'; descEl.textContent='The past took your shape. Return once more and try another path.'; startBtn.textContent='Try Again'; overlay.classList.remove('hidden');
  }
  function win(){
    won=true; titleEl.textContent='The Past Unmade'; descEl.textContent='You carried every memory across the ruin. The gate opens—and this time, you choose what follows.'; startBtn.textContent='Begin Again'; overlay.classList.remove('hidden');
  }

  function draw(){
    ctx.setTransform(DPR,0,0,DPR,0,0);
    ctx.clearRect(0,0,W,H);
    const s=worldScale();
    ctx.save(); ctx.scale(s,s);

    const viewW=W/s;
    const grad=ctx.createLinearGradient(0,0,0,720); grad.addColorStop(0,'#18121f');grad.addColorStop(.55,'#302438');grad.addColorStop(1,'#100b12');ctx.fillStyle=grad;ctx.fillRect(0,0,viewW,720);

    // moon and distant heavens
    ctx.globalAlpha=.8;ctx.fillStyle='#d9cba8';ctx.beginPath();ctx.arc(viewW*.82,130,58,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    ctx.fillStyle='#1d1722';ctx.beginPath();ctx.arc(viewW*.82-18,116,58,0,Math.PI*2);ctx.fill();

    ctx.save(); ctx.translate(-camera*.18,0);
    ctx.fillStyle='#17131d';
    for(let i=-2;i<10;i++){
      const bx=i*520;ctx.beginPath();ctx.moveTo(bx,610);ctx.lineTo(bx+120,400);ctx.lineTo(bx+160,610);ctx.fill();
      ctx.fillRect(bx+118,400,13,210);
    }
    ctx.restore();

    ctx.save();ctx.translate(-camera,0);
    // ruins and wall traces
    ctx.fillStyle='rgba(224,197,151,.025)';
    for(let x=0;x<worldW;x+=180){ctx.fillRect(x,250+(x%360)*.05,2,360)}

    for(const p of platforms){
      ctx.fillStyle='#151119';ctx.fillRect(p.x,p.y,p.w,p.h);
      ctx.fillStyle='#322a31';ctx.fillRect(p.x,p.y,p.w,8);
      ctx.fillStyle='rgba(204,181,139,.12)';
      for(let x=p.x+20;x<p.x+p.w;x+=55)ctx.fillRect(x,p.y+9,8,2);
      ctx.fillStyle='rgba(10,8,12,.38)';
      for(let x=p.x+10;x<p.y+10;x+=70)ctx.fillRect(x,p.y+30,1,p.h);
    }

    // memories
    for(const m of memories){
      if(m.got)continue;
      const pulse=1+Math.sin(time*3+m.x)*.12;
      ctx.save();ctx.translate(m.x,m.y);ctx.scale(pulse,pulse);
      ctx.shadowBlur=20;ctx.shadowColor='#d0aa72';ctx.fillStyle='#d8bf8d';
      ctx.beginPath();ctx.moveTo(0,-13);ctx.quadraticCurveTo(12,-5,10,7);ctx.quadraticCurveTo(4,16,0,20);ctx.quadraticCurveTo(-4,16,-10,7);ctx.quadraticCurveTo(-12,-5,0,-13);ctx.fill();
      ctx.shadowBlur=0;ctx.fillStyle='#77644f';ctx.beginPath();ctx.arc(0,1,3,0,Math.PI*2);ctx.fill();ctx.restore();
    }

    // enemies
    for(const e of enemies){
      ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle='#09070b';
      ctx.beginPath();ctx.moveTo(8,36);ctx.quadraticCurveTo(-8,10,18,3);ctx.quadraticCurveTo(43,-7,48,36);ctx.fill();
      ctx.fillStyle='#b9a27b';ctx.fillRect(16,14,4,3);ctx.fillRect(34,14,4,3);ctx.restore();
    }

    // gate
    ctx.save();ctx.translate(gate.x,gate.y);
    ctx.strokeStyle=memoriesCollected===5?'#bba16f':'#6d5d50';ctx.lineWidth=7;
    ctx.beginPath();ctx.moveTo(8,180);ctx.lineTo(8,38);ctx.quadraticCurveTo(43,-20,78,38);ctx.lineTo(78,180);ctx.stroke();
    ctx.strokeStyle='rgba(201,177,127,.25)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(20,180);ctx.lineTo(20,45);ctx.quadraticCurveTo(43,13,66,45);ctx.lineTo(66,180);ctx.stroke();
    if(memoriesCollected===5){ctx.shadowBlur=35;ctx.shadowColor='#c6ad78';ctx.fillStyle='rgba(210,191,145,.12)';ctx.fillRect(14,38,58,142);}
    ctx.restore();

    // player
    ctx.save();ctx.translate(player.x+player.w/2,player.y+player.h/2);ctx.scale(player.face,1);
    ctx.fillStyle='#d0c1a5';ctx.beginPath();ctx.ellipse(0,-13,10,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#312738';ctx.beginPath();ctx.moveTo(-9,-8);ctx.quadraticCurveTo(-15,18,0,22);ctx.quadraticCurveTo(15,18,9,-8);ctx.fill();
    ctx.fillStyle='#171019';ctx.beginPath();ctx.moveTo(-8,-18);ctx.quadraticCurveTo(-18,-7,-14,10);ctx.quadraticCurveTo(-5,4,-4,-10);ctx.fill();
    ctx.fillStyle='#bdaf91';ctx.fillRect(-4,12,4,14);ctx.fillRect(5,12,4,14);
    ctx.restore();
    ctx.restore();

    // atmospheric grain
    ctx.globalAlpha=.025;ctx.fillStyle='#fff';
    for(let i=0;i<35;i++){const x=(i*137+time*11)%viewW,y=(i*83)%720;ctx.fillRect(x,y,1,1)}ctx.globalAlpha=1;
    ctx.restore();
  }

  let last=performance.now();
  function loop(now){const dt=Math.min(.032,(now-last)/1000);last=now;update(dt);draw();requestAnimationFrame(loop)}
  requestAnimationFrame(loop);

  function key(e,down){
    if(['ArrowLeft','a','A'].includes(e.key)){keys.left=down;e.preventDefault()}
    if(['ArrowRight','d','D'].includes(e.key)){keys.right=down;e.preventDefault()}
    if(['ArrowUp','w','W',' '].includes(e.key)){keys.jump=down;e.preventDefault()}
  }
  addEventListener('keydown',e=>{key(e,true);if(e.key==='Enter'&&!overlay.classList.contains('hidden'))startGame()});
  addEventListener('keyup',e=>key(e,false));

  document.querySelectorAll('.pad').forEach(pad=>{
    const name=pad.dataset.key;
    const on=e=>{e.preventDefault();keys[name]=true}; const off=e=>{e.preventDefault();keys[name]=false};
    pad.addEventListener('pointerdown',on);pad.addEventListener('pointerup',off);pad.addEventListener('pointerleave',off);pad.addEventListener('pointercancel',off);
  });

  function startGame(){if(won||dead)reset();started=true;overlay.classList.add('hidden')}
  startBtn.addEventListener('click',startGame);
})();
