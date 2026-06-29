import { useState, useEffect, useRef, useCallback } from "react";

const C1="#0C9AB8",C1L="#E0F5FA",C1D="#086A80",C2="#E8540A",C2L="#FEF0E8",C2D="#9E3A07",GOLD="#C97D10";

const CHALS=[
  {icon:"👑",title:"Sp1 Dominates",goal:"Drive Sp2 below 5 individuals (t>60).",
   hint:"Lower K1 or raise mu1 so Sp1 R* < Sp2 R*.",
   failMsg:"Sp1 did not win. Lower K1 or raise mu1.",
   check:(s)=>s.N2<5&&s.N1>100&&s.t>60,fail:(s)=>s.t>80&&!(s.N2<5&&s.N1>100)},
  {icon:"🔀",title:"Supply Flip",goal:"Change ONLY Supply S so that Sp2 wins.",
   hint:"Move S between R*1 and R*2.",
   failMsg:"Sp2 did not win. Move Supply S between the two R* values.",
   check:(s)=>s.N1<5&&s.N2>100&&s.t>60,fail:(s)=>s.t>80&&!(s.N1<5&&s.N2>100)},
  {icon:"🌿",title:"Stable Coexistence",goal:"Keep BOTH species above 200 for 80+ steps.",
   hint:"Each species must consume more of its own limiting resource (C ratio).",
   failMsg:"Coexistence failed. Adjust consumption ratios in Two Species section.",
   check:(s)=>s.N1>200&&s.N2>200&&s.t>80,fail:(s)=>s.t>120&&!(s.N1>200&&s.N2>200)},
  {icon:"⚡",title:"Speed Kill",goal:"Drive one species extinct in under 25 steps.",
   hint:"Maximize R* gap — raise K or lower mu of the loser.",
   failMsg:"Too slow! Make the R* gap larger.",
   check:(s)=>(s.N1<1||s.N2<1)&&s.t<25,fail:(s)=>s.t>=25&&s.N1>0&&s.N2>0},
  {icon:"⚖️",title:"Priority Effects",goal:"Run twice — winner should differ each time.",
   hint:"Cross ZNGIs and set consumption so each species over-consumes the other's limiting resource.",
   failMsg:"Same species won both times. Adjust consumption vectors.",
   check:(s)=>(s._runs||0)>=2&&(s._winners?.size||0)>=2,
   fail:(s)=>(s._runs||0)>=2&&(s._winners?.size||0)<2},
];

const DEFAULT_P={mu1:1.0,K1:10,m1:0.5,mu2:1.5,K2:15,m2:0.6,S1:30,S2:30,
  s1r1:5,s1r2:8,s2r1:10,s2r2:5,s1c:2.0,s2c:0.5};

function rstar(mu,K,m){return mu<=m?Infinity:(m*K)/(mu-m);}
function kFromR(rmin,mu,m){return mu>m?rmin*(mu-m)/m:10;}
function makeSimState(P){return{N1:1000,N2:1000,R1:P.S1,R2:P.S2,t:0,hist1:[],hist2:[],_runs:0,_winners:new Set()};}

function odeStep(sim,P){
  const{N1,N2,R1,R2}=sim,dt=0.12,c=0.018;
  const K1=kFromR(P.s1r1,P.mu1,P.m1),K1r2=kFromR(P.s1r2,P.mu1,P.m1);
  const K2=kFromR(P.s2r1,P.mu2,P.m2),K2r2=kFromR(P.s2r2,P.mu2,P.m2);
  const g1=Math.min(P.mu1*R1/(K1+R1),P.mu1*R2/(K1r2+R2));
  const g2=Math.min(P.mu2*R1/(K2+R1),P.mu2*R2/(K2r2+R2));
  const nR1=Math.max(0,R1+(P.S1-R1-c*(P.s1c*g1*N1+P.s2c*g2*N2))*dt);
  const nR2=Math.max(0,R2+(P.S2-R2-c*(g1*N1+g2*N2))*dt);
  let nN1=Math.max(0,N1*(1+(g1-P.m1)*dt)),nN2=Math.max(0,N2*(1+(g2-P.m2)*dt));
  if(nN1<1)nN1=0;if(nN2<1)nN2=0;
  const cap=500;
  const h1=sim.hist1.length>=cap?[...sim.hist1.slice(1),nN1]:[...sim.hist1,nN1];
  const h2=sim.hist2.length>=cap?[...sim.hist2.slice(1),nN2]:[...sim.hist2,nN2];
  return{...sim,N1:nN1,N2:nN2,R1:nR1,R2:nR2,t:sim.t+1,hist1:h1,hist2:h2};
}

function ocStyle(type){
  const m={idle:"#F5F0EA|#9A8070",sp1:C1L+"|"+C1D,sp2:C2L+"|"+C2D,
    coex:"#E6F7EF|#0f5c30",ongoing:"#FFF8E8|#6B4000",extinct:"#F0EBE8|#6B5040",running:"#F5F0EA|#9A8070"};
  const[bg,col]=(m[type]||m.idle).split("|");
  return{borderRadius:7,padding:"4px 10px",fontSize:".68rem",fontWeight:700,textAlign:"center",background:bg,color:col};
}

function useCanvas(draw,deps){
  const ref=useRef();
  useEffect(()=>{
    const cv=ref.current;if(!cv)return;
    const ctx=cv.getContext("2d");
    const W=cv.offsetWidth||300,H=cv.offsetHeight||160;
    cv.width=W;cv.height=H;
    ctx.clearRect(0,0,W,H);
    draw(ctx,W,H);
  },deps);
  return ref;
}

