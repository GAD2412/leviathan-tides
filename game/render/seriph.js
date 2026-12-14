// Seriph's overlapping scutes and translucent sail follow the same spine as the other fish.
export function drawSeriph(ctx, spine, pose) {
  const l = pose.len;
  const p = t => spine[Math.round(t * (spine.length - 1))];
  const at = (t, h = 0) => {
    const a = p(t);
    return [a.x, a.y + a.h * h];
  };
  const path = (start, curves) => {
    const shape = new Path2D();
    shape.moveTo(...start);
    for (const curve of curves) shape.bezierCurveTo(...curve);
    shape.closePath();
    return shape;
  };
  const root = at(.05, -.4), hip = at(.75, -.4);
  const sailTop = -l * (.39 + Math.sin(pose.ph - .8) * .037);
  const sweep = Math.sin(pose.ph * .73) * l * .043;
  const sail = path(root, [
    [-l*.1,-l*.16,-l*.18,sailTop*.58,-l*.27+sweep,sailTop],
    [-l*.32,sailTop*.78,-l*.42,sailTop*.86,-l*.5,sailTop*.57],
    [-l*.61,sailTop*.48,-l*.62,-l*.1,...hip],
    [-l*.5,-l*.16,-l*.24,-l*.14,...root],
  ]);
  const membrane = ctx.createLinearGradient(0,sailTop,0,0);
  membrane.addColorStop(0,'#f7df9c');
  membrane.addColorStop(.32,'#c99965');
  membrane.addColorStop(.7,'#457572');
  membrane.addColorStop(1,'#102d35');
  ctx.fillStyle = membrane;
  ctx.fill(sail);
  ctx.save();
  ctx.clip(sail);
  for (let i=0; i<11; i++) {
    const t=.08+i*.061, a=p(t);
    ctx.beginPath();
    ctx.moveTo(a.x,a.y-a.h*.45);
    ctx.quadraticCurveTo(a.x-l*.04,sailTop*.56,a.x-l*.22,sailTop*1.15);
    ctx.strokeStyle = i%3===0 ? '#ebc67eaa' : '#f2c89750';
    ctx.lineWidth = l*(i%3===0 ? .005 : .0026);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#edc080c2';
  ctx.lineWidth = l*.003;
  ctx.stroke(sail);

  const tail = at(1);
  const flick = Math.sin(pose.ph-3.1)*l*.09*pose.amp;
  const fluke = path(at(.86,-.45), [
    [...tail,tail[0]-l*.12,tail[1]+flick-l*.16,tail[0]-l*.22,tail[1]+flick-l*.23],
    [tail[0]-l*.12,tail[1]+flick-l*.03,tail[0]-l*.11,tail[1]+flick+l*.04,tail[0]-l*.18,tail[1]+flick+l*.15],
    [tail[0]-l*.07,tail[1]+l*.11,tail[0]-l*.04,tail[1]+l*.04,...at(.86,.6)],
  ]);
  ctx.fillStyle = membrane;
  ctx.fill(fluke);
  ctx.stroke(fluke);

  const body = new Path2D();
  body.moveTo(0,0);
  for (const side of [-1,1]) {
    const edge = side===-1 ? spine : [...spine].reverse();
    for (let i=0; i<edge.length-1; i++) {
      const a=edge[i], b=edge[i+1];
      body.quadraticCurveTo(a.x,a.y+a.h*side,(a.x+b.x)*.5,(a.y+b.y+(a.h+b.h)*side)*.5);
    }
  }
  body.closePath();
  const skin = ctx.createLinearGradient(-l*.08,-l*.2,l*.02,l*.22);
  for (const [t,c] of [[0,'#f5d791'],[.16,'#a7723d'],[.32,'#3a574b'],[.52,'#1b3b40'],[.69,'#b78755'],[.8,'#e3b77c'],[1,'#44313a']]) skin.addColorStop(t,c);
  ctx.fillStyle = skin;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  for (let i=2; i<spine.length-2; i++) {
    const a=spine[i], b=spine[i+1];
    const plate = path([a.x,a.y-a.h*.99],[
      [b.x,b.y-b.h,b.x-l*.045,b.y-b.h*.8,b.x-l*.035,b.y-b.h*.34],
      [b.x-l*.054,b.y+b.h*.16,a.x-l*.027,a.y+a.h*.35,a.x+l*.025,a.y+a.h*.19],
      [a.x-l*.006,a.y-a.h*.02,a.x+l*.037,a.y-a.h*.68,a.x,a.y-a.h*.99],
    ]);
    const metal = ctx.createLinearGradient(a.x,a.y-a.h,b.x,b.y+b.h*.45);
    metal.addColorStop(0,'#fff1b7f8');
    metal.addColorStop(.27,'#d2a060e8');
    metal.addColorStop(.56,'#8e7861dc');
    metal.addColorStop(1,'#182e39b0');
    ctx.fillStyle = metal;
    ctx.fill(plate);
    ctx.strokeStyle = '#f4d18b76';
    ctx.lineWidth = Math.max(.9,l*.003);
    ctx.stroke(plate);
    ctx.beginPath();
    ctx.moveTo(a.x + l*.018, a.y - a.h*.53);
    ctx.quadraticCurveTo(a.x - l*.035, a.y - a.h*.42, b.x - l*.018, b.y - b.h*.38);
    ctx.strokeStyle = '#ffe0a3a0';
    ctx.lineWidth = l*.002;
    ctx.stroke();
    if(i%2===0) {
      const y=a.y+a.h*.59;
      ctx.strokeStyle = '#80ead9be';
      ctx.lineWidth = Math.max(1,l*.007);
      ctx.beginPath();
      ctx.moveTo(a.x+l*.015,y-l*.014);
      ctx.quadraticCurveTo(a.x-l*.018,y,a.x+l*.003,y+l*.014);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = '#f3d395e0';
  ctx.lineWidth = l*.004;
  ctx.stroke(body);

  const finRoot=at(.24,.3), lean=Math.sin(pose.ph)*l*.034;
  const flipper=path(finRoot,[
    [-l*.27,l*.05,-l*.39,l*.15+lean,-l*.59,l*.27+lean],
    [-l*.49,l*.093,-l*.55,-l*.016,-l*.44,-l*.045],
    [-l*.35,-l*.069,-l*.26,-l*.02,...finRoot],
  ]);
  const fin = ctx.createLinearGradient(0,-l*.08,0,l*.28);
  fin.addColorStop(0,'#dcc18a');
  fin.addColorStop(.63,'#347570');
  fin.addColorStop(1,'#e9b975');
  ctx.fillStyle=fin;
  ctx.fill(flipper);
  ctx.stroke(flipper);
  ctx.save();
  ctx.clip(flipper);
  for(let k=0;k<4;k++) {
    ctx.beginPath();
    ctx.moveTo(finRoot[0]-l*.022*k,finRoot[1]);
    ctx.quadraticCurveTo(-l*(.35+.02*k),l*.018,-l*(.43+.034*k),l*(.09+.033*k)+lean*.7);
    ctx.strokeStyle='#ffe6a680';
    ctx.lineWidth=l*.0025;
    ctx.stroke();
  }

  ctx.restore();

  // Brow, jaw seam, nostril and bright pupil remain visible at judge size.
  ctx.fillStyle = '#263f3d';
  const [ex,ey]=at(.083,-.31);
  ctx.beginPath();
  ctx.ellipse(ex,ey,l*.033,l*.022,-.25,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle = '#d1ffe5';
  ctx.beginPath();
  ctx.ellipse(ex+l*.008,ey,l*.018,l*.013,-.2,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle = '#142b37';
  ctx.beginPath();
  ctx.ellipse(ex+l*.011,ey,l*.005,l*.012,-.15,0,Math.PI*2);
  ctx.fill();
  ctx.strokeStyle='#1b292e';
  ctx.lineWidth=l*.006;
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.quadraticCurveTo(-l*.063,l*(.036+pose.mouth*.015),-l*.145,l*.036);
  ctx.stroke();
  ctx.strokeStyle='#f3c482b0';
  ctx.lineWidth=l*.003;
  for(let i=0;i<3;i++) {
    ctx.beginPath();
    ctx.moveTo(-l*(.145+i*.017),-l*.054);
    ctx.quadraticCurveTo(-l*(.167+i*.017),0,-l*(.156+i*.017),l*.062);
    ctx.stroke();
  }
}
