import * as T from 'three'
import { foundry, airborne, shafts, LIGHT, STRIPE, METAL, GLASS, LAVA, FALL, WATER, MIST, ORE, STONE, RUNWAY, SIGNAL } from './sector-forge-kit.js'

export const routes = [
  {name:'铸造大厅',path:[
    [-376,107,103],[-320,94,108],[-286,88,150],[-211,58,161],
    [-137,95,145],[-85,137,97],[-40,181,48],
  ]},
  {name:'货运竖井',path:[
    [-40,181,48],[21,200,99],[104,178,148],[182,131,108],
    [210,70,38],[163,38,-38],[85,58,-112],
  ]},
  {name:'冷却机房',path:[
    [85,58,-112],[46,86,-169],[37,136,-226],[87,163,-283],
    [144,132,-340],[170,83,-397],[142,54,-454],
  ]},
  {name:'水晶矿场',path:[
    [142,54,-454],[182,47,-511],[234,86,-568],[247,144,-625],
    [205,166,-682],[146,136,-739],[110,87,-796],
  ]},
  {name:'救生艇仓库',path:[
    [110,87,-796],[72,70,-853],[69,107,-910],[118,146,-967],
    [183,135,-1024],[206,85,-1081],[155,61,-1138],
  ]},
]

const {sin,cos,PI} = Math
const sides=[-1,1], turn=PI*2
const black=0x101328, hull=0x272844, blue=0x354869, iron=0x586481, trim=0x9ba8bd
const ochre=0xfa9124, red=0xcf3020, white=0xfff1c7, teal=0x60faff, warm=0xffd373
const amber=0xff761c, frost=0xa4edff

// Exposed trusses, cable galleries and observation booths line each hall.
// The diagonal bracing stays against the outer walls, away from the route.
function shell({box,beam,drum,glow},floor,paint,lamp) {
  box(black,0,-4,0,366,10,343,floor,true)
  box(hull,0,258,0,366,10,343,METAL,true)
  for(const s of sides){
    const x=s*176
    box(hull,x,126,0,13,256,343,METAL,true)
    for(const y of [32,108,198]){
      box(black,x-8*s,y,0,10,12,341,0,true)
      box(iron,x-10*s,y+5,0,15,2,341)
      box(lamp,x-13.3*s,y,0,.8,6,341,GLASS)
      box(paint,x-14*s,y-4,0,2,1,341)
    }
    for(const z of [-142,-85,-28,29,86,143]){
      const p=x-20*s
      box(black,p,119,z,14,238,12,0,true)
      box(paint,p-s*7,112,z,1.2,213,9,METAL)
      for(const y of [29,104,203]){
        box(iron,p,y,z,18,6,17)
        box(lamp,p-9.2*s,y+1,z,.7,1.75,12,LIGHT)
        glow(lamp,p-10*s,y+1,z,12,9,.55)
      }
      beam(blue,[p,187,z],[s*103,241,z],8,9,0,true)
      beam(paint,[p,183,z],[s*99,243,z],2.6,11)
      if(z<130) {
        beam(blue,[s*160,43,z],[s*160,98,z+56],3.6)
        beam(blue,[s*160,112,z+56],[s*160,195,z],3.6)
      }
    }
    for(const y of [64,76,151,161])drum(y===64?paint:blue,s*163,y,0,4,340,0,false,1,8,PI/2)
    for(const x of [42,94,125]){
      box(black,s*x,242,0,9,10,341,METAL)
      box(iron,s*x,236,0,11,2,341)
    }
  }
  for(const z of [-142,-85,-28,29,86,143]){
    box(iron,0,240,z,279,7,7,0,true)
    box(black,0,231,z,249,4,7)
    for(let x=-117;x<113;x+=18){
      beam(blue,[x,231,z],[x+9,239,z],1.4)
      beam(blue,[x+9,239,z],[x+18,231,z],1.4)
    }
    for(const x of [-65,0,65]){
      box(lamp,x,228.5,z,26,1.5,4,LIGHT)
      glow(lamp,x,226,z,34,17,.65)
    }
  }
}

