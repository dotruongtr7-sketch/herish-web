/*
  XTRUONGMKTER — Tua sứa chuyển động V4, MODULE BỔ SUNG ĐỘC LẬP.
  KHÔNG thay V3, không có mạng/API/backend.
  Tự gắn vào #jfPage .jf-stage .jf-image khi được tải.
  WebGL warp ảnh tua + vòm; Canvas2D fallback; SVG tua độc lập.
  API: XtruongJellyfishMotionAddon.install({root,strength,speed}); .pause(); .resume(); .destroy().

  Nguồn: gói DEMO_CON_SUA_V4 Anh Trường gửi ngày 2026-12-04. Giữ nguyên, không sửa.
*/
(function(W){
 'use strict';
 var instance=null;
 function mix(a,b,x){var t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function shader(gl,t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 function program(gl){
  var a=shader(gl,gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=(p+1.0)*0.5;gl_Position=vec4(p,0.0,1.0);}');
  var b=shader(gl,gl.FRAGMENT_SHADER,[
   'precision highp float;uniform sampler2D img;uniform float tm;uniform float amp;varying vec2 uv;',
   'float s(float a,float b,float v){float k=clamp((v-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}',
   'void main(){vec2 v=uv;float y=1.-v.y;float x=abs(v.x-.5);',
   'float tail=s(.31,.73,y);float side=.58+.42*s(.06,.32,x);',
   'float w=sin(tm*.91+y*11.8+v.x*17.)*.009+sin(tm*1.25-y*19.8+v.x*34.)*.006+sin(tm*.63+y*7.-v.x*42.)*.003;',
   'float cap=s(.07,.18,y)*(1.-s(.33,.43,y))*s(.17,.36,x);',
   'v.x+=amp*(tail*side*w+(v.x-.5)*cap*.018*sin(tm*1.42));',
   'v.y+=amp*cap*.0025*sin(tm*1.42+v.x*7.);',
   'gl_FragColor=texture2D(img,clamp(v,0.,1.));}'
  ].join(''));
  var p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
 }
 function install(opts){
  if(instance)instance.destroy();opts=opts||{};
  var root=typeof opts.root==='string'?document.querySelector(opts.root):opts.root||document.getElementById('jfPage');
  var stage=root&&root.querySelector('.jf-stage'),img=stage&&stage.querySelector('img.jf-image');
  if(!stage||!img)return null;
  var cv=document.createElement('canvas');cv.className='jf-motion-addon-canvas';cv.setAttribute('aria-hidden','true');
  img.insertAdjacentElement('afterend',cv);stage.classList.add('jf-motion-addon-host');
  var gl=null,gp=null,tex=null,buffer=null,ctx=null,pos=-1,uTime=null,uAmp=null;
  var frame=0,last=0,clock=0,dead=false,paused=false,ready=false,speed=Math.min(3,Math.max(.2,+opts.speed||1)),strength=Math.min(2,Math.max(0,opts.strength==null?1:+opts.strength));
  var media=W.matchMedia?W.matchMedia('(prefers-reduced-motion:reduce)'):null;
  var paths=Array.from(stage.querySelectorAll('.jf-tendrils path')).map(function(p,i){var pts=[],len=0;try{len=p.getTotalLength()}catch(e){}for(var k=0;k<=35&&len;k++){var xy=p.getPointAtLength(len*k/35);pts.push([xy.x,xy.y])}return {element:p,orig:p.getAttribute('d'),pts:pts,i:i}});
  function moving(){return !dead&&!paused&&!document.hidden&&(!media||!media.matches)&&root.getAttribute('data-motion')!=='off'}
  function bendPaths(t,a){paths.forEach(function(q){if(a===0){q.element.setAttribute('d',q.orig);return}if(!q.pts.length)return;var d=[];q.pts.forEach(function(p,j){var weight=mix(453,1220,p[1]);var shift=weight*a*(9+(q.i%4)*3)*(Math.sin(t*.92+p[1]*.011+q.i*.83)*.75+Math.sin(t*1.28-p[1]*.017+q.i*1.31)*.25);d.push((j?'L':'M')+(p[0]+shift).toFixed(1)+' '+p[1].toFixed(1))});q.element.setAttribute('d',d.join(' '))})}
  function size(){if(!ready)return;var r=stage.getBoundingClientRect(),dpr=Math.min(ctx?1:1.5,W.devicePixelRatio||1);cv.width=Math.max(1,Math.round(r.width*dpr));cv.height=Math.max(1,Math.round(r.height*dpr));if(gl)gl.viewport(0,0,cv.width,cv.height)}
  function canvasDraw(t,a){var w=cv.width,h=cv.height,iw=img.naturalWidth,ih=img.naturalHeight;if(!ctx||!w||!h)return;ctx.clearRect(0,0,w,h);var cap=1+.006*Math.sin(t*1.42)*a;ctx.drawImage(img,0,0,iw,ih*.353,-(cap-1)*w/2,0,w*cap,h*.353+1);var n=h<650?42:56;for(var k=0;k<n;k++){var ya=.353+.647*k/n,yb=.353+.647*(k+1)/n,y=(ya+yb)/2,env=mix(.35,.77,y)*a;var dx=w*env*(.009*Math.sin(t*.91+y*12+7)+.005*Math.sin(t*1.25-y*19+17));ctx.drawImage(img,0,ih*ya,iw,ih*(yb-ya)+.25,dx,h*ya,w,h*(yb-ya)+.65)}}
  function draw(t,a){if(!ready)return;if(ctx){canvasDraw(t,a);return}gl.useProgram(gp);gl.uniform1f(uTime,t);gl.uniform1f(uAmp,a);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  function tick(now){frame=0;if(dead)return;if(!moving()){draw(clock,0);bendPaths(clock,0);return}if(last && now-last<(W.innerWidth<700?42:33)){frame=W.requestAnimationFrame(tick);return}clock+=Math.min(70,last?now-last:33)*.001*speed;last=now;draw(clock,strength);bendPaths(clock,strength);frame=W.requestAnimationFrame(tick)}
  function sync(){if(dead)return;if(frame)W.cancelAnimationFrame(frame);frame=0;last=0;if(moving()){frame=W.requestAnimationFrame(tick)}else{draw(clock,0);bendPaths(clock,0)}}
  function setup(){if(dead||ready||!img.naturalWidth)return;try{
    gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:false,depth:false,antialias:false})||cv.getContext('experimental-webgl');
    if(!gl)throw Error('WebGL unavailable');
    gp=program(gl);gl.useProgram(gp);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);pos=gl.getAttribLocation(gp,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    uTime=gl.getUniformLocation(gp,'tm');uAmp=gl.getUniformLocation(gp,'amp');gl.uniform1i(gl.getUniformLocation(gp,'img'),0);
  }catch(e){console.info('[Jellyfish V4] Canvas fallback:',e.message);gl=null;ctx=cv.getContext('2d',{alpha:true});if(!ctx){var c=document.createElement('canvas');c.className=cv.className;c.setAttribute('aria-hidden','true');cv.replaceWith(c);cv=c;ctx=cv.getContext('2d',{alpha:true})}}
    if(!gl&&!ctx)return;
    ready=true;size();draw(0,0);stage.classList.add('jf-motion-addon-ready');sync();
  }
  var onResize=function(){size()},onVisibility=function(){sync()},onMedia=function(){sync()},onLoad=function(){setup()};
  img.addEventListener('load',onLoad,{once:true});document.addEventListener('visibilitychange',onVisibility);W.addEventListener('resize',onResize,{passive:true});if(media){if(media.addEventListener)media.addEventListener('change',onMedia);else if(media.addListener)media.addListener(onMedia)}
  var mo=W.MutationObserver?new MutationObserver(sync):null;if(mo)mo.observe(root,{attributes:true,attributeFilter:['data-motion']});
  if(img.complete&&img.naturalWidth)setup();
  var ctl={get ready(){return ready},get method(){return gl?'webgl':ctx?'canvas2d':'original'},pause:function(){paused=true;sync()},resume:function(){paused=false;sync()},setStrength:function(s){strength=Math.min(2,Math.max(0,+s||0))},setSpeed:function(s){speed=Math.min(3,Math.max(.2,+s||1))},destroy:function(){dead=true;if(frame)W.cancelAnimationFrame(frame);if(mo)mo.disconnect();W.removeEventListener('resize',onResize);document.removeEventListener('visibilitychange',onVisibility);if(media){if(media.removeEventListener)media.removeEventListener('change',onMedia);else if(media.removeListener)media.removeListener(onMedia)}img.removeEventListener('load',onLoad);bendPaths(0,0);stage.classList.remove('jf-motion-addon-host','jf-motion-addon-ready');if(gl){if(tex)gl.deleteTexture(tex);if(buffer)gl.deleteBuffer(buffer);if(gp)gl.deleteProgram(gp)}cv.remove();if(instance===ctl)instance=null}};
  instance=ctl;return ctl;
 }
 var api={install:install,get active(){return instance},pause:function(){if(instance)instance.pause()},resume:function(){if(instance)instance.resume()},destroy:function(){if(instance)instance.destroy()}};
 W.XtruongJellyfishMotionAddon=api;
 function auto(){if(document.querySelector('#jfPage .jf-stage img.jf-image'))install({root:'#jfPage'})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})(window);
