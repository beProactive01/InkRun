import * as T from 'three'

const {max,min,abs,sin,cos,PI,exp}=Math
const clamp=(x,lo=-1,hi=1)=>min(hi,max(lo,x))
const curve=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const V=(...xyz)=>new T.Vector3(...xyz)
const down=V(0,-1,0)
export const SWING=.52,ROLL=.55
export const SWING_DURS=[.48,.44,.62]

// Each flight channel follows its own time constant. The head leads a bank,
// the pelvis resists it and the boots settle last.
export function pilot(rig,hero,{head,hips,legs,shins,arms,elbows,caps},sword,jets){
 const channels={},ikS=V(),ikD=V(),ikU=V(),ikB=V(),ikE=V(),ikDir1=V(),ikDir2=V(),ikQ1=new T.Quaternion(),ikQ1Inv=new T.Quaternion(),ikQ2=new T.Quaternion()
 const gripH=V(),foreH=V(),magH=V(),leftPole=V(),rightPole=V()
 const local=V(),blade=V(),q=new T.Quaternion(),hand=new T.Quaternion()
 let kick=0,brace=0,impactSide=0,clock=0,prevYaw=0
 function shoot(){kick=1}
 function recoil(strength,side){
   brace=max(brace,strength)
   impactSide=side
 }

 // Analytical 2-Bone IK in hero local space with exact scale.x = side (-1/+1) compensation.
 // Guarantees both mecha hands lock cleanly onto the rifle's pistol grip & foregrip with zero gap!
 function solveTwoBoneIK(arm,elbow,side,targetHero,poleHero,L1=.54,L2=.56){
   ikS.copy(arm.position)
   ikD.subVectors(targetHero,ikS)
   const rawDist=ikD.length()
   if(rawDist<1e-4)return
   const d=clamp(rawDist,.16,L1+L2-.012)
   ikU.copy(ikD).divideScalar(rawDist)
   const cosA=clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)
   const sinA=Math.sqrt(max(0,1-cosA*cosA))
   // Bend direction orthonormal to ikU in the plane of poleHero
   ikB.copy(poleHero).addScaledVector(ikU,-poleHero.dot(ikU))
   if(ikB.lengthSq()<1e-5)ikB.set(side,-.5,.5).addScaledVector(ikU,-ikU.x*side)
   ikB.normalize()
   ikE.copy(ikS).addScaledVector(ikU,L1*cosA).addScaledVector(ikB,L1*sinA)
   ikDir1.subVectors(ikE,ikS).normalize()
   ikDir2.subVectors(targetHero,ikE).normalize()
   ikQ1.setFromUnitVectors(down,ikDir1)
   arm.quaternion.copy(ikQ1)
   // Compensate mirrored scale.x = -1 on left shoulder before solving elbow orientation
   ikQ1Inv.copy(ikQ1).invert()
   ikDir2.applyQuaternion(ikQ1Inv)
   ikDir2.x*=side
   ikDir2.normalize()
   ikQ2.setFromUnitVectors(down,ikDir2)
   elbow.quaternion.copy(ikQ2)
 }

 function animate({dt,t,yaw,vel,drive,side,lift,boost,roll,slash,slashCombo=0,slashDur=SWING,loading,reloadTime=1.02,firing,aim=0,mode='gun',arsenal=null}){
   function ease(name,target,k){
     const v=channels[name]??0
     return channels[name]=v+(target-v)*(1-exp(-k*dt))
   }
   const rate=dt?clamp((prevYaw-yaw)/(dt*2.2)):0
   prevYaw=yaw
   clock+=dt
   local.copy(vel).applyQuaternion(q.copy(rig.quaternion).invert())
   const thrust=ease('thrust',+boost,11),run=ease('run',clamp(-local.z/23),7)
   const brake=ease('brake',!boost&&drive<=0?clamp(-local.z/17,0,1):0,19)
   const turn=ease('turn',rate,10)
   const bank=ease('bank',clamp(.69*side+.35*local.x/20+.71*turn),9)
   const legsBank=ease('legs',bank,6)
   const climb=ease('climb',clamp(.72*lift+.28*local.y/19),8)
   const gunMode=mode==='gun'&&slash<=0
   const gunStance=ease('gunStance',+gunMode,12)
   const fire=ease('fire',+(firing&&!loading&&gunMode),16)
   const loadFrac=loading>0?clamp(1-loading/max(.1,reloadTime),0,1):0
   const load=loading>0&&gunMode?curve(loadFrac,0,.22)*(1-curve(loadFrac,.78,1)):0
   const sway=sin(clock*2.55),flutter=sin(clock*4.1+.34)
   const fall=clamp(-climb,0,1),hover=(1-abs(run))*(1-thrust)*curve(t,0,.63)

   // 3-Stage Melee Combo Kinematics:
   // Combo 0: High diagonal downward cleave
   // Combo 1: Reverse low-to-high horizontal cross-slash
   // Combo 2: 360-degree airborne cyclone finisher
   const u=slash>0?clamp(1-slash/max(.1,slashDur),0,1):0
   const wind=curve(u,0,.20)*(1-curve(u,.20,.48))
   const cut=curve(u,.18,.62)
   const follow=cut*(1-curve(u,.62,1))
   const reach=curve(u,.10,.30)*(1-curve(u,.64,.99))
   const cSign=slashCombo===1?-1:1
   const cycloneSpin=slashCombo===2?-2*PI*curve(u,.14,.78):0

   const dodge=roll>0?1-roll/ROLL:0
   const tuck=curve(dodge,0,.23)*(1-curve(dodge,.72,1))
   const spin=-2*PI*curve(dodge,0,1)
   const compression=brace*brace
   const lean=(.46*bank+.17*turn+.18*impactSide*compression)*(1-.48*aim)

   const heroPitch=(-.30-.205*run-.39*thrust+.32*brake+.16*climb+.08*hover)*(1-.45*aim)+.22*wind-.28*follow+.23*compression+.06*kick
   const bladeReady=mode==='blade'&&slash<=0?1:0
   hero.position.y=.045*sway*(1-.6*aim)+.032*hover*flutter-.13*compression+.125*tuck+(slashCombo===2?.18*follow:slashCombo===1?.12*follow:0)
   hero.rotation.set(heroPitch,
      (-.68*gunStance-.05*aim+.32*bladeReady)-.21*bank*(1-.5*aim)-.68*wind*cSign+.86*follow*cSign+cycloneSpin,
      -.08*(1-.6*aim)-lean-.06*fire+spin+.22*wind*cSign-.42*follow*cSign+.02*sway,'ZXY')
   head.rotation.set(.17*run+.24*thrust-.12*brake-.075*climb+.026*flutter-.22*load+.06*aim-.12*wind+.10*follow,
      -.38*turn-.19*bank+.42*wind*cSign-.58*follow*cSign+.64*gunStance+.05*aim-.24*bladeReady,.22*bank*(1-.5*aim))
   hips.rotation.set(-.11*brake+.12*climb-.12*wind+.16*follow,.17*legsBank+.36*wind*cSign-.52*follow*cSign,
      .18*legsBank-.11*tuck)

   // =========================================================================
   // TRUE TWO-HANDED RIFLE STANCE (2-Bone IK on BOTH Left & Right Arms!)
   //  - Hero turns -30° into a heroic shooter stance (left shoulder forward, right back!)
   //  - Right Arm grips pistol grip from underneath; Left Arm cradles forward handguard!
   //  - Full 2.2-3.0m weapon silhouette extends cleanly past the right shoulder!
   // =========================================================================
   if(gunMode&&arsenal){
     const pitchComp=clamp(-heroPitch*.64,-.36,.52)
     arsenal.setPose({load,fire,kick,aim,pitchComp,bank})
     arsenal.getGripHero(gripH)
     arsenal.getForegripHero(foreH)
     if(load>.03){
       arsenal.getMagHero(magH)
       foreH.lerp(magH,load)
     }
     rightPole.set(.42,-1.0,.32)
     leftPole.set(-.60,-1.0,-.20)
     solveTwoBoneIK(arms[1],elbows[1],1,gripH,rightPole,.58,.68)
     solveTwoBoneIK(arms[0],elbows[0],-1,foreH,leftPole,.58,.68)
   }else{
     // =========================================================================
     // ANIME MECHA SWORDSMANSHIP (Samurai / Exia Gundam 3-Stage Choreography!)
     //  - Idle Blade Stance: Right arm swept heroically outboard-right with long plasma katana;
     //    Left arm raised forward in sharp energy-buckler guard!
     //  - Combo 0: Coiled overhead thunder cleave (high-right -> low-left)
     //  - Combo 1: Low-left rising dragon uppercut cross-slash (-> high-right)
     //  - Combo 2: 360-degree airborne horizon cyclone finisher!
     // =========================================================================
     arms[0].rotation.set(
       .55*bladeReady-.35*run-.25*thrust+.22*brake-.48*wind+.62*follow,
       .35*bladeReady+.20-.45*wind+.58*follow,
       -.52*bladeReady-.75-.25*bank+.76*tuck+.35*wind-.42*follow
     )
     elbows[0].rotation.set(.85*bladeReady+.52+.38*wind+.38*tuck,0,.32)

     if(slashCombo===1&&slash>0){
       // Combo 2: Low-left coil -> explosive rising uppercut diagonal slash
       arms[1].rotation.set(.58-.18*run+1.25*wind-1.15*follow+.25*reach,
         -.62-1.05*wind+1.48*follow,
         .78-1.18*wind+1.45*follow)
       elbows[1].rotation.set(.55+.48*wind-.38*follow,-.35*wind+.48*follow,.15-.48*wind+.55*follow)
     }else if(slashCombo===2&&slash>0){
       // Combo 3: Wide full-extension 360° horizon cyclone sweep
       arms[1].rotation.set(.08-.15*run+.42*wind+.18*follow+.20*reach,
         -.45-.85*wind+1.35*follow,
         1.52+.52*wind+.18*follow)
       elbows[1].rotation.set(.12+.22*wind-.08*follow,0,.10-.25*follow)
     }else{
       // Dramatic Outboard Samurai Blade-Ready Stance & Combo 1 Overhead Thunder Cleave!
       arms[1].rotation.set(
         -.18-.28*run-.24*thrust+.16*climb+.15*brake-1.18*wind+1.82*follow+.22*reach-.15*tuck-.26*bladeReady,
         -.42+.14*bank-.48*wind+1.05*follow-.38*bladeReady,
         1.28+.12*brake+.10*bank-.28*thrust-.65*tuck+1.12*wind-1.62*follow+.34*bladeReady
       )
       elbows[1].rotation.set(
         .28+.12*thrust+.42*tuck-.38*wind+.42*follow+.06*flutter+.16*bladeReady,
         -.22*wind+.24*follow,
         .08+.15*bank+.20*brake+.24*wind-.42*follow-.12*bladeReady
       )
     }
   }

   caps[0].rotation.z=-.24+.16*gunStance+.12*load-.09*bank
   caps[1].rotation.z=.09+.19*arms[1].rotation.z
   caps[1].position.y=.68+.18*max(0,arms[1].rotation.z-1.32)
   for(let i=0;i<2;i++){
     const s=i*2-1
     const trail=sin(clock*3.31+s*1.3)*(.087*hover+.048*abs(run))
     legs[i].rotation.set((i?1.052:.082)+trail+(i?-.47:.15)*thrust
       +(.43+.26*s)*brake+.31*fall+.16*s*climb+.34*tuck+.17*s*legsBank
       +.14*s*follow+.20*compression,
       -.12*legsBank+s*.09*brake,(i?.323:-.455)+.24*legsBank+s*(.21*brake-.21*tuck-.12*thrust))
     shins[i].rotation.set((i?-1.59:-.442)+(i?.96:.18)*thrust-.27*hover-.26*climb
       -.28*brake-.45*tuck-.1*trail+.14*s*legsBank,0,
       (i?-.338:.143)+.15*legsBank-.12*s*brake)
   }

   // Phase Blade visibility & heroic samurai cutting arc:
   const bladeVisible=mode==='blade'||slash>0
   sword.visible=bladeVisible
   sword.rotation.set(.12*run-.32*bladeReady,0,.28-.25*tuck+.34*bladeReady)
   if(reach>0){
     if(slashCombo===1){
       const angle=1.35-2.75*cut
       blade.set(-sin(angle),-.62+1.42*cut,-cos(angle))
         .normalize().applyQuaternion(rig.quaternion)
     }else if(slashCombo===2){
       const angle=3.4*cut-1.45
       blade.set(-sin(angle),.14*sin(cut*PI),-cos(angle))
         .normalize().applyQuaternion(rig.quaternion)
     }else{
       const angle=2.45*cut-1.05
       blade.set(-sin(angle),.82-1.64*cut,-cos(angle))
         .normalize().applyQuaternion(rig.quaternion)
     }
     elbows[1].getWorldQuaternion(hand)
     blade.applyQuaternion(hand.invert())
     sword.quaternion.slerp(q.setFromUnitVectors(down,blade),reach)
   }
   sword.scale.y=bladeVisible?(1.38+(slashCombo===2?1.08:.78)*reach):0.001
   sword.scale.x=sword.scale.z=bladeVisible?(1.12+.35*reach):0.001
   jets.forEach((jet,i)=>{
     const s=i<2?-1:1,boot=i%2
     const power=1+.67*thrust+.13*run-.29*brake+.20*climb+s*.19*bank-.24*tuck
     jet.scale.z=(boot?.85:.47)*power+.065*sin(clock*39+i)
     jet.scale.x=jet.scale.y=1+.18*thrust
     jet.rotation.x=(boot?1.50:1.12)+(boot?-.18:.16)*thrust+.075*run+.21*brake+.20*climb
     jet.rotation.y=s*.1-.23*bank
   })
   kick*=exp(-dt*21)
   brace=max(0,brace-dt*3.8)
   return u
 }
 return {animate,shoot,recoil}
}
