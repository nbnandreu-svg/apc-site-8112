export const buffer = document.createElement('canvas').getContext('2d',{willReadFrequently:true});

export function seeded(n) {
  return () => (n = Math.imul(1664525,n)+1013904223 >>> 0) / 4294967296;
}

export function readPixels(rect, frame, paint, dots) {
  const scale = Math.min(1.5, 800 / rect.width);
  buffer.canvas.width = Math.ceil(rect.width * scale);
  buffer.canvas.height = Math.ceil(rect.height * scale);
  const {width,height} = buffer.canvas;
  if (!width || !height) return;
  buffer.setTransform(scale,0,0,scale,0,0);
  paint(buffer);
  const rgba = buffer.getImageData(0,0,width,height).data;
  for (let i=3;i<rgba.length;i+=4) {
    if (rgba[i]<78) continue;
    const k=i>>2;
    dots.push({x:rect.left+(k%width+.5)/scale, y:rect.top-frame+(Math.trunc(k / width)+.5)/scale});
  }
}

// Range accounts for responsive line breaks and alignment. The baseline uses
// the same font metrics as the DOM, including the space above capital letters.
export function textDots(el,frame,dots) {
  const c=getComputedStyle(el), node=el.firstChild;
  if (node?.nodeType!==Node.TEXT_NODE) return;
  const text=node.data;
  const range=new Range();
  const lines=[];
  for(let i=0;i<text.length;i++) {
    range.setStart(node,i);
    range.setEnd(node,i+1);
    const r=range.getBoundingClientRect();
    if (!r.width) continue;
    const row=lines[lines.length-1];
    if (!row || Math.abs(row.top-r.top)>2) {
      lines.push({left:r.left,top:r.top,height:r.height,text:text[i]});
    } else row.text+=text[i];
  }
  for(const row of lines) {
    const rect={...row,left:row.left-3,width:el.offsetWidth+10};
    readPixels(rect,frame,ctx=>{
      ctx.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;
      ctx.letterSpacing=c.letterSpacing;
      const str=c.textTransform==='uppercase'?row.text.toUpperCase():row.text;
      const m=ctx.measureText(str);
      const baseline=(row.height+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)*.5;
      ctx.fillText(str,3,baseline);
    },dots);
  }
}
