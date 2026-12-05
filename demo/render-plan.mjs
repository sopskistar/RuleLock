export function renderPlan(cuts, captions, fps) {
  const boundaries=cuts.map(seconds=>Math.round(seconds*fps));
  const frames=new Set();
  for(const frame of boundaries.slice(0,-1)){
    const offsets=frame===0?Array.from({length:28},(_,i)=>i):[0,4,8,13,18];
    for(const offset of offsets)frames.add(frame+offset);
  }
  for(const {startMs,endMs} of captions) {
    frames.add(Math.ceil(startMs*fps/1000));
    frames.add(Math.ceil(endMs*fps/1000));
  }
  return [...frames].filter(frame=>frame<boundaries.at(-1)).sort((a,b)=>a-b);
}
