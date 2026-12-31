import * as THREE from "three";
import { mossAlbedoUrl, rockNormalUrl, rockAlbedoUrl } from "./assets.js";
import { trailBank, SPRAY_DISTANCE, BRIDGE_LIP_DISTANCE, trailPoint3D, trailPointXZ, vec3, UP, treeDensity, distanceAtTime, smoothstep, riderLineOffset, trailForward, headingAt, eulerQuat, trailElevation, lerp, trailRight } from "./track.js";
import { mergeGroupByMaterial, makeSurfaceGrid, farLeftBankOffset, gorgeWidthProfile, terrainPoint, addMesh, terrainHeight, loadTexture, ROCK_NOISE_GLSL, makePrng, addCylinderBetween, addGroup, TAU, rightBankOffset, makeStandardMaterial, closeFocusUniform, leftBankOffset, addTube, addBox } from "./geometry.js";
import { makeLeafShaderMaterial, buildBranchGeometry } from "./forest.js";

var WATERFALL_TOP_Y = trailElevation(SPRAY_DISTANCE) + 8.487, WATERFALL_HALF_SPAN = 61.75;
function creekDepth(n, i) {
  let e = n - SPRAY_DISTANCE;
  return trailElevation(n) + 4.482 + 0.473 * Math.cos(0.532 * e + i * 0.31) + 0.349 * Math.cos(e * 0.377 + i * 0.823) + 0.18 * Math.sin(e * 1.831 - i * 2.7) + 0.251 * Math.sin(6.11 * e) * Math.cos(i * 4.85) + 0.017 * i * i + 0.00917 * e * e;
}
function creekFlowFactor(n) {
  let i = n - SPRAY_DISTANCE;
  return 2.64 + 0.456 * Math.cos(0.67 * i) + 0.37 * Math.cos(i * 0.191) + 0.167 * Math.sin(i * 2.61) - 0.0093 * Math.max(0, Math.abs(i) - 9) ** 2;
}
function buildCreekBed(n, i) {
  let e = [[-5, 0], [-3.4, 0.02], [-2.8, 0.048], [-2.145, 0.009], [-1.27, -0.036], [-0.748, 0.064], [-0.007, 0.002], [0.492, 0.067], [0.81, -0.011], [1, 0.04], [1, 0.39], [1, 0.89], [0.9, 1], [-0.76, 1], [-2.162, 1], [-3.672, 1], [-5, 1]], t = addGroup(n), o = [], m = makeSurfaceGrid(e.length - 1, 239, (k, l, x, j) => {
    let [f, h] = e[x], Z = SPRAY_DISTANCE + WATERFALL_HALF_SPAN * (l - 0.5);
    f = f > 0 ? f * creekFlowFactor(Z) : f;
    let y = trailPointXZ(Z, f), d = creekDepth(Z, f);
    return y.y = lerp(d, Math.max(d + 1.543, WATERFALL_TOP_Y + 0.127 * Math.cos(Z * 3.1)), h), o.push((f + h * 2.37) * 0.463, Z * 0.44), y;
  }, true);
  m.setAttribute("uv", new THREE.Float32BufferAttribute(o, 2)), addMesh(t, m, i);
  let s = makePrng(7191), r = () => s() * 2 - 1, u = addGroup(n), a = makeStandardMaterial(2376491, 0.813), c = makeStandardMaterial(6055478, 0.728);
  for (let k = 0;k < 164; k++) {
    let l = SPRAY_DISTANCE + r() * 0.417 * WATERFALL_HALF_SPAN, x = s(), j = lerp(-3, creekFlowFactor(l), x), f = trailPointXZ(l, j);
    f.y = creekDepth(l, j) + 0.04;
    let h = Math.floor(s() * 4) + 1;
    for (let Z = 0;Z < h; Z++) {
      let y = (0.32 + s() ** 3 * 1.541) * (Math.abs(j) > 1.75 ? 1 : 0.724), d = f.clone().add(vec3(0.067 * r(), -y, 0.157 * r())), V = 0.0051 + s() * 0.028;
      addCylinderBetween(u, s() < 0.824 ? a : c, f.clone().add(vec3(0.065 * r(), 0.046, 0.044 * r())), d, V, 0.0016, 5);
    }
  }
  return mergeGroupByMaterial(u), [t, u];
}
var WATERFALL_FRAG = `
 varying vec2 uv0;
 varying vec3 v;
 uniform float t;
 float sheet(float s){
   float bulk=.48*f2(vec2(s*.194,2.1))+.35*f2(vec2(s*.321,.9))+.17*f2(vec2(s*.987,32.13));
   float ch=1.-.832*(1.-smoothstep(1.13,3.98,abs(s+8.77)))-.538*(1.-smoothstep(.85,3.38,abs(s-8.67)));
   return clamp(.031+1.426*bulk,.041,1.079)*ch;
 }
`;
function buildWaterSurface(n, i, e) {
  let t = makeSurfaceGrid(248, 89, (s, r) => {
    let u = SPRAY_DISTANCE + WATERFALL_HALF_SPAN * (s - 0.5), a = r * 4.763, c = creekFlowFactor(u) + 0.078 + 0.716 * e + 1.67 * a + 0.174 * Math.sin(a * 1.61 + u * 0.715), k = trailPointXZ(u, c);
    return k.y = WATERFALL_TOP_Y - 2.332 * a - 4.905 * a * a, k;
  }), o = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true, uniforms: { t: i, layer: { value: e }, air: { value: WATERFALL_TOP_Y } }, vertexShader: ROCK_NOISE_GLSL + WATERFALL_FRAG + `
 uniform float layer;
 void main(){
   float u=(uv.x-.5)*61.75;
   float age=uv.y*4.763;
   uv0=vec2(u,age);
   vec3 q=position;
   float wd=(.314+.147*age);
   q.x+=wd*(f2(vec2(u*1.31,(age-t)*4.+.383*layer))-.5);
   q.z+=wd*.72*(f2(vec2(u*.946,(age-t)*3.154+2.*layer))-.5);
   v=q;
   gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 }`, fragmentShader: ROCK_NOISE_GLSL + WATERFALL_FRAG + `
 uniform float layer,air;
 void main(){
   float s=uv0.x,a=uv0.y;
   float taper=(1.-smoothstep(18.47,27.23,abs(s)))*(1.-smoothstep(3.15,4.749,a));
   if(taper<=.0)discard;
   float source=sheet(s),time=a-t;
   vec2 st=vec2(s+.163*layer,time);
   float stream=f2(st*vec2(1.72,1.213)+.21*layer);
   float bulge=f2(st*vec2(4.09,2.87)+1.4*layer);
   float spread=a*2.9;
   vec2 veins=vec2(s*12.01+stream*.674+.817*bulge+spread*.131*sin(s*1.17+t*.41),time*8.14);
   float bead=(f2(veins+4.71*layer)-.5);
   float holes= .614*f2(st*vec2(.9,5.177)+5.2*layer)+.412*f2(st*vec2(4.127,9.811)+layer);
   float mist=clamp(a*.381,0.,.774);
   float strafe=1.-smoothstep(.279,1.1,length(fwidth(veins)));
   float splints=f2(veins*vec2(1.793,3.913))*.268+f2(veins*vec2(3.417,5.822))*.184;
   float rope=f2(st*vec2(8.351,.763)+.182*stream);
   float light=source*(.107+.697*stream+.326*bulge+.199*rope);
   float stripe=f2(vec2(s*5.2+.22*stream,.84*time));
   float backlit=.174+.47*source+.36*stripe+.116*stream;
   light*=.81+stripe*.361;
   light+=.469*bead+.639*(splints-.226)*strafe+.41*(holes-.487);
   float strands=f2(veins*vec2(.723,2.073)+.943*holes);
   float broken=smoothstep(.259,.777,stream*.422+holes*.292+strands*.335);
   float mass=clamp((.612+.323*light)*smoothstep(.149,.789,light+.09*mist),.034,.962);
   mass*=.714+.326*broken;
   float edge=pow(max(0.,1.-abs(normalize(v-cameraPosition).x)),1.84);
   float shine=pow(clamp(light+.332*edge-.091,.0,1.5),2.);
   vec3 body=mix(vec3(.018,.056,.074),vec3(.243,.441,.475),.287*mist+.513*light+.135*edge);
   float hot=smoothstep(-7.614,16.844,s);
   float deep=smoothstep(4.,56.,air-v.y);
   body*=(.541+.111*layer+.257*hot)*backlit;
   body+=vec3(.073,.135,.178)*shine+.25*pow(max(0.,2.*splints),4.);
   float glitter=smoothstep(.67,.904,holes*.37+.63*strands)*smoothstep(.616,.84,rope*.23+splints*1.52+stripe*.294);
   body+=(.038+.108*hot)*vec3(.69,.933,1.083)*broken+vec3(1.,.928,.74)*glitter*(.402+.638*hot);
   body*=.858+.321*holes;
   body=mix(body,vec3(.748,.836,.918),deep);
   gl_FragColor=vec4(body,mass*taper*(.736+.186*layer));
 }` }), m = addMesh(n, t, o);
  return m.castShadow = m.receiveShadow = false, m.renderOrder = -5 - e, m;
}
function buildCreekFoam(n, i) {
  let e = makePrng(6290), t = 15544, o = [], m = [];
  for (let a = 0;a < t; a++) {
    let c = e() - 0.5, k = SPRAY_DISTANCE + WATERFALL_HALF_SPAN * c * 0.75, l = creekFlowFactor(k) + e() * 0.894, x = trailPointXZ(k, l);
    x.y = WATERFALL_TOP_Y - 0.469 * e(), o.push(...x), m.push(e(), e(), e());
  }
  let s = new THREE.BufferGeometry;
  s.setAttribute("position", new THREE.Float32BufferAttribute(o, 3)), s.setAttribute("mote", new THREE.Float32BufferAttribute(m, 3));
  let r = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clock: i, px: { value: innerHeight } }, vertexShader: `
  uniform float px,clock;
  attribute vec3 mote;
  varying float density;
  void main(){
    float a=fract(mote.x+clock*.46)*2.174;
    vec3 pos=position;
    pos+=vec3((mote.y*3.981-1.071)*a,-1.84*a-4.905*a*a,a*(mote.z-.5)*2.);
    vec4 mv=modelViewMatrix*vec4(pos,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(px*(.005+.0142*mote.x)/max(.7,-mv.z),.98,7.44);
    density=smoothstep(.02,.443,a)*(1.-smoothstep(1.724,2.174,a))*(.185+.535*mote.x);
  }`, fragmentShader: `
  varying float density;
  void main(){
   vec2 uv=gl_PointCoord-.5;
   float a=1.-smoothstep(.0,.51,length(uv*vec2(1.874,1.)));
   gl_FragColor=vec4(.926,1.124,1.137,a*density);
  }` }), u = new THREE.Points(s, r);
  return u.renderOrder = -3, u.frustumCulled = false, n.add(u), u;
}
async function buildCreek(n) {
  let [i, e] = await Promise.all([loadTexture(rockAlbedoUrl), loadTexture(rockNormalUrl, false)]), t = makeStandardMaterial(5597026, 0.698, 0, { map: i, normalMap: e, normalScale: new THREE.Vector2(0.962, 0.962), side: THREE.DoubleSide }), o = { value: 0 }, m = [...buildCreekBed(n, t), buildWaterSurface(n, o, 0), buildWaterSurface(n, o, 1), buildCreekFoam(n, o)];
  return (s) => {
    o.value = s.t;
    for (let r of m)
      r.visible = Math.abs(s.s - SPRAY_DISTANCE) < 263;
  };
}
function buildFernInstancing(n, i, e, t, o, m) {
  let s = makePrng(2337578), r = (p, K) => p + (K - p) * s(), u = () => s() * 2 - 1, a = addGroup(n), c = addGroup(a), k = { value: 0 }, l = makeStandardMaterial(16777215, 0.819, 0, { vertexColors: true }), x = (p, K) => new THREE.Color(p).lerp(new THREE.Color(K), s()), j = [[], [], [], [], []], f = makeLeafShaderMaterial(k);
  function h(p, K, q, I, R, g, S, Y = 0, _ = 0) {
    let T = eulerQuat(0, g, 0).multiply(eulerQuat(Y, 0, _));
    j[p].push([new THREE.Matrix4().compose(K, T, vec3(q, I, R)), S]);
  }
  function Z() {
    return x(11774363, 16116703);
  }
  function y() {
    return x(3621927, 9016661);
  }
  function d() {
    return x(3617579, 9009251);
  }
  for (let p of [-1, 1])
    for (let K = 0;K < 18; K++) {
      let q = -1.362 + K * 0.159 + u() * 0.064, I = p < 0 ? 0.42 : 4.091, R = BRIDGE_LIP_DISTANCE + I + 0.146 * Math.sin(3.47 * q + I) + 0.087 * u(), g = trailPoint3D(R, q, -0.277 - 0.119 * s()), S = -headingAt(R);
      for (let Y = 0;Y < 4; Y++) {
        let _ = g.clone().addScaledVector(trailRight(R), u() * 0.071).addScaledVector(trailForward(R), u() * 0.051);
        _.y -= Y * 0.22 + s() * 0.051;
        let T = r(0.116, 0.312);
        h(Y % 2, _, T, r(0.13, 0.221), r(0.229, 0.452), S + 0.33 * u(), Z(), u() * 0.31, u() * 0.223);
      }
      if (!(Math.abs(q) < 0.46))
        for (let Y = 0;Y < 9; Y++) {
          let _ = (p < 0 ? 0.303 : 4.215) + p * s() ** 2 * 0.79, T = terrainPoint(BRIDGE_LIP_DISTANCE + _, q + u() * 0.071, -0.004), O = r(0.007, 0.045);
          h(2, T, O, O * r(0.18, 0.61), O * r(0.77, 1.187), s() * TAU, d(), 0.23 * u(), 0.28 * u());
        }
    }
  for (let p = 0;p < 47; p++) {
    let K = BRIDGE_LIP_DISTANCE + 0.1 + s() * 4.611, q = -1.505 + s() * 0.129, I = trailPointXZ(K, q);
    I.y = trailElevation(K) - 0.453 - 1.178 * s(), h(p % 2, I, 0.231, 0.197 + s() * 0.29, 0.431 + s() * 0.19, -headingAt(K) + u() * 0.11, Z(), u() * 0.25, u() * 0.22);
  }
  let V = [[-1.935, 1], [-0.743, 1], [0.05, 1], [4.485, 1], [5, 1], [5.23, 1], [7.25, 1], [9.24, 1], [9.5, 1], [0.37, -1], [0.9, -1], [1.51, -1], [2.25, -1], [3.61, -1], [4.23, -1], [4.68, -1], [6.68, -1]];
  for (let [p, K] of V) {
    let q = BRIDGE_LIP_DISTANCE + p, I = K < 0 ? -1.379 : rightBankOffset(q) - 0.12, R = K > 0 ? terrainPoint(q, I, -0.047) : trailPoint3D(q, I, -0.138), g = trailRight(q), S = trailForward(q);
    for (let Y = 0;Y < 13; Y++) {
      let _ = R.clone().addScaledVector(g, 0.167 * u()).addScaledVector(S, 0.27 * u()), T = 0.036 + s() * 0.11;
      _.y += u() * 0.03, h(2, _, T, T * r(0.46, 0.717), T * r(0.77, 1.709), s() * TAU, y(), 0.18 * u(), u() * 0.157);
    }
    for (let Y = 0;Y < 9; Y++) {
      let _ = R.clone().addScaledVector(g, u() * 0.076).addScaledVector(S, 0.08 * u()), T = s() * 0.413 + 0.145;
      h(4, _, T, 0.417 * T, T, -headingAt(q) + 0.714 + 2.768 * u(), x(12168822, 16777198), r(-0.09, 0.839), 0.33 * u());
    }
    for (let Y = 0;Y < (K > 0 ? 5 : 3); Y++) {
      let _ = r(0.16, 0.76), T = u() * 0.2, O = [], b = R.clone().addScaledVector(S, 0.211 * u());
      for (let W = 0;W < 6; W++) {
        let z = W / 5, G = b.clone().addScaledVector(g, 0.267 * smoothstep(0, 0.61, z) + 0.02 * u()).addScaledVector(S, T * z + 0.021 * u());
        if (G.y -= _ * z * z - 0.018 * u(), O.push(G), s() < 0.72)
          for (let L = 0;L < 4; L++) {
            let A = G.clone().addScaledVector(S, 0.04 * u());
            A.y += 0.04 * u();
            let s0 = r(0.006, 0.032);
            h(3, A, s0 * 0.74, s0, s0 * 1.392, s() * TAU, y(), 0.762 * u(), 0.55 * u());
          }
      }
      addTube(c, Y === 1 ? m : o, O, 0.0041 + s() * 0.0061, 5);
    }
  }
  for (let p = 0;p < 483; p++) {
    let K = r(4.385, 12.729), q = BRIDGE_LIP_DISTANCE + K, I = u() * 1.28, R = s(), S = 0.004 + 0.064 * smoothstep(0.193, 0.773, Math.abs(I - riderLineOffset(q))) * R ** 4, Y = terrainPoint(q, I, -0.002);
    h(3, Y, S, S * r(0.236, 0.547), S * r(0.727, 1.466), s() * TAU, d(), 0.192 * u(), 0.124 * u());
  }
  mergeGroupByMaterial(c);
  let M = [...i.slice(0, 4), buildBranchGeometry(4881, 17)];
  for (let p = 0;p < j.length; p++) {
    let K = new THREE.InstancedMesh(M[p], p < 2 ? e : p < 4 ? l : f, j[p].length);
    j[p].forEach(([q, I], R) => {
      K.setMatrixAt(R, q), K.setColorAt(R, I);
    }), K.castShadow = K.receiveShadow = true, a.add(K);
  }
  return (p) => {
    k.value = p.t, a.visible = Math.abs(p.s - BRIDGE_LIP_DISTANCE) < 48;
  };
}
function buildBoulderGeometry(n, i) {
  let e = new THREE.IcosahedronGeometry(1, i), t = e.attributes.position, o = [];
  for (let r = 0;r < t.count; r++) {
    let u = vec3().fromBufferAttribute(t, r), { x: a, y: c, z: k } = u, l = 1 / Math.max(0.684, a * 0.839 + c * 0.427 + k * 0.138, -a * 0.983 + c * 0.168, c * 0.856 - k * 0.395, -c * 0.81 + a * 0.164, k * 0.925 - 0.2 * c, -k * 0.852 - 0.36 * a), x = 0.113 * Math.sin(5.114 * a - 2.31 * c + n) * Math.cos(k * 2.88 + n) + 0.072 * Math.cos(6.7 * c + k * 2.08 - a + n * 0.41) + 0.049 * Math.sin(n + 11.7 * a) * Math.cos(c * 8.34 - k * 4.77);
    u.multiplyScalar(0.644 * l + x);
    let j = 0.22 + 0.165 * Math.cos(n);
    u.x += 0.323 * u.y + 0.11 * k, u.y += j * Math.cos(a * 2.14 + k * 1.36) + a * 0.19 * Math.cos(n), t.setXYZ(r, ...u);
    let f = 0.55 + 0.47 * smoothstep(-0.71, 0.293, u.y) + 0.076 * x;
    o.push(f, f, f);
  }
  e.computeVertexNormals();
  let m = e.attributes.normal, s = new Map;
  e.setAttribute("quarried", m.clone());
  for (let r = 0;r < m.count; r++) {
    let a = [...vec3().fromBufferAttribute(t, r)].map((c) => Math.round(c * 2048)).join("-");
    s.has(a) || s.set(a, []), s.get(a).push([r, vec3().fromBufferAttribute(m, r)]);
  }
  for (let r of s.values())
    for (let [u, a] of r) {
      let c = a.clone().multiplyScalar(0.417);
      for (let [k, l] of r) {
        let x = a.dot(l);
        c.addScaledVector(l, 0.943 * smoothstep(0.13, 0.74, x));
      }
      m.setXYZ(u, ...c.normalize());
    }
  return e.setAttribute("color", new THREE.Float32BufferAttribute(o, 3)), e;
}
function applyMossRockShader(n, i, e) {
  return n.onBeforeCompile = (t) => {
    t.uniforms.closeFocus = closeFocusUniform, t.uniforms.lava = { value: i }, t.uniforms.burr = { value: e }, t.vertexShader = `attribute vec3 quarried;uniform float closeFocus;varying vec3 ledgePoint,slabNormal;
` + t.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
 objectNormal=normalize(mix(quarried,objectNormal,closeFocus));`).replace("#include <project_vertex>", `
 ledgePoint=vec3(instanceMatrix*vec4(transformed,1.));
 mat3 frame=mat3(instanceMatrix);
 vec3 normCorrection=vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
 slabNormal=mix(normalize(frame*quarried),normalize(frame*(normal/max(vec3(.000001),normCorrection))),closeFocus);
 #include <project_vertex>`), t.fragmentShader = ROCK_NOISE_GLSL + `uniform float closeFocus; varying vec3 ledgePoint,slabNormal; uniform sampler2D lava,burr;
` + t.fragmentShader.replace("#include <map_fragment>", `
 vec3 q=ledgePoint;
 vec2 st=q.xz*.462+q.y*vec2(.191,.35);
 vec2 uv0=vec2(dot(q.xz,vec2(.453,.507)),q.y*.558);
 float horizontal=smoothstep(.22,.88,abs(slabNormal.y));
 float r=f2(st*3.073)*.631+f2(st*7.5)*.216+.153*f2(st*23.42);
 float pores=f2(st*9.5+uv0*3.3);
 float strata=f2(vec2(st.x*1.64,(q.y-.32*q.x)*3.11+r*.613));
 vec3 rock=mix(texture2D(lava,uv0).rgb,texture2D(lava,st).rgb,horizontal);
 // Three world projections, each matched to the physical texel density.
 // Protect folds perpendicular to the trail from streaks on the dry side.
 vec3 weight=pow(abs(normalize(slabNormal)),vec3(3.2));
 weight/=max(.0001,dot(weight,vec3(1.)));
 vec3 natural=texture2D(lava,q.zy*.553+.256).rgb*weight.x+
              texture2D(lava,q.xz*.555+.446).rgb*weight.y+
              texture2D(lava,q.xy*.534-.29).rgb*weight.z;
 rock=mix(rock,natural,closeFocus*.835);
 vec3 cover=texture2D(burr,st*.81+uv0*.7).rgb;
 float wet=smoothstep(.482,.822,r+.133*pores);
 float lich=smoothstep(.596,.773,r*.372+slabNormal.y*.438+.251*pores);
 float grey=dot(rock,vec3(.39,.49,.12));
 vec3 basalt=mix(rock,vec3(grey),.611)*vec3(.522,.584,.617)*(.773+.394*strata)*(1.-.383*wet);
 float deep=f2(q.xz*1.35+q.y*vec2(.042,.213));
 float drip=f2(q.xz*8.74+q.y*vec2(.36,.097)+strata*.06);
 float dark=smoothstep(.417,.731,deep*.627+.373*drip);
 float worn=.47+.392*slabNormal.y+.176*pores+.251*(drip-.54);
 float chalk=1.-smoothstep(.0,.052,abs(.431-f2(q.xz*.522+q.y*vec2(.13,2.081)+r*.14)));
 float seams=1.-smoothstep(.004,.028,abs(.44-f2(uv0*vec2(4.31,.86)+deep*.891+.046*pores)));
 seams*=.32+.51*pores;
 vec3 scar=mix(vec3(.475,.494,.527),vec3(.997),1.-seams*.831);
 vec3 weather=basalt*scar*mix(1.122,.622,dark)+vec3(.024,.022,.017)*chalk;
 vec3 cushion=cover*vec3(.391,.44,.312)*(.611+.513*texture2D(burr,uv0*2.7).g);
 float edge=min(1.,.121*lich+.79*smoothstep(.735,.836,worn)*smoothstep(.371,.731,deep));
 diffuseColor.rgb*=mix(mix(basalt,cover*vec3(.392,.462,.389),lich),mix(weather,cushion,edge),closeFocus);
 `).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(clamp(.693+.108*pores-wet*.392+.224*lich,.244,.912),clamp(.697+.084*pores-wet*.245-.131*dark+.193*edge,.235,.918),closeFocus);");
  }, n;
}
function applyFernMaterial(n) {
  return n.onBeforeCompile = (i) => {
    i.vertexShader = `varying vec3 treeRoot;
` + i.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 treeRoot=position;`), i.fragmentShader = ROCK_NOISE_GLSL + `varying vec3 treeRoot;
` + i.fragmentShader.replace("#include <map_fragment>", `
 vec2 q=treeRoot.xz+treeRoot.y*.289;
 float knot=f2(q*vec2(4.44,12.79))*.58+f2(q*26.53)*.269+.151*f2(q*79.327);
 float wet=smoothstep(.346,.591,knot);
 diffuseColor.rgb*=mix(vec3(.48,.382,.314),vec3(1.412,1.308,1.181),knot);
 diffuseColor.rgb*=1.-.199*wet;
 `);
  }, n;
}
function buildLogGeometry(n, i, e, t, o) {
  let m = new THREE.CatmullRomCurve3(e), s = new THREE.TubeGeometry(m, e.length * 2, t, 6, false), r = s.attributes.position;
  for (let u = 0;u <= e.length * 2; u++) {
    let a = u / (e.length * 2), c = m.getPointAt(a);
    for (let k = 0;k < 7; k++) {
      let l = u * 7 + k, x = vec3().fromBufferAttribute(r, l), j = (0.112 + 0.888 * (1 - a) ** 0.839) * (0.939 + 0.147 * Math.cos(7.43 * a + o) + 0.14 * Math.sin(u * 0.971) + 0.121 * Math.cos(TAU * k / 3 + o + a));
      r.setXYZ(l, ...c.clone().lerp(x, j));
    }
  }
  s.computeVertexNormals(), addMesh(n, s, i);
}
function buildStoneCluster(n, i, e, t, o, m, s) {
  let r = e.clone().sub(i), u = t.clone(), a = [i];
  for (let c = 1;c <= 6; c++) {
    let k = c / 7, l = i.clone().addScaledVector(r, k).addScaledVector(u, (0.076 + 0.28 * o()) * Math.sin(k * Math.PI));
    l.y += 0.029 * Math.sin(k * 15), a.push(l);
  }
  a.push(e), buildLogGeometry(n, m, a, s, o() * TAU);
}
function buildFlatRockGeometry(n) {
  return makeSurfaceGrid(2, 5, (e, t) => {
    let o = 0.43 * (0.02 + Math.sin(Math.PI * t) ** 0.723);
    return vec3((2 * e - 1) * o, 0.199 * t * t + 0.095 * Math.abs(2 * e - 1) * Math.sin(3.14 * t) + 0.14 * Math.sin(t * 4.92 + n), t - 0.5);
  }, true);
}
function placeTrailsideProp(n, i, e, t, o, m, s, r, u, a) {
  let c = terrainPoint(i, rightBankOffset(i) - 0.193, -0.061), k = addGroup(n, ...c);
  k.rotation.order = "YXZ", k.rotation.y = -headingAt(i), addBox(k, o, 0, 0.026, 0, 0.274, 0.211, 0.342, 0.023).rotation.z = (a() - 0.5) * 0.18, addBox(k, s, 0, 0.148, 0, 0.174, 0.046, 0.183, 0.011);
  let l = addGroup(k, 0, 0.155, 0);
  l.rotation.z = e > 0.314 ? -0.058 + 0.141 * a() : -0.69 + 0.44 * a(), l.rotation.x = -0.117 + 0.22 * a(), addCylinderBetween(l, m, vec3(), vec3(0, e, 0), 0.043, 0.038, 9), addCylinderBetween(l, s, vec3(), vec3(0, 0.086, 0), 0.061, 0.051, 9);
  for (let x of [-1, 1])
    addCylinderBetween(k, m, vec3(0.056 * x, 0.16, 0.061), vec3(0.056 * x, 0.187, 0.061), 0.012, 0.011, 6), addCylinderBetween(k, m, vec3(0.056 * x, 0.16, -0.061), vec3(0.056 * x, 0.187, -0.061), 0.012, 0.011, 6);
  if (e > 0.283) {
    if (addCylinderBetween(l, r, vec3(0, e - 0.134, 0), vec3(0, e - 0.062, 0), 0.042, 0.042, 11), addCylinderBetween(l, u, vec3(0, e - 0.086, 0), vec3(0, e - 0.061, 0), 0.043, 0.043, 11), addCylinderBetween(l, s, vec3(0, e - 0.034, 0), vec3(0, e, 0), 0.046, 0.044, 11), t) {
      let x = addMesh(l, new THREE.TorusGeometry(0.045, 0.009, 5, 16), s, 0.02, e + 0.036, 0);
      x.rotation.y = -0.379, addTube(l, m, [vec3(0.065, e + 0.032, 0), vec3(0.059, e * 0.68, 0.066), vec3(0.084, e * 0.345, 0.148), vec3(0.177, 0.024, 0.213), vec3(0.223, -0.214, 0.238)], 0.0087);
    }
  } else
    for (let x of [-1, 1])
      addCylinderBetween(l, s, vec3(x * 0.013, e - 0.019, 0), vec3(x * 0.031, e + 0.06 * a(), 0.02 * x), 0.013, 0.003, 5);
}
async function buildRocksAndFerns(n) {
  let [i, e, t] = await Promise.all([loadTexture(rockAlbedoUrl), loadTexture(rockNormalUrl, false), loadTexture(mossAlbedoUrl)]), o = applyMossRockShader(makeStandardMaterial(16777215, 0.686, 0, { vertexColors: true, normalMap: e, normalScale: new THREE.Vector2(0.473, 0.473) }), i, t), m = makeStandardMaterial(16777215, 0.533, 0.013, { vertexColors: true }), s = makeStandardMaterial(16777215, 0.672, 0, { side: THREE.DoubleSide }), r = makeStandardMaterial(6905938, 0.772, 0, { map: i, normalMap: e }), u = makeStandardMaterial(3683891, 0.542, 0.394), a = makeStandardMaterial(7749674, 0.657, 0.174), c = makeStandardMaterial(13138738, 0.614, 0.159), k = makeStandardMaterial(11770986, 0.726, 0.078), l = applyFernMaterial(makeStandardMaterial(8873549, 0.717)), x = applyFernMaterial(makeStandardMaterial(5523254, 0.797)), j = [buildBoulderGeometry(436, 3), buildBoulderGeometry(879, 2), buildBoulderGeometry(39, 1), buildBoulderGeometry(730, 0), buildFlatRockGeometry(0.483), buildFlatRockGeometry(0.833)], f = buildFernInstancing(n, j, o, m, l, makeStandardMaterial(6639916, 0.857)), h = [], Z = makePrng(725283), y = (M, p) => M + (p - M) * Z(), d = () => Z() * 2 - 1, V = (M, p) => new THREE.Color(M).lerp(new THREE.Color(p), Z());
  for (let M = -40;M < 600; M += 20) {
    let S = function(_, T) {
      return (_ + 0.27 + T() * 0.49) * 20 / 3;
    }, p = M + 20, K = M + 10, q = addGroup(n), I = addGroup(q), R = j.map(() => []), g = (_, T, O, b, W) => {
      R[_].push([new THREE.Matrix4().compose(T, b, O), W]);
    };
    for (let _ = 0;_ < 11; _++) {
      let T = M + 20 * Z(), O = gorgeWidthProfile(T), b = smoothstep(0.58, 4.71, O), W = y(0.71, 3.588) + b * y(0.173, 3.633), z = y(0.54, 1.51) + b * 0.681, G = farLeftBankOffset(T) + y(-0.19, 0.233), L = trailPointXZ(T, G);
      L.y = trailElevation(T) + 0.74 * W + b * 0.526;
      let A = eulerQuat(0.254 * d(), -headingAt(T) + 0.52 * d(), 0.201 - 0.308 * d());
      g(0, L, vec3(z, W, y(0.91, 2.131)), A, V(10921903, 15131090));
      for (let s0 = 0;s0 < 7; s0++) {
        let P = T + 1.57 * d(), t0 = lerp(farLeftBankOffset(P), -3.065, Z()), k0 = trailPointXZ(P, t0), r0 = y(0.21, 0.873);
        k0.y = trailElevation(P) + 0.311 * Math.max(0, -t0 - 3) + 0.35 * r0, g(s0 % 2, k0, vec3(r0 * y(0.831, 1.136), r0 * y(0.417, 1.661), r0 * y(0.861, 1.71)), eulerQuat(0.5 * d(), TAU * Z(), 0.281 * d()), V(10526097, 16709101));
      }
    }
    for (let _ = 0;_ < 32; _++) {
      let T = y(M, p), O = rightBankOffset(T), b = trailPointXZ(T, O - 0.179);
      if (Math.abs(T - BRIDGE_LIP_DISTANCE - 2.442) < 2.61)
        continue;
      let W = 0.283 + Z() ** 3 * 1.764;
      b.y = terrainHeight(T, O) - W * 1.154 - 0.267, g(_ % 2, b, vec3(0.721 * W, W * 1.037, 1.33 * W), eulerQuat(y(-0.55, 0.515), -headingAt(T), 0.131 * d()), V(9736072, 15263191));
    }
    for (let _ = 0;_ < 426; _++) {
      let T = M + 20 * Z(), O = Z() < 0.52 ? -1 : 1;
      if (Math.abs(T - BRIDGE_LIP_DISTANCE - 2.45) < 2.189)
        continue;
      let b = O > 0 ? rightBankOffset(T) : Math.abs(leftBankOffset(T)), W = O * b * (1 - 0.782 * Z() ** 3.71), z = smoothstep(0.448, 1.129, Math.abs(W)), G = terrainPoint(T, W), L = y(0.007, 0.03) + Z() ** 3 * 0.139 * z, A = eulerQuat(y(-0.34, 0.097), Z() * TAU, d() * 0.211), s0 = L * y(0.27, 0.741);
      G.y -= s0 * 0.211, g(Z() < 0.38 ? 2 : 3, G, vec3(L, s0, L * y(0.63, 1.824)), A, V(2959653, Z() < 0.841 ? 7694421 : 10520684));
    }
    for (let _ = 0;_ < 159; _++) {
      let T = M + 20 * Z();
      if (Math.abs(T - BRIDGE_LIP_DISTANCE - 2.45) < 2.283 || Z() > 0.311 + 0.668 * treeDensity(T))
        continue;
      let O = (Z() < 0.62 ? -1 : 1) * Math.min(1.152, y(0.33, 1.21) + 0.132 * Z()), b = terrainPoint(T, O, 0.005), W = y(0.029, 0.119), z = eulerQuat(-0.134, -headingAt(T), trailBank(T)).multiply(eulerQuat(0.043 * d(), TAU * Z(), 0.04 * d()));
      g(Z() > 0.5 ? 4 : 5, b, vec3(0.719 * W, W * 0.811, W), z, V(5190689, Z() < 0.7 ? 12748600 : 10265143));
    }
    for (let _ = 0;_ < 3; _++) {
      let T = M + S(_, Z), O = farLeftBankOffset(T) + 0.427, b = trailPointXZ(T, O);
      b.y = trailElevation(T) + y(1.472, 4.922), gorgeWidthProfile(T) > 1.802 && (b.y += 0.159 * (-O - 3.01));
      let W = Math.min(-2.87, O + 1.097), z = trailPointXZ(T + d(), W);
      z.y = trailElevation(T) - 0.072 + 0.274 * Math.max(0, -W - 3.2);
      let G = trailRight(T), L = b.clone().lerp(z, 0.48).addScaledVector(G, 0.223), A = z.clone().lerp(L, 0.3), s0 = _ % 2 ? l : x;
      buildLogGeometry(I, s0, [b.clone().addScaledVector(G, -0.9).addScaledVector(UP, 0.231), b, L, A, z], 0.059 + 0.087 * Z(), Z() * TAU);
      for (let P = 0;P < 6; P++) {
        let t0 = trailPointXZ(T + d() * 1.657, W + y(-0.532, 0.14));
        t0.y = z.y + y(-0.1, 0.084), buildStoneCluster(I, L.clone().lerp(A, Z()), t0, G, Z, s0, y(0.018, 0.04));
      }
      if (T > 41 && T < distanceAtTime(41.55) && Math.abs(T - SPRAY_DISTANCE) > 21) {
        let P = terrainPoint(T + y(0.146, 1.4), y(-1.07, -0.777), -0.036), t0 = terrainPoint(T, -1.272, 0.061), k0 = terrainPoint(T, -1.551, 0.108), r0 = y(0.018, 0.048);
        buildStoneCluster(I, k0, t0, trailForward(T), Z, s0, r0), buildStoneCluster(I, t0, P, trailForward(T), Z, s0, r0 * 0.79);
      }
    }
    for (let _ of [128, 133, 138, 143, 153, 158, 163, 168, 173, 191, 197, 203, 209, 215, 221, 248, 255, 262, 303, 310, 317, 355, 362, 369, 389, 396, 406, 416, 423, 434, 440, 451, 458, 464, 483, 491, 499, 507, 516, 524, 534, 541, 553, 565]) {
      if (_ < M || _ >= p)
        continue;
      let T = [153, 158, 191, 197, 221, 248, 262, 317, 355, 362, 369, 389, 396, 416, 434, 440, 451, 464, 483, 491, 507, 516, 541, 553].includes(_), O = T ? y(0.343, 0.555) : y(0.034, 0.199);
      placeTrailsideProp(I, _, O, T && _ % 3 === 0, r, u, a, c, k, Z);
    }
    mergeGroupByMaterial(I);
    let Y = [];
    for (let _ = 0;_ < R.length; _++) {
      let T = R[_];
      if (!T.length)
        continue;
      let O = new THREE.InstancedMesh(j[_], _ < 2 ? o : _ < 4 ? m : s, T.length);
      T.forEach(([b, W], z) => {
        O.setMatrixAt(z, b), O.setColorAt(z, W);
      }), q.add(O), O.castShadow = _ < 4, O.receiveShadow = true, Y.push([_, O]);
    }
    h.push({ chunk: q, fins: Y, brush: I, centre: K });
  }
  return (M) => {
    f(M);
    for (let { chunk: p, fins: K, brush: q, centre: I } of h) {
      let R = Math.abs(M.s - I);
      p.visible = R < 167, q.visible = R < 108, q.traverse((g) => {
        g.isMesh && (g.castShadow = R < 32);
      });
      for (let [g, S] of K)
        S.visible = R < (g < 2 ? 156 : 68), S.castShadow = R < (g < 2 ? 62 : 28) && g < 4;
    }
  };
}
var WATERFALL_DISTANCE = distanceAtTime(50.44);
async function buildWaterfall(n) {
  let [i, e] = await Promise.all([loadTexture(rockAlbedoUrl), loadTexture(rockNormalUrl, false)]), t = trailElevation(WATERFALL_DISTANCE), o = addGroup(n), m = addGroup(o), s = makePrng(73215), r = () => s() * 2 - 1, u = makeStandardMaterial(6975846, 0.78, 0, { map: i, normalMap: e, normalScale: new THREE.Vector2(0.801, 0.801), side: THREE.DoubleSide }), a = makeStandardMaterial(10063480, 0.623, 0, { map: i, normalMap: e, normalScale: new THREE.Vector2(0.7, 0.7) }), c = makeStandardMaterial(595993, 0.99), k = makeStandardMaterial(5778976, 0.579, 0.38), l = makeStandardMaterial(8873803, 0.449, 0.51), x = makeStandardMaterial(5005870, 0.8), j = addGroup(m);
  m.position.copy(trailPointXZ(WATERFALL_DISTANCE)).setY(t), m.rotation.y = -headingAt(WATERFALL_DISTANCE), addBox(j, u, 1.361, -1.77, 0, 1.46, 2.489, 3.664, 0.167), addBox(j, u, 2.281, -1.37, 0, 2.044, 0.43, 2.439, 0.064), addBox(j, c, 2.109, -1.13, 0, 0.053, 0.636, 1.689, 0.038);
  for (let p of [-1, 1]) {
    let K = p * 1.094;
    for (let q = 0;q < 5; q++) {
      let I = addBox(j, q == 3 ? a : u, 1.743, -1.178 - q * 0.457, K, 1.329 + 0.023 * r(), 0.478, 0.629, 0.054);
      I.rotation.x = r() * 0.043;
    }
    for (let q = 0;q < 3; q++)
      addBox(j, q == 0 ? a : u, 2.083 + q * 0.488, -0.975, K, 0.491, 0.535, 0.361, 0.027);
    for (let q = 0;q < 4; q++)
      addBox(j, u, 1.921, -0.623, K + p * q * 0.354, 0.878, 0.546, 0.351, 0.042);
    addCylinderBetween(j, k, vec3(3.1, -1.607, K), vec3(2, -3.353, K), 0.097, 0.097, 8), addBox(j, k, 2.858, -1.624, K, 0.796, 0.132, 0.308, 0.019), addBox(j, k, 2.314, -2.841, K, 0.151, 0.746, 0.334, 0.021);
    for (let q of [-1, 1])
      addCylinderBetween(j, l, vec3(2.373, -2.845 + 0.246 * q, K), vec3(2.443, -2.845 + 0.246 * q, K), 0.073, 0.066, 6);
    for (let q = 0;q < 37; q++) {
      let I = 1.858 + s() * 0.545, R = (1.34 + 0.84 * s()) * p, g = 0.161 + s() ** 2 * 0.662;
      addCylinderBetween(j, x, vec3(I, -0.379, R), vec3(I + 0.055, -0.379 - g, R + 0.069 * r()), 0.023, 0.009, 5);
    }
  }
  for (let p = 0;p < 11; p++) {
    let K = (p + 0.5) * Math.PI / 11, q = addBox(j, p == 5 ? a : u, 1.935, -1.072 + 0.649 * Math.sin(K), 1.028 * Math.cos(K), 1.028 + 0.036 * r(), 0.338, 0.263 + 0.052 * Math.sin(K), 0.031);
    q.rotation.x = K - Math.PI * 0.5;
  }
  for (let p = 0;p < 4; p++) {
    let K = 0.272 * (p - 1.5);
    for (let q = 0;q < 10; q++) {
      let I = -1.574 - 0.093 * q, R = trailPointXZ(WATERFALL_DISTANCE - K, I);
      R.y = trailElevation(WATERFALL_DISTANCE - K) + 0.036;
      let g = addBox(o, k, ...R, 0.046, 0.048, 0.28, 0.009);
      g.rotation.y = -headingAt(WATERFALL_DISTANCE - K);
    }
  }
  mergeGroupByMaterial(j);
  let f = { value: 0 }, h = 2.57, Z = `
 uniform float t;
 vec3 path(float u,float a,float k){
   float b=max(.0,a);
   float d=b*b;
   float f=1.-u*u;
   float x=3.302+a*(5.032+.447*f)+b*(sin(u*3.47)+.238*k)*.21;
   float z=u*(.867+.172*b+.111*d)-.784*d-.531*b;
   float y=-.798-.202*b-4.905*d+.037*f;
   float n=f2(vec2(u*4.371,(a-t)*7.28+2.01*k));
   float p=f2(vec2(7.81*u+k,(a-t)*14.1));
   y+=(.021+.331*b)*(n+.532*p-.766)-k*(.167/(1.+3.*b)+.02);
   vec2 e=vec2(p-.5,n-.5);
   return vec3(x+.698*b*e.x,y,z+b*.66*e.y);
 }
 `;
  for (let p = 0;p < 2; p++) {
    let K = makeSurfaceGrid(65, 118, (R, g) => vec3(R, g, 0)), q = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true, uniforms: { t: f, sidek: { value: p } }, vertexShader: ROCK_NOISE_GLSL + Z + `
     varying vec3 v;varying vec2 uv0;
     uniform float sidek;
     void main(){
        float a=uv.y*2.841-.271;
        float u=uv.x*2.-1.;
        uv0=vec2(u,a);
        vec3 q=path(u,a,sidek);
        v=(modelMatrix*vec4(q,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
     }`, fragmentShader: ROCK_NOISE_GLSL + `
     uniform float sidek,t;
     varying vec3 v;varying vec2 uv0;
     void main(){
       float u=uv0.x,a=uv0.y,d=a-t;
       vec2 p=vec2(u,d);
       float ripple=f2(p*vec2(4.4,8.2)+sidek*.77);
       float ragged=f2(p*vec2(13.23,31.39)+.772*ripple);
       float pores=f2(p*vec2(37.,84.1)+.57*ragged);
       float air=clamp(.65*abs(u)+.474*a+.756*ripple+.736*ragged+.463*pores-.721,.0,1.);
       float density=smoothstep(.011,.394,1.2-abs(u)*.195-.354*a+.217*ripple-.326*ragged);
       float froth=smoothstep(.292,1.137,air+.256*pores);
       vec3 ray=normalize(v-cameraPosition);
       vec3 n=normalize(cross(dFdx(v),dFdy(v)));
       float fren=pow(max(0.,1.-abs(dot(ray,n))),4.);
       float sun=pow(max(0.,dot(normalize(vec3(.783,.628,-.435)),reflect(ray,n))),16.);
       vec3 glint=vec3(1.,.844,.621)*sun*.487;
       vec3 body=mix(vec3(.003,.051,.056),vec3(.669,.791,.92),.213*fren+.519*froth);
       float lit=smoothstep(-.222,.088,a);
       body=body*(.145+.49*lit+.314*pores)+glint*lit;
       body=mix(body,vec3(.781,.839,.85),smoothstep(1.034,3.49,a));
       float alpha=clamp(.873+.229*froth-.087*sidek-.13*a+.371*(ragged-.5),.01,.954);
       gl_FragColor=vec4(body,density*alpha*(1.-smoothstep(1.43,2.556,a)));
     }` }), I = addMesh(m, K, q);
    I.frustumCulled = I.castShadow = I.receiveShadow = false, I.renderOrder = -8 - p;
  }
  let y = [];
  for (let p = 0;p < 8624; p++)
    y.push(r(), s(), s());
  let d = new THREE.BufferGeometry;
  d.setAttribute("position", new THREE.Float32BufferAttribute(y, 3));
  let V = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: f, px: { value: innerHeight } }, vertexShader: ROCK_NOISE_GLSL + Z + `
   uniform float px;
   varying float weight;
   void main(){
     float a=fract(position.y+t*.424)*2.358;
     float u=position.x;
     float f=position.z;
     vec3 q=path(u,a,.033)+vec3((f-.474)*a*1.67,(f-.368)*sqrt(a)*.863+(position.y-.317)*a,u*(.01+.539*a));
     vec4 mv=modelViewMatrix*vec4(q,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(px*(.004+.028*f)/max(.76,-mv.z),.795,8.4);
     weight=(.35+.605*f)*smoothstep(.0,.117,a)*(1.-smoothstep(.943,2.18,a));
   }`, fragmentShader: `
  varying float weight;
  void main(){
     gl_FragColor=vec4(1.025,1.19,1.33,weight*(1.-smoothstep(.023,.509,length(gl_PointCoord-.5))));
  }` }), M = new THREE.Points(d, V);
  return M.renderOrder = -6, M.frustumCulled = false, m.add(M), (p) => {
    f.value = p.t, o.visible = p.s > WATERFALL_DISTANCE - 214;
  };
}

export { buildCreek, buildWaterfall, buildRocksAndFerns };