// A tall octagonal opening between rooms, with the threshold and header
// outside the combat volume. Marks on both faces keep it legible on return.
function gate({box,beam,glow},paint,lamp,low=5,high=218) {
  for(const s of sides){
    box(hull,s*143,126,0,80,256,13,METAL,true)
    box(black,s*105,125,0,10,254,20,0,true)
    box(paint,s*102,125,0,5,251,22)
    for(const y of [37,91,145,199]){
      box(iron,s*123,y,0,35,20,16,METAL)
      box(black,s*123,y,0,29,12,17)
      box(lamp,s*123,y,0,28,8,17.3,GLASS)
      box(ochre,s*111,y,0,5,17,20,STRIPE)
    }
    for(const h of [low+3,high-3]){
      const end=h===low+3?h+24:h-24
      beam(blue,[s*74,h,0],[s*103,end,0],8,20,0,true)
      beam(lamp,[s*74,h,0],[s*103,end,0],1.3,22,LIGHT)
    }
    for(const side of sides)box(lamp,s*99, (low+high)/2,side*10.8,1.2,high-low-39,.8,LIGHT)
    for(const y of [low+27,high-27])glow(lamp,s*97,y,10,23,30,.70)
  }
  box(black,0,low/2,0,209,low,17,METAL,true)
  box(ochre,0,low-2,0,198,4,19,STRIPE)
  box(blue,0,(256+high)/2,0,209,256-high,17,METAL,true)
  box(ochre,0,high+5,0,198,6,19,STRIPE)
  for(const side of sides){
    box(lamp,0,high-.2,side*8.6,158,1.6,1,LIGHT)
    box(lamp,0,low+.2,side*8.6,152,1.2,1,LIGHT)
  }
}

// The transfer ladle is supported on trunnions and fed from the roof.
// Its lip and the runner meet at the same world position.
function casting(k) {
  const {at,box,beam,drum,glow}=k
  shell(k,LAVA,red,warm)
  box(hull,0,127,206,366,256,4,METAL,true)
  box(black,0,-3,188,365,8,37,LAVA,true)
  box(hull,0,256,188,365,6,37,METAL,true)
  for(const s of sides)box(hull,s*176,126,188,13,256,37,METAL,true)
  at(0,0,-171)
  gate(k,red,warm,82,226)
  at(-24,0,0)
  for(const s of sides){
    box(black,s*53,160,-9,9,157,13,0,true)
    box(ochre,s*53,177,-2,6,94,3,STRIPE)
    beam(red,[s*53,188,-8],[s*88,230,-8],7,9)
    drum(iron,s*51,115,-8,13,12,0,true,1,16,0,PI*.5)
    drum(ochre,s*58,115,-8,9,3,0,false,1,16,0,PI*.5)
    drum(black,s*60,115,-8,6,2,0,false,1,16,0,PI*.5)
    glow(warm,s*54,125,-1,17,23,.75)
  }
  at(-24,111,-8,0,0,.59)
  drum(black,0,0,0,30,56,0,true,1.43,24)
  drum(red,0,2,0,31,48,METAL,false,1.39,24)
  for(const y of [-22,-15,12,21,27])drum(y===12?ochre:iron,0,y,0,39+y*.23,3.1,y===12?STRIPE:0,false,1,24)
  drum(amber,0,29,0,42,1,LIGHT,false,1,24)
  drum(warm,0,29.7,0,39,1,LAVA,false,1,24)
  for(let i=0;i<16;i++){
    const a=turn*i/16
    beam(hull,[sin(a)*32,-21,cos(a)*32],[sin(a)*43,23,cos(a)*43],3.5,3.5)
  }
  at(-24,0,0)
  drum(black,0,189,-42,26,80,METAL,true,1.3,20)
  for(const y of [154,167,200,214])drum(y===167?amber:iron,0,y,-42,30+(y-154)*.13,5,y===167?LIGHT:0,false,1,20)
  drum(white,0,147,-42,17,10,FALL)
  drum(warm,0,56,43,7,113,FALL,true,1.46,18)
  for(const s of sides)drum(amber,8.5*s,57,42,1,112,FALL,false,1.7,6)
  for(const y of [9,45,85,112])glow(amber,0,y,54,63,68,1.1)
  for(const x of [-96,96]){
    at(x,0,-57)
    drum(black,0,12,0,31,25,0,true,1.14,24)
    drum(iron,0,23,0,36,4,0,false,1,24)
    drum(ochre,0,25,0,32,2,STRIPE,false,1,24)
    drum(warm,0,26.2,0,29,.9,LAVA,false,1,24)
    for(let j=0;j<14;j++){
      const a=turn*j/14
      box(red,sin(a)*34,12,cos(a)*34,6,18,3,METAL,false,0,0,a)
      box(iron,sin(a)*35,17,cos(a)*35,3,4,4,0,false,0,0,a)
    }
    drum(hull,0,9,0,36,3,0,false,1,24)
    drum(ochre,0,13,0,35,1,LIGHT,false,1,24)
    glow(amber,0,28,0,48,23,.91)
  }
  for(const z of [-110,110]){
    at(-111,0,z)
    drum(hull,0,120,0,22,242,METAL,true)
    for(let y=16;y<220;y+=35){
      drum(red,0,y,0,25,10,METAL)
      drum(amber,0,y+5,0,25,1.9,LIGHT)
      drum(black,0,y+7,0,26,3)
    }
  }
}

