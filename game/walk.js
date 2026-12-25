const I = "({ph:window.__TX.phase,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,t:window.__TX.u?CarIn.taxi(window.__TX.u.kit):0,v:window.__TX.c&&window.__TX.c.v})";
module.exports = { q: "m=walk&dbg=1&mute=1&lite=0&start=tram", shots: [
  { id: "w0", do: '(()=>{const W=window.__Walk; W.x=-77.9+3; W.z=-93.6; W.y=Car.hAt(W.x,W.z); return 1;})()', wait: 4000, info: I },
  { id: "w_hail", do: 'window.__taxiDo("hail"); 1', wait: 9000, info: I },
  { id: "w_side", do: '(()=>{const X=window.__TX,W=window.__Walk,c=X.c; if(!c) return "no"; const l=[c.dz,-c.dx]; W.x=c.x+l[0]*2.6-c.dx*1.2; W.z=c.z+l[1]*2.6-c.dz*1.2; W.yaw=Math.atan2(c.x-W.x,c.z-W.z); W.pitch=-0.1; return [c.x,c.z];})()', wait: 2500, info: I },
  { id: "w_in", do: 'window.__taxiDo("board"); window.__Walk.view="fp"; window.__Walk.yaw=0; window.__Walk.pitch=-0.12; 1', wait: 7000, info: I },
  { id: "w_go", do: 'window.__taxiDo("dest",{x:650,z:30,n:"城下"}); window.__Walk.yaw=0.0; window.__Walk.pitch=-0.05; 1', wait: 15000, info: I },
  { id: "w_side2", do: 'window.__Walk.yaw=-0.75; 1', wait: 4000, info: I },
  { id: "w_tp", do: 'window.__Walk.view="tp"; window.__Walk.yaw=2.4; 1', wait: 6000, info: I },
  { id: "w_night", do: 'window.__Walk.view="fp"; window.__Walk.yaw=0; S.clock=21*3600; 1', wait: 15000, info: I },
] };
