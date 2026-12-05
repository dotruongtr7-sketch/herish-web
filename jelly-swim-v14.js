/* XTRUONGMKTER — SỨA BƠI V14
 * Cố định toàn bộ ảnh nền (class .art-image), menu và 7 nút.
 * CHỈ hoạt họa lớp jellyfish-foreground RGBA độc lập.
 * Không đụng dữ liệu, CRM, ERP hoặc backend.
 */
(function(){
  'use strict';
  const swimmer=document.getElementById('jellySwimmer');
  const fallback=document.getElementById('jellySpriteFallback');
  const canvas=document.getElementById('jellySwimCanvas');
  const svg=document.getElementById('tentacleSvg');
  const art=document.getElementById('art');
  if(!swimmer||!fallback||!canvas||!svg||!art)return;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let running=!document.body.classList.contains('motion-off')&&!reduce.matches;
  let gl=null,program=null,texture=null,raf=0,lastFrame=0,clock=0,firstReady=false;
  const specs=[
    {sx:650,sy:293,ex:550,ey:622,a:12,w:1.25,c:'#8fc9ff',o:.27,p:0},
    {sx:678,sy:293,ex:602,ey:653,a:14,w:1.35,c:'#9ea7ff',o:.29,p:.43},
    {sx:708,sy:294,ex:648,ey:652,a:16,w:1.38,c:'#b07cff',o:.38,p:.87},
    {sx:740,sy:294,ex:695,ey:663,a:17,w:1.45,c:'#c774ff',o:.41,p:1.27},
    {sx:771,sy:294,ex:736,ey:648,a:14,w:1.60,c:'#df81ff',o:.42,p:1.71},
    {sx:801,sy:294,ex:779,ey:630,a:12,w:1.72,c:'#f291ff',o:.44,p:2.15},
    {sx:831,sy:294,ex:819,ey:653,a:13,w:1.74,c:'#ffc3a0',o:.39,p:2.59},
    {sx:860,sy:294,ex:858,ey:663,a:13,w:1.65,c:'#ffd27f',o:.32,p:3.03},
    {sx:890,sy:294,ex:905,ey:651,a:13,w:1.58,c:'#ffb39b',o:.34,p:3.48},
    {sx:922,sy:294,ex:955,ey:656,a:17,w:1.48,c:'#ff94ef',o:.39,p:3.89},
    {sx:953,sy:293,ex:1000,ey:637,a:16,w:1.40,c:'#e87cff',o:.35,p:4.32},
    {sx:980,sy:293,ex:1044,ey:616,a:13,w:1.29,c:'#c674ff',o:.30,p:4.75}
  ];
  function stroke(width,color,opacity,dash,soft){
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('stroke',color);
    p.setAttribute('stroke-width',width);
    p.setAttribute('stroke-opacity',opacity);
    if(dash)p.setAttribute('stroke-dasharray',dash);
    if(soft)p.style.filter='blur(1.8px)';
    svg.appendChild(p);
    return p;
  }
  const tendrils=specs.map((s,i)=>({s,glow:stroke(s.w+1.9,s.c,s.o*.41,null,true),line:stroke(s.w,s.c,s.o,`${7+i%4} ${16+i%4}`,false)}));
  function drawTentacles(t){
    for(const q of tendrils){
      const s=q.s;
      const phase=t*.95+s.p;
      const wave=Math.sin(phase);
      const lag=Math.sin(t*.82-0.58+s.p*.73);
      const drift=Math.cos(t*.64+s.p*1.27);
      const sx=s.sx + wave*2.0, sy=s.sy+Math.sin(t*.91)*2.0;
      const ex=s.ex+lag*s.a*1.55+drift*5.5,ey=s.ey+Math.sin(t*.81+s.p*.4)*12.5;
      const d=`M${sx.toFixed(2)} ${sy.toFixed(2)} C${(sx+drift*13).toFixed(2)} ${(sy+72).toFixed(2)},${((sx+ex)*.5+wave*s.a*1.65).toFixed(2)} ${((sy+ey)*.5+45+lag*25).toFixed(2)},${(ex+drift*20).toFixed(2)} ${(ey-100).toFixed(2)} S${(ex+wave*9).toFixed(2)} ${(ey-40).toFixed(2)},${ex.toFixed(2)} ${ey.toFixed(2)}`;
      q.glow.setAttribute('d',d);q.line.setAttribute('d',d);
      q.line.style.strokeDashoffset=String(-((t*13+s.p*20)%180));
    }
  }
  function shader(type,code){
    const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader failure');
    return s;
  }
  function setupWebGL(){
    try{
      gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
      if(!gl)return false;
      const vs=shader(gl.VERTEX_SHADER,`attribute vec2 aPos;varying vec2 vUV;void main(){vUV=(aPos+1.0)*.5;gl_Position=vec4(aPos,0.0,1.0);}`);
      const fs=shader(gl.FRAGMENT_SHADER,`
        precision mediump float;
        uniform sampler2D uTex;uniform float uTime;uniform float uPower;
        varying vec2 vUV;
        float sm(float a,float b,float n){float q=clamp((n-a)/(b-a),0.0,1.0);return q*q*(3.0-2.0*q);}
        void main(){
          vec2 uv=vUV;
          float y=1.0-vUV.y;
          float tail=sm(.285,.45,y)*(1.0-sm(.655,.74,y));
          float rim=sm(.13,.30,abs(vUV.x-.5));
          float cap=sm(.045,.11,y)*(1.0-sm(.295,.35,y))*rim;
          float n1=sin(uTime*.88+y*15.5+vUV.x*20.0);
          float n2=sin(uTime*1.25-y*24.0+vUV.x*32.0);
          float n3=sin(uTime*.56+y*9.5-vUV.x*38.0);
          float shift=tail*uPower*(.0060*n1+.0040*n2+.0018*n3);
          uv.x=clamp(uv.x+shift+(uv.x-.5)*cap*.012*sin(uTime*1.19),0.0,1.0);
          uv.y=clamp(uv.y+cap*.0027*cos(uTime*1.19),0.0,1.0);
          gl_FragColor=texture2D(uTex,uv);
        }`);
      program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'program failure');
      gl.useProgram(program);
      const verts=new Float32Array([-1,-1,1,-1,-1,1,1,1]);
      const buff=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buff);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
      const a=gl.getAttribLocation(program,'aPos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      gl.uniform1i(gl.getUniformLocation(program,'uTex'),0);
      texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fallback);
      canvas.width=1672;canvas.height=941;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();firstReady=false;swimmer.classList.remove('webgl-ready');gl=null});
      return true;
    }catch(e){
      console.warn('Jelly Swim V14: using fallback animation',e.message);
      gl=null;return false;
    }
  }
  function render(t){
    if(!gl||!program||!texture)return;
    gl.useProgram(program);
    gl.uniform1f(gl.getUniformLocation(program,'uTime'),t);
    gl.uniform1f(gl.getUniformLocation(program,'uPower'),running?1:0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(!firstReady){firstReady=true;swimmer.classList.add('webgl-ready')}
  }
  function frame(time){
    raf=requestAnimationFrame(frame);
    if(document.hidden||!running)return;
    if(lastFrame && time-lastFrame<30)return;
    const dt=lastFrame?Math.min(55,time-lastFrame):33;
    lastFrame=time;
    clock+=dt*.001;
    drawTentacles(clock);
    render(clock);
  }
  function setRunning(flag){
    running=!!flag&&!reduce.matches;
    swimmer.style.animationPlayState=running?'running':'paused';
    document.body.classList.toggle('jelly-swim-paused',!running);
    if(!running){render(clock);lastFrame=0;}
    else lastFrame=0;
  }
  const onChange=e=>setRunning(!!e.detail?.running);
  document.addEventListener('xtruong:motion-change',onChange);
  if(reduce.addEventListener)reduce.addEventListener('change',e=>setRunning(!e.matches));
  drawTentacles(0);
  function boot(){setupWebGL();render(0);raf=requestAnimationFrame(frame)}
  if(fallback.complete&&fallback.naturalWidth)boot();else fallback.addEventListener('load',boot,{once:true});
  window.XtruongJellySwimV14={setRunning,pause:()=>setRunning(false),resume:()=>setRunning(true),destroy:()=>{cancelAnimationFrame(raf);document.removeEventListener('xtruong:motion-change',onChange);if(gl){gl.getExtension('WEBGL_lose_context')?.loseContext()}}};
})();