function shaft(k) {
  const {at,box,beam,drum,glow}=k
  box(hull,0,-4,0,357,10,342,METAL,true)
  box(black,0,269,0,357,12,342,0,true)
  box(hull,171,128,0,12,268,342,METAL,true)
  box(blue,0,128,171,360,268,12,METAL,true)
  at(0,0,-171)
  gate(k,ochre,teal,12,169)
  // The high skylight and circular catwalks make the 160 m descent readable.
  at(-30,0,-12)
  for(const [y,r] of [[4,81],[258,103]]){
    drum(black,0,y,0,r,8,0,true,1,40)
    drum(iron,0,y,0,r-7,9,0,false,1,40)
    drum(teal,0,y,0,r-10,10,LIGHT,false,1,40)
    drum(blue,0,y,0,r-12,11,0,false,1,40)
    drum(y===4?black:frost,0,y,0,r-18,12,y===4?0:LIGHT,false,1,40)
    for(let i=0;i<16;i++){
      const a=i*turn/16
      beam(hull,[0,y,0],[sin(a)*r,y,cos(a)*r],4,14)
    }
  }
  for(let i=0;i<12;i++){
    const a=i*turn/12
    at(-30+32*sin(a),0,-12+32*cos(a),a)
    box(black,0,130,0,6,258,7,0,true)
    box(i%2?ochre:iron,0,130,3.6,4,253,1.6)
    box(teal,0,130,4.5,1,250,.4,LIGHT)
    for(let y=17;y<250;y+=42){
      beam(blue,[0,y,0],[16,y+18,-4.28],2.2)
      beam(hull,[0,y,0],[16,y,-4.28],3.8)
      box(ochre,0,y,4,5,5,2,STRIPE)
    }
  }
  for(const y of [12,241])for(let i=0;i<32;i++){
    const a=i*turn/32
    at(-30+88*sin(a),y,-12+88*cos(a),a)
    box(black,0,0,0,18,7,13,0,true)
    box(iron,0,y===12?4:-4,0,16,2,13)
    box(i%4===0?ochre:teal,0,0,6.7,14,1.76,1,LIGHT)
    if(i%4===0){
      box(ochre,0,0,0,13,9,16,STRIPE)
      glow(teal,0,y===12?6:-6,0,19,15,.79)
    }
  }
  for(const s of sides){
    for(const z of [-108,108]){
      at(129*s,0,z)
      box(hull,0,128,0,32,258,27,METAL,true)
      for(const b of sides){
        box(iron,b*13,128,0,2,258,29)
        box(iron,0,128,b*10,34,258,2)
        for(const y of [48,116,184]){
          box(black,0,y,b*14,18,17,2)
          for(let i=0;i<4;i++)box(blue,0,y+i*3-4.5,b*15.6,16,1.4,1)
          box(amber,0,y+11,b*14.7,11,1.1,1.4,SIGNAL)
        }
      }
      for(const y of [20,88,156,224]){
        box(black,0,y,0,41,20,36,0,true)
        box(ochre,0,y+7,0,43,5,38,STRIPE)
        box(warm,0,y,0,42,8,37,GLASS)
        box(teal,0,y-7,0,43,1,38,LIGHT)
      }
    }
    if(s>0)for(const z of [-72,-29,14,57]){
      at(159*s,0,z)
      drum(blue,0,130,0,9,262,METAL)
      for(let y=31;y<243;y+=48){
        drum(iron,0,y,0,12,7)
        drum(teal,0,y+4,0,11,1.4,LIGHT)
      }
    }
  }
  for(const x of [-81,-31,19,69]){
    at(x,0,158)
    box(black,0,125,0,11,251,12,0,true)
    box(iron,0,123,-6,8,240,3)
    box(teal,0,123,-8,1,240,1,LIGHT)
    if(x<60)for(let y=10;y<230;y+=38){
      beam(blue,[5,y,2],[45,y+36,2],4)
      beam(blue,[45,y,2],[5,y+36,2],4)
    }
    for(const y of [45,121,197]){
      box(iron,0,y,0,51,12,13,METAL)
      box(warm,0,y,-7,36,8,2,GLASS)
      box(ochre,0,y+6,0,52,3,14)
    }
  }
}

