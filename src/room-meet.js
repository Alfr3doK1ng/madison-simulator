import {bridgeFloor,bridgeBlocked} from './park-bridge.js';
import {sailingWater} from './sailing-chart.js';
import {PLACES} from './places.js';
import {CODE,cleanCode,MODES} from './room-wire.js';

export function invitation(value){
  const s=String(value).trim();
  let code=cleanCode(s);
  if(s.includes('#')){
    const hash=s.slice(s.indexOf('#')+1);
    code=cleanCode(new URLSearchParams(hash).get('room')||'')
  }
  return CODE.test(code)?code:null
}
export function closestPlace({x,z}){
  let d=Infinity,nearest;
  for(const p of PLACES){
    const distance=Math.hypot(p.x-x,p.z-z);
    if(distance<d){nearest=p;d=distance}
  }
  return nearest
}
export function inviteURL(code,state,base=location.href){
  if(!CODE.test(code))throw Error('Missing invitation');
  const url=new URL(base);
  url.search='';url.hash='';
  url.searchParams.set('start',closestPlace(state).id);
  url.searchParams.set('mode',MODES.includes(state.mode)?state.mode:'walk');
  url.searchParams.set('light',state.afternoon?'afternoon':'morning');
  url.hash='room='+code;
  return url.href
}
export const onWater=mode=>mode==='kayak'||mode==='sail';
// Choose a spot over the same surface, facing the person who was
// selected. Never trust a network position as a valid place to stand.
export function meetingPoint(world,state,friend,others=[]){
  if(!friend||friend.interior)return null;
  const {x,z,y,yaw,mode}=friend;
  if(!Number.isFinite(x+z+y+yaw)||x<world.minX||x>world.maxX||z<world.minZ||z>world.maxZ)return null;
  const wet=onWater(mode);
  const next=wet===onWater(state.mode)?state.mode:wet?mode:'walk';
  const sail=next==='sail'||mode==='sail';
  const water=sail?sailingWater(world):world;
  const r=wet?(sail?3.1:2.05):.52;
  const distances=wet?(sail?[9,13,17,23]:[5.8,8,11,14]):[3.3,4.6,6,2.4,8];
  // A guest joining a stationary walker should be visible to the host.
  // Keep moving, riding and casting players clear of the guest's path.
  const greeting=next==='walk'&&mode==='walk'&&!friend.fishing&&
    Math.hypot(friend.forward||0,friend.side||0)<.14;
  const bearings=greeting?[13,-13,0,26,-26,43,-43,65,-65,90,-90,119,-119,154,-154,180]:
    [119,-119,61,-61,154,-154,28,-28,0,180,90,-90];
  for(const range of distances)for(const step of bearings){
    const a=(yaw+step)*Math.PI/180;
    const X=x+range*Math.sin(a),Z=z-range*Math.cos(a);
    if(X<world.minX||X>world.maxX||Z<world.minZ||Z>world.maxZ)continue;
    if(wet?water.collideWater(X,Z,r):world.collide(X,Z,r)||bridgeBlocked(X,Z,r,y))continue;
    if(others.some(p=>p&&Math.hypot(p.x-X,p.z-Z)<(wet?4:1.3)))continue;
    const ground=wet?0:bridgeFloor(X,Z,world.floor(X,Z),y);
    if(!Number.isFinite(ground)||Math.abs(ground-y)>1.46)continue;
    let blocked=false;
    // Leave space around the other person's feet, especially if they
    // are right at the edge of a stair or dock.
    for(let d=.38;d<range-.32;d+=.24){
      const u=x+d*Math.sin(a),v=z-d*Math.cos(a);
      if(wet?water.collideWater(u,v,.17):world.collide(u,v,.124)||bridgeBlocked(u,v,.125,y)){
        blocked=true;break
      }
    }
    if(!blocked)return {name:'Meeting point',x:X,z:Z,yaw:(yaw+step+540)%360,foot:ground,mode:next,
      pitch:wet?1:Math.atan2(y-ground-.59,range)*180/Math.PI}
  }
  return null
}
