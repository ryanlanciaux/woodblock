# Working on the block

Write a script body. No imports, exports, async, Date, timers or host APIs. Globals W=250, H=122, PI, TAU, seed, ink="black", paper="white". Coordinates start at top left, y down. Floats welcome. Each path becomes vectors at 12× and a thresholded 1× proof. Keep critical cuts at least 1.4 units apart. Use Effect.runSync exactly once with a composition of Effect.gen and Effect.sync. Also available on Effect are succeed, fail, map, flatMap, all, forEach, suspend, tap, asVoid.

```ts
const cut = (i:number) => Effect.sync(() => {
  rotate(7*i,125,61,()=>ellipse(125,30,3,18,i%3?paper:ink))
})
Effect.runSync(Effect.gen(function*(){
  yield* Effect.sync(()=>circle(125,61,51))
  for(let i=0;i<42;i++) yield* cut(i)
}))
```

All drawing functions below draw immediately and return void. Wrap in Effect.sync. Optional c defaults to ink, w to 1. Point is an [x,y] pair.

- pixel(x,y,c), rect(x,y,width,height,c), circle(x,y,r,c), ellipse(x,y,rx,ry,c), polygon(points,c), line(x,y,x2,y2,w,c), polyline(points,w,c), arc(x,y,r,startRadians,endRadians,w,c).
- path(d,fill=ink,stroke="none",width=1) takes SVG path data including C and Q curves, even-odd holes. draw(d,w,c) strokes only. carve(d) fills paper. engrave(d,w) strokes paper. Overlap for union, clip for intersection and mask for difference.
- layer(fn), group(svgTransform,fn), translate(x,y,fn), rotate(degrees,cx,cy,fn), scale(k,fn), clip(d,fn) inside, mask(d,fn) outside. Callbacks take no arguments.
- rand(a=0,b=1) uniform, noise(x,y=0) smooth lattice value 0..1, repeat(n,i=>...), grid(step,(x,y)=>...). sample(d,n) returns n equal-distance points, rough(d,n=80,jitter=.5) returns perturbed points. flow(x,y,n,step,(x,y)=>radians) returns a streamline. contours(n,i=>points,w,c) strokes a family.
- hatch(step=4,degrees=30,w,c), crosshatch(step=5,degrees=35,w,c), woodgrain(step=4,c), stipple(count=500,r=.6,c) cover canvas. For paper flecks clip pale stipple to ink. halftone(step,(x,y)=>density,c) and dither((x,y)=>density,step=2,c) require density 0..1. bleed(d,r=.6,c) fills a ragged edge. brush(d,w=4,c) tapers.
- Example: clip("M0 0H110L15 100Z",()=>hatch(4,-25,1.6)). Keep below 32k commands, 120 masks, 16 group levels, 1.8 MB command JSON, 40k source characters and 3 seconds guest time. Inline any borrowed technique so the sheet can be replayed independently.
