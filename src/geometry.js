import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { riderModel } from "./assets.js";
import { BRIDGE_LIP_DISTANCE, trailPointXZ, waterfallZone, groundHeight, gaussian, distanceAtTime, smoothstep, trailElevation, lerp } from "./track.js";
var makeVec3 = (...n) => new THREE.Vector3(...n);
var riderJoints = Object.fromEntries(Object.entries(riderModel.joints).map(([n, i]) => [n, makeVec3(...i)]));
var clampUnit = (n) => Math.min(1, Math.max(0, n)), smoothRange = (n, i, e) => {
  let t = clampUnit((e - n) / (i - n));
  return t * t * (3 - 2 * t);
}, UNIT_Y = makeVec3(0, 1, 0), NEG_UNIT_Z = makeVec3(0, 0, -1), UNIT_X = makeVec3(1, 0, 0);
var TAU = Math.PI * 2, addGroup = (n, i = 0, e = 0, t = 0) => {
  let o = new THREE.Group;
  return o.position.set(i, e, t), n.add(o), o;
};
function makePrng(n = 3801) {
  return () => (n = Math.imul(n, 1664525) + 1013904223 >>> 0, n / 4294967296);
}
var makeStandardMaterial = (n, i = 0.65, e = 0, t = {}) => new THREE.MeshStandardMaterial({ color: n, roughness: i, metalness: e, ...t });
function addMesh(n, i, e, t = 0, o = 0, m = 0) {
  let s = new THREE.Mesh(i, e);
  return n.add(s), s.position.set(t, o, m), s.castShadow = s.receiveShadow = true, s;
}
var UNIT_BOX_GEO = new THREE.BoxGeometry, UNIT_SPHERE_GEO = new THREE.SphereGeometry(1, 24, 17);
function addBox(n, i, e, t, o, m, s, r, u = 0) {
  let a = addMesh(n, u ? new RoundedBoxGeometry(m, s, r, 2, u) : UNIT_BOX_GEO, i, e, t, o);
  return u || a.scale.set(m, s, r), a;
}
function addSphere(n, i, e, t, o, m, s, r) {
  let u = addMesh(n, UNIT_SPHERE_GEO, i, e, t, o);
  return u.scale.set(m, s, r), u;
}
function addCylinderBetween(n, i, e, t, o, m = o, s = 12) {
  let r = t.clone().sub(e), u = e.clone().lerp(t, 0.5), a = addMesh(n, new THREE.CylinderGeometry(m, o, r.length(), s), i, ...u);
  return a.quaternion.setFromUnitVectors(makeVec3(0, 1, 0), r.normalize()), a;
}
function addTube(n, i, e, t = 0.005, o = 7, m = false) {
  return addMesh(n, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e, m), Math.max(9, e.length * 2), t, o, m), i);
}
function makeSurfaceGrid(n, i, e, t = false) {
  let o = [], m = [], s = [];
  for (let u = 0;u <= i; u++)
    for (let a = 0;a <= n; a++) {
      let c = e(a / n, u / i, a, u), k = u * (n + 1) + a;
      o.push(...c), s.push(a / n, u / i), a && u && m.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  t && m.reverse();
  let r = new THREE.BufferGeometry;
  return r.setAttribute("position", new THREE.Float32BufferAttribute(o, 3)), r.setAttribute("uv", new THREE.Float32BufferAttribute(s, 2)), r.setIndex(m), r.computeVertexNormals(), r;
}
function mergeGroupByMaterial(n, i = true) {
  n.updateWorldMatrix(true, true);
  let e = n.matrixWorld.clone().invert(), t = new Map;
  n.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh) {
      let m = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      m.applyMatrix4(e.clone().multiply(o.matrixWorld));
      let s = t.get(o.material) || [];
      s.push(m), t.set(o.material, s);
    }
  }), n.clear();
  for (let [o, m] of t) {
    let s = mergeGeometries(m, false), r = addMesh(n, s, o);
    r.castShadow = i;
    for (let u of m)
      u.dispose();
  }
  return n;
}
function makeFabricMaterial(n, i = 0.8, e = 1, t = 1) {
  let o = makeStandardMaterial(n, i, 0, { side: THREE.DoubleSide });
  return o.onBeforeCompile = (m) => {
    m.vertexShader = `varying vec2 sewn;
` + m.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 sewn=uv;`), m.fragmentShader = `varying vec2 sewn;
` + m.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
vec2 st=sewn*vec2(95.,166.)*${e.toFixed(5)};
float thread=cos(st.x*6.28+.57*cos(st.y*3.14))*cos(st.y*6.28);
float mask=1.-smoothstep(.15,.83,length(fwidth(st)));
float rumple=sin(st.x*.075+sin(st.y*.211))*cos(st.y*.049);
diffuseColor.rgb*=1.+thread*mask*.16+.055*rumple;
roughnessFactor=clamp(roughnessFactor-.052*rumple+mask*.085*thread,.06,1.);
`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
normal=normalize(normal+vec3(mask*thread*.057,rumple*.042,.02*rumple)*${t.toFixed(4)});`);
  }, o.customProgramCacheKey = () => e + ":" + t, o;
}
var ROCK_NOISE_GLSL = `
float rockHash(vec2 q){
 vec3 j=fract(q.xyx*vec3(.1031,.1021,.0973));
 j+=dot(j,j.yzx+33.33);
 return fract((j.x+j.y)*j.z);
}
float f2(vec2 xy){
 vec2 i=floor(xy),t=fract(xy);
 t=t*t*(3.-2.*t);
 return mix(mix(rockHash(i),rockHash(i+vec2(1.,0.)),t.x),mix(rockHash(i+vec2(0.,1.)),rockHash(i+1.),t.x),t.y);
}
`;
async function loadTexture(n, i = true, e = window.__fine ? 12 : 6) {
  let t = await new THREE.TextureLoader().loadAsync(n);
  return t.wrapS = t.wrapT = THREE.RepeatWrapping, t.anisotropy = e, i && (t.colorSpace = THREE.SRGBColorSpace), t;
}
var bridgeGapMask = (n) => smoothstep(BRIDGE_LIP_DISTANCE + 0.49, BRIDGE_LIP_DISTANCE + 0.685, n) * (1 - smoothstep(BRIDGE_LIP_DISTANCE + 3.839, BRIDGE_LIP_DISTANCE + 4.05, n)), rightBankOffset = (n) => 1.392 + 0.132 * Math.sin(n * 1.092) + 0.101 * Math.cos(0.437 * n) - 0.261 * waterfallZone(n), leftBankOffset = (n) => -1.355 + 0.081 * Math.cos(n * 0.337), gorgeWidthProfile = (n) => 4.31 * gaussian(n - 52.48, 14.61) + 2.79 * gaussian(n - 111.7, 8.61) + 5.42 * gaussian(n - 182.5, 23.7) + 3.64 * gaussian(n - 227.19, 7.348) + 8.97 * gaussian(n - 356.55, 14.12) + 7.25 * gaussian(n - 438.2, 17.4) + 3.76 * gaussian(n - 461.3, 11.4) + 11.34 * gaussian(n - 515.4, 23.421), farLeftBankOffset = (n) => -3.55 - 0.188 * Math.sin(n * 0.571) - 0.312 * Math.sin(0.143 * n) - gorgeWidthProfile(n), terrainHeight = (n, i) => groundHeight(n, i) - (1.749 + 0.244 * Math.sin(9.58 * i + 0.764 * n)) * bridgeGapMask(n + (0.02 + 0.28 * smoothstep(0.38, 1.28, Math.abs(i))) * Math.cos(8.13 * i + 0.19 * n)) - (0.16 + 0.075 * Math.cos(3.21 * n) + 0.059 * Math.cos(1.11 * n)) * smoothstep(rightBankOffset(n) - 0.25, rightBankOffset(n) + 0.05, i) + (0.021 * Math.sin(n * 4.34 + 2.7 * i) + 0.018 * Math.cos(n * 3.47 - i * 6.79)) * smoothstep(0.64, 1.146, Math.abs(i));
function terrainPoint(n, i, e = 0) {
  let t = trailPointXZ(n, i);
  return t.y = terrainHeight(n, i) + e, t;
}
var closeFocusUniform = { value: 0 };
function updateCloseFocus(n) {
  closeFocusUniform.value = Math.max(1 - smoothstep(3.21, 4.27, n), smoothstep(18.35, 19.5, n) * (1 - smoothstep(23.362, 24.46, n)), smoothstep(42.497, 43.621, n) * (1 - smoothstep(45.262, 46.283, n)));
}
function applyRockShader(n, i, e = false) {
  return n.onBeforeCompile = (t) => {
    let o = t;
    o.uniforms.moss = { value: i }, o.uniforms.closeFocus = closeFocusUniform, o.vertexShader = `uniform float closeFocus; varying vec3 worldPos; varying vec3 aspect;
` + o.vertexShader.replace("#include <project_vertex>", `
 vec4 full =vec4(transformed,1.);
 #ifdef USE_INSTANCING
 full=instanceMatrix*full;
 #endif
 worldPos=(modelMatrix*full).xyz;
 aspect=vec3(modelMatrix*vec4(normal,0.));
 #ifdef USE_INSTANCING
 mat3 rocks=mat3(instanceMatrix);
 vec3 ic=vec3(dot(rocks[0],rocks[0]),dot(rocks[1],rocks[1]),dot(rocks[2],rocks[2]));
 aspect=mix(normalize(rocks*aspect),normalize(rocks*(aspect/max(vec3(1.e-6),ic))),closeFocus);
 #endif
 #include <project_vertex>`), o.fragmentShader = ROCK_NOISE_GLSL + `varying vec3 worldPos; varying vec3 aspect;uniform sampler2D moss;uniform float closeFocus;
` + o.fragmentShader.replace("#include <map_fragment>", `
    #include <map_fragment>
    vec2 b=worldPos.xz+worldPos.y*vec2(.341,.224);
    float r=f2(b*1.2)*.57+f2(b*3.1)*.243+f2(b*9.39)*.187;
    float drip=f2(worldPos.xz*1.021+worldPos.y*.069);
    float vertical=1.-smoothstep(.03,.71,abs(aspect.y));
    float wet=smoothstep(.284,.73,r*.53+drip*.47);
    float damp=smoothstep(.536,.726,.252*drip+.74*r+.39*aspect.y);
    vec3 l=texture2D(moss,vMapUv*1.762).rgb*vec3(.356,.419,.414);
    float grey=dot(diffuseColor.rgb,vec3(.315,.611,.074));
    diffuseColor.rgb=mix(vec3(grey),diffuseColor.rgb,.428)*vec3(.438,.526,.523)*(1.-wet*.387);
    vec2 strata=worldPos.xz*.19+vec2(.17,.61)*worldPos.y;
    float pressure=f2(b*.46+worldPos.y*.38);
    float seam=abs(fract(strata.y*1.67+f2(strata)*.336+pressure*.049)-.5);
    float joint=1.-mix(.633,.498,closeFocus)*(1.-smoothstep(.0,.032,seam))*(1.-smoothstep(.011,.09,fwidth(strata.y)));
    float fissure=1.-smoothstep(.013,.079,abs(.441-f2(worldPos.xz*1.17+.12*worldPos.y+pressure*.16)));
    float age=clamp(.19+f2(worldPos.xz*.11+worldPos.y*.072)*.732+.16*r,0.,1.);
    diffuseColor.rgb*=joint*mix(.68,1.319,pressure)*(1.-fissure*.188);
    diffuseColor.rgb*=mix(vec3(1.814,1.119,.825),vec3(.692,.876,.996),age);
    vec3 spores=mix(vec3(.384,.66,.42),vec3(.926,.952,.731),smoothstep(.21,.829,pressure));
    vec2 streakq=worldPos.xz*3.71+vec2(.137,.162)*worldPos.y;
    float drain=f2(streakq)*.458+f2(streakq*2.378+strata.y*.031)*.266+drip*.276;
    float streak=smoothstep(.361,.767,drain)*vertical*closeFocus;
    diffuseColor.rgb*=1.-streak*.337;
    diffuseColor.rgb=mix(diffuseColor.rgb,l*spores,${e ? ".241" : ".842"}*damp*(1.-.227*vertical));
 `).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor*(1.-wet*mix(.59,.47,closeFocus)-.131*streak)+.212*damp,.236+.179*closeFocus,.97);
 `).replace("#include <opaque_fragment>", `
   // Soften the intersection with the cloud deck well below the road.
   float under=1.-smoothstep(-86.,-58.,worldPos.y+9.*(f2(worldPos.xz*.08)-.5));
   outgoingLight=mix(outgoingLight,vec3(.633,.733,.79),under*.93);
   #include <opaque_fragment>
 `);
  }, n.customProgramCacheKey = () => e ? "gulley" : "basalt", n;
}
function cliffElevation(n, i) {
  let e = smoothstep(distanceAtTime(11.98), distanceAtTime(13.45), n), t = smoothstep(distanceAtTime(32.16), distanceAtTime(33.07), n) * (1 - smoothstep(distanceAtTime(35.3), distanceAtTime(36.76), n)), o = 1 - e + t, m = -0.185 - 0.217 * (i - 1.42) + 0.183 * Math.sin(0.41 * n + 1.8 * i) + 0.19 * Math.cos(0.72 * n - 1.7 * i) + 0.077 * Math.cos(n * 3.4 + i * 3.1);
  return trailElevation(n) + lerp(-73.34, m, o);
}

export { bridgeGapMask, mergeGroupByMaterial, makeSurfaceGrid, farLeftBankOffset, applyRockShader, gorgeWidthProfile, terrainPoint, makeFabricMaterial, updateCloseFocus, addMesh, terrainHeight, loadTexture, ROCK_NOISE_GLSL, cliffElevation, makePrng, addCylinderBetween, addGroup, TAU, rightBankOffset, makeStandardMaterial, closeFocusUniform, leftBankOffset, smoothRange, makeVec3, addTube, addBox, addSphere };
