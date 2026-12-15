import { createFlight } from './role-flight.js?v=3';
import { smooth } from './mark-paths.js';

// A sheet of parallel streams folds into the illustration. Each square
// keeps its own destination throughout the entrance.
export function createWave(context, request) {
  const flight = createFlight(context.canvas, request);
  let split;
  const {sin, cos, PI} = Math;
  const cols = 126, rows = 48;
  const heights = new Float32Array(rows * cols);
  let progress, width, height, index;
  function begin(w, h, seconds, light, reduced) {
    split = flight.begin(w,h,light);
    if(split===1) return 1;
    width = w;
    height = h;
    index = 0;
    progress = reduced ? 1 : smooth(.18, 1.94, seconds);
    if(split>0) return split;
    context.save();
    context.strokeStyle = light ? '#017368' : '#35ead2';
    context.lineWidth = .86;
    const t = reduced ? 0 : seconds;
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1);
      context.beginPath();
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const ridge = sin(u*7.7+v*3.7-t*.45)*.064 + cos(u*11-v*3+t*.58)*.039;
        const y = h*(.39 + .25*v + ridge - .083*sin(5*u+v*4-t*.36));
        heights[j*cols+i] = y;
        const base = h*.80 + (y-h*.5)*.51;
        const taper = smooth(0,.15,u) * smooth(0,.15,1-u);
        context.lineTo(u*w, (.8*h + (base-.8*h)*taper)*progress + y*(1-progress));
      }
      context.globalAlpha = (.12+.072*sin(v*13+t*.61))*(1-progress*.68);
      context.stroke();
    }
    context.restore();
  }
  function dot(x, y, d) {
    if(split>0) {
      flight.draw(x,y,d,context.fillStyle,context.globalAlpha);
      return;
    }
    if (progress === 1) {
      context.fillRect(x-d*.5, y-d*.5, d, d);
      return;
    }
    const i = index++ % heights.length;
    const u = (i%cols)/(cols-1);
    const v = i/heights.length;
    const f = smooth(.13*v + .1*u, .74 + .26*v, progress);
    const arc = sin(f * PI);
    const px = x*f + width*(u*(1-f) + arc*.044*sin(7*v));
    const py = y*f + heights[i]*(1-f) - arc*height*.087*sin(2*v+u*4);
    const size = d*(.68+.32*f);
    context.fillRect(px-size*.5, py-size*.5, size, size);
  }
  return {begin, dot};
}