function axes(ctx,pad,pw,ph,mX,mY,stepsX,stepsY){
  ctx.strokeStyle="rgba(200,185,165,.2)";ctx.lineWidth=1;
  for(let i=0;i<=stepsX;i++){const x=pad.l+(i/stepsX)*pw;ctx.beginPath();ctx.moveTo(x,pad.t);ctx.lineTo(x,pad.t+ph);ctx.stroke();}
  for(let i=0;i<=stepsY;i++){const y=pad.t+(i/stepsY)*ph;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+pw,y);ctx.stroke();}
  ctx.strokeStyle="#C0A888";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(pad.l,pad.t);ctx.lineTo(pad.l,pad.t+ph);ctx.lineTo(pad.l+pw,pad.t+ph);ctx.stroke();
  ctx.fillStyle="#999";ctx.font="8px DM Mono,monospace";
  for(let i=0;i<=stepsX;i++){const v=mX*i/stepsX;ctx.textAlign="center";ctx.fillText(Math.round(v),pad.l+(i/stepsX)*pw,pad.t+ph+11);}
  for(let i=0;i<=stepsY;i++){const v=mY*(1-i/stepsY);ctx.textAlign="right";ctx.fillText(v%1===0?v:v.toFixed(1),pad.l-2,pad.t+(i/stepsY)*ph+3);}
}