function lift({drum,box}) {
  drum(black,0,0,0,29,32,METAL,false,1,24)
  for(const y of [-15,-11,11,15]){
    drum(ochre,0,y,0,31,3,STRIPE,false,1,24)
    drum(teal,0,y+1.8,0,31,.75,LIGHT,false,1,24)
  }
  for(let i=0;i<12;i++){
    const a=i*turn/12
    box(warm,29*sin(a),0,29*cos(a),13,12,1,GLASS,false,0,0,a)
  }
}

function cooling(k) {
  const {at,box,beam,drum,glow}=k
  shell(k,WATER,blue,teal)
  at(0,0,-171)
  gate(k,blue,teal,11,186)
  // Condensers feed a curtain of bright coolant into the common reservoir.
  for(const s of sides)for(const z of [-112,0,112]){
    at(s*129,0,z)
    drum(blue,0,168,0,18,124,METAL,true,1.02)
    for(const y of [105,121,184,196,220]){
      drum(iron,0,y,0,20,5)
      drum(y===184?ochre:teal,0,y-3,0,19.8,1.8,y===184?STRIPE:LIGHT)
    }
    drum(black,0,99,0,17,10,0,true,1.2)
    drum(teal,0,48,0,11,96,MIST,true,1.27)
    glow(teal,0,92,0,39,50,.8)
    glow(teal,0,6,0,46,19,.82)
    for(const d of [-19,19]){
      drum(blue,0,108,d,3.7,218,0,true,1,10)
      for(const y of [36,86,143,218])drum(iron,0,y,d,4.8,3.1,0,false,1,10)
    }
  }
  for(const [x,y,z] of [[49,116,19],[-66,76,-92]]){
    at(x,y,z)
    drum(hull,0,0,0,49,23,METAL,true,1,36,PI/2)
    for(const s of sides){
      drum(iron,0,0,s*10,51,6,0,false,1,36,PI/2)
      drum(teal,0,0,s*13,45,2,LIGHT,false,1,36,PI/2)
      drum(black,0,0,s*14,42,1,0,false,1,36,PI/2)
    }
    for(let i=0;i<12;i++){
      const a=i*turn/12
      box(ochre,sin(a)*49,cos(a)*49,0,13,4,29,STRIPE,false,-a)
      glow(teal,sin(a)*43,cos(a)*43,17,22,18,.74)
    }
    for(const s of sides){
      box(black,39*s,53-y,0,12,110,29,METAL,true)
      box(blue,39*s,53-y,15,8,110,2,METAL)
      beam(iron,[39*s,1-y,0],[27*s,-35,0],5,6)
      box(ochre,39*s,12-y,0,14,7,32,STRIPE)
    }
    box(blue,0,5-y,0,112,8,46,METAL,true)
    box(teal,0,10-y,22,90,1.1,1.1,LIGHT)
  }
}

