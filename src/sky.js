import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { skyHdrBuffer } from "./assets.js";
import { waterfallZone, treeDensity } from "./track.js";
import { TAU, makeVec3 } from "./geometry.js";

function patchShadowShaders() {
  let n = "getDirectionalLightInfo( directionalLight, directLight );", i = THREE.ShaderChunk.lights_fragment_begin;
  THREE.ShaderChunk.lights_fragment_begin = i.replace(n, n + `
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
{
 float focus=1.-smoothstep(.336,.467,max(abs(vDirectionalShadowCoord[0].x-.5),abs(vDirectionalShadowCoord[0].y-.5)));
 float middle=1.-smoothstep(.31,.462,max(abs(vDirectionalShadowCoord[1].x-.5),abs(vDirectionalShadowCoord[1].y-.5)));
 #if UNROLLED_LOOP_INDEX == 0
   directLight.color*=focus;
 #elif UNROLLED_LOOP_INDEX == 1
   directLight.color*=(1.-focus)*middle;
 #else
   directLight.color*=(1.-focus)*(1.-middle);
 #endif
 directLight.visible=directLight.color.g>.00001;
}
 #endif`), THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix", "fogFactor=1.-(1.-fogFactor)*exp(-.0038*max(vFogDepth-5.,0.));gl_FragColor.rgb = mix");
}
function snapShadowCamera(n, i, e, t, o) {
  let m = makeVec3(i.z, 0, -i.x).normalize(), s = makeVec3().crossVectors(i, m), r = n.target.position.copy(e), u = r.dot(m), a = r.dot(s);
  r.addScaledVector(m, Math.round(u / o) * o - u).addScaledVector(s, Math.round(a / o) * o - a), n.position.copy(r).addScaledVector(i, t);
}
function buildSkyAndLighting(n, i) {
  patchShadowShaders();
  let t = new RGBELoader().parse(skyHdrBuffer), o = new THREE.DataTexture(t.data, t.width, t.height, THREE.RGBAFormat, t.type);
  o.colorSpace = THREE.LinearSRGBColorSpace, o.minFilter = THREE.LinearMipmapLinearFilter, o.magFilter = THREE.LinearFilter, o.wrapS = THREE.RepeatWrapping, o.generateMipmaps = true, o.flipY = true, o.needsUpdate = true;
  let m = 0;
  for (let K = 0;K < t.data.length; K += 4)
    t.data[K + 1] > t.data[m + 1] && (m = K);
  let s = (m / 4 % t.width + 0.5) / t.width, r = makeVec3(0.782, 0.626, -0.435).normalize(), u = TAU * (s - 0.5) - Math.atan2(r.z, r.x), a = new THREE.PMREMGenerator(i);
  n.environment = a.fromEquirectangular(o).texture, n.environmentIntensity = 0.429, a.dispose(), n.environmentRotation.y = u;
  let c = new THREE.DirectionalLight(16772556, 3.126), k = window.__fine ? 2560 : window.__compact ? 1536 : 2048, l = window.__fine ? 2048 : 1536, x = window.__fine ? 4096 : 2560;
  c.castShadow = true, c.shadow.mapSize.set(k, k);
  let j = c.shadow.camera;
  j.left = j.bottom = -8.6, j.right = j.top = 8.6, j.far = 68, j.near = 0.11, j.updateProjectionMatrix(), c.shadow.bias = -0.000059, c.shadow.normalBias = 0.0045, c.shadow.radius = 2;
  let f = new THREE.HemisphereLight(12377599, 9673849, 1.095), h = new THREE.DirectionalLight(16772556, 3.126);
  h.castShadow = true, h.shadow.mapSize.set(l, l);
  let Z = h.shadow.camera;
  Z.left = Z.bottom = -86, Z.right = Z.top = 86, Z.far = 252, Z.near = 0.15, Z.updateProjectionMatrix(), h.shadow.bias = -0.000173, h.shadow.normalBias = 0.037, h.shadow.radius = 1.44;
  let y = new THREE.DirectionalLight(16772556, 4.08);
  y.castShadow = true, y.shadow.mapSize.set(x, window.__fine ? 2416 : 1792);
  let d = y.shadow.camera;
  d.left = -507, d.right = 507, d.top = 295, d.bottom = -295, d.near = 0.1, d.far = 866, d.updateProjectionMatrix(), y.shadow.autoUpdate = false, y.shadow.needsUpdate = true, y.shadow.bias = -0.000225, y.shadow.normalBias = 0.182, y.shadow.intensity = 0.957, snapShadowCamera(y, r, makeVec3(0, -45, -246), 433, 1014 / x), n.add(c, c.target, f, h, h.target, y, y.target), n.userData.horizon = h, n.fog = new THREE.FogExp2(new THREE.Color(12637663), 0.00552);
  let V = { value: 0 }, M = new THREE.Mesh(new THREE.SphereGeometry(1954, 48, 25), new THREE.ShaderMaterial({ uniforms: { radiance: { value: o }, sun: { value: r }, time: V, angle: { value: u } }, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec3 dir;uniform vec3 sun; uniform sampler2D radiance;uniform float angle,time;
float waveHash(vec2 q){
  vec3 x=fract(q.xyx*.1031);x+=dot(x,x.yxz+33.33);
  return fract((x.x+x.y)*x.z);
}
float wind(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(waveHash(i),waveHash(i+vec2(1.,0.)),f.x),mix(waveHash(i+vec2(0.,1.)),waveHash(i+1.),f.x),f.y);
}
float cirrus(vec3 ray){
   vec2 st=(ray.xz+vec2(.0006*time,0.))/(.103+max(.0,ray.y));
   st=mat2(.717,.697,-.697,.717)*st;
   // Bent wind shear in a high, thin cloud deck, broken into bands by ocean air.
   vec2 e=st*1.68;
   float cover=wind(e*.43+45.1);
   float bend=wind(e*.49)+.39*wind(e*1.33+29.)+.12*wind(e*4.74);
   st=mat2(.96,-.28,.28,.96)*e+vec2(.27,.594)*bend;
   st*=vec2(1.571,3.54);
   float a=wind(st*.482);
   float b=wind(st*1.72+5.)*.26+wind(st*vec2(2.83,6.34))*.17+wind(st*vec2(4.09,12.9))*.1+wind(st*vec2(7.13,29.3))*.055;
   return smoothstep(.47,.89,.53*a+b)*smoothstep(.034,.254,ray.y)*(.24+.87*smoothstep(.22,.74,cover));
}
void main(){
 vec3 ray=normalize(dir);float l=clamp(dot(ray,sun),0.,1.);
 vec2 xy=vec2(fract(.5+(atan(ray.z,ray.x)+angle)*.15915494+time*.00024),.5+.3183099*asin(clamp(ray.y+.024,.023,.99998)));
 vec3 cloud=textureLod(radiance,xy,.14).rgb;
 cloud=mix(cloud,vec3(.074,.257,.494),.339)*vec3(.73,.85,.987);
 cloud=mix(cloud,vec3(1.12,1.109,1.09)+.96*pow(l,6.),cirrus(ray)*.265);
 vec3 haze=mix(vec3(.664,.672,.715),vec3(1.677,1.485,1.214),pow(l,6.));
 vec3 rgb=mix(haze,cloud,smoothstep(-.084,.183,ray.y));
 rgb+=vec3(1.,.823,.543)*(.282*pow(l,4.)+1.222*pow(l,96.)+6.6*pow(l,2511.)+23.*smoothstep(.999947,.999975,l));
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }));
  M.renderOrder = 99, n.add(M);
  let p = 0;
  return h.shadow.autoUpdate = false, (K, q, I) => {
    V.value = K, M.position.copy(I.position);
    let R = waterfallZone(q.s);
    n.environmentIntensity = (0.359 + 0.079 * treeDensity(q.s)) * (1 - 0.644 * R), i.toneMappingExposure = 1.008 + 0.164 * treeDensity(q.s) + 0.261 * R, n.fog.density = 0.00335 + 0.0043 * treeDensity(q.s) + 0.0051 * R, n.fog.color.setRGB(0.531 - 0.41 * R, 0.666 - 0.401 * R, 0.723 - 0.433 * R), h.intensity = c.intensity = y.intensity = 4.34 - 3.634 * R, f.intensity = 0.737 + 0.978 * treeDensity(q.s) - 0.16 * R, c.color.setRGB(1 - 0.593 * R, 0.847 + 0.089 * R, 0.604 + 0.359 * R), h.color.copy(c.color), y.color.copy(c.color), snapShadowCamera(c, r, q.origin.clone().add(makeVec3(0, 0, -1.92)), 34, 17.2 / k), (p++ % 6 === 0 || h.target.position.distanceTo(q.origin) > 39) && (h.shadow.needsUpdate = true, snapShadowCamera(h, r, q.origin.clone().add(makeVec3(0, -5, -16)), 134, 172 / l));
  };
}

export { buildSkyAndLighting };
