#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
STATIC_DIR="$PROJECT_DIR/dist"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

/usr/bin/time -p mkdir -p "$STATIC_DIR" "$OPENCODE_WEB_DIR"
cd "$PROJECT_DIR"

# Install and build an existing npm project when it defines a build script.
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    /usr/bin/time -p npm ci --no-audit --no-fund
  else
    /usr/bin/time -p npm install --no-audit --no-fund
  fi
  if /usr/bin/time -p node -e 'process.exit(require(process.argv[1]).scripts?.build ? 0 : 1)' "$PROJECT_DIR/package.json"; then
    /usr/bin/time -p npm run build
  fi
fi

# Stage a plain static project into the in-project deployment directory.
if [[ ! -f "$STATIC_DIR/index.html" && -f "$PROJECT_DIR/index.html" ]]; then
  /usr/bin/time -p find "$PROJECT_DIR" -maxdepth 1 -mindepth 1 \
    ! -name dist ! -name node_modules ! -name .git ! -name .omgithub ! -name .agents \
    -exec cp -a '{}' "$STATIC_DIR/" \;
fi

# This checkout has no application source yet. Generate the self-contained game
# as the static build so the preview remains playable without external assets.
if [[ ! -f "$STATIC_DIR/index.html" ]]; then
  /usr/bin/time -p tee "$STATIC_DIR/index.html" >/dev/null <<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#11151a">