function impeller({box,drum}){
  for(let i=0;i<10;i++){
    const a=i*turn/10
    box(iron,24*sin(a),24*cos(a),0,11,30,3,0,false,-a+.26)
    box(frost,35*sin(a-.08),35*cos(a-.08),1.7,9,4,.8,LIGHT,false,-a+.26)
    box(blue,24*sin(a+.1),24*cos(a+.1),1.6,3,26,.7,0,false,-a+.26)
  }
  drum(hull,0,0,2,13,9,0,false,.84,16,PI/2)
  drum(ochre,0,0,6,10,2,STRIPE,false,1,16,PI/2)
  drum(teal,0,0,7.3,6,1,LIGHT,false,1,16,PI/2)
}

function mine(k) {
  const {at,box,beam,drum,glow}=k
  box(hull,0,-6,0,366,14,342,STONE,true)
  box(black,0,243,0,365,12,342,STONE,true)
  at(0,0,-171)
  gate(k,red,warm,18,193)
  // Faceted interlocking basalt columns give the mine a different silhouette
  // from the steel rooms. Ore veins grow out of the floor and roof alike.
  for(const s of sides){
    at()
    box(black,s*177,120,0,12,240,344,STONE,true)
    for(let i=0;i<10;i++){
      const z=152-34*i, r=22+6*cos(i*2.7+s), y=130+61*sin(i*5.2)
      drum(blue,s*165,y/2,z,r,y,STONE,true,.94,6,0,.07*sin(i))
      drum(hull,s*168,124+y*.46,z,r+4,248-y*.91,STONE,true,.92,7,0,-.05*cos(i))
      drum(black,s*122,238,z,24,61+23*cos(i),STONE,true,1.64,6)
    }
    box(blue,s*130,37,0,16,5,336,METAL,true)
    for(const x of [-4,4])box(iron,s*130+x,40,0,1.8,1.7,331)
    for(let z=-134;z<140;z+=44){
      beam(iron,[s*154,5,z],[s*127,35,z],4)
      box(ochre,s*130,37,z,17,4,8,STRIPE)
      box(warm,s*123,42,z,2.5,2.5,3,LIGHT)
      glow(warm,s*122,43,z,12,10)
      if(z===-2||z===42||z===86){
        box(black,s*130,44,z,12,5,22)
        box(ochre,s*130,49,z,14,9,23,METAL,true)
        box(black,s*130,53,z,15,2,24,STRIPE)
        for(let i=0;i<3;i++)drum(0xa960f9,s*130,56,z+6-i*6,4,8,ORE,false,.21,6,0,i*.24-.28)
      }
    }
  }
  // Broken crystal fans protrude from the roof well above the ascent.
  for(const [x,y,z,h] of [[108,213,61,42],[93,226,-8,35],[43,233,-31,24],[-78,233,19,64],[-123,216,-77,39]]){
    for(let i=0;i<7;i++){
      const a=i*turn/7
      at(x+sin(a)*18,y,z+cos(a)*17,a,0,PI-.38-.14*sin(i))
      const l=h*(.68+.24*sin(5*i)), r=4+i*.65
      const tint=i%2?0xbe57ff:0x49cfff
      drum(tint,0,l*.5,0,r,l,ORE,true,.84,6)
      drum(tint,0,l+7,0,r*.84,14.02,ORE,true,.01,6)
      glow(tint,0,l,0,16,22,.93)
    }
    at(x,y,z)
    drum(blue,0,12,0,28,45,STONE,true,1.4,7)
  }
  for(const s of sides)for(let i=0;i<9;i++){
    const z=-143+i*35
    at(s*(151+5*sin(i)),111+36*sin(i*.87),z,0,s*1.14,.35*cos(i*.78))
    const h=10+5*cos(i)
    drum(0x914dfd,0,h*.5,0,6,h,ORE,true,.74,6)
    drum(0x90deff,0,h+5,0,4.44,10.1,ORE,true,.01,6)
    glow(0x733cff,0,h+2,0,17,22,.90)
  }
  for(const [x,z,size] of [[-22,0,1],[-100,97,.62],[-110,-89,.47],[75,-94,.38],[106,127,.39]]){
    at(x,0,z)
    drum(blue,0,13,0,57*size,29,STONE,true,.63,9)
    for(let i=0;i<8;i++){
      const a=turn*i/8, h=(42+56*(.5+.5*sin(i*7.5)))*size
      const reach=(17+i*1.5)*size, r=(9+4*cos(i))*size
      const p=sin(a)*reach,q=cos(a)*reach
      at(x+p,7,z+q,a,0,.20+.08*sin(i))
      const vein=i%3===0?0x44beff:0xb64aff
      drum(vein,0,h/2,0,r,h,ORE,true,.81,6)
      drum(vein,0,h+r,0,r*.81,r*2.03,ORE,true,.01,6)
      glow(vein,0,h+1,0,26,33,.71)
    }
    at(x,0,z)
    drum(0xb64aff,0,64*size,0,16*size,126*size,ORE,true,1,6)
    drum(0xe8a8ff,0,143*size,0,16*size,32*size,ORE,true,.01,6)
    glow(0x6d34ff,0,63*size,0,79*size,107*size,.66)
  }
  at(-22,0,0)
  for(const s of sides){
    box(ochre,68*s,204,0,11,57,19,STRIPE,true)
    beam(iron,[s*68,173,0],[0,192,0],8,13,0,true)
  }
  drum(blue,0,213,0,25,54,METAL,true)
  for(const y of [186,200,221])drum(ochre,0,y,0,27,6,STRIPE)
  drum(black,0,171,0,4,30,0,true,5,10)
  glow(warm,0,159,0,35,35)
}