function RStarCanvas({P}){
  const ref=useCanvas((ctx,W,H)=>{
    ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
    const rs1=rstar(P.mu1,P.K1||kFromR(P.s1r1,P.mu1,P.m1),P.m1);
    const rs2=rstar(P.mu2,P.K2||kFromR(P.s2r1,P.mu2,P.m2),P.m2);
    const pad={l:36,r:8,t:12,b:22},mX=Math.max(50,P.S1*1.3),mY=2.5;
    const pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
    const tX=v=>pad.l+(v/mX)*pw,tY=v=>pad.t+ph-(v/mY)*ph;
    axes(ctx,pad,pw,ph,mX,mY,5,5);
    const K1=kFromR(P.s1r1,P.mu1,P.m1),K2=kFromR(P.s2r1,P.mu2,P.m2);
    [[P.mu1,K1,P.m1,C1,"R*1",rs1],[P.mu2,K2,P.m2,C2,"R*2",rs2]].forEach(([mu,K,m,col,lb,rs])=>{
      ctx.beginPath();for(let r=0;r<=mX;r+=mX/200){const g=mu*r/(K+r);r===0?ctx.moveTo(tX(r),tY(g)):ctx.lineTo(tX(r),tY(g));}
      ctx.strokeStyle=col;ctx.lineWidth=2.5;ctx.stroke();
      ctx.strokeStyle=col+"70";ctx.lineWidth=1.2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(pad.l,tY(m));ctx.lineTo(pad.l+pw,tY(m));ctx.stroke();ctx.setLineDash([]);
      if(isFinite(rs)&&rs<=mX){
        ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(tX(rs),pad.t);ctx.lineTo(tX(rs),pad.t+ph);ctx.stroke();ctx.setLineDash([]);
        const g2=ctx.createRadialGradient(tX(rs),tY(m),0,tX(rs),tY(m),9);g2.addColorStop(0,col+"66");g2.addColorStop(1,"transparent");
        ctx.beginPath();ctx.arc(tX(rs),tY(m),9,0,Math.PI*2);ctx.fillStyle=g2;ctx.fill();
        ctx.beginPath();ctx.arc(tX(rs),tY(m),5,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.stroke();
        ctx.fillStyle=col;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText(lb+"="+rs.toFixed(1),tX(rs),pad.t+9);
      }
    });
    if(P.S1<=mX){ctx.strokeStyle=GOLD;ctx.lineWidth=1.5;ctx.setLineDash([5,3]);ctx.beginPath();ctx.moveTo(tX(P.S1),pad.t);ctx.lineTo(tX(P.S1),pad.t+ph);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=GOLD;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("S",tX(P.S1),pad.t+9);}
    ctx.fillStyle="#857060";ctx.font="9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("Resource R",pad.l+pw/2,H-1);
    ctx.save();ctx.translate(8,pad.t+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText("Growth",0,0);ctx.restore();
  },[P]);
  return <canvas ref={ref} style={{width:"100%",height:"100%",display:"block"}}/>;
}

function ZNGICanvas({P,zt}){
  const{s1r1,s1r2,s2r1,s2r2}=P;
  const ref=useCanvas((ctx,W,H)=>{
    ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
    const mR=Math.max(22,s1r1*2,s1r2*2,s2r1*2,s2r2*2);
    const pad={l:36,r:8,t:12,b:22};
    const pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
    const tX=v=>pad.l+(v/mR)*pw,tY=v=>pad.t+ph-(v/mR)*ph;
    axes(ctx,pad,pw,ph,mR,mR,5,5);
    [[s1r1,s1r2,C1,"Sp1"],[s2r1,s2r2,C2,"Sp2"]].forEach(([r1,r2,col,lb])=>{
      ctx.save();ctx.fillStyle=col;ctx.globalAlpha=0.12;ctx.beginPath();
      if(zt==="essential"){if(tX(r1)<pad.l+pw&&tY(r2)>pad.t)ctx.rect(tX(r1),pad.t,pad.l+pw-tX(r1),tY(r2)-pad.t);}
      else{ctx.moveTo(pad.l,pad.t);ctx.lineTo(pad.l+pw,pad.t);ctx.lineTo(pad.l+pw,pad.t+ph);ctx.lineTo(tX(r1),pad.t+ph);ctx.lineTo(pad.l,tY(r2));ctx.closePath();}
      ctx.fill();ctx.globalAlpha=1;ctx.restore();
      const path=()=>{ctx.beginPath();if(zt==="essential"){ctx.moveTo(tX(r1),pad.t);ctx.lineTo(tX(r1),tY(r2));ctx.lineTo(pad.l+pw,tY(r2));}else{ctx.moveTo(tX(r1),pad.t+ph);ctx.lineTo(pad.l,tY(r2));}};
      ctx.save();ctx.strokeStyle=col;ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=14;ctx.globalAlpha=0.1;path();ctx.stroke();ctx.lineWidth=7;ctx.globalAlpha=0.16;path();ctx.stroke();ctx.restore();
      ctx.strokeStyle=col;ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";path();ctx.stroke();
      if(zt==="essential"){
        const x=tX(r1),y=tY(r2);
        const g=ctx.createRadialGradient(x,y,0,x,y,12);g.addColorStop(0,col+"55");g.addColorStop(1,"transparent");
        ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();
        ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.8;ctx.stroke();
      }
      ctx.fillStyle=col;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="left";
      ctx.fillText(lb,zt==="essential"?tX(r1)+7:pad.l+5,zt==="essential"?tY(r2)-5:tY(r2)-4);
    });
    ctx.fillStyle="#857060";ctx.font="9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("R1",pad.l+pw/2,H-1);
    ctx.save();ctx.translate(8,pad.t+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText("R2",0,0);ctx.restore();
  },[s1r1,s1r2,s2r1,s2r2,zt]);
  return <canvas ref={ref} style={{width:"100%",height:"100%",display:"block"}}/>;
}

function TwoSpecCanvas({P,onClickS}){
  const{s1r1,s1r2,s1c,s2r1,s2r2,s2c,S1,S2}=P;
  const ref=useCanvas((ctx,W,H)=>{
    ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
    const mR=Math.max(30,s1r1*2,s2r1*2,S1*1.2);
    const pad={l:36,r:8,t:12,b:22};
    const pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
    const tX=v=>pad.l+(v/mR)*pw,tY=v=>pad.t+ph-(v/mR)*ph;
    axes(ctx,pad,pw,ph,mR,mR,6,6);
    [[s1r1,s1r2,C1,"Sp1"],[s2r1,s2r2,C2,"Sp2"]].forEach(([r1,r2,col,lb])=>{
      if(tX(r1)<pad.l+pw&&tY(r2)>pad.t){ctx.fillStyle=col+"18";ctx.fillRect(tX(r1),pad.t,pad.l+pw-tX(r1),tY(r2)-pad.t);}
      const path=()=>{ctx.beginPath();ctx.moveTo(tX(r1),pad.t);ctx.lineTo(tX(r1),tY(r2));ctx.lineTo(pad.l+pw,tY(r2));};
      ctx.save();ctx.strokeStyle=col;ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=14;ctx.globalAlpha=0.1;path();ctx.stroke();ctx.lineWidth=7;ctx.globalAlpha=0.16;path();ctx.stroke();ctx.restore();
      ctx.strokeStyle=col;ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";path();ctx.stroke();
      const x=tX(r1),y=tY(r2);
      const gd=ctx.createRadialGradient(x,y,0,x,y,12);gd.addColorStop(0,col+"55");gd.addColorStop(1,"transparent");
      ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fillStyle=gd;ctx.fill();
      ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.8;ctx.stroke();
      ctx.fillStyle=col;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="left";ctx.fillText(lb,x+8,y-4);
    });
    const cx=(s1r1<s2r1&&s1r2>s2r2)||(s1r1>s2r1&&s1r2<s2r2);
    let eqX=null,eqY=null;
    if(cx){eqX=tX(s1r1<s2r1?s2r1:s1r1);eqY=tY(s1r1<s2r1?s1r2:s2r2);}
    const sx=tX(S1),sy=tY(S2);
    const sg=ctx.createRadialGradient(sx-2,sy-2,0,sx,sy,8);sg.addColorStop(0,"#F9D060");sg.addColorStop(1,GOLD);
    ctx.beginPath();ctx.arc(sx,sy,8,0,Math.PI*2);ctx.fillStyle=sg;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.8;ctx.stroke();
    ctx.fillStyle=GOLD;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("S",sx,sy-11);
    if(eqX!==null){
      ctx.strokeStyle="rgba(120,120,120,.28)";ctx.lineWidth=1.2;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(eqX,eqY);ctx.stroke();ctx.setLineDash([]);
      const eg=ctx.createRadialGradient(eqX,eqY,0,eqX,eqY,6);eg.addColorStop(0,"#6CDBA0");eg.addColorStop(1,"#2DA060");
      ctx.beginPath();ctx.arc(eqX,eqY,6,0,Math.PI*2);ctx.fillStyle=eg;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.8;ctx.stroke();
      ctx.fillStyle="#2DA060";ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="left";ctx.fillText("EQ",eqX+8,eqY-4);
      const vL=Math.min(pw,ph)*0.17;
      const arrow=(ang,col,lb2)=>{const x2=eqX+Math.cos(ang)*vL,y2=eqY-Math.sin(ang)*vL,a=Math.atan2(y2-eqY,x2-eqX),L=7;ctx.strokeStyle=col;ctx.lineWidth=2;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(eqX,eqY);ctx.lineTo(x2,y2);ctx.stroke();ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-L*Math.cos(a-.4),y2-L*Math.sin(a-.4));ctx.lineTo(x2-L*Math.cos(a+.4),y2-L*Math.sin(a+.4));ctx.closePath();ctx.fill();ctx.fillStyle=col;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText(lb2,x2+Math.cos(a)*11,y2+Math.sin(a)*11);};
      arrow(Math.atan2(1,s1c),C1,"C1");arrow(Math.atan2(1,s2c),C2,"C2");
    }
    ctx.fillStyle="#857060";ctx.font="9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("R1",pad.l+pw/2,H-1);
    ctx.save();ctx.translate(8,pad.t+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText("R2",0,0);ctx.restore();
  },[s1r1,s1r2,s1c,s2r1,s2r2,s2c,S1,S2]);
  const handleClick=useCallback((e)=>{
    if(!onClickS)return;
    const cv=ref.current;if(!cv)return;
    const rect=cv.getBoundingClientRect();
    const mR=Math.max(30,s1r1*2,s2r1*2,S1*1.2);
    const pad={l:36,r:8,t:12,b:22};
    const scX=cv.width/rect.width,scY=cv.height/rect.height;
    const cx=(e.clientX-rect.left)*scX,cy=(e.clientY-rect.top)*scY;
    const pw=cv.width-pad.l-pad.r,ph=cv.height-pad.t-pad.b;
    const r1=Math.max(0,((cx-pad.l)/pw)*mR);
    const r2=Math.max(0,((pad.t+ph-cy)/ph)*mR);
    onClickS(Math.round(r1*2)/2,Math.round(r2*2)/2);
  },[s1r1,s2r1,S1,onClickS]);
  return <canvas ref={ref} onClick={handleClick} style={{width:"100%",height:"100%",display:"block",cursor:"crosshair"}}/>;
}

function TimeSeriesCanvas({sim}){
  const ref=useCanvas((ctx,W,H)=>{
    ctx.fillStyle="#FDFAF7";ctx.fillRect(0,0,W,H);
    const{hist1,hist2}=sim;
    if(hist1.length<2){ctx.fillStyle="rgba(160,130,100,.4)";ctx.font="12px DM Sans,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("Press Play to start",W/2,H/2);return;}
    const pad={l:40,r:10,t:12,b:22},gW=W-pad.l-pad.r,gH=H-pad.t-pad.b;
    const maxN=Math.max(10,...hist1,...hist2),n=hist1.length;
    const px=i=>pad.l+(i/Math.max(n-1,1))*gW,py=v=>pad.t+gH*(1-Math.min(1,v/maxN));
    ctx.strokeStyle="rgba(200,185,165,.18)";ctx.lineWidth=1;
    for(let i=0;i<=4;i++){const y=pad.t+(i/4)*gH;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+gW,y);ctx.stroke();ctx.fillStyle="#B09878";ctx.font="8px DM Mono,monospace";ctx.textAlign="right";ctx.fillText(Math.round(maxN*(1-i/4)),pad.l-2,y+3);}
    const area=(h,col)=>{if(h.length<2)return;ctx.beginPath();ctx.moveTo(px(0),pad.t+gH);h.forEach((v,i)=>ctx.lineTo(px(i),py(v)));ctx.lineTo(px(h.length-1),pad.t+gH);ctx.closePath();ctx.fillStyle=col;ctx.globalAlpha=0.12;ctx.fill();ctx.globalAlpha=1;};
    area(hist1,C1);area(hist2,C2);
    const line=(h,col)=>{if(h.length<2)return;ctx.beginPath();ctx.moveTo(px(0),py(h[0]));for(let i=1;i<h.length;i++){const x0=px(i-1),x1=px(i),y0=py(h[i-1]),y1=py(h[i]);ctx.bezierCurveTo((x0+x1)/2,y0,(x0+x1)/2,y1,x1,y1);}ctx.strokeStyle=col;ctx.lineWidth=2.5;ctx.stroke();};
    line(hist1,C1);line(hist2,C2);
    const l1=hist1[n-1]||0,l2=hist2[n-1]||0;
    [[l1,C1,4],[l2,C2,gW/2+4]].forEach(([v,col,xo])=>{ctx.beginPath();ctx.arc(px(n-1),py(v),4,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=col;ctx.font="bold 9px DM Sans,sans-serif";ctx.textAlign="left";ctx.fillText("Sp"+(col===C1?"1":"2")+" "+Math.round(v),pad.l+xo,pad.t+9);});
    ctx.strokeStyle="#C0A888";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(pad.l,pad.t);ctx.lineTo(pad.l,pad.t+gH);ctx.lineTo(pad.l+gW,pad.t+gH);ctx.stroke();
    ctx.fillStyle="#B09878";ctx.font="8px DM Mono,monospace";ctx.textAlign="right";ctx.fillText("t="+Math.round(sim.t),W-pad.r,pad.t+gH+11);
    ctx.fillStyle="#857060";ctx.font="9px DM Sans,sans-serif";ctx.textAlign="center";ctx.fillText("Time",pad.l+gW/2,H-1);
    ctx.save();ctx.translate(9,pad.t+gH/2);ctx.rotate(-Math.PI/2);ctx.fillText("N",0,0);ctx.restore();
  },[sim]);
  return <canvas ref={ref} style={{width:"100%",height:"100%",display:"block"}}/>;
}

function Slider({label,min,max,step,value,onChange,color}){
  const pct=((value-min)/(max-min))*100;
  return(
    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:3}}>
      <span style={{fontSize:".63rem",color:"#9A8070",width:96,flexShrink:0}}>{label}</span>
      <div style={{position:"relative",flex:1,height:5,background:"#E8DDD0",borderRadius:3}}>
        <div style={{position:"absolute",left:0,top:0,height:"100%",width:`${pct}%`,background:color,borderRadius:3}}/>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e=>onChange(parseFloat(e.target.value))}
          style={{position:"absolute",inset:0,width:"100%",opacity:0,cursor:"pointer",height:"100%"}}/>
      </div>
      <span style={{fontFamily:"DM Mono,monospace",fontSize:".65rem",color:"#6B5040",width:32,textAlign:"right",flexShrink:0}}>
        {step>=1?value.toFixed(0):step<0.1?value.toFixed(2):value.toFixed(1)}
      </span>
    </div>
  );
}

function SH({col,ch}){return <div style={{fontWeight:800,fontSize:".64rem",letterSpacing:".07em",color:col,margin:"6px 0 3px",display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:"50%",background:col,display:"inline-block"}}/>{ch}</div>;}
function Div(){return <div style={{borderTop:"1px solid #EDE5D8",margin:"5px 0"}}/>;}
function SecLabel({icon,title,color}){return <div style={{display:"flex",alignItems:"center",gap:5,margin:"8px 0 4px",paddingTop:6,borderTop:"2px solid "+color+"40"}}><span style={{fontSize:".85rem"}}>{icon}</span><span style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:".7rem",color,letterSpacing:".04em"}}>{title}</span></div>;}