<title>APEX / Night Run</title>
<style>
:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:#11151a;color:#f3f3ef;font-synthesis:none}*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}body{background:radial-gradient(ellipse at 50% 100%,#263239,#11151a 70%);display:grid;place-items:center}.game{width:min(100vw,calc(100vh * 1.68));height:min(100vh,calc(100vw / 1.68));min-height:360px;position:relative;overflow:hidden;background:#111820;box-shadow:0 28px 100px #0009}canvas{display:block;width:100%;height:100%}.top{position:absolute;top:0;left:0;right:0;display:flex;align-items:flex-start;justify-content:space-between;padding:clamp(14px,3vw,32px);pointer-events:none}.brand{font-size:clamp(11px,1.3vw,15px);font-weight:900;letter-spacing:.22em;color:#f4f2e9}.brand span{color:#ff5b35}.stats{display:flex;gap:clamp(18px,3vw,42px);text-align:right}.stat small{display:block;color:#91a2a4;font-size:9px;font-weight:800;letter-spacing:.16em}.stat b{display:block;font-size:clamp(17px,2vw,25px);font-variant-numeric:tabular-nums}.stat b em{font-style:normal;color:#ff6844;font-size:.6em}.overlay{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(90deg,#10171dc9,#10171d62 55%,#10171d99);transition:opacity .25s}.panel{width:min(440px,86%);padding:clamp(24px,5vw,52px);border:1px solid #ffffff20;background:#111a20d9;backdrop-filter:blur(12px);box-shadow:0 24px 80px #0008}.eyebrow{color:#ff6844;font-size:10px;font-weight:900;letter-spacing:.25em}.panel h1{font-size:clamp(38px,7vw,70px);line-height:.9;margin:15px 0 18px;letter-spacing:-.07em}.panel p{color:#b4c0c0;line-height:1.6;font-size:14px;margin:0 0 26px}.panel button{border:0;background:#ff5a35;color:#111820;font:900 12px inherit;letter-spacing:.14em;text-transform:uppercase;padding:16px 24px;cursor:pointer;box-shadow:5px 5px 0 #b73223;transition:transform .15s}.panel button:hover{transform:translateY(-2px)}.hint{margin-top:20px;color:#78888a;font-size:10px;letter-spacing:.1em}.hidden{opacity:0;pointer-events:none}.touch{position:absolute;bottom:20px;left:18px;right:18px;display:none;justify-content:space-between;pointer-events:none}.touch button{pointer-events:auto;width:62px;height:62px;border:1px solid #ffffff55;border-radius:50%;background:#10182099;color:#fff;font-size:24px;touch-action:none}.touch .pair{display:flex;gap:12px}@media(max-width:700px){.game{width:100vw;height:100dvh;min-height:0}.top{padding:18px}.stat small{font-size:8px}.touch{display:flex}.panel{padding:28px}.hint{max-width:200px;line-height:1.6}}
</style></head>
<body><main class="game"><canvas id="road" aria-label="Night Run racing game"></canvas><div class="top"><div class="brand">APEX <span>/</span> NIGHT RUN</div><div class="stats"><div class="stat"><small>SPEED</small><b id="speed">000 <em>KM/H</em></b></div><div class="stat"><small>DISTANCE</small><b id="distance">0.00 <em>KM</em></b></div><div class="stat"><small>BEST</small><b id="best">0.00 <em>KM</em></b></div></div></div><section class="overlay" id="overlay"><div class="panel"><div class="eyebrow" id="eyebrow">MIDNIGHT CIRCUIT · STAGE 01</div><h1 id="title">OWN<br>THE NIGHT.</h1><p id="copy">Thread through traffic, keep your line, and push for a new distance record. One road. No second chances.</p><button id="start">START</button><div class="hint">STEER WITH WASD / ARROWS · AVOID TRAFFIC</div></div></section><div class="touch"><div class="pair"><button data-steer="-1" aria-label="Steer left">←</button><button data-steer="1" aria-label="Steer right">→</button></div><div class="pair"><button data-gas="1" aria-label="Accelerate">▲</button><button data-brake="1" aria-label="Brake">▼</button></div></div></main>
<script>
(()=>{const canvas=document.querySelector('#road'),ctx=canvas.getContext('2d'),overlay=document.querySelector('#overlay'),start=document.querySelector('#start'),speedOut=document.querySelector('#speed'),distOut=document.querySelector('#distance'),bestOut=document.querySelector('#best');let w=0,h=0,dpr=1,active=false,over=false,last=0,t=0,dist=0,speed=0,player=0,steer=0,gas=false,brake=false,traffic=[],spawn=0,best=Number(localStorage.getItem('apex-best')||0),shake=0;bestOut.innerHTML=best.toFixed(2)+' <em>KM</em>';const resize=()=>{const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);w=r.width;h=r.height;canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)};new ResizeObserver(resize).observe(canvas);resize();
const keys=new Set;onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase())};onkeyup=e=>keys.delete(e.key.toLowerCase());document.querySelectorAll('[data-steer]').forEach(b=>{const v=Number(b.dataset.steer);b.onpointerdown=e=>{e.preventDefault();steer=v;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>{if(steer===v)steer=0}});document.querySelector('[data-gas]').onpointerdown=()=>gas=true;document.querySelector('[data-gas]').onpointerup=document.querySelector('[data-gas]').onpointercancel=()=>gas=false;document.querySelector('[data-brake]').onpointerdown=()=>brake=true;document.querySelector('[data-brake]').onpointerup=document.querySelector('[data-brake]').onpointercancel=()=>brake=false;
function begin(){active=true;over=false;dist=0;speed=85;player=0;traffic=[];spawn=.5;overlay.classList.add('hidden');last=performance.now();requestAnimationFrame(loop)}start.onclick=begin;
function curve(z){return Math.sin((dist*1.15+z*2.5))*0.13+Math.sin((dist*.34+z*1.2))*0.15}function roadAt(y){const z=Math.max(0,Math.min(1,(y-h*.17)/(h*.88))),half=w*(.08+z*.39),center=w*.5+curve(z)*w*.47;return{z,half,center}}
function paint(dt){ctx.clearRect(0,0,w,h);const sky=ctx.createLinearGradient(0,0,0,h*.55);sky.addColorStop(0,'#111b25');sky.addColorStop(1,'#384343');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h*.52);ctx.fillStyle='#f8a06c';ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(w*.78,h*.22,Math.min(w,h)*.035,0,7);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#1d302d';ctx.fillRect(0,h*.38,w,h*.62);
const horizon=h*.16;for(let y=horizon;y<h;y++){const a=roadAt(y),b=roadAt(Math.min(h,y+2)),z=a.z;ctx.fillStyle=(Math.floor((y+dist*20)/26)%2)?'#3d4140':'#343938';ctx.fillRect(0,y,w,2);ctx.fillStyle=(Math.floor((y+dist*40)/22)%2)?'#f3e8c8':'#ff6541';const stripe=Math.max(2,z*12);ctx.fillRect(a.center-a.half-stripe,y,stripe,3+z*3);ctx.fillRect(a.center+a.half,y,stripe,3+z*3);ctx.fillStyle='#252a2c';ctx.beginPath();ctx.moveTo(a.center-a.half,y);ctx.lineTo(a.center+a.half,y);ctx.lineTo(b.center+b.half,y+3);ctx.lineTo(b.center-b.half,y+3);ctx.fill();if(Math.floor((y+dist*38)/45)%2===0){ctx.strokeStyle='#c8c5b5';ctx.lineWidth=Math.max(.5,z*3);ctx.setLineDash([z*22,z*19]);ctx.lineDashOffset=-dist*45;for(let lane=1;lane<3;lane++){ctx.beginPath();ctx.moveTo(a.center-a.half+2*a.half*lane/3,y);ctx.lineTo(b.center-b.half+2*b.half*lane/3,y+3);ctx.stroke()}ctx.setLineDash([])}}
// Distant lamps and pines drift by on both shoulders.
for(let i=0;i<13;i++){const z=((i/13+dist*.045)%1),y=horizon+z*(h-horizon),a=roadAt(y),side=i%2?1:-1,x=a.center+side*(a.half+20+z*w*.12);ctx.fillStyle='#172522';ctx.beginPath();ctx.moveTo(x,y-z*45);ctx.lineTo(x-z*14,y+z*2);ctx.lineTo(x+z*14,y+z*2);ctx.fill();ctx.fillStyle='#ffd28a';ctx.globalAlpha=.25+z*.5;ctx.beginPath();ctx.arc(x,y-z*48,Math.max(1,z*4),0,7);ctx.fill();ctx.globalAlpha=1}
for(const car of traffic){const z=car.z,y=horizon+z*(h-horizon),a=roadAt(y),x=a.center+car.lane*a.half*.65,scale=.25+z*.85,cw=25*scale,ch=42*scale;ctx.fillStyle='#0007';ctx.fillRect(x-cw*.6,y+ch*.4,cw*1.2,5*scale);ctx.fillStyle=car.color;ctx.beginPath();ctx.roundRect(x-cw/2,y-ch/2,cw,ch,5*scale);ctx.fill();ctx.fillStyle='#15252b';ctx.fillRect(x-cw*.36,y-ch*.28,cw*.72,ch*.23);ctx.fillStyle='#ffd29a';ctx.fillRect(x-cw*.35,y+ch*.31,cw*.18,3*scale);ctx.fillRect(x+cw*.17,y+ch*.31,cw*.18,3*scale)}
const p=roadAt(h*.84),px=p.center+player*p.half*.65,carW=Math.max(25,w*.036),carH=carW*1.62;ctx.save();ctx.translate(px,h*.84);ctx.rotate(steer*.045);ctx.fillStyle='#0009';ctx.fillRect(-carW*.6,carH*.32,carW*1.2,carH*.22);ctx.fillStyle='#ff5a35';ctx.beginPath();ctx.moveTo(-carW*.42,carH*.5);ctx.lineTo(-carW*.5,-carH*.27);ctx.lineTo(-carW*.3,-carH*.5);ctx.lineTo(carW*.3,-carH*.5);ctx.lineTo(carW*.5,-carH*.27);ctx.lineTo(carW*.42,carH*.5);ctx.closePath();ctx.fill();ctx.fillStyle='#17272d';ctx.beginPath();ctx.moveTo(-carW*.29,-carH*.22);ctx.lineTo(-carW*.2,-carH*.41);ctx.lineTo(carW*.2,-carH*.41);ctx.lineTo(carW*.29,-carH*.22);ctx.closePath();ctx.fill();ctx.fillStyle='#ffc59f';ctx.fillRect(-carW*.39,carH*.32,carW*.17,3);ctx.fillRect(carW*.22,carH*.32,carW*.17,3);ctx.fillStyle='#d9dbd1';ctx.fillRect(-carW*.55,carH*.15,carW*.13,carH*.26);ctx.fillRect(carW*.42,carH*.15,carW*.13,carH*.26);ctx.restore();if(shake){ctx.fillStyle='#ff6340';ctx.globalAlpha=shake*.25;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;shake=Math.max(0,shake-dt*2)}}
function loop(now){if(!active)return;const dt=Math.min(.04,(now-last)/1000);last=now;t+=dt;const left=keys.has('arrowleft')||keys.has('a')||steer<0,right=keys.has('arrowright')||keys.has('d')||steer>0,accelerating=keys.has('arrowup')||keys.has('w')||keys.has(' ')||gas,slowing=keys.has('arrowdown')||keys.has('s')||brake;const turn=(right?1:0)-(left?1:0);speed=Math.max(55,Math.min(230,speed+(accelerating?85:slowing?-150:-25)*dt));player+=turn*dt*(.85+speed/220);player-=curve(.85)*dt*(speed/230)*.32;if(Math.abs(player)>1.04){speed=Math.max(50,speed-120*dt);player=Math.max(-1.12,Math.min(1.12,player))}dist+=speed*dt/3600;spawn-=dt*(speed/105);if(spawn<=0){traffic.push({lane:(Math.random()*1.55-.775),z:0,color:['#49b5ad','#e8bc59','#a886cf','#d6ddd5'][Math.floor(Math.random()*4)]});spawn=.55+Math.random()*.55}for(const car of traffic)car.z+=dt*(.19+speed/390);for(const car of traffic){if(car.z>.73&&car.z<.89&&Math.abs(car.lane-player)<.24){active=false;over=true;shake=1;best=Math.max(best,dist);localStorage.setItem('apex-best',best);bestOut.innerHTML=best.toFixed(2)+' <em>KM</em>';document.querySelector('#eyebrow').textContent='RUN COMPLETE · RECORD '+best.toFixed(2)+' KM';document.querySelector('#title').innerHTML='WIPED<br>OUT.';document.querySelector('#copy').textContent='You covered '+dist.toFixed(2)+' km. Reset your line and take another shot at the leaderboard.';start.textContent='RACE AGAIN';overlay.classList.remove('hidden');break}}traffic=traffic.filter(c=>c.z<1.1);speedOut.innerHTML=String(Math.round(speed)).padStart(3,'0')+' <em>KM/H</em>';distOut.innerHTML=dist.toFixed(2)+' <em>KM</em>';paint(dt);if(active)requestAnimationFrame(loop)}
paint(0);
})();
</script></body></html>
HTML
fi

if [[ ! -f "$STATIC_DIR/index.html" ]]; then
  echo "No built static index.html found in $STATIC_DIR" >&2
  exit 1
fi

# Publish only worker metadata outside the project; the served build stays in dist.
/usr/bin/time -p node -e 'const fs=require("node:fs");const path=require("node:path");const project=path.resolve(process.argv[1]);const directory=path.resolve(process.argv[2]);if(directory!==project&&!directory.startsWith(project+path.sep))throw Error("Static output must be inside the project");fs.writeFileSync(process.argv[3],JSON.stringify({project,directory}))' "$PROJECT_DIR" "$STATIC_DIR" "$OPENCODE_WEB_DIR/deployment-output.json"

/usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$STATIC_DIR"
