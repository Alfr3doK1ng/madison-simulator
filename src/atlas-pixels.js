// Convert each source sheet to contiguous, vertically flipped array
// layers. Single-source for OffscreenCanvas and the main-thread fallback.
// Each full sheet is read once. Process each in turn to keep memory bounded.
export const sheets=['materials','objects','plants','natural','canopy','perennials','relief','close-maps','close'];
const layout=[[0,16],[16,8],[24,8],[32,20],[52,20],[72,4],[0,16],[16,8],[0,8]];
export function packSheets(side,canvas){
  const pixels=new Uint8Array(76*side*side*4);
  const relief=new Uint8Array(24*side*side*4);
  const close=new Uint8Array(8*side*side*16);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('Texture conversion unavailable');
  function copy(image,index){
    const [base,count]=layout[index];
    const size=index===8?2*side:side,cols=index===5?2:4;
    const width=cols*size,height=count/cols*size;
    if(width!==image.width||height!==image.height)throw Error('Unexpected sheet dimensions for '+sheets[index]);
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
    }else ctx.clearRect(0,0,width,height);
    ctx.setTransform(1,0,0,-1,0,height);
    ctx.drawImage(image,0,0);
    const src=ctx.getImageData(0,0,width,height).data;
    const target=index===8?close:index<6?pixels:relief;
    const line=size*4;
    for(let j=0;j<count;j++){
      const layer=base+j;
      let read=((height-size*(1+Math.floor(j/cols)))*width+j%cols*size)*4;
      const first=layer*size*line;
      for(let row=0;row<size;row++){
        target.set(src.subarray(read,read+line),first+row*line);
        read+=width*4
      }
      // Preserve fall color where mip footprints span leaf and sky.
      if(index<6&&(layer>=48||layer>=32&&layer<=35||layer>=40&&layer<=43)){
        const data=new Uint8ClampedArray(target.buffer,first,size*line);
        for(let k=3;k<data.length;k+=4){
          if(data[k]===255)continue;
          const a=data[k]/255;
          data[k-3]*=a;data[k-2]*=a;data[k-1]*=a
        }
      }
    }
  }
  return {copy,data:{pixels,relief,close}}
}