export default function TilmanArena(){
  const[playing,setPlaying]=useState(false);
  const[speed,setSpeed]=useState(1);
  const[P,setP]=useState(DEFAULT_P);
  const[sim,setSim]=useState(()=>makeSimState(DEFAULT_P));
  const[drawerOpen,setDrawerOpen]=useState(false);
  const[activeChal,setActiveChal]=useState(null);
  const[chalDone,setChalDone]=useState([false,false,false,false,false]);
  const[chalStatus,setChalStatus]=useState(null);
  const[popup,setPopup]=useState(null);
  const[showOnboard,setShowOnboard]=useState(true);
  const[zt,setZt]=useState("essential");
  const rafRef=useRef();

  const updateP=useCallback((nP)=>{setP(nP);setSim(makeSimState(nP));setPlaying(false);setChalStatus(null);},[]);

  useEffect(()=>{
    if(!playing){cancelAnimationFrame(rafRef.current);return;}
    const spd=speed;
    const tick=()=>{setSim(prev=>{let s=prev;for(let i=0;i<spd*2;i++)s=odeStep(s,P);return s;});rafRef.current=requestAnimationFrame(tick);};
    rafRef.current=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(rafRef.current);
  },[playing,speed,P]);

  useEffect(()=>{
    if(activeChal===null||!playing||chalStatus)return;
    const c=CHALS[activeChal];
    if(c.check(sim)){setPlaying(false);setChalStatus("success");setChalDone(d=>{const nd=[...d];nd[activeChal]=true;return nd;});setPopup({type:"success",idx:activeChal});}
    else if(c.fail&&c.fail(sim)){setPlaying(false);setChalStatus("fail");setPopup({type:"fail",idx:activeChal});}
  },[sim,activeChal,playing,chalStatus]);

  const resetSim=useCallback(()=>{
    setSim(prev=>{const ns=makeSimState(P);if(activeChal===4){const w=prev.N1>prev.N2?1:prev.N2>prev.N1?2:0;const ws=new Set(prev._winners);if(w>0)ws.add(w);ns._runs=(prev._runs||0)+1;ns._winners=ws;}return ns;});
    setPlaying(false);setChalStatus(null);
  },[P,activeChal]);

  const startChal=(i)=>{setActiveChal(i);setChalStatus(null);setPopup(null);setSim(makeSimState(P));setPlaying(false);setDrawerOpen(false);};

  const rs1=rstar(P.mu1,kFromR(P.s1r1,P.mu1,P.m1),P.m1);
  const rs2=rstar(P.mu2,kFromR(P.s2r1,P.mu2,P.m2),P.m2);

  const rsLabel=P.S1<Math.min(rs1,rs2)?"Neither survives":rs1<rs2?`Sp1 wins (R*1=${rs1.toFixed(1)} < R*2=${rs2.toFixed(1)})`:rs2<rs1?`Sp2 wins (R*2=${rs2.toFixed(1)} < R*1=${rs1.toFixed(1)})`:"Equal R*";
  const rsType=P.S1<Math.min(rs1,rs2)?"extinct":rs1<rs2?"sp1":rs2<rs1?"sp2":"coex";

  const zi1=P.s1r1<=P.s2r1&&P.s1r2<=P.s2r2,zi2=!zi1&&P.s2r1<=P.s1r1&&P.s2r2<=P.s1r2;
  const zngiLabel=zi1?"Sp1 wins (inner ZNGI)":zi2?"Sp2 wins (inner ZNGI)":"ZNGIs cross — coexistence possible";
  const zngiType=zi1?"sp1":zi2?"sp2":"coex";

  const getTsOut=()=>{
    const{s1r1,s1r2,s1c,s2r1,s2r2,s2c,S1,S2}=P;
    const a1=S1>s1r1&&S2>s1r2,a2=S1>s2r1&&S2>s2r2;
    const i1=s1r1<=s2r1&&s1r2<=s2r2,i2=s2r1<=s1r1&&s2r2<=s1r2,cx=!i1&&!i2;
    if(!a1&&!a2)return{label:"Neither survives",type:"extinct"};
    if(a1&&!a2)return{label:"Species 1 wins",type:"sp1"};
    if(!a1&&a2)return{label:"Species 2 wins",type:"sp2"};
    if(cx){if(s1c>1&&s2c<1)return{label:"Stable coexistence!",type:"coex"};return{label:"Unstable — priority effects",type:"ongoing"};}
    return i1?{label:"Species 1 wins",type:"sp1"}:{label:"Species 2 wins",type:"sp2"};
  };
  const tsOut=getTsOut();

  const simOut=(()=>{
    const{N1,N2,t}=sim;
    if(t===0)return{label:"Press Play",type:"idle"};
    if(N1<1&&N2<1)return{label:"Both extinct",type:"extinct"};
    if(N1<1)return{label:"Sp2 wins!",type:"sp2"};
    if(N2<1)return{label:"Sp1 wins!",type:"sp1"};
    if(t>80){const f=N1/(N1+N2);if(f>.85)return{label:"Sp1 excluding Sp2",type:"sp1"};if(f<.15)return{label:"Sp2 excluding Sp1",type:"sp2"};if(f>.35&&f<.65)return{label:"Stable coexistence!",type:"coex"};}
    return{label:"Simulation running... t="+Math.round(t),type:"running"};
  })();

  const graphH=`${Math.floor(100/4)}%`;

  return(
    <div style={{width:"100%",height:"100vh",display:"grid",gridTemplateRows:"46px 1fr",fontFamily:"DM Sans,sans-serif",background:"#EDE5D8",overflow:"hidden"}}>

      <div style={{background:"linear-gradient(90deg,#B83E06,#E8540A,#F07030)",display:"flex",alignItems:"center",padding:"0 12px",gap:8}}>
        <span style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:".95rem",color:"#fff",marginRight:4}}>Tilman Arena</span>
        <div style={{width:1,height:16,background:"rgba(255,255,255,.25)"}}/>
        <button onClick={()=>setPlaying(p=>!p)} style={{background:"rgba(255,255,255,.95)",border:"none",borderRadius:18,padding:"4px 14px",fontSize:".72rem",fontWeight:800,cursor:"pointer",color:playing?C2D:"#1A1008",minWidth:60}}>{playing?"Pause":"Play"}</button>
        <button onClick={resetSim} style={{background:"rgba(255,255,255,.18)",border:"none",borderRadius:18,padding:"4px 10px",fontSize:".68rem",fontWeight:700,color:"#fff",cursor:"pointer"}}>Reset</button>
        <div style={{display:"flex",background:"rgba(255,255,255,.15)",borderRadius:18,overflow:"hidden"}}>
          {[1,3,8].map(s=><button key={s} onClick={()=>setSpeed(s)} style={{border:"none",padding:"4px 9px",fontSize:".66rem",fontWeight:700,cursor:"pointer",background:speed===s?"rgba(255,255,255,.88)":"transparent",color:speed===s?C2D:"#fff"}}>{s}x</button>)}
        </div>
        <div style={{width:1,height:16,background:"rgba(255,255,255,.25)"}}/>
        <button onClick={()=>setDrawerOpen(o=>!o)} style={{background:drawerOpen?"rgba(255,255,255,.88)":"rgba(255,255,255,.18)",border:"none",borderRadius:18,padding:"4px 11px",fontSize:".68rem",fontWeight:700,color:drawerOpen?C2D:"#fff",cursor:"pointer"}}>
          Challenges {chalDone.filter(Boolean).length}/5
        </button>
        {activeChal!==null&&(
          <div style={{marginLeft:"auto",background:"rgba(255,255,255,.15)",borderRadius:16,padding:"3px 10px",fontSize:".63rem",fontWeight:700,color:"#fff",display:"flex",alignItems:"center",gap:5}}>
            {CHALS[activeChal].icon} {CHALS[activeChal].title}
            {!chalStatus&&<span style={{opacity:.7}}>— t={Math.round(sim.t)}</span>}
            {chalStatus==="success"&&<span style={{color:"#7FFFC0"}}>Done!</span>}
            {chalStatus==="fail"&&<><span style={{color:"#FFCCAA"}}>Failed</span><button onClick={()=>{setChalStatus(null);setSim(makeSimState(P));}} style={{border:"none",borderRadius:10,padding:"1px 7px",fontSize:".6rem",fontWeight:700,background:"rgba(255,255,255,.25)",color:"#fff",cursor:"pointer"}}>Retry</button></>}
          </div>
        )}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"300px 1fr",overflow:"hidden"}}>

        <div style={{background:"#fff",borderRight:"1px solid #DDD5C8",overflowY:"auto",padding:"10px 12px"}}>

          <SecLabel icon="⭐" title="R* RULE — ONE RESOURCE" color={C2}/>
          <div style={{background:"#1A120A",borderRadius:7,padding:"5px 10px",fontFamily:"DM Mono,monospace",fontSize:".75rem",color:"#F9D8A0",marginBottom:5}}>R* = (m x K) / (mu - m)</div>
          <SH col={C1} ch="SPECIES 1"/>
          <Slider label="Max growth mu1" min={.1} max={2} step={.05} value={P.mu1} color={C1} onChange={v=>updateP({...P,mu1:v})}/>
          <Slider label="Half-sat K1" min={1} max={30} step={.5} value={P.K1||kFromR(P.s1r1,P.mu1,P.m1)} color={C1} onChange={v=>updateP({...P,K1:v})}/>
          <Slider label="Mortality m1" min={.05} max={1.5} step={.05} value={P.m1} color={C1} onChange={v=>updateP({...P,m1:v})}/>
          <SH col={C2} ch="SPECIES 2"/>
          <Slider label="Max growth mu2" min={.1} max={2} step={.05} value={P.mu2} color={C2} onChange={v=>updateP({...P,mu2:v})}/>
          <Slider label="Half-sat K2" min={1} max={30} step={.5} value={P.K2||kFromR(P.s2r1,P.mu2,P.m2)} color={C2} onChange={v=>updateP({...P,K2:v})}/>
          <Slider label="Mortality m2" min={.05} max={1.5} step={.05} value={P.m2} color={C2} onChange={v=>updateP({...P,m2:v})}/>
          <Div/>
          <Slider label="Resource supply S" min={5} max={50} step={1} value={P.S1} color={GOLD} onChange={v=>updateP({...P,S1:v,S2:v})}/>
          <div style={{display:"flex",gap:5,margin:"4px 0"}}>
            {[{lb:"R*1",val:rs1,col:C1,bg:C1L},{lb:"R*2",val:rs2,col:C2,bg:C2L}].map(({lb,val,col,bg})=>(
              <div key={lb} style={{flex:1,padding:"3px",borderRadius:6,background:bg,border:`1.5px solid ${col}`,textAlign:"center"}}>
                <span style={{fontFamily:"DM Mono,monospace",fontSize:".72rem",fontWeight:700,color:col}}>{lb}={isFinite(val)?val.toFixed(1):"inf"}</span>
              </div>))}
          </div>

          <SecLabel icon="🗺" title="ZNGI — TWO RESOURCES" color="#1AAA82"/>
          <div style={{display:"flex",gap:4,marginBottom:6}}>
            {["essential","substitutable"].map(t=>(
              <button key={t} onClick={()=>setZt(t)} style={{flex:1,padding:"3px 4px",borderRadius:12,border:"2px solid",borderColor:zt===t?"#1AAA82":"#E0D5C8",background:zt===t?"#1AAA82":"transparent",color:zt===t?"#fff":"#9A8070",fontSize:".61rem",fontWeight:700,cursor:"pointer"}}>{t}</button>))}
          </div>
          <SH col={C1} ch="SP1 MINIMUM REQUIREMENTS"/>
          <Slider label="Min R1 needed" min={1} max={20} step={.5} value={P.s1r1} color={C1} onChange={v=>updateP({...P,s1r1:v})}/>
          <Slider label="Min R2 needed" min={1} max={20} step={.5} value={P.s1r2} color={C1} onChange={v=>updateP({...P,s1r2:v})}/>
          <SH col={C2} ch="SP2 MINIMUM REQUIREMENTS"/>
          <Slider label="Min R1 needed" min={1} max={20} step={.5} value={P.s2r1} color={C2} onChange={v=>updateP({...P,s2r1:v})}/>
          <Slider label="Min R2 needed" min={1} max={20} step={.5} value={P.s2r2} color={C2} onChange={v=>updateP({...P,s2r2:v})}/>

          <SecLabel icon="⚔️" title="TWO SPECIES — PHASE SPACE" color="#7860D0"/>
          <SH col={C1} ch="SP1 CONSUMPTION"/>
          <Slider label="C1/C2 ratio" min={.2} max={5} step={.1} value={P.s1c} color={C1} onChange={v=>updateP({...P,s1c:v})}/>
          <SH col={C2} ch="SP2 CONSUMPTION"/>
          <Slider label="C1/C2 ratio" min={.2} max={5} step={.1} value={P.s2c} color={C2} onChange={v=>updateP({...P,s2c:v})}/>
          <Div/>
          <Slider label="Supply S1 (R1 axis)" min={2} max={35} step={.5} value={P.S1} color={GOLD} onChange={v=>updateP({...P,S1:v})}/>
          <Slider label="Supply S2 (R2 axis)" min={2} max={35} step={.5} value={P.S2} color={GOLD} onChange={v=>updateP({...P,S2:v})}/>

        </div>

        <div style={{display:"grid",gridTemplateRows:"1fr 1fr 1fr 1fr",overflow:"hidden",gap:1,background:"#DDD5C8"}}>

          <div style={{background:"#fff",overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"3px 10px",background:"#FFF5EE",borderBottom:"1px solid #F0E0D0",flexShrink:0}}>
              <span style={{fontSize:".62rem",fontWeight:800,color:C2,letterSpacing:".05em"}}>R* RULE</span>
              <div style={{flex:1,marginLeft:4}}><div style={ocStyle(rsType)}>{rsLabel}</div></div>
            </div>
            <div style={{flex:1,minHeight:0}}><RStarCanvas P={P}/></div>
          </div>

          <div style={{background:"#fff",overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"3px 10px",background:"#F0FBF7",borderBottom:"1px solid #C8EAD8",flexShrink:0}}>
              <span style={{fontSize:".62rem",fontWeight:800,color:"#1AAA82",letterSpacing:".05em"}}>ZNGI — {zt.toUpperCase()}</span>
              <div style={{flex:1,marginLeft:4}}><div style={ocStyle(zngiType)}>{zngiLabel}</div></div>
            </div>
            <div style={{flex:1,minHeight:0}}><ZNGICanvas P={P} zt={zt}/></div>
          </div>

          <div style={{background:"#fff",overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"3px 10px",background:"#F5F2FF",borderBottom:"1px solid #D8D0F0",flexShrink:0}}>
              <span style={{fontSize:".62rem",fontWeight:800,color:"#7860D0",letterSpacing:".05em"}}>TWO SPECIES PHASE SPACE</span>
              <div style={{flex:1,marginLeft:4}}><div style={ocStyle(tsOut.type)}>{tsOut.label}</div></div>
            </div>
            <div style={{flex:1,minHeight:0}}><TwoSpecCanvas P={P} onClickS={(r1,r2)=>updateP({...P,S1:r1,S2:r2})}/></div>
          </div>

          <div style={{background:"#FDFAF7",overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"3px 10px",background:"#F5F0EA",borderBottom:"1px solid #E8DDD0",flexShrink:0}}>
              <span style={{fontSize:".62rem",fontWeight:800,color:"#6B5040",letterSpacing:".05em"}}>SIMULATION</span>
              <div style={{flex:1,marginLeft:4}}><div style={ocStyle(simOut.type)}>{simOut.label}</div></div>
            </div>
            <div style={{flex:1,minHeight:0}}><TimeSeriesCanvas sim={sim}/></div>
          </div>

        </div>
      </div>

      <div style={{position:"fixed",right:drawerOpen?0:-275,top:46,bottom:0,width:265,zIndex:30,background:"rgba(253,250,247,.97)",borderLeft:"1.5px solid #E8DDD0",transition:"right .25s",display:"flex",flexDirection:"column",backdropFilter:"blur(10px)"}}>
        <div style={{padding:"8px 12px 6px",borderBottom:"1px solid #EDE5D8",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <span style={{fontSize:".63rem",fontWeight:800,letterSpacing:".06em",textTransform:"uppercase",color:"#9A8070"}}>Challenges</span>
          <button onClick={()=>setDrawerOpen(false)} style={{border:"none",background:"none",cursor:"pointer",fontSize:".8rem",color:"#9A8070"}}>x</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"8px 10px"}}>
          <div style={{display:"flex",gap:3,marginBottom:7}}>
            {CHALS.map((_,i)=><span key={i} style={{fontSize:"1rem",filter:chalDone[i]?"none":"grayscale(1) opacity(.4)"}}>{CHALS[i].icon}</span>)}
            <span style={{fontSize:".6rem",color:"#9A8070",marginLeft:3}}>{chalDone.filter(Boolean).length}/5</span>
          </div>
          {CHALS.map((c,i)=>(
            <div key={i} onClick={()=>startChal(i)} style={{padding:"7px 9px",borderRadius:9,border:`1.5px solid ${activeChal===i?C2:chalDone[i]?"#8FCFA0":"#E8DDD0"}`,background:chalDone[i]?"#EDF7EF":activeChal===i?C2L:"#fff",marginBottom:4,cursor:"pointer"}}>
              <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:2}}>
                <span style={{fontSize:".52rem",fontWeight:700,padding:"1px 5px",borderRadius:14,background:chalDone[i]?"#8FCFA0":activeChal===i?C2:"#E8DDD0",color:chalDone[i]?"#0f5c30":activeChal===i?"#fff":"#9A8070"}}>{chalDone[i]?"done":`#${i+1}`}</span>
                <span style={{fontSize:".7rem",fontWeight:700}}>{c.icon} {c.title}</span>
              </div>
              <div style={{fontSize:".62rem",color:"#7A6050",lineHeight:1.33}}>{c.goal}</div>
              {activeChal===i&&<div style={{marginTop:4,background:"#E0F5FA",border:"1.5px solid #A0DDF0",borderRadius:6,padding:"4px 7px",fontSize:".61rem",color:C1D,lineHeight:1.4}}>Hint: {c.hint}</div>}
            </div>))}
        </div>
      </div>

      {popup&&(
        <div style={{position:"fixed",inset:0,zIndex:200,background:"rgba(10,6,3,.55)",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(3px)"}} onClick={()=>setPopup(null)}>
          <div onClick={e=>e.stopPropagation()} style={{background:"#FDFAF7",borderRadius:18,padding:"24px 28px",maxWidth:340,width:"90%",textAlign:"center",boxShadow:"0 24px 80px rgba(0,0,0,.22)"}}>
            {popup.type==="success"?(
              <>
                <div style={{fontSize:"2.8rem",marginBottom:4}}>{CHALS[popup.idx].icon}</div>
                <div style={{fontFamily:"Syne,sans-serif",fontSize:"1.05rem",fontWeight:800,marginBottom:6}}>Challenge Complete!</div>
                <div style={{fontSize:".72rem",color:"#7A6050",marginBottom:14,lineHeight:1.5}}>
                  {["Lower R* depletes the resource below the competitor's minimum survival threshold.","Supply between the two R* values: only one species can persist.","Stable coexistence requires intraspecific > interspecific competition.","Large R* gap = faster competitive exclusion.","Unstable equilibria: initial conditions decide the winner."][popup.idx]}
                </div>
                <div style={{fontSize:".62rem",color:"#9A8070",marginBottom:10}}>{chalDone.filter(Boolean).length}/5 complete</div>
                <button onClick={()=>setPopup(null)} style={{padding:"6px 18px",borderRadius:16,border:"none",cursor:"pointer",fontSize:".72rem",fontWeight:700,background:C2,color:"#fff"}}>Continue</button>
              </>
            ):(
              <>
                <div style={{fontSize:"2rem",marginBottom:6}}>X</div>
                <div style={{fontFamily:"Syne,sans-serif",fontSize:".95rem",fontWeight:800,marginBottom:7,color:C2D}}>Not this time</div>
                <div style={{fontSize:".72rem",color:"#7A6050",marginBottom:14,lineHeight:1.5}}>{CHALS[popup.idx].failMsg}</div>
                <div style={{display:"flex",gap:7,justifyContent:"center"}}>
                  <button onClick={()=>{setPopup(null);setChalStatus(null);setSim(makeSimState(P));}} style={{padding:"6px 16px",borderRadius:16,border:"none",cursor:"pointer",fontSize:".72rem",fontWeight:700,background:C2,color:"#fff"}}>Try again</button>
                  <button onClick={()=>setPopup(null)} style={{padding:"6px 12px",borderRadius:16,border:"1.5px solid #E8DDD0",cursor:"pointer",fontSize:".72rem",fontWeight:700,background:"transparent",color:"#9A8070"}}>Close</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showOnboard&&(
        <div style={{position:"fixed",inset:0,zIndex:400,background:"rgba(10,6,3,.65)",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}>
          <div style={{background:"#FDFAF7",borderRadius:20,maxWidth:420,width:"92%",boxShadow:"0 28px 90px rgba(0,0,0,.28)",overflow:"hidden"}}>
            <div style={{background:"linear-gradient(105deg,#C94A08,#F07030)",padding:"16px 22px 12px"}}>
              <h1 style={{fontFamily:"Syne,sans-serif",fontSize:"1.1rem",fontWeight:800,color:"#fff",margin:0,marginBottom:2}}>Welcome to Tilman Arena</h1>
              <p style={{fontSize:".67rem",color:"rgba(255,255,255,.85)",margin:0}}>Resource competition — interactive simulation</p>
            </div>
            <div style={{padding:"14px 20px 16px",display:"flex",flexDirection:"column",gap:9}}>
              {[["1","One set of parameters","All sliders on the left control the same system. Change anything — all three graphs update instantly."],["2","Three analytical views","R* Rule (1 resource) → ZNGI (2 resources) → Phase Space (vectors). Same biology, deepening theory."],["3","One live simulation","The time-series at the bottom shows what actually happens when you press Play."]].map(([n,title,desc])=>(
                <div key={n} style={{display:"flex",gap:9}}>
                  <div style={{width:24,height:24,borderRadius:"50%",background:C2,color:"#fff",fontSize:".7rem",fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}>{n}</div>
                  <div><div style={{fontSize:".74rem",fontWeight:700,color:"#1A120A",marginBottom:1}}>{title}</div><div style={{fontSize:".65rem",color:"#7A6050",lineHeight:1.45}}>{desc}</div></div>
                </div>))}
              <button onClick={()=>setShowOnboard(false)} style={{width:"100%",padding:9,borderRadius:10,border:"none",cursor:"pointer",fontSize:".78rem",fontWeight:700,fontFamily:"inherit",background:"linear-gradient(90deg,#C94A08,#F07030)",color:"#fff",marginTop:2}}>Let us start!</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