function shuttle({box,beam,drum,glow},x,y,z){
  function body(c,a,b,r,d,ratio=1,mode=0){
    drum(c,x+a,y,z+b,r,d,mode,false,ratio,8,PI/2)
  }
  body(black,0,0,5.3,23)
  body(white,0,0,5.5,19)
  for(const s of sides){
    body(red,0,s*8.4,5.7,2.5)
    body(black,s*6.2,1,2.57,19)
    body(red,s*6.2,.8,2.81,15)
    body(white,s*6.2,6,2.93,3)
    body(teal,s*6.2,10.66,1.78,.5,1,LIGHT)
    body(teal,s*6.2,-8.66,1.78,.5,1,LIGHT)
    box(black,x+s*5.15,y+1.8,z,.6,3,12)
    for(let a=-4.8;a<5;a+=2.4)box(teal,x+s*5.49,y+1.97,z+a,.22,1.69,1.78,LIGHT)
    beam(iron,[x+4*s,y+1.4,z-3],[x+8*s,y+5,z-7],1.5,3)
    box(ochre,x+s*8,y+5,z-7,.7,.56,4.2)
  }
  body(white,0,11.4,5.07,4,.61)
  body(black,0,13.54,3.2,.7)
  box(teal,x,y+1.04,z+14,5.2,1.33,.42,LIGHT)
  body(iron,0,-11.7,4,1.4)
  body(red,0,-12.67,3.53,.61)
  box(white,x,y,z-13.1,4.5,1.1,.45)
  box(white,x,y,z-13.1,1.1,4.5,.46)
  box(red,x,y+5.22,z,5,1.4,10)
  box(white,x,y+6,z,3.5,.18,1)
  box(white,x,y+6,z,1,.18,3.5)
  glow(teal,x,y+1,z+15,10,6,.59)
}

