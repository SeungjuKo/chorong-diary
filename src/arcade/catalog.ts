import {pepperSize} from '../three/pepper';
import * as T from 'three';
import {Wardrobe} from './outfit';
import {bare} from './closet';

// Reuse the live renderer, drawing thumbnails only when a category or colour changes.
export function catalog(gl:T.WebGLRenderer,host:HTMLElement){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.43,1.43,1,-1,.01,40);
  const pet=host.querySelector<HTMLCanvasElement>('canvas[data-item]')?.dataset.pet;
  const dog=pet==='big'||pet==='small'?pepperSize(pet==='big'):undefined;
  const model=new T.Group(),wardrobe=new Wardrobe(model,undefined,dog);
  const light=new T.DirectionalLight(0xffeed6,1.9);
  light.position.set(4,6,7);
  scene.add(model,new T.HemisphereLight(0xfffaff,0xffdbba,1.9),light);
  const bounds=new T.Box3(),center=new T.Vector3(),size=new T.Vector3(),viewport=new T.Vector4();
  gl.getViewport(viewport);
  const dpr=gl.getPixelRatio();
  gl.setViewport(0,0,120/dpr,84/dpr);
  host.querySelectorAll<HTMLCanvasElement>('canvas[data-item]').forEach(canvas=>{
    const id=Number(canvas.dataset.item),slot=Math.floor(id/8);
    const look=bare();look[slot]=id%8*10+Number(canvas.dataset.tone);
    wardrobe.dress(look);
    bounds.setFromObject(model).getCenter(center);bounds.getSize(size);
    camera.position.copy(center).add(new T.Vector3(slot===5||slot===4&&dog?4:1,1,slot===6?-5:5));camera.lookAt(center);
    camera.zoom=1.78/Math.max(size.y,size.x*.74,size.z*.8,.01);camera.updateProjectionMatrix();
    gl.render(scene,camera);
    canvas.getContext('2d')?.drawImage(gl.domElement,0,gl.domElement.height-84,120,84,0,0,120,84);
  });
  wardrobe.dress(bare());gl.setViewport(viewport);
}
