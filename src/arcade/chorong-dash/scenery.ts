import * as T from 'three';

const tau = Math.PI * 2;
const white = '#fffaf9';

// Paint the scenery once. Each tile scrolls with a UV offset, independent of frame rate.
function tile(layer: 'sky' | 'city' | 'forest' | 'road') {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const c = canvas.getContext('2d')!;
  const gradient = (y: number, h: number, ...colors: string[]) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  type Paint = string | CanvasGradient;
  function rect(x:number,y:number,w:number,h:number,color:Paint,r=0) {
    c.fillStyle=color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }
  function dot(x:number,y:number,r:number,color:Paint) {
    c.fillStyle=color;
    c.beginPath();
    c.arc(x,y,r,0,tau);
    c.fill();
  }
  function diamond(x:number,y:number,r:number,color:Paint) {
    c.save();
    c.translate(x,y);
    c.rotate(Math.PI/4);
    rect(-r,-r,r*2,r*2,color,r*.25);
    c.restore();
  }
  if(layer==='sky'){
    rect(0,0,1536,768,gradient(0,768,'#7975e9','#88cbff','#ffdef5','#ffefd1','#bda9ff'));
    for(let i=0;i<110;i++){
      const x=(117*i+19)%1536, y=(59*i+43)%440;
      if(i%4) dot(x,y,1+i%3,'#ffffffac');
      else {
        rect(x-7,y-1,14,2,white,1);
        rect(x-1,y-8,2,16,white,1);
        diamond(x,y,2.5,white);
      }
    }
    for(let i=0;i<8;i++){
      c.strokeStyle=['#ff93c8','#ffca91','#fff7a9','#90ffe5','#9bc3ff','#cbb0ff'][i%6]+'79';
      c.lineWidth=16;
      c.beginPath();
      c.arc(798,600,476-i*16,Math.PI,tau);
      c.stroke();
    }
    for(let i=-1;i<9;i++){
      const x=i*192, y=288+66*Math.sin(i*tau/8*3);
      for(let j=0;j<5;j++) dot(x+j*29,y-18*Math.sin(j),21+j%3*8,'#fffaffaa');
    }
  } else if(layer==='city'){
    for(let i=0;i<12;i++){
      const x=i*128+64,y=455-80*Math.sin(i*tau/12*5);
      rect(x-55,y,110,380,gradient(y,330,'#cca3ef','#ffe0ee'),54);
      for(let j=0;j<6;j++)diamond(x+(j%3-1)*26,y+60+Math.floor(j/3)*28,6,'#fffaff99');
    }
    function tower(x:number,y:number,r:number,blue:boolean){
      rect(x-r,y,2*r,390,gradient(y,280,white,'#f1c6f7'));
      rect(x+r*.4,y,r*.6,390,'#ab8ce533');
      rect(x-2,y-r*3,4,r*2,white);
      c.fillStyle='#f883ba';
      c.beginPath(); c.moveTo(x,y-3*r); c.lineTo(x+r,y-2.7*r); c.lineTo(x,y-2.4*r); c.fill();
      c.fillStyle=gradient(y-2*r,2*r,blue?'#6f87f1':'#fb80b5',blue?'#9eefff':'#ffbdd9');
      c.beginPath(); c.moveTo(x,y-r*2.2); c.lineTo(x+r*1.35,y); c.lineTo(x-r*1.35,y); c.fill();
      rect(x-r*1.45,y-6,2.9*r,14,white,7);
      dot(x,y-r*2.2,8,'#fff4a8');
      for(let j=0;j<3;j++)rect(x-9,y+20+j*54,18,35,gradient(y+20+j*54,35,'#a692df','#ffbfe6'),9);
    }
    for(let i=0;i<2;i++){
      const x=398+i*768;
      tower(x,300+i*68,64,false);
      for(const sign of [-1,1]){
        tower(x+sign*94,380+i*68,41,true);
        tower(x+sign*150,454+i*68,27,false);
      }
      diamond(x,390+i*68,33,'#ffadcf');
      diamond(x,390+i*68,24,white);
      diamond(x,390+i*68,15,'#ffe281');
    }
    for(let i=-1;i<=25;i++)dot(i*64,689+28*Math.cos(i*tau/6),94,'#efdcff');
  } else if(layer==='forest'){
    for(let i=0;i<16;i++){
      const x=i*96+48, y=430+52*Math.cos(i*tau/8*3);
      rect(x-8,y,16,310,white,8);
      dot(x,y,46,white);
      dot(x,y,41,gradient(y-41,82,...(i%2?['#fff1af','#ff9dcf']:['#bcffeb','#85bcfa'])));
      c.beginPath();
      for(let j=0;j<120;j++) c.lineTo(x+j*.3*Math.cos(j/8),y+j*.3*Math.sin(j/8));
      c.strokeStyle=white; c.lineWidth=6;c.stroke();
    }
    for(let i=0;i<64;i++){
      const h=39+(i*37%91);
      rect(i*24,695-h,21,h+24,gradient(695-h,h,'#fff8ff','#9b84e4'),10);
      dot(i*24+10,682-h,5,white);
    }
  } else {
    rect(0,0,1536,768,gradient(0,768,'#ffdaef','#c296eb','#8071db','#5246aa'));
    for(let i=-2;i<26;i++){
      c.save();c.translate(i*64,0);c.transform(1,0,-.54,1,0,0);
      rect(0,0,28,68,'#ffffff9c');
      c.restore();
    }
    rect(0,0,1536,10,white);
    rect(0,64,1536,12,'#a27dde');
    rect(0,76,1536,6,white);
    for(let i=-1;i<=25;i++){
      dot(i*64,81,38,'#ba7ccc');
      dot(i*64,74,38,white);
      dot(i*64,91,7,'#ff99c5');
      for(let j=0;j<7;j++) diamond(i*64+(j%2)*32,152+j*96,12+j%2*7,'#fffaff4a');
    }
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.RepeatWrapping;
  return tex;
}

export function scenery(scene:T.Scene){
  const layers = (['sky','city','forest','road'] as const).map((name,i)=>{
    const map=tile(name);
    const mat=new T.MeshBasicMaterial({map,transparent:i>0,depthWrite:false});
    const plane=new T.Mesh(new T.PlaneGeometry(24,i===0?22:12),mat);
    plane.position.set(0,[.35,2,2.8,-8.15][i],-12+i);
    plane.renderOrder=-10+i;
    scene.add(plane);
    return mat;
  });
  const aurora=new T.Mesh(new T.PlaneGeometry(24,22),new T.ShaderMaterial({
    uniforms:{t:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v; void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 v; uniform float t;
    void main(){
      float wave = sin(v.x*17.+t*2.)*.08+sin(v.x*31.-t)*.04;
      float glow = smoothstep(.05,.39,abs(v.y-.5)+wave);
      vec3 hue=.55+.45*cos(t+v.x*8.+v.y*3.+vec3(1.,3.,5.));
      gl_FragColor=vec4(hue,glow*.65+.12);
    }`
  }));
  aurora.renderOrder=-4;
  aurora.position.z=-6;
  scene.add(aurora);
  return (time:number, distance:number, fever:boolean)=>{
    layers[1].map!.offset.x=distance*.007;
    layers[2].map!.offset.x=distance*.018;
    layers[3].map!.offset.x=distance/24;
    aurora.visible=fever;
    aurora.material.uniforms.t.value=time;
  };
}
