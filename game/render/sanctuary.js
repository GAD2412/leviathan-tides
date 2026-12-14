import { W, H, WATER_Y, hash } from './space.js';

function fillShape(ctx, color, draw) {
  ctx.fillStyle = color;
  ctx.beginPath();
  draw(ctx);
  ctx.closePath();
  ctx.fill();
}

export function paintSanctuarySky(ctx) {
  const sunset=ctx.createRadialGradient(944,191,14,944,191,345);
  sunset.addColorStop(0,'#ffd992');
  sunset.addColorStop(.22,'#ffa568bc');
  sunset.addColorStop(1,'#9266aa00');
  ctx.fillStyle=sunset;
  ctx.fillRect(0,0,W,WATER_Y);
  const horizon=ctx.createLinearGradient(0,85,0,WATER_Y);
  horizon.addColorStop(0,'#7d63a000');
  horizon.addColorStop(.56,'#d286a442');
  horizon.addColorStop(1,'#ffbb857a');
  ctx.fillStyle=horizon;ctx.fillRect(0,75,W,WATER_Y-75);
  ctx.save();
  const sun=ctx.createLinearGradient(0,155,0,245);
  sun.addColorStop(0,'#ffe6b5');sun.addColorStop(1,'#ef9877');
  ctx.shadowColor='#ffbd8380';ctx.shadowBlur=27;
  ctx.fillStyle=sun;ctx.beginPath();ctx.arc(944,191,27,0,Math.PI*2);ctx.fill();
  ctx.restore();
  for(let i=0;i<46;i++){
    const y=123+hash(i*4.117)*142, x=360+hash(i*2.773)*880;
    ctx.fillStyle=`rgba(255,169,179,${.03+hash(i*2.58)*.10})`;
    ctx.beginPath();ctx.ellipse(x,y,16+hash(i*5)*114,.8+hash(i)*2.3,-.025,0,Math.PI*2);ctx.fill();
  }
  for(let layer=0;layer<3;layer++){
    const y=295+layer*10;
    fillShape(ctx,['#675d86','#544d74','#2d425b'][layer],c=>{
      c.moveTo(0,WATER_Y);
      for(let x=0;x<=W;x+=10){
        const a=x/(147-layer*19), peaks=Math.pow(Math.abs(Math.sin(a+layer*1.9)),6);
        const cliff=(.52+.48*Math.cos(a*.93))*peaks;
        c.lineTo(x,y-(layer===2?79:126)*cliff-6*hash(x+layer));
      }
      c.lineTo(W,WATER_Y);
    });
  }
  // Carved gate above the waterline, seen against the sea glow.
  ctx.fillStyle='#303751';
  for(const x of [852,1080]) fillShape(ctx,'#303751',c=>{
    c.moveTo(x-23,316);c.lineTo(x+3,191);c.lineTo(x+28,183);
    c.lineTo(x+44,315);
  });
  ctx.strokeStyle='#3c3b56';
  ctx.lineWidth=26;
  ctx.beginPath();
  ctx.ellipse(987,236,114,64,0,Math.PI,2*Math.PI);ctx.stroke();
  ctx.strokeStyle='#f4b08d63';
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.ellipse(987,234,116,68,0,Math.PI,2*Math.PI);ctx.stroke();
  for(let i=0;i<79;i++){
    const y=302+hash(i*3.77)*16;
    ctx.fillStyle=`rgba(255,209,154,${.10+hash(i*8.93)*.45})`;
    ctx.fillRect(844+hash(i*1.71)*222,y,5+hash(i*9.15)*22,1);
  }
}

export function paintVentCity(ctx) {
  // Three overlapping silhouettes read as basalt towers even at the dossier’s thumbnail size.
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<13;i++){
      const x=500+i*70+hash(21+i*3)*53, h=63+hash(i*2.42)*179;
      const y=715+pass*60, w=24+hash(i*8)*39, lean=(hash(i+541)-.5)*25;
      const rock=ctx.createLinearGradient(x-w,y-h,x+w,y);
      rock.addColorStop(0,pass?'#64546c':'#555b72');
      rock.addColorStop(.46,pass?'#473750':'#3b475c');
      rock.addColorStop(1,pass?'#1c283b':'#263d50');
      fillShape(ctx,rock,c=>{
        c.moveTo(x-w,y);c.lineTo(x-w*.55,y-h*.78);c.lineTo(x+lean-w*.45,y-h);
        c.lineTo(x+lean+w*.43,y-h*.93);c.lineTo(x+w*.74,y-h*.17);c.lineTo(x+w,y);
      });
      ctx.strokeStyle=pass?'#b17eb762':'#9388ae59';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(x+lean-w*.35,y-h*.95);ctx.lineTo(x-w*.21,y-h*.24);
      ctx.lineTo(x-w*.43,y);ctx.stroke();
    }
  }
}

