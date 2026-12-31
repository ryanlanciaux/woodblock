// The lower edge has slipped free of the two creases.
type P = [number,number]
const mix = (a:P,b:P,t:number):P => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const shift = (a:P,x:number,y:number):P => [a[0]+x,a[1]+y]
const A:P = [-16,53], B:P = [108,6], C:P = [184,58], D:P = [267,10]
const E:P = [-16,109], F:P = [51,75], G:P = [119,110], J:P = [267,55]
const section = (t:number):P[] => [mix(A,E,t),mix(B,F,t),mix(C,G,t),mix(D,J,t)]
const face = (a:P,b:P,c:P,d:P) => polygon([a,b,c,d],ink)
const edge = section(.786)
const lip = section(.851)
const rule = (i:number) => Effect.sync(()=>{
  const u=i/14
  const t=.024+.719*(.84*u+.16*u*u)
  const thickness=.020+.036*Math.pow(1-u,1.3)
  const p=mix(B,F,t), q=mix(C,G,t)
  const r=mix(C,G,t+thickness*.72), s=mix(B,F,t+thickness)
  const a=mix(p,q,.34), b=mix(p,q,.72)
  const c=mix(s,r,.69), d=mix(s,r,.29)
  const wobble=rand(-.38,.38)
  path('M'+p+' C'+[a[0],a[1]+wobble,b[0],b[1]-.21,q[0],q[1]]+' L'+r+' C'+[c[0],c[1]+wobble+.18,d[0],d[1]-.27,s[0],s[1]]+'Z')
})
Effect.runSync(Effect.gen(function*(){
  yield* Effect.sync(()=>{
    face(A,B,edge[1],edge[0])
    face(C,D,edge[3],edge[2])
  })
  for(let i=0;i<15;i++) yield* rule(i)
  yield* Effect.sync(()=>{
    // A small dark return beneath the last ruled interval.
    const returnEdge=section(.768)
    face(returnEdge[1],returnEdge[2],edge[2],edge[1])
    const top=lip.map(p=>shift(p,5,4))
    const bottom=section(1).map(p=>shift(p,5,4))
    face(top[0],top[1],bottom[1],bottom[0])
    face(top[2],top[3],bottom[3],bottom[2])
    // The detached middle carries the direction of the ruling with it.
    for(let i=0;i<3;i++){
      const t=i*.365
      const l=mix(top[1],bottom[1],t), r=mix(top[2],bottom[2],t)
      const ll=mix(top[1],bottom[1],t+.185), rr=mix(top[2],bottom[2],t+.16)
      polygon([l,r,rr,ll])
    }
    // Three cuts enter the solid face from its far edge.
    carve('M259 25 L259 29 Q229 39 187 57 Q227 37 259 25Z')
    carve('M259 33 L259 36.4 Q222 49 170 72 Q217 49 259 33Z')
    carve('M259 41 L259 43.3 Q223 56 199 66 Q222 55 259 41Z')
  })
}))