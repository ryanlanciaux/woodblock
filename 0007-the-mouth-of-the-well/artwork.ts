const cos=Math.cos, sin=Math.sin, pow=Math.pow, abs=Math.abs
const signed=(v:number,p:number)=>Math.sign(v)*pow(abs(v),p)
const turn=-.205
const point=(k:number,t:number):[number,number]=>{
  const a=33.5+6.85*k
  const b=22.4+4.88*k
  const u=signed(cos(t),.91)
  const v=signed(sin(t),.91)
  const x=3.12*k+a*u+(.105*a)*v+.052*a*v*v
  const y=1.12*k+b*v*(1+.115*u)
  return [78+x*cos(turn)-y*sin(turn),47+x*sin(turn)+y*cos(turn)]
}
const lip=()=>Effect.sync(()=>{
  const p:[number,number][]=[]
  for(let j=0;j<320;j++){
    const t=TAU*j/320
    const q=point(0,t)
    const r=.22*sin(5*t+.4)+.13*sin(11*t)
    p.push([q[0]+r*cos(t),q[1]+r*sin(t)])
  }
  polygon(p,paper)
})
const gouge=(k:number,start:number,end:number,factor:number)=>Effect.sync(()=>{
  const outer:[number,number][]=[],inner:[number,number][]=[]
  const n=Math.ceil((end-start)*(42+k*3.2))
  const phase=rand(0,TAU)
  const pressure=rand(.94,1.06)
  for(let j=0;j<=n;j++){
    const s=j/n,t=start+(end-start)*s
    const q=point(k,t),l=point(k,t-.002),r=point(k,t+.002)
    const dx=r[0]-l[0],dy=r[1]-l[1]
    const len=Math.sqrt(dx*dx+dy*dy)
    const nx=dy/len,ny=-dx/len
    const light=.5+.5*cos(t+.42)
    const width=(1.65+2.7*pow(light,1.8)+.34*sin(t*2-.8))
    const entry=Math.min(1,s*(end-start)*5.1)
    const exit=Math.min(1,(1-s)*(end-start)*3.7)
    const taper=pow(entry*exit,.72)
    const wobble=.17*sin(7*t+phase)+.105*sin(17*t-k)+.07*sin(29*t+phase)
    const h=.5*width*pressure*factor*taper*(1+.052*sin(5*t+phase))
    outer.push([q[0]+nx*(wobble+h),q[1]+ny*(wobble+h)])
    inner.push([q[0]+nx*(wobble-h),q[1]+ny*(wobble-h)])
  }
  polygon(outer.concat(inner.reverse()),paper)
})
Effect.runSync(Effect.gen(function*(){
  yield* Effect.sync(()=>rect(0,0,W,H,ink))
  yield* lip()
  for(let k=1;k<=22;k++){
    const a=2.48+.036*k+.075*sin(.64*k)
    const b=TAU+1.98-.062*k+.095*sin(.51*k+.3)
    if(k===4||k===5||k===6){
      const joint=5.65+.065*(k-4)
      yield* gouge(k,a,joint-.038,1)
      yield* gouge(k,joint+.036,b,1)
    }else{
      yield* gouge(k,a,b,k===1?.82:1)
    }
  }
  yield* gouge(2.05,2.14,2.37,.84)
  yield* gouge(3.12,2.05,2.31,.76)
  yield* gouge(5.08,1.91,2.12,.8)
}))