const VENTS = [[634,688,1],[919,729,1],[1150,664,.7]];
export function drawVentLight(ctx,t) {
  ctx.save();
  ctx.globalCompositeOperation='screen';
  for(let i=0;i<VENTS.length;i++){
    const [x,y,size]=VENTS[i];
    const light=ctx.createRadialGradient(x,y-27,1,x,y-27,118*size);
    light.addColorStop(0,i===1?'#ed7c7590':'#4ac8bba0');
    light.addColorStop(.4,i===1?'#b9487046':'#358ba866');
    light.addColorStop(1,'#242d4700');
    ctx.fillStyle=light;ctx.fillRect(x-124,y-152,248,245);
    for(let k=0;k<15;k++){
      const a=(k*.153+t*(.23+i*.035))%1;
      const sx=x+Math.sin(k*1.6+a*3+Math.sin(t*.7))*a*24;
      ctx.strokeStyle=i===1?`rgba(255,169,161,${.38*(1-a)})`:`rgba(153,255,234,${.49*(1-a)})`;
      ctx.lineWidth=.8;
      ctx.beginPath();ctx.arc(sx,y-a*172*size,1.2+a*3,0,6.29);ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawMonarch(ctx, spine, pose) {
  const l=pose.len;
  const at=(i,side=0)=>{
    const point=spine[Math.round(i*(spine.length-1))];
    return [point.x,point.y+side*point.h];
  };
  const wave=Math.sin(pose.ph-1.1)*l*.067;
  const tail=at(1);
  const head=at(.09);
  const skin=ctx.createLinearGradient(0,-l*.42,0,l*.38);
  skin.addColorStop(0,'#bef8ed');skin.addColorStop(.24,'#676fbb');
  skin.addColorStop(.47,'#253459');skin.addColorStop(.65,'#965e9f');
  skin.addColorStop(.82,'#e5b4ba');skin.addColorStop(1,'#415d98');
  // Each wing folds across a hinge. The near wing is painted after the mantle.
  for(const side of [-1,0,1]){
    const foil=side===0;
    fillShape(ctx,skin,c=>{
      c.moveTo(0,0);
      if(foil){
        c.bezierCurveTo(...at(.15,-1.1),...at(.42,-1.15),...at(.69,-.62));
        c.bezierCurveTo(...at(.93,-.65),tail[0]-l*.09,tail[1]+wave*.8,tail[0]-l*.48,tail[1]+wave*1.8);
        c.bezierCurveTo(tail[0]-l*.08,tail[1]+l*.032,...at(.78,.62),...at(.64,.75));
        c.bezierCurveTo(...at(.37,1.25),...at(.14,1.22),0,0);
      }else{
        c.bezierCurveTo(-l*.07,side*l*.14,-l*.18,side*l*.28,-l*(side<0?.47:.58),side*l*.39+wave);
        c.bezierCurveTo(-l*.61,side*l*.29,-l*.68,side*l*.17,-l*.66,side*l*.085);
        c.bezierCurveTo(-l*.54,side*l*.09,-l*.31,side*l*.1,0,0);
      }
    });
    ctx.strokeStyle=side===0?'#fbd6d4cf':'#83deea96';
    ctx.lineWidth=Math.max(1,l*.004);
    ctx.stroke();
    if(!foil){
      for(let i=0;i<6;i++){
        const root=at(.1+i*.041,side*.15);
        ctx.beginPath();ctx.moveTo(...root);
        ctx.quadraticCurveTo(-l*(.27+i*.027),side*l*(.14+i*.009),-l*(.46+i*.031),side*l*(.34-i*.042)+wave*.8);
        ctx.strokeStyle=i%2?'#a7a7e07c':'#9eecf58c';ctx.lineWidth=l*.003;ctx.stroke();
      }
    }
  }
  // Forward horns and a bright orbital seam, so the species reads from the cutaway.
  fillShape(ctx,'#52657f',c=>{
    c.moveTo(-l*.16,-l*.079);
    c.bezierCurveTo(-l*.079,-l*.115,-l*.055,-l*.11,l*.014,-l*.103);
    c.quadraticCurveTo(l*.05,-l*.082,l*.027,-l*.052);
    c.quadraticCurveTo(l*.005,-l*.067,-l*.017,-l*.049);
  });
  ctx.strokeStyle='#b7f9ec';ctx.lineWidth=l*.006;
  ctx.beginPath();
  ctx.moveTo(...at(.13,-.57));ctx.quadraticCurveTo(-l*.045,-l*.055,-l*.022,-l*.021);ctx.stroke();
  for(let i=0;i<3;i++){
    const [x,y]=at(.1+i*.11,.5);
    ctx.fillStyle=i===0?'#e8ffea':'#aaf3e1';
    ctx.beginPath();ctx.arc(x,y,l*(i===0?.014:.008),0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle='#202547';
  ctx.beginPath();ctx.ellipse(head[0]+l*.007,head[1]-l*.015,l*.011,l*.014,-.24,0,Math.PI*2);ctx.fill();
}