function hangar(k){
  const {at,box,beam,drum,glow}=k
  shell(k,RUNWAY,ochre,frost)
  // Transport cradles sit inside the rack, with an open return lane and a
  // separate launch carriage directly below the final combat position.
  for(const s of sides){
    for(const z of [-103,-34,35,104]){
      at(s*126,0,z)
      box(black,0,92,0,26,180,12,0,true)
      for(let i=0;i<3;i++){
        const y=40+55*i
        box(iron,0,y-9,0,34,5,44,METAL,true)
        box(ochre,0,y-6,0,35,3,45,STRIPE)
        beam(hull,[-12*s,y-11,18],[8*s,y-32,18],4)
        for(const sign of sides)box(blue,0,y-2,sign*8,22,7,3)
        box(warm,-17*s,y-10,0,.8,1.4,34,LIGHT)
        if((i+z)%3===0)continue
        // A parked pod and its supporting keel form one static obstacle.
        box(black,-11*s,y+1,0,9,9,19,0,true)
        shuttle(k,-12*s,y+1,0)
      }
    }
    at()
    box(ochre,s*43,1.06,-8,1.3,.1,323)
    for(let z=-173;z<160;z+=18){
      box(warm,s*43,1.29,z,1.82,.48,6,LIGHT)
      glow(warm,s*43,1.64,z,6,4,.91)
      box(white,s*40,1.10,z,1,.12,10)
    }
    box(black,s*68,191,0,13,15,321,METAL,true)
    box(ochre,s*68,184,0,14,4,321,STRIPE)
    for(const z of [-108,-32,44,120]){
      box(iron,s*68,217,z,5,41,8)
      beam(blue,[s*68,195,z],[s*43,234,z],4)
      box(warm,s*68,181,z,7,2,14,LIGHT)
      glow(warm,s*68,178,z,26,18,.67)
    }
  }
  at(0,0,-170)
  box(blue,0,127,-38,365,255,12,METAL,true)
  box(black,0,-3,-20,365,8,42,RUNWAY,true)
  box(blue,0,250,-20,365,6,42,METAL,true)
  for(const s of sides){
    box(hull,s*173,125,-20,14,250,40,METAL,true)
    box(black,s*57,120,-26,18,239,21,METAL,true)
    box(ochre,s*57,106,-15,10,184,2,STRIPE)
    box(teal,s*49,107,-14,1.4,184,1,LIGHT)
    box(iron,s*97,86,-23,51,93,20,METAL,true)
    for(const y of [58,87,116])box(warm,s*97,y,-12,46,13,2,GLASS)
    for(let y=49;y<183;y+=27){
      beam(teal,[s*19,y,-29],[0,y+11,-29],2.25,3,LIGHT)
      glow(teal,s*11,y+5,-26,24,17,.55)
    }
  }
  box(black,0,194,-22,133,20,17,METAL,true)
  box(ochre,0,190,-13,118,4,2,STRIPE)
  drum(black,0,6,28,35,12,0,true,1,32)
  drum(ochre,0,12,28,33,2,STRIPE,false,1,32)
  drum(teal,0,13.1,28,30,1,LIGHT,false,1,32)
  drum(iron,0,13.4,28,28,1,METAL,false,1,32)
  box(black,0,18,28,11,8,21,0,true)
  shuttle(k,0,21,28)
}

export function buildSector(scene){
  const solids=new T.Group()
  scene.add(solids)
  scene.background=new T.Color(0x24253f)
  scene.fog=new T.FogExp2(0x414160,.0035)
  const key=new T.DirectionalLight(0xffdeb5,1.8)
  key.position.set(48,132,-61)
  scene.add(key,new T.HemisphereLight(0xbdd3ff,0xff875a,1.35))
  const clock={value:0}, kit=foundry(scene,solids,{clock})
  const {start,finish}=kit
  for(const [build,x,z,rotation] of [
    [casting,-211,48,-PI/2],[shaft,137,59,0],[cooling,137,-283,0],
    [mine,137,-625,0],[hangar,137,-967,0],
  ]){
    start(x,z,rotation)
    build(kit)
    finish()
  }
  kit.lights()
  airborne(scene,clock)
  shafts(scene,clock)
  function mobile(build,x,y,z){
    const group=new T.Group()
    group.position.set(x,y,z)
    scene.add(group)
    start(0,0,0,group)
    build(kit)
    finish()
    return group
  }
  const cage=mobile(lift,107,42,47)
  const fans=[mobile(impeller,186,116,-247),mobile(impeller,71,76,-358)]
  function update(t,index,progress){
    clock.value=t
    const power=T.MathUtils.smoothstep(index+progress,1.31,1.54)
    cage.position.y=42+power*167*(.5-.5*cos(t*.55))
    fans[0].rotation.z=t*.84
    fans[1].rotation.z=-t*.66
  }
  return {solids,update}
}
