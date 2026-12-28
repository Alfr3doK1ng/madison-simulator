import {sheets,packSheets} from './atlas-pixels.js';
import {openModule} from './module-worker.js';
import {file} from './geo.js';

async function threaded(source,side,downloads){
  const {worker,url}=openModule(source,'Campus textures');
  let timer,running=true;
  try{
    return await new Promise((resolve,reject)=>{
      worker.onerror=e=>{e.preventDefault?.();reject(Error(e.message))};
      worker.onmessageerror=()=>reject(Error('Unable to transfer textures'));
      worker.onmessage=({data})=>{
        if(data.error)reject(Error(data.error));
        else resolve(data)
      };
      worker.postMessage({side,limit:navigator.hardwareConcurrency>=4?3:2});
      let sent=0;
      // Dispatch each sheet as it becomes available. Start the timeout
      // only when the last network request has actually completed.
      for(const [index,request] of downloads.entries()){
        request.then(blob=>{
          if(!running)return;
          worker.postMessage({index,blob});
          if(++sent===sheets.length)
            timer=setTimeout(()=>reject(Error('Texture worker timed out')),30000)
        }).catch(reject)
      }
    })
  }finally{
    running=false;
    clearTimeout(timer);
    worker.terminate();
    if(url)URL.revokeObjectURL(url)
  }
}

export async function loadSheets(compact,source=null){
  const side=compact?256:512;
  const downloads=sheets.map(async key=>{
    const uri=await file((compact?'art/compact/':'art/')+key+'.webp');
    const response=await fetch(uri);
    if(!response.ok)throw Error('Cannot load '+key+' ('+response.status+')');
    return response.blob()
  });
  if(source&&typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    try{
      const data=await threaded(source,side,downloads);
      return {...data,threaded:true}
    }catch{/* Older WebKit and blocked workers use the same downloaded bytes. */}
  }
  const {copy,data}=packSheets(side,document.createElement('canvas'));
  const blobs=await Promise.all(downloads);
  for(const [i,blob] of blobs.entries()){
    const uri=URL.createObjectURL(blob);
    try{
      const image=new Image();image.src=uri;
      await image.decode();copy(image,i)
    }finally{URL.revokeObjectURL(uri)}
  }
  return {...data,threaded:false}
}
