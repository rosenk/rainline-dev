import * as THREE from "three";
import { riderModel } from "./assets.js";
import { pedalAngle, FORWARD, FRONT_WHEEL_RADIUS, groundNormal, REAR_WHEEL_RADIUS, solveTwoBoneIK, vec3, UP, gaussian, smoothstep, clamp01, headingAt, eulerQuat, riderPose, RIGHT, lerp } from "./track.js";
import { mergeGroupByMaterial, makeSurfaceGrid, makeFabricMaterial, addMesh, makePrng, addCylinderBetween, addGroup, TAU, makeStandardMaterial, addTube, addBox, addSphere } from "./geometry.js";

function applyMicroGrainShader(n, i = 1, e = 0.11) {
  let t = "patina-" + i + "-" + e;
  return n.customProgramCacheKey = () => t, n.onBeforeCompile = (o) => {
    o.vertexShader = `varying vec3 fixture;
` + o.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 fixture=position;`), o.fragmentShader = `
   varying vec3 fixture;
   vec3 stipple(vec2 co){
      vec3 a=fract(co.xyx*vec3(.11369,.13787,.12828));
      a+=dot(a,a.yzx+19.19);
      return fract((a.xxy+a.yxx)*a.zyx);
   }
   vec4 beads(vec2 st){
      vec2 p=fract(st)-.5;
      vec3 r=stipple(floor(st));
      vec2 centre=(r.xy-.5)*.51;
      vec2 d=(p-centre)*vec2(.94,.84);
      float len=length(d),a=fwidth(len)*.74;
      float sz=.032+.137*r.y*r.y;
      float amp=1.-smoothstep(sz-a-.012,sz+a+.012,len);
      return vec4(amp*d/(sz+.01),amp,amp*step(.91,r.x))*(1.-smoothstep(.415,1.3,length(fwidth(st))));
   }
   ` + o.fragmentShader.replace("#include <normal_fragment_maps>", `
      #include <normal_fragment_maps>
      vec3 part=fixture*${i.toFixed(5)};
      vec2 q=part.zy+vec2(.669,.582)*part.x;
      vec4 wet=beads(q*102.)+beads(q*vec2(163.,235.)+91.)*.63;
      float dust=clamp(wet.w+beads(q*43.).w,.0,1.)*${e.toFixed(4)};
      vec3 nx=normalize(dFdx(vViewPosition)+vec3(.0000001));
      vec3 ny=normalize(dFdy(vViewPosition)+vec3(.0000001));
      vec2 slope=vec2(dot(wet.xy,normalize(dFdx(q)+vec2(.0000001))),dot(wet.xy,normalize(dFdy(q)+vec2(.0000001))));
      normal=normalize(normal+.71*(nx*slope.x+ny*slope.y));
      roughnessFactor=clamp(roughnessFactor-.184*wet.z+.079*dust+.037*cos(109.*q.x-318.*q.y),.098,.829);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.087,.049,.026),dust);
    `);
  }, n;
}
var TYRE_RUBBER_MAT = makeFabricMaterial(1382169, 0.66);
function buildHelmetShell(n) {
  let i = makeStandardMaterial(2694680, 0.419), e = makeStandardMaterial(11362895, 0.524), t = makeStandardMaterial(13351076, 0.398), o = makeStandardMaterial(3678489, 0.683), m = makeStandardMaterial(13011563, 0.56), s = makeStandardMaterial(4337186, 0.301), r = makeStandardMaterial(1380106, 0.143);
  for (let u of [-1, 1]) {
    let a = addGroup(n, u * 0.033, 0.022, -0.0942);
    a.rotation.y = -u * 0.18, addSphere(a, t, 0, 0, 0, 0.0122, 0.00564, 0.0075), addSphere(a, s, -u * 0.00021, 0.00083, -0.00605, 0.0051, 0.0055, 0.00198), addSphere(a, r, -u * 0.0003, 0.00077, -0.00789, 0.00281, 0.00315, 0.0005);
    let c = [], k = [];
    for (let x = 0;x < 13; x++) {
      let j = x / 12, f = (2 * j - 1) * 0.0129, h = Math.sin(j * Math.PI);
      c.push(vec3(f, 0.00405 * h + 0.00049 + u * f * 0.081, -0.00117 - 0.00441 * h)), k.push(vec3(f, -0.00457 * h + u * f * 0.072, -0.00089 - 0.0038 * h));
    }
    addTube(a, m, c.map((x) => x.clone().add(vec3(0, 0.002, 0))), 0.00264), addTube(a, e, k, 0.00139), addTube(a, i, c.map((x) => x.clone().add(vec3(0, -0.00057, -0.00159))), 0.00073);
    let l = [vec3(u * 0.013, 0.0321, -0.103), vec3(u * 0.03, 0.039, -0.102), vec3(u * 0.045, 0.0413, -0.097), vec3(u * 0.053, 0.04, -0.092), vec3(u * 0.059, 0.036, -0.084)];
    addTube(n, o, l, 0.00186, 7);
    for (let x = 0;x < 4; x++)
      addTube(n, o, l.map((j, f) => j.clone().add(vec3(u * 0.0013 * x, 0.0022 * Math.cos(f * 0.93 + x + 1.02), 0.0004))), 0.00049, 4);
    addSphere(n, o, u * 0.0081, -0.0032, -0.1162, 0.0038, 0.00171, 0.0025);
  }
}
function applySkinShader(n) {
  return n.onBeforeCompile = (i) => {
    i.fragmentShader = i.fragmentShader.replace("#include <opaque_fragment>", `
   float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   outgoingLight+=diffuseColor.rgb*vec3(.149,.061,.041)*(.084+edge);
   #include <opaque_fragment>`);
  }, n.customProgramCacheKey = () => "skin-wet", n;
}
function buildWheelAssembly(n, i, e, t, o, m) {
  for (let s of [-1, 1]) {
    let r = new THREE.CatmullRomCurve3([vec3(s * 0.093, -0.025, 0.016), vec3(s * 0.095, -0.044, -0.047), vec3(s * 0.071, -0.065, -0.124), vec3(s * 0.041, -0.068, -0.16), vec3(0, -0.068, -0.17)]), u = (l) => Math.sign(l) * Math.pow(Math.abs(l), 0.61), a = (l, x, j = 0) => {
      let f = r.getPointAt(l), h = r.getTangentAt(l), Z = vec3(-s * h.z, 0, s * h.x).normalize(), y = (0.0123 + 0.0032 * smoothstep(0.58, 0.93, l) + j) * u(Math.cos(x * TAU)), d = (0.0217 + 0.014 * smoothstep(0.47, 0.02, l) + 0.0074 * smoothstep(0.575, 0.93, l) + j) * u(Math.sin(x * TAU));
      return f.addScaledVector(Z, y).addScaledVector(UP, d);
    };
    addMesh(n, makeSurfaceGrid(56, 24, (l, x) => a(l, x)), i), addMesh(n, makeSurfaceGrid(56, 8, ((l, x) => (j, f) => a(j, lerp(l, x, f), 0.0014))(0.603, 0.914)), e);
    let k = (l, x, j, f = 0) => Array.from({ length: 25 }, (h, Z) => a(lerp(l, x, Z / 24), j, f));
    addTube(n, e, k(0.046, 0.999, 0.213, 0.00042), 0.00184), addTube(n, t, k(0.153, 0.639, 0.12, 0.00072), 0.00109), addTube(n, e, k(0.21, 0.62, 0.94, 0.00061), 0.00343), addMesh(n, makeSurfaceGrid(28, 6, (l, x) => a(0.209 + 0.386 * l + 0.012 * x, 1.012 + 0.041 * x, 0.00151)), e);
    for (let l = 0;l < 6; l++) {
      let x = (j, f) => a(0.675 + l * 0.05425 + 0.022 * j + 0.013 * f, 0.93 + 0.162 * f, 0.00147);
      addMesh(n, makeSurfaceGrid(4, 11, x), e), addTube(n, o, [x(0, 0), x(0, 0.5), x(0, 1)], 0.00093, 4);
    }
    for (let [l, x, j] of [[-0.028, -0.045, 0.111], [0.001, -0.017, 0.12]])
      addCylinderBetween(n, e, vec3((j - 0.013) * s, l, x), vec3((j + 0.001) * s, l, x), 0.0086, 0.0086, 21), addCylinderBetween(n, o, vec3((j + 0.001) * s, l, x), vec3((j + 0.002) * s, l, x), 0.0042, 0.0042, 18), addCylinderBetween(n, e, vec3((j + 0.002) * s, l, x), vec3((j + 0.0028) * s, l, x), 0.002, 0.002, 6);
  }
}
function buildBrakeRotor(n, i, e, t) {
  for (let o of [-1, 1]) {
    let m = (s, r, u = 0) => {
      let a = 0.849 + 2.335 * s, c = 0.044 + 0.027 * (r - 0.5) + 0.004 * Math.sin(a * 3) - 0.009 * Math.sin(a * 0.762);
      return vec3((0.122 + u) * o * Math.sin(a), c, -0.012 - (0.149 + u) * Math.cos(a));
    };
    addMesh(n, makeSurfaceGrid(69, 8, (s, r) => m(s, r)), TYRE_RUBBER_MAT);
    for (let s of [0, 1])
      addTube(n, i, Array.from({ length: 25 }, (r, u) => m(u / 24, s)), 0.00195);
    addMesh(n, makeSurfaceGrid(42, 1, (s, r) => m(0.34 + 0.661 * s, 0.6 + 0.067 * r, 0.00082)), t);
    for (let s = 0;s < 4; s++)
      addMesh(n, makeSurfaceGrid(3, 3, (r, u) => m(0.343 + 0.024 * s + 0.015 * r + 0.024 * u, 0.149 + 0.276 * u, 0.0013)), e);
    addBox(n, i, 0.124 * o, 0.035, -0.011, 0.008, 0.034, 0.018, 0.002);
    for (let s of [-0.008, 0.008])
      addBox(n, e, 0.128 * o, 0.035, -0.011 + s, 0.0038, 0.033, 0.0032, 0.0016);
    for (let s of [-0.015, 0.015])
      addBox(n, e, 0.128 * o, 0.035 + s, -0.011, 0.0038, 0.003, 0.016, 0.001);
  }
}
function buildTyreTread(n, i, e, t, o, m) {
  for (let s of [-1, 1]) {
    let r = (u, a, c = 0) => {
      let k = lerp(0.291, 2.658, u), l = 0.008 + (a - 0.5) * (0.057 + 0.087 * smoothstep(0.481, 1, u)) + 0.003 * Math.sin(5 * k), x = c + 0.0035 * Math.cos(31 * u) * Math.sin(2.28 * k) + 0.0015 * Math.sin(a * 13 + u * 2);
      return vec3(s * (0.197 + x) * Math.sin(k), l, -(0.156 + x) * Math.cos(k));
    };
    addMesh(n, makeSurfaceGrid(54, 8, (u, a) => r(u, a)), i);
    for (let u of [0, 1])
      addTube(n, e, Array.from({ length: 25 }, (a, c) => r(c / 24, u, 0.00045)), 0.0034);
    for (let u of [0, 1]) {
      let a = 0.578 + u * 0.083;
      addMesh(n, makeSurfaceGrid(5, 2, (c, k) => r(a + 0.035 * c, k, 0.00548)), o);
      for (let c of [0, 1])
        addTube(n, o, [r(a, c, 0.0046), r(a + 0.063, c, 0.0055), r(a + 0.118, c, 0.0046)], 0.0046);
    }
    for (let u = 0;u < 16; u++) {
      let a = 0.21 + 0.022 * u;
      addTube(n, m, [r(a, 0.806, 0.00088), r(a + 0.006, 0.806, 0.00079), r(a + 0.012, 0.806, 0.00086)], 0.00086, 3);
    }
    addTube(n, i, [r(0.729, 0.249), r(0.647, 0.337, 0.017), r(0.635, 0.414, 0.021), r(0.69, 0.343, 0.017)], 0.00436);
  }
  addBox(n, o, 0, 0.009, -0.157, 0.143, 0.062, 0.025, 0.01), addBox(n, e, 0, 0.009, -0.167, 0.077, 0.046, 0.017, 0.007);
  for (let s = -1;s < 2; s++)
    addBox(n, o, 0.018 * s, 0.009, -0.176, 0.006, 0.031, 0.003);
}
function makeTyreMaterial(n, i, e, t) {
  let o = groundNormal(i.u + i.d, i.x), m = o.clone().applyQuaternion(n.axis.clone().invert());
  e && m.applyAxisAngle(UP, n.steer), m.applyAxisAngle(RIGHT, -i.spin);
  let s = i.p.clone().sub(i.contact).dot(o), r = Math.sqrt(Math.max(0, 1 - m.x * m.x)), u = (t - 0.03) * r + 0.03, a = Math.min(0.0155, Math.max(0, u - s + 0.00185)) * (1 - smoothstep(0.003, 0.051, i.lift)), c = n.t - (e ? 0.477 : 0.596), k = smoothstep(0, 0.122, c) * (1 - smoothstep(0.912, 2.77, c));
  return { road: o, belt: m, support: u, raw: s, squash: a, wet: k };
}
var TYRE_VERT_UNIFORMS = `
 uniform vec3 upAtTyre;
 uniform vec4 contactInfo;
 varying vec3 rimPoint;
 varying float wallRise;
`, TYRE_DEFORM_VERT = `
 float load=contactInfo.x;
 float gap=contactInfo.y;
 float shoulder=contactInfo.z;
 rimPoint=position;
 float approach=-dot(position,upAtTyre);
 float toe=approach-(gap-load);
 float spread=max(0.,toe+.015);
 float lift=.5*(toe+sqrt(toe*toe+.000004));
 lift*=smoothstep(.0,.001,load)*smoothstep(-.019,-.002,toe);
 float contact=smoothstep(gap-.046,gap+.001,approach)*smoothstep(.0001,.004,load);
 wallRise=contact*max(0.,1.-abs(length(position.yz)-shoulder)*31.);
 transformed+=upAtTyre*lift;
 transformed.x+=.0046*wallRise*smoothstep(.011,.026,abs(position.x))*sign(position.x)*clamp(load/.009,0.,1.24);
`, TYRE_TREAD_FRAG = `


 vec2 rimUV=vec2(atan(rimPoint.z,rimPoint.y)*.15915494,length(rimPoint.yz)-contactInfo.z);
 // Smooth the fine mould ribs as they rotate past the lens.
 float phase=rimUV.x*290.+rimUV.y*106.8;
 float w=length(vec2(dFdx(phase),dFdy(phase)));
 float rib=cos(phase*6.283)*(1.-smoothstep(.214,.741,w));
 float seam=1.-smoothstep(.00031,.00077,abs(abs(rimUV.y-.0008)-.00639));
 float shoulder=smoothstep(.0145,.0256,abs(rimPoint.x));
 float rubber=1.-smoothstep(.016,.022,abs(rimUV.y));
 float relief=(.072*rib+.17*seam)*shoulder*rubber;
 float age=sin(rimUV.x*113.097+cos(rimUV.x*43.982))*.051+
           .026*cos(rimUV.x*94.2478+cos(rimUV.y*652.3));
 float crack=fract(rimUV.y*266.+sin(50.2655*rimUV.x));
 float scars=smoothstep(.71,.886,crack)*(.061-.028*age)*(1.-smoothstep(.21,.56,fwidth(crack)));
 float moist=contactInfo.w;
 float dirt=smoothstep(.032,.114,age+.071*sin(62.83*rimUV.x+.742*sin(3.14*rimUV.y*423.))*sin(rimUV.y*541.55)+.014*rimUV.y);
 diffuseColor.rgb*=max(.11,1.+age+relief-.45*wallRise-.198*moist+scars);
 diffuseColor.rgb+=vec3(.034,.017,.007)*dirt*(.81-.493*moist);
 vec2 ink=texture2D(press,vec2(.31-rimUV.x*sign(rimPoint.x),rimUV.y*29.84+.5)).rg;
 ink*=smoothstep(.0305,.033,abs(rimPoint.x))*(1.-smoothstep(.012,.017,abs(rimUV.y)));
 diffuseColor.rgb+=(vec3(.512,.456,.362)*ink.g+vec3(.57,.118,.043)*(ink.r-ink.g))*(1.-dirt*.33);
 roughnessFactor=clamp(roughnessFactor-.113*relief+.093*dirt-.162*moist+.39*age,.203,.886);
`;
function buildHandlebar(n) {
  let i = document.createElement("canvas");
  i.width = 4096, i.height = 64;
  let e = i.getContext("2d");
  e.fillStyle = "#000", e.fillRect(0, 0, 4096, 64);
  let t = (m, s, r, u, a) => {
    e.fillStyle = a, e.font = "italic 900 " + u + "px Arial", e.fillText(m, s, r);
  };
  for (let m = 0;m < 2; m++) {
    let s = m * 2048 + 324;
    t("R I L L", s, 48, 44, "#ebebeb"), t(n ? "29  x  2.45    /    62-622" : "27.5  x  2.50    /    63-584", s + 147, 43, 23, "#929292"), e.fillStyle = "#ff0000";
    for (let r = 0;r < 3; r++) {
      let u = s - 54 + r * 13;
      e.beginPath(), e.moveTo(u, 49), e.lineTo(u + 9, 49), e.lineTo(u + 21, 17), e.lineTo(u + 12, 17), e.closePath(), e.fill();
    }
    t("E N D U R O", s + 932, 44, 31, "#afafaf"), t("W E T   •   3 C", s + 1145, 42, 18, "#8a8a8a");
  }
  let o = new THREE.CanvasTexture(i);
  return o.anisotropy = 6, o.wrapS = THREE.RepeatWrapping, o;
}
function buildStemAndFork(n, i, e) {
  let t = { value: buildHandlebar(i) }, o = { value: vec3(0, 1, 0) }, m = { value: new THREE.Vector4(0, e, e - 0.034, 0) }, s = (Z, y) => (Z.onBeforeCompile = (d) => {
    d.uniforms.press = t, d.uniforms.upAtTyre = o, d.uniforms.contactInfo = m, d.vertexShader = TYRE_VERT_UNIFORMS + d.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
` + TYRE_DEFORM_VERT), d.fragmentShader = `uniform sampler2D press;
` + TYRE_VERT_UNIFORMS + d.fragmentShader.replace("#include <normal_fragment_begin>", TYRE_TREAD_FRAG + `
#include <normal_fragment_begin>`).replace("#include <normal_fragment_maps>", `
          #include <normal_fragment_maps>
          normal=normalize(normal+vec3(.24*relief,.086*age,-.147*relief));
       `);
  }, Z.customProgramCacheKey = () => "tyre" + y, Z), r = s(makeStandardMaterial(3157291, 0.54, 0, { side: THREE.DoubleSide }), 0), u = s(makeStandardMaterial(2433566, 0.553), 1), a = s(makeStandardMaterial(4337443, 0.48), 1), c = (Z) => Math.sign(Z) * Math.pow(Math.abs(Z), 0.78), k = e - 0.034, x = makeSurfaceGrid(42, 160, (Z, y) => {
    let d = Z * TAU, V = y * TAU, M = c(Math.sin(d)), p = c(Math.cos(d)), K = k + 0.0284 * p, q = 0.00046 * Math.cos(17 * d - 0.19) * smoothstep(0.616, 0.896, Math.abs(M));
    return vec3(0.0334 * M + q * M, K * Math.cos(V), K * Math.sin(V));
  }, true), j = x.attributes.normal;
  function f(Z, y) {
    let d = vec3().fromBufferAttribute(j, Z).add(vec3().fromBufferAttribute(j, y)).normalize();
    j.setXYZ(Z, ...d), j.setXYZ(y, ...d);
  }
  for (let Z = 0;Z <= 160; Z++)
    f(Z * 43, Z * 43 + 42);
  for (let Z = 0;Z <= 42; Z++)
    f(Z, Z + 6880);
  return addMesh(n, x, r), { advance: (Z) => {
    let y = i ? Z.front : Z.rear, { belt: d, support: V, squash: M, wet: p } = makeTyreMaterial(Z, y, i, e);
    o.value.copy(d), m.value.set(M, V, k, p);
  }, tread: u, clay: a };
}
var CARBON_DARK_MAT = makeStandardMaterial(1514270, 0.353, 0.236), ALLOY_DARK_MAT = makeStandardMaterial(2698289, 0.328, 0.553), SILVER_METAL_MAT = makeStandardMaterial(10132890, 0.31, 0.781), CHROME_METAL_MAT = makeStandardMaterial(14061882, 0.297, 0.515), ANODIZED_BLACK_MAT = makeStandardMaterial(2184053, 0.249, 0.738), MAIN_PIVOT_OFFSET = vec3(0, 0.111, 0.057), ROCKER_PIVOT_OFFSET = vec3(0, 0.354, -0.246), LINK_ARM_VECTOR = vec3(0, 0.146, 0.012), LOWER_LINK_OFFSET = vec3(0, 0.095, -0.011), LINK_ARM_LENGTH = LINK_ARM_VECTOR.length(), LINK_ARM_BASE_ANGLE = Math.atan2(LINK_ARM_VECTOR.z, LINK_ARM_VECTOR.y), CHAINSTAY_LENGTH = Math.hypot(0.257 - 0.053, 0.069 - 0.435), SEATSTAY_LENGTH = ROCKER_PIVOT_OFFSET.distanceTo(LOWER_LINK_OFFSET.clone().add(MAIN_PIVOT_OFFSET)), cachedFramePivot = null, cachedRearAxle = null;
function solveRearLinkage(n) {
  if (cachedFramePivot === n)
    return cachedRearAxle;
  let i = n.rear.local.clone().add(vec3(0, 0.018, -0.012)), e = i.clone().sub(MAIN_PIVOT_OFFSET), t = Math.hypot(e.y, e.z), o = (LINK_ARM_LENGTH * LINK_ARM_LENGTH + t * t - CHAINSTAY_LENGTH * CHAINSTAY_LENGTH) / (2 * LINK_ARM_LENGTH * t), m = Math.atan2(e.z, e.y) - Math.acos(Math.max(-1, Math.min(1, o))) - LINK_ARM_BASE_ANGLE, s = LINK_ARM_VECTOR.clone().applyAxisAngle(RIGHT, m).add(MAIN_PIVOT_OFFSET), r = LOWER_LINK_OFFSET.clone().applyAxisAngle(RIGHT, m).add(MAIN_PIVOT_OFFSET), u = r.distanceTo(ROCKER_PIVOT_OFFSET);
  return cachedFramePivot = n, cachedRearAxle = { end: i, rot: m, upper: s, eye: r, length: u, nominal: SEATSTAY_LENGTH, rod: CHAINSTAY_LENGTH, reach: o };
}
function buildRearTriangle(n) {
  let i = addGroup(n, ...MAIN_PIVOT_OFFSET), e = addGroup(n, ...ROCKER_PIVOT_OFFSET), t = addGroup(e), o = addGroup(e), m = addGroup(e), s = (x, j, f, h, Z, y, d = 24) => addCylinderBetween(x, y, vec3(j - h * 0.5, f.y, f.z), vec3(j + h * 0.5, f.y, f.z), Z, Z, d);
  for (let x of [-1, 1]) {
    let j = vec3(0.038 * x, 0, 0), f = LINK_ARM_VECTOR.clone().add(vec3(0.043 * x, 0, 0)), h = LOWER_LINK_OFFSET.clone().add(vec3(0.039 * x, 0, 0)), Z = vec3(0.04 * x, 0.071, 0.023);
    addCylinderBetween(i, CARBON_DARK_MAT, j, Z, 0.0161, 0.0116, 8), addCylinderBetween(i, CARBON_DARK_MAT, j, h, 0.0172, 0.0131, 8), addCylinderBetween(i, CARBON_DARK_MAT, Z, f, 0.0118, 0.014, 8), addCylinderBetween(i, CARBON_DARK_MAT, h, f, 0.0141, 0.0142, 8);
    for (let [y, d] of [[f, 0.0171], [h, 0.0161]])
      s(i, 0.041 * x, y, 0.016, d, ALLOY_DARK_MAT), s(i, 0.049 * x, y, 0.004, d * 0.724, SILVER_METAL_MAT), s(i, 0.051 * x, y, 0.005, d * 0.543, CARBON_DARK_MAT, 6), s(i, 0.053 * x, y, 0.003, d * 0.237, ALLOY_DARK_MAT, 6);
  }
  s(i, 0, LOWER_LINK_OFFSET, 0.072, 0.0105, SILVER_METAL_MAT), s(i, 0, LINK_ARM_VECTOR, 0.079, 0.0098, SILVER_METAL_MAT), s(t, 0, vec3(), 0.078, 0.021, ALLOY_DARK_MAT);
  for (let x of [-1, 1])
    s(t, 0.04 * x, vec3(), 0.0051, 0.0131, SILVER_METAL_MAT), s(t, 0.043 * x, vec3(), 0.0031, 0.0069, CARBON_DARK_MAT, 6);
  let r = (x, j, f, h, Z, y = Z, d = 34) => addCylinderBetween(x, j, vec3(0, f, 0), vec3(0, h, 0), Z, y, d);
  r(t, CARBON_DARK_MAT, 0.006, 0.043, 0.018, 0.028), r(t, ALLOY_DARK_MAT, 0.033, 0.153, 0.026), r(t, ALLOY_DARK_MAT, 0.15, 0.166, 0.027, 0.022), r(t, SILVER_METAL_MAT, 0.161, 0.165, 0.025), r(t, CARBON_DARK_MAT, 0.165, 0.179, 0.021, 0.017), r(t, ANODIZED_BLACK_MAT, 0.032, 0.041, 0.0286);
  for (let x = 0;x < 8; x++)
    r(t, CARBON_DARK_MAT, 0.042 + x * 0.00229, 0.0434 + x * 0.00229, 0.02785);
  r(t, ALLOY_DARK_MAT, 0.059, 0.069, 0.038), r(t, CHROME_METAL_MAT, 0.059, 0.062, 0.039), r(t, CARBON_DARK_MAT, 0.067, 0.071, 0.041);
  for (let x = 0;x < 18; x++) {
    let j = TAU * x / 18;
    addBox(t, CARBON_DARK_MAT, 0.0377 * Math.cos(j), 0.063, 0.0377 * Math.sin(j), 0.0035, 0.0078, 0.005).rotation.y = -j;
  }
  let u = 8.5, a = 0.075, c = 0.055, k = SEATSTAY_LENGTH - a - c, l = Array.from({ length: 205 }, (x, j) => {
    let f = j / 204, h = u * TAU * f, Z = f - 0.0319 * Math.sin(TAU * f);
    return vec3(0.0352 * Math.cos(h), k * Z, 0.0352 * Math.sin(h));
  });
  return addTube(o, CHROME_METAL_MAT, l, 0.00489, 9), o.position.y = a, r(m, SILVER_METAL_MAT, -0.183, -0.029, 0.0122), r(m, CARBON_DARK_MAT, -0.089, -0.053, 0.0192, 0.025), r(m, ALLOY_DARK_MAT, -0.052, -0.044, 0.041), r(m, CHROME_METAL_MAT, -0.045, -0.042, 0.039), r(m, CARBON_DARK_MAT, -0.042, -0.026, 0.03, 0.021), r(m, CARBON_DARK_MAT, -0.029, -0.006, 0.0192), s(m, 0, vec3(), 0.052, 0.0203, ALLOY_DARK_MAT), mergeGroupByMaterial(i), mergeGroupByMaterial(t), mergeGroupByMaterial(o), mergeGroupByMaterial(m), (x) => {
    let j = solveRearLinkage(x);
    i.rotation.x = j.rot, e.rotation.x = Math.atan2(j.eye.z - ROCKER_PIVOT_OFFSET.z, j.eye.y - ROCKER_PIVOT_OFFSET.y), m.position.y = j.length, o.scale.y = (j.length - c - a) / k;
  };
}
var CHAIN_PITCH = 0.0127, sprocketRadius = (n) => CHAIN_PITCH * n / TAU, CHAINRING_RADIUS = sprocketRadius(34), CASSETTE_RADIUS = sprocketRadius(14), UPPER_PULLEY_RADIUS = -sprocketRadius(12), LOWER_PULLEY_RADIUS = sprocketRadius(13), PULLEY_CAGE_PIVOT = [-0.069, -0.021], PULLEY_CAGE_LENGTH = 0.104;
function buildCassetteSprocket(n, i, e) {
  let t = [[0, 0, CHAINRING_RADIUS], [n, i, CASSETTE_RADIUS], [n + PULLEY_CAGE_PIVOT[0], i + PULLEY_CAGE_PIVOT[1], UPPER_PULLEY_RADIUS], [n + PULLEY_CAGE_PIVOT[0] - PULLEY_CAGE_LENGTH * Math.cos(e), i + PULLEY_CAGE_PIVOT[1] - PULLEY_CAGE_LENGTH * Math.sin(e), LOWER_PULLEY_RADIUS]], o = [];
  for (let r = 0;r < 4; r++) {
    let [u, a, c] = t[r], [k, l, x] = t[(r + 1) % 4], j = k - u, f = l - a, Z = Math.atan2(f, j) - Math.asin((x - c) / Math.hypot(j, f)) - Math.PI * 0.5, y = Math.sqrt(j * j + f * f - (x - c) * (x - c));
    o.push({ a: Z, py: u + c * Math.cos(Z), pz: a + c * Math.sin(Z), ny: -Math.sin(Z), nz: Math.cos(Z), len: y });
  }
  let m = 0;
  for (let r = 0;r < 4; r++) {
    let u = o[r], a = o[(r + 1) % 4], c = t[(r + 1) % 4][2], k = ((a.a - u.a) * Math.sign(c) + TAU * 3) % TAU;
    u.start = m, u.curl = k, u.span = k * Math.abs(c), m += u.len + u.span;
  }
  return { along: (r) => {
    let u = (r % m + m) % m, a = 0;
    for (;a < 3 && u >= o[a + 1].start; )
      a++;
    let c = o[a];
    if (u -= c.start, u <= c.len)
      return vec3(0.06, c.py + c.ny * u, c.pz + c.nz * u);
    let [k, l, x] = t[(a + 1) % 4], j = c.a + (u - c.len) / x;
    return vec3(0.06, k + x * Math.cos(j), l + x * Math.sin(j));
  }, length: m, legs: t, edge: o, angle: e };
}
function buildChainLoop(n, i = 104, e = 0.01, t = 1.05) {
  let o = n.rear.local.y, m = n.rear.local.z, s = e, r = t;
  for (let a = 0;a < 20; a++) {
    let c = (s + r) * 0.5;
    buildCassetteSprocket(o, m, c).length > i * CHAIN_PITCH ? s = c : r = c;
  }
  let u = buildCassetteSprocket(o, m, (s + r) * 0.5);
  return u.start = -CHAINRING_RADIUS * (n.mode.angle + u.edge[0].a), u;
}
var ROTOR_STEEL_MAT = makeStandardMaterial(9998983, 0.289, 0.799), SPOKE_STEEL_MAT = makeStandardMaterial(3156778, 0.411, 0.633), GRIP_RUBBER_MAT = makeStandardMaterial(1381914, 0.513, 0.213), HUB_ALLOY_MAT = makeStandardMaterial(5724507, 0.394, 0.791);
function addDisc(n, i, e, t, o, m = 0, s = 0, r = 16) {
  return addCylinderBetween(o, t, vec3(n - i * 0.5, m, s), vec3(n + i * 0.5, m, s), e, e, r);
}
function buildDerailleur(n, i, e) {
  let t = addGroup(n), o = TAU / i;
  addDisc(0.06, 0.0031, e - 0.00369, GRIP_RUBBER_MAT, t);
  for (let m = 0;m < i; m++) {
    let s = m * o;
    addBox(t, SPOKE_STEEL_MAT, 0.06, e * Math.cos(s), e * Math.sin(s), 0.0032, 0.0087, 0.0049).rotation.x = s, m % 2 === 0 && addCylinderBetween(t, HUB_ALLOY_MAT, vec3(0.063, 0, 0), vec3(0.063, 0.8 * e * Math.cos(s), 0.8 * e * Math.sin(s)), 0.0016, 0.0014, 6);
  }
  return addDisc(0.061, 0.007, 0.0086, HUB_ALLOY_MAT, t), mergeGroupByMaterial(t);
}
function buildDrivetrain(n) {
  let i = [];
  function e(l) {
    let x = addGroup(n), j = l ? 0.00312 : 0.00217;
    addDisc(0, 0.0044, 0.00362, SPOKE_STEEL_MAT, x, 0, -0.5 * CHAIN_PITCH, 10);
    for (let f of [1, -1]) {
      let h = l ? ROTOR_STEEL_MAT : HUB_ALLOY_MAT;
      addBox(x, h, j * f, 0, 0, 0.00081, 0.00554, CHAIN_PITCH);
      for (let Z of [-0.5, 0.5])
        addDisc(j * f, 0.00089, 0.00403, h, x, 0, Z * CHAIN_PITCH, 10);
    }
    addDisc(0, 0.0073, 0.00181, HUB_ALLOY_MAT, x, 0, -CHAIN_PITCH * 0.5, 9), mergeGroupByMaterial(x);
    for (let f of x.children) {
      let h = new THREE.InstancedMesh(f.geometry, f.material, 52);
      h.frustumCulled = false, h.receiveShadow = true, h.castShadow = false, h.instanceMatrix.setUsage(THREE.DynamicDrawUsage), i.push([h, l ? 1 : 0]), n.add(h);
    }
    n.remove(x);
  }
  e(false), e(true);
  let t = addGroup(n), o = addGroup(n);
  addCylinderBetween(t, SPOKE_STEEL_MAT, vec3(0.081, 0, 0), vec3(0.077, -0.037, 0.001), 0.016, 0.015, 8), addCylinderBetween(t, GRIP_RUBBER_MAT, vec3(0.077, -0.037, 0.001), vec3(0.074, ...PULLEY_CAGE_PIVOT), 0.019, 0.014, 7), addDisc(0.074, 0.018, 0.0183, GRIP_RUBBER_MAT, t, ...PULLEY_CAGE_PIVOT), addDisc(0.087, 0.007, 0.0122, SPOKE_STEEL_MAT, t, ...PULLEY_CAGE_PIVOT), addDisc(0.092, 0.005, 0.0064, ROTOR_STEEL_MAT, t, ...PULLEY_CAGE_PIVOT, 6), addDisc(0.095, 0.003, 0.003, SPOKE_STEEL_MAT, t, ...PULLEY_CAGE_PIVOT, 6);
  for (let l of [-1, 1]) {
    let x = 0.06 + l * 0.007;
    addCylinderBetween(o, SPOKE_STEEL_MAT, vec3(x, 0, 0), vec3(x, -PULLEY_CAGE_LENGTH, 0), 0.0078, 0.0068, 6), addDisc(x, 0.004, 0.012, SPOKE_STEEL_MAT, o, -PULLEY_CAGE_LENGTH, 0), addDisc(x + l * 0.0024, 0.0031, 0.005, ROTOR_STEEL_MAT, o, -PULLEY_CAGE_LENGTH, 0, 6), addDisc(x + l * 0.0039, 0.002, 0.0031, SPOKE_STEEL_MAT, o, -PULLEY_CAGE_LENGTH, 0, 6);
  }
  mergeGroupByMaterial(t), mergeGroupByMaterial(o);
  let m = buildDerailleur(n, 12, -UPPER_PULLEY_RADIUS), s = buildDerailleur(n, 13, LOWER_PULLEY_RADIUS), r = new THREE.Matrix4, u = vec3(1, 1, 1), a = vec3(), c = eulerQuat(), k = vec3();
  return (l) => {
    let x = buildChainLoop(l), { edge: j, legs: f, start: h, angle: Z } = x, y = x.along(h);
    for (let d = 0;d < 104; d++) {
      let V = x.along(h + (d + 1) * CHAIN_PITCH);
      a.copy(y).lerp(V, 0.5), k.copy(V).sub(y), c.setFromAxisAngle(RIGHT, Math.atan2(-k.y, k.z)), u.z = k.length() / CHAIN_PITCH, r.compose(a, c, u);
      for (let [M, p] of i)
        d % 2 === p && M.setMatrixAt(d >> 1, r);
      y = V;
    }
    for (let [d] of i)
      d.instanceMatrix.needsUpdate = true;
    t.position.copy(l.rear.local), o.position.set(0, f[2][0], f[2][1]), o.rotation.x = Z, m.position.copy(o.position), s.position.set(0, f[3][0], f[3][1]), m.rotation.x = j[1].a + (h - j[1].start - j[1].len) / UPPER_PULLEY_RADIUS + Math.PI, s.rotation.x = j[2].a + (h - j[2].start - j[2].len) / LOWER_PULLEY_RADIUS;
  };
}
var FRAME_PAINT_MAT = makeStandardMaterial(1448735, 0.383, 0.18), SADDLE_COVER_MAT = makeFabricMaterial(2106923, 0.374, 0.47, 0.47), SADDLE_TRIM_MAT = makeFabricMaterial(2368290, 0.577, 0.674, 0.538), SEATPOST_MAT = makeStandardMaterial(1907480, 0.529), STANCHION_SILVER_MAT = makeStandardMaterial(11249825, 0.283, 0.736), BRAKE_CALIPER_MAT = makeStandardMaterial(5788498, 0.386, 0.817), KASHIMA_GOLD_MAT = makeStandardMaterial(15045944, 0.226, 0.668), FRAME_DECALS_MAT = applyMicroGrainShader(makeStandardMaterial(13189919, 0.304, 0.287), 0.81, 0.954), ACCENT_CORAL_MAT = makeStandardMaterial(16609059, 0.329, 0.174), ACCENT_ORANGE_MAT = makeStandardMaterial(14931631, 0.481, 0.27), CABLE_HOUSING_MAT = makeStandardMaterial(4797227, 0.447), PEDAL_BODY_MAT = makeStandardMaterial(3355443, 0.522, 0.34), polarPoint = (n, i, e = 0) => vec3(e, i * Math.cos(n), i * Math.sin(n)), addStrut = (n, i, e, t, o, m, s, r = 28) => addCylinderBetween(n, i, vec3(e - m * 0.5, t, o), vec3(e + m * 0.5, t, o), s, s, r);
function addPipe(n, i, e, t, o, m = 0) {
  let s = makeSurfaceGrid(12, 128, (r, u) => polarPoint(u * TAU, e + t * Math.cos(r * TAU), m + o * Math.sin(r * TAU)), true);
  addMesh(n, s, i);
}
function addTaperedTube(n, i, e, t, o, m, s, r, u = 6) {
  let a = (c, k) => polarPoint(lerp(o, m, k), lerp(e, t, c), s);
  addMesh(n, makeSurfaceGrid(1, u, a), i), addMesh(n, makeSurfaceGrid(1, u, (c, k) => a(c, k).addScaledVector(RIGHT, -r), true), i);
  for (let c of [0, 1])
    addMesh(n, makeSurfaceGrid(1, u, (k, l) => a(c, l).addScaledVector(RIGHT, -r * k), c === 0), i);
}
function buildFrameTubes(n, i) {
  let e = addGroup(n), t = addGroup(e), o = i ? FRONT_WHEEL_RADIUS : REAR_WHEEL_RADIUS, m = makePrng(i ? 5743 : 773), s = o - 0.034, { advance: r, tread: u, clay: a } = buildStemAndFork(t, i, o);
  addPipe(t, SADDLE_COVER_MAT, o - 0.068, 0.016, 0.0187);
  for (let x of [-1, 1]) {
    addPipe(t, FRAME_PAINT_MAT, o - 0.056, 0.005, 0.004, x * 0.018), addPipe(t, BRAKE_CALIPER_MAT, o - 0.072, 0.003, 0.0011, x * 0.0181), addPipe(t, FRAME_PAINT_MAT, s - 0.008, 0.00085, 0.00094, x * 0.033);
    for (let j = 0;j < 2; j++) {
      let f = j * Math.PI - 0.731;
      for (let h = 0;h < 3; h++) {
        let Z = f + 0.781 + h * 0.043;
        addBox(t, h === 0 ? FRAME_DECALS_MAT : BRAKE_CALIPER_MAT, ...polarPoint(Z, o - 0.071, 0.0188 * x), 0.001, 0.013, 0.008).rotation.x = Z - 0.46;
      }
    }
  }
  for (let x = 0;x < 64; x++) {
    let j = TAU * x / 64;
    for (let f of [-1, 1]) {
      let h = x % 2, Z = j + 0.013 * f * h;
      addBox(t, m() < 0.136 ? a : u, ...polarPoint(Z, o - 0.0055, f * (h ? 0.013 : 0.007)), 0.014, 0.011, 0.016).quaternion.copy(eulerQuat(Z, f * (h ? 0.18 : -0.26), -0.24 * f));
      let y = j + 0.049;
      addBox(t, m() < 0.199 ? a : u, ...polarPoint(y, s + 0.018, f * 0.026), 0.012, 0.013, h ? 0.021 : 0.017).quaternion.setFromAxisAngle(RIGHT, y).multiply(eulerQuat(0, 0.15 * f, -0.885 * f));
    }
    if (x % 2 === 0) {
      let f = x % 4 ? -1 : 1, h = polarPoint(j + (x % 8 >= 4 ? 1 : -1) * 0.349, 0.024, (i ? 0.036 : f > 0 ? 0.021 : 0.041) * f), Z = polarPoint(j, o - 0.08, f * 0.0017);
      addCylinderBetween(t, PEDAL_BODY_MAT, h, Z, 0.00121, 0.000943, 5), addCylinderBetween(t, BRAKE_CALIPER_MAT, Z, Z.clone().lerp(h, 0.041), 0.00253, 0.00209, 6);
    }
  }
  addStrut(t, BRAKE_CALIPER_MAT, 0, 0, 0, 0.108, 0.0199);
  for (let x of [-1, 1])
    addStrut(t, FRAME_PAINT_MAT, (i ? 0.035 : x > 0 ? 0.022 : 0.041) * x, 0, 0, 0.006, 0.0283);
  let c = i ? 0.102 : 0.091, k = i ? -0.046 : -0.052;
  for (let x = 0;x < 6; x++) {
    let j = TAU * x / 6;
    addStrut(t, STANCHION_SILVER_MAT, ...polarPoint(j, 0.021, k - 0.002), 0.009, 0.004, 6), addCylinderBetween(t, BRAKE_CALIPER_MAT, polarPoint(j, 0.022, k), polarPoint(j + 0.32, c - 0.011, k), 0.006, 0.0044, 6);
    for (let f = 0;f < 6; f++) {
      let h = j + f * TAU / 36;
      addTaperedTube(t, STANCHION_SILVER_MAT, c - 0.015, c, h, h + 0.08, k, 0.002, 2), addTaperedTube(t, STANCHION_SILVER_MAT, c - 0.004, c, h + 0.08, h + TAU / 36, k, 0.002, 2), addTaperedTube(t, STANCHION_SILVER_MAT, c - 0.015, c - 0.011, h + 0.08, h + TAU / 36, k, 0.002, 2);
    }
  }
  addCylinderBetween(t, BRAKE_CALIPER_MAT, polarPoint(0.09, o - 0.081), polarPoint(0.09, o - 0.112), 0.0034), addStrut(t, KASHIMA_GOLD_MAT, 0, o - 0.119, 0.019, 0.008, 0.0038), mergeGroupByMaterial(t);
  let l = addGroup(e);
  addBox(l, FRAME_PAINT_MAT, ...polarPoint(i ? 0.753 : -0.707, c - 0.009, k), 0.036, 0.037, 0.065, 0.009).rotation.x = i ? 0.753 : -0.707, addStrut(l, STANCHION_SILVER_MAT, k - 0.018, c * 0.671, c * (i ? 0.548 : -0.548), 0.01, 0.006), addStrut(l, FRAME_PAINT_MAT, 0, 0, 0, i ? 0.167 : 0.176, 0.012);
  for (let x of [-1, 1])
    addStrut(l, STANCHION_SILVER_MAT, x * (i ? 0.084 : 0.09), 0, 0, 0.008, 0.007, 6);
  return mergeGroupByMaterial(l), (x) => {
    let j = i ? x.front : x.rear;
    e.position.copy(j.local), e.rotation.y = i ? -x.steer : 0, t.rotation.x = j.spin, r(x);
  };
}
function buildSaddleAndPost(n) {
  let i = addGroup(n), e = vec3(), t = vec3(0, 0.419, 0.103), o = vec3(0, 0.552, -0.523), m = vec3(0, 0.451, -0.576);
  function s(r, u) {
    let a = new THREE.CatmullRomCurve3(u.map(([x, j]) => vec3(0, x, j))), c = new THREE.CatmullRomCurve3(u.map(([x, j, f, h], Z) => vec3(f, h, 0.2 * Z))), k = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.727), l = makeSurfaceGrid(20, u.length * 4, (x, j) => {
      let f = a.getPoint(j), h = a.getTangent(j), Z = c.getPoint(j);
      return f.addScaledVector(RIGHT, k(Math.cos(x * TAU)) * Z.x).addScaledVector(vec3(0, -h.z, h.y), k(Math.sin(x * TAU)) * Z.y);
    }, true);
    addMesh(i, l, r);
  }
  s(FRAME_DECALS_MAT, [[0.005, 0.046, 0.039, 0.037], [0.012, -0.052, 0.041, 0.045], [0.051, -0.144, 0.035, 0.038], [0.337, -0.515, 0.037, 0.034], [0.438, -0.565, 0.045, 0.047], [0.479, -0.555, 0.034, 0.026]]), s(FRAME_DECALS_MAT, [[0.369, 0.098, 0.023, 0.023], [0.385, -0.019, 0.024, 0.021], [0.484, -0.373, 0.028, 0.022], [0.525, -0.517, 0.032, 0.031], [0.487, -0.566, 0.026, 0.004]]), addCylinderBetween(i, FRAME_DECALS_MAT, e, t, 0.033, 0.026, 26), addCylinderBetween(i, FRAME_DECALS_MAT, m, o, 0.039, 0.033, 26);
  for (let r of [0.04, 0.9])
    addCylinderBetween(i, FRAME_PAINT_MAT, m.clone().lerp(o, r - 0.073), m.clone().lerp(o, r + 0.144), 0.035, 0.035, 28);
  for (let r = 0;r < 5; r++)
    for (let u of [-1, 1]) {
      let a = r * 0.022;
      addBox(i, r === 0 ? ACCENT_ORANGE_MAT : r === 1 ? ACCENT_CORAL_MAT : FRAME_PAINT_MAT, 0.0367 * u, 0.139 + a, -0.263 - a * 1.28, 0.0018, 0.047, 0.012).rotation.x = -0.428;
    }
  addTube(i, FRAME_PAINT_MAT, [vec3(0, 0.008, 0.053), vec3(0, -0.038, -0.049), vec3(0, 0.005, -0.142), vec3(0, 0.079, -0.237)], 0.021), addStrut(i, FRAME_PAINT_MAT, 0, 0, 0, 0.103, 0.043), addStrut(i, BRAKE_CALIPER_MAT, 0, 0.111, 0.057, 0.118, 0.023);
  for (let r of [-1, 1])
    addStrut(i, STANCHION_SILVER_MAT, r * 0.059, 0.111, 0.057, 0.005, 0.013, 6);
  addCylinderBetween(i, BRAKE_CALIPER_MAT, t, vec3(0, 0.564, 0.138), 0.019, 0.016, 24), addCylinderBetween(i, FRAME_PAINT_MAT, vec3(0, 0.406, 0.099), vec3(0, 0.442, 0.109), 0.031), addStrut(i, STANCHION_SILVER_MAT, 0, 0.552, 0.136, 0.063, 0.012);
  for (let r of [-1, 1])
    addTube(i, BRAKE_CALIPER_MAT, [vec3(0.031 * r, 0.581, 0.231), vec3(0.019 * r, 0.552, 0.175), vec3(0.018 * r, 0.556, 0.08), vec3(0.01 * r, 0.581, 0.036)], 0.0046);
  addSphere(i, FRAME_PAINT_MAT, 0, 0.585, 0.191, 0.071, 0.023, 0.088), addSphere(i, SADDLE_COVER_MAT, 0, 0.585, 0.094, 0.038, 0.019, 0.095);
  for (let r of [-1, 1])
    addTube(i, FRAME_PAINT_MAT, [vec3(0.039 * r, 0.415, -0.534), vec3(0.037 * r, 0.31, -0.476), vec3(0.036 * r, 0.134, -0.242), vec3(0.035 * r, 0.051, -0.122), vec3(0.046 * r, 0.077, 0.022)], 0.00362);
  mergeGroupByMaterial(i);
}
function buildControlsAndCables(n) {
  let i = [];
  function e(u, a, c, k = a, l = 13) {
    let x = addCylinderBetween(n, u, vec3(), UP, a, k, l);
    i.push((j) => {
      let [f, h] = c(j), Z = h.clone().sub(f);
      x.position.copy(f).lerp(h, 0.5), x.scale.y = Z.length(), x.quaternion.setFromUnitVectors(UP, Z.normalize());
    });
  }
  let t = addGroup(n), o = addGroup(n), m = addGroup(n), s = [], r = (u, a, c, k) => vec3(u * a, c, k);
  for (let u of [-1, 1]) {
    let a = r(u, 0.039, 0.111, 0.057);
    e(FRAME_PAINT_MAT, 0.021, (d) => [a, d.rear.local.clone().add(r(u, 0.083, 0, -0.013))], 0.012), e(FRAME_DECALS_MAT, 0.014, (d) => [solveRearLinkage(d).upper.clone().add(r(u, 0.042, 0, 0)), d.rear.local.clone().add(r(u, 0.078, 0.018, -0.012))], 0.011, 23), addStrut(t, FRAME_PAINT_MAT, u * 0.079, 0, 0, 0.022, 0.023), addStrut(t, BRAKE_CALIPER_MAT, u * 0.09, 0, 0, 0.0073, 0.015), addStrut(t, STANCHION_SILVER_MAT, u * 0.094, 0, 0, 0.0036, 0.0098, 6), addStrut(t, FRAME_PAINT_MAT, u * 0.096, 0, 0, 0.0028, 0.0066, 6), u === 1 && e(PEDAL_BODY_MAT, 0.018, (d) => [vec3(0.057, 0.092, 0.134), d.rear.local.clone().add(vec3(0.078, 0.002, -0.046))], 0.015);
    let c = (d, V, M) => {
      let p = d.front.local.clone().add(vec3(0.071 * u, 0.003, 0.022).applyAxisAngle(UP, -d.steer)), K = vec3(0.071 * u, -0.15, -0.074).applyQuaternion(d.bar).add(d.crown), q = K.clone().sub(p).normalize();
      return [p.clone().addScaledVector(q, V), M === 0 ? K : p.clone().addScaledVector(q, M)];
    }, k = addGroup(n), l = addGroup(n), x = (d, V, M, p = 0.031, K = p, q = 40) => addCylinderBetween(k, d, vec3(0, V, 0), vec3(0, M, 0), p, K, q);
    x(FRAME_PAINT_MAT, -0.023, -0.018, 0.021, 0.027), x(FRAME_PAINT_MAT, -0.018, 0.025, 0.027, 0.0306), x(FRAME_PAINT_MAT, 0.025, 0.083, 0.0306, 0.0302), x(FRAME_DECALS_MAT, 0.082, 0.094, 0.03036, 0.0303);
    let j = 0.094;
    for (let d = 0;d < 3; d++) {
      let V = d === 0 ? 0.0032 : d === 1 ? 0.0069 : 0.0024;
      x(d === 1 ? ACCENT_ORANGE_MAT : ACCENT_CORAL_MAT, j, j + V, 0.03048), j += V, x(FRAME_PAINT_MAT, j, j + 0.003, 0.03035), j += 0.003;
    }
    x(FRAME_DECALS_MAT, j, 0.169, 0.03034, 0.02932), x(FRAME_PAINT_MAT, 0.169, 0.225, 0.02935, 0.0282), x(BRAKE_CALIPER_MAT, 0.221, 0.24, 0.031, 0.031), x(STANCHION_SILVER_MAT, 0.238, 0.2431, 0.0301), x(FRAME_PAINT_MAT, 0.242, 0.249, 0.0305, 0.0249), x(SADDLE_COVER_MAT, 0.247, 0.251, 0.0236, 0.0212), addCylinderBetween(l, KASHIMA_GOLD_MAT, vec3(0, 0.191, 0), vec3(), 0.019, 0.019, 42), addCylinderBetween(l, BRAKE_CALIPER_MAT, vec3(0, 0.002, 0), vec3(0, 0.023, 0), 0.021, 0.0201, 40);
    for (let d = 0;d < 3; d++) {
      let V = 0.027 + d * 0.0072;
      addCylinderBetween(l, BRAKE_CALIPER_MAT, vec3(0, V, 0), vec3(0, V + 0.00104, 0), 0.01912, 0.01912, 40);
    }
    let f = addCylinderBetween(n, ACCENT_CORAL_MAT, vec3(0, -0.002, 0), vec3(0, 0.002, 0), 0.0209, 0.0209, 38), h = u > 0 ? BRAKE_CALIPER_MAT : ACCENT_CORAL_MAT;
    x(h, -0.027, -0.022, 0.015), x(FRAME_PAINT_MAT, -0.03, -0.026, 0.0104, 0.0104, 6), addCylinderBetween(k, FRAME_PAINT_MAT, vec3(0, 0.214, 0.019), vec3(0, 0.23, 0.033), 0.0092, 0.0079, 16), addCylinderBetween(k, STANCHION_SILVER_MAT, vec3(0, 0.226, 0.03), vec3(0, 0.23, 0.036), 0.0054, 0.0054, 6), mergeGroupByMaterial(k), mergeGroupByMaterial(l), i.push((d) => {
      let [V, M] = c(d, 0, 0), p = M.clone().sub(V), K = p.length();
      p.normalize(), k.position.copy(V), k.quaternion.setFromUnitVectors(UP, p), l.position.copy(M), l.quaternion.setFromUnitVectors(UP, p.clone().negate()), l.scale.y = (K - 0.218) / 0.191, f.position.copy(V).addScaledVector(p, Math.max(0.258, K - 0.118)), f.quaternion.copy(k.quaternion);
    }), addStrut(m, FRAME_PAINT_MAT, 0.072 * u, 0.003, 0.008, 0.031, 0.0238), addStrut(m, STANCHION_SILVER_MAT, 0.087 * u, 0.002, 0.001, 0.005, 0.0146), addStrut(m, BRAKE_CALIPER_MAT, 0.091 * u, 0.002, 0.001, 0.004, 0.009, 6), addStrut(m, FRAME_PAINT_MAT, 0.093 * u, 0.002, 0.001, 0.003, 0.0047, 6);
    let Z = vec3(0.071 * u, -0.15, -0.074);
    addCylinderBetween(o, FRAME_PAINT_MAT, Z, vec3(0, -0.134, -0.067), 0.03, 0.026, 32);
    let y = Z.clone().add(vec3(0, 0.03, 0.013));
    addCylinderBetween(o, SADDLE_COVER_MAT, Z, y, 0.0308, 0.023, 36), addCylinderBetween(o, STANCHION_SILVER_MAT, y, y.clone().add(vec3(0, 0.005, 0.002)), 0.0202, 0.0202, 28), addCylinderBetween(o, h, y.clone().add(vec3(0, 0.005, 0.002)), y.clone().add(vec3(0, 0.01, 0.004)), 0.013, 0.013, 12), addStrut(o, BRAKE_CALIPER_MAT, 0.014 * u, 0.065, -0.032, 0.016, 0.009, 6), addTube(o, FRAME_PAINT_MAT, [vec3(0, 0.09, -0.039), vec3(u * 0.079, 0.093, -0.035), vec3(u * 0.143, 0.106, -0.012), vec3(u * 0.27, 0.109, 0.032), vec3(u * 0.392, 0.107, 0.035)], 0.014, 15), addCylinderBetween(o, PEDAL_BODY_MAT, vec3(u * 0.263, 0.108, 0.032), vec3(u * 0.398, 0.107, 0.035), 0.0189, 0.0189);
    for (let d = 0;d < 12; d++)
      addStrut(o, FRAME_PAINT_MAT, u * (0.27 + d * 0.0113), 0.107, 0.035, 0.0025, 0.0196, 12);
    addStrut(o, FRAME_DECALS_MAT, 0.274 * u, 0.109, 0.032, 0.009, 0.0214), addStrut(o, STANCHION_SILVER_MAT, 0.398 * u, 0.107, 0.035, 0.006, 0.017), addStrut(o, FRAME_PAINT_MAT, 0.399 * u, 0.107, 0.035, 0.009, 0.011), addBox(o, BRAKE_CALIPER_MAT, u * 0.215, 0.089, -0.001, 0.053, 0.034, 0.057, 0.006), addBox(o, SADDLE_COVER_MAT, u * 0.228, 0.079, -0.027, 0.056, 0.031, 0.048, 0.009), addTube(o, FRAME_PAINT_MAT, [vec3(0.194 * u, 0.076, -0.024), vec3(0.11 * u, 0.028, -0.141), vec3(-0.047 * u, -0.104, -0.172), vec3(-0.108 * u, -0.204, -0.101), vec3(-0.036 * u, -0.178, 0.002)], 0.0037, 8), addTube(o, PEDAL_BODY_MAT, [vec3(0.237 * u, 0.1, 0.016), vec3(0.22 * u, 0.055, -0.086), vec3(0.139 * u, 0.011, -0.162), vec3(0.086 * u, -0.183, -0.132), vec3(0.039 * u, -0.23, -0.034)], 0.0024, 7);
  }
  addTube(m, FRAME_PAINT_MAT, [vec3(-0.071, 0.227, 0.14), vec3(-0.066, 0.343, 0.193), vec3(0, 0.369, 0.205), vec3(0.066, 0.343, 0.193), vec3(0.071, 0.227, 0.14)], 0.0155, 12), addCylinderBetween(o, FRAME_PAINT_MAT, vec3(0, -0.146, -0.071), vec3(0, 0.111, 0.032), 0.0197), addTube(o, FRAME_PAINT_MAT, [vec3(0, 0.068, 0.018), vec3(0, 0.087, -0.01), vec3(0, 0.091, -0.04)], 0.0254), addStrut(o, BRAKE_CALIPER_MAT, 0, 0.09, -0.038, 0.052, 0.022), mergeGroupByMaterial(t), mergeGroupByMaterial(o), mergeGroupByMaterial(m);
  for (let u of [-1, 1]) {
    let a = addGroup(o, u * 0.236, 0.073, -0.044);
    addTube(a, STANCHION_SILVER_MAT, [vec3(), vec3(0.024 * u, -0.003, 0.009), vec3(0.059 * u, 0.008, 0.016), vec3(0.079 * u, 0.008, 0.014)], 0.0059), addSphere(a, FRAME_PAINT_MAT, u * 0.079, 0.008, 0.014, 0.0068, 0.007, 0.007), addCylinderBetween(a, BRAKE_CALIPER_MAT, vec3(0, -0.008, 0), vec3(0, 0.01, 0), 0.007, 0.007, 18), addCylinderBetween(a, STANCHION_SILVER_MAT, vec3(0, 0.01, 0), vec3(0, 0.013, 0), 0.005, 0.005, 6);
    for (let c = 0;c < 5; c++) {
      let k = 0.049 + c * 0.0048;
      addCylinderBetween(a, PEDAL_BODY_MAT, vec3(u * k, 0.005, -0.002 + 0.016), vec3(u * k, 0.009, 0.022), 0.00092);
    }
    mergeGroupByMaterial(a), s.push([u, a]);
  }
  return (u) => {
    m.position.copy(u.front.local), m.rotation.y = -u.steer, t.position.copy(u.rear.local), o.position.copy(u.crown), o.quaternion.copy(u.bar);
    for (let [a, c] of s)
      c.rotation.y = -a * u.mode.brake * 0.257;
    for (let a of i)
      a(u);
  };
}
function buildPedal(n, i) {
  return vec3(0.059 * n, 0.008, 0.016).applyAxisAngle(UP, -n * i * 0.257).add(vec3(n * 0.236, 0.073, -0.044));
}
function buildCrankset(n) {
  let i = addGroup(n), e = addGroup(n), t = buildDrivetrain(n), o = [];
  for (let m of [-1, 1]) {
    let s = 0.081 * m, r = vec3(s, 0, 0), u = vec3(0.091 * m, 0, -0.17 * m);
    addStrut(i, BRAKE_CALIPER_MAT, s, 0, 0, 0.026, 0.026), addStrut(i, STANCHION_SILVER_MAT, s * 1.14, 0, 0, 0.009, 0.016, 8), addCylinderBetween(i, FRAME_PAINT_MAT, r, u, 0.024, 0.016, 9), addStrut(i, SADDLE_COVER_MAT, 0.091 * m, 0, -0.17 * m, 0.025, 0.02), addStrut(i, BRAKE_CALIPER_MAT, 0.115 * m, 0, -0.17 * m, 0.063, 0.008);
    let a = addGroup(n);
    for (let c of [-1, 1])
      addBox(a, FRAME_PAINT_MAT, c * 0.044, 0, 0, 0.013, 0.019, 0.106, 0.004), addBox(a, FRAME_PAINT_MAT, 0, 0, c * 0.046, 0.099, 0.019, 0.013, 0.004), addBox(a, FRAME_DECALS_MAT, 0, 0, c * 0.053, 0.065, 0.01, 0.004);
    for (let c = 0;c < 4; c++)
      addStrut(a, BRAKE_CALIPER_MAT, 0, 0, -0.032 + 0.021 * c, 0.097, 0.007, 7);
    o.push(mergeGroupByMaterial(a));
  }
  for (let m = 0;m < 5; m++) {
    let s = TAU * m / 5;
    addCylinderBetween(i, BRAKE_CALIPER_MAT, polarPoint(s, 0.014, 0.058), polarPoint(s + 0.32, 0.065, 0.058), 0.01, 0.006, 6), addStrut(i, STANCHION_SILVER_MAT, ...polarPoint(s, 0.039, 0.063), 0.008, 0.005, 7);
  }
  addPipe(i, FRAME_PAINT_MAT, 0.064, 0.006, 0.0044, 0.058);
  for (let m = 0;m < 34; m++)
    addBox(i, STANCHION_SILVER_MAT, ...polarPoint(m * TAU / 34, 0.069, 0.058), 0.004, 0.008, 0.006).rotation.x = m * TAU / 34;
  for (let m = 0;m < 11; m++) {
    let s = [50, 45, 40, 36, 32, 28, 24, 21, 18, 16, 14][m], r = s * 0.0127 / TAU - 0.0026, u = 0.0235 + m * 0.00365;
    addStrut(e, BRAKE_CALIPER_MAT, u, 0, 0, 0.002, r, 34);
    for (let a = 0;a < s; a++) {
      let c = TAU * a / s;
      addBox(e, m % 3 === 0 ? STANCHION_SILVER_MAT : FRAME_PAINT_MAT, ...polarPoint(c, r, u), 0.0037, 0.008, 0.0053).rotation.x = c;
    }
  }
  return mergeGroupByMaterial(i), mergeGroupByMaterial(e), (m, s) => {
    i.rotation.x = -m.mode.angle, e.position.copy(m.rear.local), e.rotation.x = -34 / 14 * m.mode.angle, t(m);
    for (let r = 0;r < 2; r++)
      o[r].position.copy(m.steps[r]), o[r].quaternion.copy(s.shoes[r]);
  };
}
function buildFrontFork(n) {
  buildSaddleAndPost(n);
  let i = [buildFrameTubes(n, true), buildFrameTubes(n, false), buildControlsAndCables(n), buildRearTriangle(n), buildCrankset(n)];
  return (e, t) => {
    for (let o of i)
      o(e, t);
  };
}
var SHOE_UPPER_MAT = applyMicroGrainShader(makeStandardMaterial(1513241, 0.611, 0.033, { side: THREE.DoubleSide }), 0.61, 0.64), SHOE_LINING_MAT = makeStandardMaterial(1644827, 0.62, 0, { side: THREE.DoubleSide }), SHOE_SOLE_MAT = applyMicroGrainShader(makeStandardMaterial(2634295, 0.533, 0.048, { side: THREE.DoubleSide }), 0.71, 0.86), SHOE_HEEL_MAT = makeFabricMaterial(4999493, 0.687, 1.48, 0.61), SHOE_TOE_MAT = makeFabricMaterial(7817261, 0.579, 1.47, 0.34), SHOE_LACE_MAT = makeFabricMaterial(11500630, 0.661, 1.43, 0.47), SHOE_CUFF_MAT = makeStandardMaterial(2237222, 0.684, 0, { side: THREE.DoubleSide }), SOCK_DARK_MAT = makeFabricMaterial(3684160, 0.714, 1.68, 0.74), SOCK_RIB_MAT = makeFabricMaterial(1974051, 0.597, 1.38, 0.79), SOCK_TRIM_MAT = makeFabricMaterial(9927249, 0.769, 1.18, 0.73), SHOE_BUCKLE_MAT = makeStandardMaterial(6444870, 0.466, 0.39), jacketWeight = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.68), JACKET_HEM_CURVE = new THREE.CatmullRomCurve3([vec3(0.001, 0.054, -0.128), vec3(0.034, 0.069, -0.119), vec3(0.051, 0.078, -0.103), vec3(0.055, 0.085, -0.073), vec3(0.056, 0.097, -0.037), vec3(0.054, 0.114, -0.004), vec3(0.051, 0.128, 0.024), vec3(0.051, 0.136, 0.047), vec3(0.052, 0.134, 0.078), vec3(0.051, 0.131, 0.104), vec3(0.049, 0.139, 0.129), vec3(0.046, 0.124, 0.147), vec3(0.036, 0.103, 0.155), vec3(0.015, 0.083, 0.162), vec3(0.001, 0.073, 0.164)], false, "catmullrom", 0.45), JACKET_HEM_SAMPLES = Array.from({ length: 193 }, (n, i) => JACKET_HEM_CURVE.getPoint(i / 192));
function buildFootAndShoe(n) {
  n = Math.max(-0.128, Math.min(0.164, n));
  let i = 0, e = JACKET_HEM_SAMPLES.length - 1;
  for (;e - i > 1; ) {
    let t = i + e >> 1;
    JACKET_HEM_SAMPLES[t].z < n ? i = t : e = t;
  }
  return JACKET_HEM_SAMPLES[i].clone().lerp(JACKET_HEM_SAMPLES[e], clamp01((n - JACKET_HEM_SAMPLES[i].z) / (JACKET_HEM_SAMPLES[e].z - JACKET_HEM_SAMPLES[i].z)));
}
var jacketHemOffset = (n) => 0.0168 * smoothstep(-0.055, -0.132, n) + 0.0036 * smoothstep(0.111, 0.162, n);
function buildRiderTorso(n, i) {
  let e = addGroup(n);
  function t(u, a, c = 0) {
    let { x: k, y: l } = buildFootAndShoe(u), x = 0.025 + jacketHemOffset(u), j = 0.936 + 0.059 * smoothstep(0.008, 0.144, u), f = jacketWeight(Math.sin(a));
    return vec3(0.0041 * i * Math.sin((u - 0.018) * 23.1) + jacketWeight(Math.cos(a)) * (c + k * (j - 0.085 * Math.max(0, f))), x + (0.5 + 0.5 * f) * (l - x) + c * f, u);
  }
  let o = (u, a, c, k = 24, l = 0.0012, x = SHOE_HEEL_MAT) => {
    let j = Array.from({ length: k + 1 }, (f, h) => u(lerp(a, c, h / k)));
    addTube(e, x, j, l, 6);
  };
  addMesh(e, makeSurfaceGrid(48, 96, (u, a) => t(lerp(-0.1278, 0.1638, a), TAU * u)), SOCK_DARK_MAT);
  function m(u, a, c = 48, k = 9) {
    return addMesh(e, makeSurfaceGrid(c, k, a), u);
  }
  let s = (u, a) => {
    let c = TAU * u, k = -0.078 - 0.0169 * Math.sin(c) - 0.011 * Math.cos(c * 3.1);
    return t(lerp(-0.1279, k, a), c, 0.0024 - 0.0009 * smoothstep(0.6, 1, a));
  };
  m(SHOE_SOLE_MAT, s), o((u) => s(u, 0.952), 0, 0.502, 40, 0.00099, SHOE_LINING_MAT);
  let r = (u, a, c, k = 0) => {
    let l = buildFootAndShoe(u), x = jacketHemOffset(u), j = (1.035 + 0.039 * Math.sin(c * Math.PI) - 0.021 * c) * l.x;
    return vec3(0.0041 * i * Math.sin((u - 0.018) * 23.1) + a * (j + k), 0.014 + x + c * (0.029 + 0.0026 * Math.cos(u * 46)), u);
  };
  m(SHOE_LINING_MAT, (u, a) => r(lerp(-0.1278, 0.1639, u), 2 * a - 1, 0), 82, 4), m(SHOE_LINING_MAT, (u, a) => r(lerp(-0.1278, 0.1639, u), 2 * a - 1, 0.962), 82, 6);
  for (let u of [-1, 1]) {
    for (let [k, l, x] of [[0, 0.265, SHOE_LINING_MAT], [0.264, 0.81, SHOE_TOE_MAT], [0.809, 0.912, SHOE_LACE_MAT], [0.911, 1, SHOE_UPPER_MAT]])
      m(x, (j, f) => r(lerp(-0.1278, 0.1639, j), u, lerp(k, l, f)), 82, 4);
    o((k) => r(k, u, 0.674, 0.00025), -0.113, 0.153, 64, 0.00063, SHOE_UPPER_MAT);
    let a = (k, l, x = 0) => {
      let j = lerp(-0.46, 1.224, k), f = lerp(0.041 + 0.044 * Math.sin(j + 0.41), 0.16398, l);
      return t(f, u > 0 ? j : Math.PI - j, 0.0023 + x);
    };
    m(SHOE_UPPER_MAT, (k, l) => a(k, l)), o((k) => a(0.472, k, 0.0012), 0.017, 0.937, 28, 0.0029, SHOE_SOLE_MAT), o((k) => a(0.397, k, 0.0011), 0.027, 0.937, 27, 0.00073, SOCK_TRIM_MAT);
    let c = (k, l, x = 0.0012) => {
      let j = lerp(-0.088, 0.076, k) + 0.012 * l, f = Math.sin(k * Math.PI), h = 0.233 + 0.179 * k + (0.132 + 0.306 * f) * l;
      return t(j, u > 0 ? h : Math.PI - h, x);
    };
    m(SHOE_SOLE_MAT, (k, l) => c(k, l, 0.0029)), o((k) => c(k, 0.161, 0.0033), 0.044, 0.936, 28, 0.00073, SHOE_HEEL_MAT), o((k) => c(k, 0.913, 0.0033), 0.126, 0.815, 28, 0.00069, SHOE_LINING_MAT);
    for (let k = 0;k < 5; k++) {
      let l = -0.047 + k * 0.0173, x = t(l, u > 0 ? 0.916 : Math.PI - 0.916, 0.0033), j = vec3(0.65 * u, 0.755, 0);
      addMesh(e, new THREE.TorusGeometry(0.00329, 0.00102, 6, 14), SHOE_BUCKLE_MAT, ...x).quaternion.setFromUnitVectors(FORWARD, j);
      let h = l + 0.016, Z = t(h, u > 0 ? Math.PI - 0.916 : 0.916, 0.0033), y = [x, t(l + 0.003, u > 0 ? 1.131 : Math.PI - 1.131, 0.0048), t(l + 0.008, Math.PI * 0.5, u > 0 ? 0.0088 : 0.0051), t(l + 0.014, u > 0 ? Math.PI - 1.131 : 1.131, 0.0048), Z];
      addTube(e, SOCK_RIB_MAT, y, 0.00268, 7), addTube(e, SHOE_HEEL_MAT, y.map((d) => d.clone().add(vec3(0, 0.0021, 0.0011))), 0.00073, 5);
    }
  }
  for (let u = 0;u < 14; u++) {
    let a = -0.11 + u * 0.01951, c = buildFootAndShoe(a).x * 0.902;
    for (let k of [-1, 1])
      addBox(e, SHOE_CUFF_MAT, 0.498 * c * k, 0.012 + jacketHemOffset(a), a, c, 0.0079, 0.0136, 0.00246).rotation.y = k * 0.122, addBox(e, SHOE_LINING_MAT, c * k, 0.018 + jacketHemOffset(a), a, 0.009, 0.011, 0.01, 0.0023);
  }
  return addTube(e, SHOE_UPPER_MAT, [vec3(-0.013, 0.11, 0.144), vec3(-0.011, 0.133, 0.16), vec3(0, 0.139, 0.166), vec3(0.011, 0.133, 0.16), vec3(0.013, 0.11, 0.144)], 0.0061, 9), addTube(e, SOCK_TRIM_MAT, [vec3(-0.015, 0.104, 0.152), vec3(0, 0.103, 0.157), vec3(0.015, 0.104, 0.152)], 0.0024, 5), mergeGroupByMaterial(e);
}
var riderBoneCallbacks = [];
for (let n = -36;n <= 6036; n++) {
  let i = riderPose(n / 120);
  riderBoneCallbacks.push({ q: i.axis, org: i.origin, c: i.mode.compress, roll: i.roll, lift: i.mode.air });
}
function computeLimbTarget(n) {
  let i = Math.floor(n * 120) + 36, e = n * 120 + 36 - i, t = 0, o = 0, m = 0, s = 0, r = 0, u = riderBoneCallbacks[i].q, a = riderBoneCallbacks[i].org.y * (1 - e) + riderBoneCallbacks[i + 1].org.y * e, c = 0, k = 0, l = 0, x = 0;
  for (let j = -23;j <= 23; j++) {
    let f = riderBoneCallbacks[i + j], h = Math.exp(-(((j - e) * 0.086) ** 2));
    r += f.lift * h, o += f.c * h, m += (f.org.y - a) * h, s += f.roll * h, t += h;
    let Z = f.q.dot(u) < 0 ? -h : h;
    c += f.q.x * Z, k += f.q.y * Z, l += f.q.z * Z, x += f.q.w * Z;
  }
  return { q: new THREE.Quaternion(c, k, l, x).normalize(), air: r / t, c: o / t, h: m / t, lean: s / t };
}
function blendJointPose(n, i, e) {
  return 0.5 * (n + i - Math.sqrt((n - i) ** 2 + e * e));
}
var JUMP_TAKEOFF_TIME = 44.336, JUMP_LANDING_TIME = 44.743, JUMP_GRAVITY = 9.81;
function riderCenterHeight(n, i) {
  let e = (t) => i[t].clone().applyQuaternion(n.axis).y;
  return n.origin.y + 0.5 * e("hip") + 0.28 * e("spine01") + 0.07 * e("head");
}
function bridgeJumpHeight(n) {
  let i = riderPose(n);
  return riderCenterHeight(i, updateRiderSkeleton(i, false).points);
}
var JUMP_TAKEOFF_HEIGHT = bridgeJumpHeight(JUMP_TAKEOFF_TIME), JUMP_LANDING_HEIGHT = bridgeJumpHeight(JUMP_LANDING_TIME);
function riderBodyOffset(n) {
  return updateRiderSkeleton(n, true);
}
function updateRiderSkeleton(n, i) {
  let { t: e, s: t, v: o, origin: m, axis: s, front: r, rear: u, roll: a, mode: c, steer: k, palms: l, steps: x } = n, { angle: j, brake: f, handUp: h, pre: Z, drift: y } = c, d = computeLimbTarget(e), V = d.air, M = s.clone().invert().multiply(d.q), p = headingAt(t + 7.82) - headingAt(t), K = smoothstep(0.07, 6.42, (pedalAngle(e + 0.012) - pedalAngle(e - 0.012)) / 0.024), q = Math.cos(j) * K, I = Math.cos(j * 2 - 0.6) * K, R = 0.22 * gaussian(e - 0.523, 0.084) + 0.188 * gaussian(e - 22.949, 0.12) + 0.82 * gaussian(e - 44.943, 0.121), g = gaussian(e - 44.018, 0.143) + 0.466 * gaussian(e - 22.302, 0.194), S = d.c - 0.166 + R * 0.384 + 0.16 * g, Y = d.lean, _ = Math.tanh(2.893 * Y), T = -0.025 * _ - 0.028 * q + 0.042 * y + 0.009 * Math.cos(e * 3.69), O = gaussian(e - 21.91, 0.307), b = gaussian(e - 22.276, 0.15), W = gaussian(e - 22.59, 0.182), z = gaussian(e - 22.857, 0.183), G = gaussian(e - 23.097, 0.157), L = O * 0.017 + b * 0.031 - W * 0.047 + z * 0.022 + 0.013 * G, A = gaussian(e - 43.841, 0.207), s0 = gaussian(e - 44.075, 0.152), P = gaussian(e - 44.415, 0.161), t0 = gaussian(e - 44.759, 0.119), k0 = gaussian(e - 44.947, 0.145), r0 = gaussian(e - 45.163, 0.201), S0 = 0.757 - 0.015 * A - 0.023 * s0 + 0.027 * t0 - 0.016 * P - 0.018 * k0 + 0.009 * r0 - 0.022 * b - 0.014 * z - 0.016 * G + 0.022 * W - 0.102 * S - 0.039 * f - 0.023 * V - 0.008 * I, X0 = vec3(T + 0.011 * b - 0.015 * W + 0.009 * z, S0, 0.111 - L - 0.019 * A + 0.019 * s0 + 0.039 * P + 0.022 * t0 + 0.008 * k0 - 0.012 * r0 + 0.077 * S + 0.056 * f + 0.61 * h + 0.032 * V - 0.008 * q - 0.012 * Math.cos(e * 2.39));
  X0.applyQuaternion(eulerQuat().slerp(M, 0.95)), X0.add(vec3(0, 0.204 * Math.tanh(d.h * 4.86), 0).applyQuaternion(s.clone().invert()));
  let D0 = eulerQuat(-0.295 - 0.072 * S - 0.043 * b + 0.042 * W, -0.162 * _ - 0.063 * q + 0.052 * b - 0.041 * W, 0.032 * _ + 0.057 * q - 0.023 * z), M5 = [], r5 = {}, k5 = {};
  for (let P0 = 0;P0 < 2; P0++) {
    let R0 = 2 * P0 - 1, J = P0 ? "R" : "L", w = eulerQuat(-0.159 - 0.088 * b - 0.097 * W + 0.128 * z - 0.056 * G - 0.218 * f + 0.269 * K * Math.sin(j + 0.972) * R0 - 0.068 * V - 0.061 * s0 + 0.098 * P - 0.076 * t0 - 0.088 * k0, -0.076 * R0, 0.025 * R0);
    M5.push(w);
    let H = k5["ankle" + J] = vec3(0, 0.099, 0.076).applyQuaternion(w).add(x[P0]), i0 = vec3(0.103 * R0, 0, 0).applyQuaternion(D0), o0 = i0.x + X0.x - H.x, D = i0.z + X0.z - H.z;
    X0.y = blendJointPose(X0.y, H.y - i0.y + Math.sqrt(Math.max(0.02, 0.835 * 0.835 - o0 * o0 - D * D)), 0.014);
  }
  let N = eulerQuat(-0.874 - 0.046 * A + 0.035 * s0 + 0.082 * P + 0.023 * t0 - 0.061 * k0 + 0.024 * r0 - 0.138 * S - 0.025 * O - 0.064 * b + 0.044 * W - 0.041 * z - 0.026 * y + 0.014 * g + 0.065 * f + 0.157 * h - 0.086 * V - 0.042 * K + 0.022 * Math.sin(2.82 * e), -0.35 * p + 0.043 * q - 0.034 * b + 0.052 * W - 0.031 * z - 0.046 * _, 0.157 * _ + 0.032 * q + 0.031 * y - 0.041 * V);
  N.premultiply(eulerQuat().slerp(M, 0.81));
  let Y0 = (P0, R0, J) => vec3(P0, R0, J).applyQuaternion(N).add(X0), b0 = (P0, R0, J) => {
    r5[P0] = { goal: R0, q: J }, k5[P0] = R0;
  }, i5 = headingAt(t + 12.7) - headingAt(t + 1.63), F0 = eulerQuat(-0.021 + 0.042 * P + 0.049 * t0 + 0.028 * k0 - 0.072 * O - 0.021 * b + 0.048 * W - 0.037 * G - 0.069 * gaussian(e - 43.9, 0.51) + 0.097 * h - 0.084 * V - 0.016 * Math.cos(t * 0.471) - 0.101 * f, -0.703 * i5 - 0.217 * _ + 0.072 * y - 0.044 * h + 0.026 * Math.sin(e * 1.282), 0.505 * Y - 0.023 * Math.sin(e * 2.132));
  if (F0.premultiply(M), b0("hip", X0, D0), b0("spine01", Y0(0, 0.4, 0.001), N), b0("neck01", Y0(0, 0.548, -0.019), N), b0("head", Y0(0, 0.552, -0.019).add(vec3(0, 0.095, -0.047).applyQuaternion(F0)), F0), i && e > 44.226 && e < 44.865) {
    let P0 = e - JUMP_TAKEOFF_TIME, R0 = JUMP_LANDING_TIME - JUMP_TAKEOFF_TIME, w = (lerp(JUMP_TAKEOFF_HEIGHT, JUMP_LANDING_HEIGHT, P0 / R0) + 0.5 * JUMP_GRAVITY * P0 * (R0 - P0) - riderCenterHeight(n, k5)) / 0.85, H = smoothstep(44.226, 44.372, e) * (1 - smoothstep(44.756, 44.865, e)), i0 = UP.clone().applyQuaternion(s.clone().invert()).multiplyScalar(w * H);
    for (let o0 of ["hip", "spine01", "neck01", "head"])
      k5[o0].add(i0);
  }
  for (let P0 = 0;P0 < 2; P0++) {
    let R0 = P0 * 2 - 1, J = P0 ? "R" : "L", w = k5["femur" + J] = vec3(0.105 * R0, 0, 0).applyQuaternion(D0).add(X0), H = k5["ankle" + J];
    k5["knee" + J] = solveTwoBoneIK(w, H, vec3(R0 * (0.216 + 0.12 * f) + 0.087 * _, 0.018, -1), 0.419, 0.428);
    let i0 = k5["arm" + J] = Y0(R0 * 0.18, 0.449 + R0 * (0.004 * O - 0.009 * b + 0.016 * W - 0.006 * z), -0.017 + 0.011 * z - 0.008 * G), o0 = k5["wrist" + J] = vec3(0.007 * R0, 0.037, 0.081).applyQuaternion(n.bar).add(l[P0]);
    k5["elbow" + J] = solveTwoBoneIK(i0, o0, vec3(R0 * (0.938 + 0.127 * P - 0.21 * t0 + 0.181 * k0 + 0.157 * S + 0.086 * V + 0.13 * z - 0.1 * W) + 0.062 * _, -0.529 - 0.11 * f + 0.027 * q * R0, 0.816 + 0.266 * h + 0.084 * y), 0.307, 0.275);
  }
  return n.mode.carve = Y, n.mode.impact = R, { points: k5, bones: r5, shoes: M5, active: K, load: S, turning: _ };
}
var bikeVec3 = (...n) => new THREE.Vector3(...n);
var riderJointVectors = Object.fromEntries(Object.entries(riderModel.joints).map(([n, i]) => [n, bikeVec3(...i)])), bikeLerp = (n, i, e) => n + (i - n) * e, bikeClamp01 = (n) => Math.min(1, Math.max(0, n)), bikeSmoothstep = (n, i, e) => {
  let t = bikeClamp01((e - n) / (i - n));
  return t * t * (3 - 2 * t);
}, BIKE_UP = bikeVec3(0, 1, 0), BIKE_FORWARD = bikeVec3(0, 0, -1), BIKE_RIGHT = bikeVec3(1, 0, 0);
var JACKET_BASE_MAT = makeFabricMaterial(16230698, 0.499, 1.32, 0.68), JACKET_LINING_MAT = makeFabricMaterial(13797138, 0.583), TROUSERS_MAIN_MAT = makeFabricMaterial(4276292, 0.736), TROUSERS_KNEE_MAT = makeFabricMaterial(2500657, 0.779), TROUSERS_SEAT_MAT = makeFabricMaterial(2369588, 0.872), GLOVE_BACK_MAT = makeFabricMaterial(7950648, 0.592), GLOVE_PALM_MAT = makeFabricMaterial(2104865, 0.691), ZIPPER_METAL_MAT = makeStandardMaterial(11696445, 0.391, 0.61), COLLAR_FABRIC_MAT = makeFabricMaterial(14471594, 0.632), STRAP_BUCKLE_MAT = makeStandardMaterial(1579806, 0.563);
function applyRainJacketShader(n, i) {
  let e = n.clone(), t = n.onBeforeCompile;
  return e.customProgramCacheKey = () => n.customProgramCacheKey() + ":rain-" + i, e.onBeforeCompile = (o) => {
    t(o), o.fragmentShader = `
   float seamMask(float d,float w){
     float delta=clamp(.65*fwidth(d),.00031,.05);
     return 1.-smoothstep(w-delta,w+delta,abs(d));
   }
   vec2 dropOffset(vec2 p) {
     vec3 j=fract(p.xyx*vec3(.1031,.1021,.0973));
     j+=dot(j,j.yzx+33.33);
     return fract((j.xx+j.yz)*j.zy);
   }
 ` + o.fragmentShader.replace("#include <normal_fragment_begin>", `
   float u=sewn.x,v=sewn.y;
   float fx=abs(cos(u*6.283185)),fy=sin(u*6.283185);
   float rib=.33*seamMask(fx-.905-.041*sin(3.68*v),.014);
   float bond=seamMask(v-.738+.101*fx,.0037);
   float underarm=smoothstep(.924,.96,fx+.069*cos(v*5.451));
   float pin=seamMask(fx-.847-.12*pow(max(0.,1.-v),2.),.022);
   float stormFront=step(.51,u)*seamMask(u-.75,.0065);
   float back=step(.0,fy)*seamMask(fx-.616-.194*sin((v-.12)*2.12),.009);
   float flap=seamMask(v-.689+.106*pow(fx,1.66),.006)*smoothstep(.064,.31,fy);
   float curve=seamMask(v-.614-.288*pow(fx,3.),.011)*step(.0,fy);
   float edge=seamMask(v-.287-.076*cos(u*6.28318),.0056);
   float trim=${i ? "max(max(stormFront,flap),back*.764)" : "max(rib*.673,bond*.683)"};
   float vent=${i ? "underarm*.34+pin*.079" : ".084*curve+.27*edge"};
   // Fine flatlock, asymmetric under-sleeve reinforcement and low-contrast
   // welded bellows. Keep seams wider than a pixel until they fade out.
   float run=clamp(.65-fwidth(v)*47.,0.,.65);
   float welt=seamMask(fx-.314-.073*sin(5.47*v),.03);
   float weave=.56+.44*cos(v*1102.57);
   float panel=smoothstep(.86,.939,fy+.141*sin(v*1.78))*smoothstep(.2,.41,v);
   float gusset=seamMask(v-.359-.093*fx,.017)*step(.0,fy);
   float fold=cos(v*61.41+4.1*fx+1.6*cos(u*18.85+v*13.9));
   float gathers=pow(1.-smoothstep(.032,.236,abs(v-.457)),2.);
   float seam=${i ? "welt*weave*run+gusset*.128" : "welt*(.317+.471*weave*run)"};
   float shading=${i ? ".111*gusset+.048*fold*gathers" : ".231*panel+.108*gathers*fold"};
   diffuseColor.rgb*=max(.15,1.-.63*trim-vent-shading-.31*seam);
   diffuseColor.rgb+=vec3(.043,.029,.012)*trim;
   float fleck=smoothstep(.05,.46,fy)*smoothstep(.034,.362,1.-v);
   vec2 dr=sewn*vec2(${i ? "119.,65." : "58.,94."});
   vec2 seed=dropOffset(floor(dr));
   float width=fwidth(dr.y)+fwidth(dr.x);
   float splash=length((fract(dr)-.203-.582*seed)*vec2(1.,.876));
   float spots=(1.-smoothstep(.055,.172,splash))*smoothstep(.53,.69,seed.x)*(1.-smoothstep(.376,1.822,width));
   float mud=spots*.394*fleck;
   diffuseColor.rgb*=1.-mud;
   roughnessFactor=clamp(roughnessFactor-.021-.182*spots+.052*trim,.16,.88);
   #include <normal_fragment_begin>`).replace("#include <lights_physical_fragment>", `
     normal=normalize(normal+vec3(.13,-.11,.07)*spots);
     #include <lights_physical_fragment>`);
  }, e;
}
function applyTrousersShader(n) {
  let i = n.clone(), e = n.onBeforeCompile;
  return i.customProgramCacheKey = () => n.customProgramCacheKey() + ":limestone", i.onBeforeCompile = (t) => {
    e(t), t.fragmentShader = t.fragmentShader.replace("#include <normal_fragment_begin>", `
     vec2 leg=sewn;
     vec2 gs=leg*vec2(67.,89.);
     float width=length(fwidth(gs));
     float r=fract(37.19*fract(dot(floor(gs),vec2(.08923,.3984))));
     vec2 centre=vec2(.311+.302*fract(17.7*r),.256+.544*fract(75.31*r));
     float dirt=(1.-smoothstep(.045,.126+.149*r,length(fract(gs)-centre)))*smoothstep(.68,.969,r);
     float toe=1.-smoothstep(.048,.489,leg.y);
     float fold=sin(leg.x*6.283+1.373*leg.y);
     float welt=1.-smoothstep(.008,.045,abs(fold-.124-.061*sin(leg.y*9.419)));
     float strip=1.-smoothstep(.0012,.0038,abs(leg.y-.183+.021*fold));
     float panel=smoothstep(.816,.93,abs(fold))*(1.-smoothstep(.689,.918,leg.y));
     diffuseColor.rgb*=1.-.264*panel-.313*welt;
     diffuseColor.rgb+=vec3(.039,.032,.029)*strip*(.2+.65*r);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.066,.048),dirt*(.23+toe*.64)*(1.-smoothstep(.44,1.48,width)));
     roughnessFactor-=.068*welt+.084*dirt*toe;
     #include <normal_fragment_begin>`);
  }, i;
}
var TROUSER_MATERIALS = [TROUSERS_MAIN_MAT, TROUSERS_KNEE_MAT, TROUSERS_SEAT_MAT].map(applyTrousersShader), JACKET_SHELL_MAT = applyRainJacketShader(JACKET_BASE_MAT, true), JACKET_SLEEVE_MAT = applyRainJacketShader(JACKET_BASE_MAT, false);
function buildRiderHead(n) {
  let i = addGroup(n), e = new THREE.BufferGeometry, t = [], o = [], m = riderJointVectors.head;
  for (let r = 0;r < riderModel.head.p.length; r += 3) {
    let u = riderModel.head.p[r], a = riderModel.head.p[r + 1], c = riderModel.head.p[r + 2], k = Math.exp(-(((a - 0.651) / 0.009) ** 2) - (u / 0.026) ** 2) * bikeSmoothstep(-0.061, -0.092, c), l = new THREE.Color(13405550).lerp(new THREE.Color(11884354), 0.34 * bikeSmoothstep(0.022, 0.069, Math.abs(u)) + 0.49 * k);
    l.lerp(new THREE.Color(3349786), 0.76 * Math.exp(-(((a - 0.651) / 0.0025) ** 2)) * k);
    let x = a - m.y, j = c - m.z, f = bikeSmoothstep(-0.11, -0.121, j) * Math.exp(-((u / 0.013) ** 2) - (x / 0.011) ** 2), h = Math.exp(-(((Math.abs(u) - 0.033) / 0.013) ** 2) - ((x - 0.025) / 0.016) ** 2), Z = 1 - 0.56 * bikeSmoothstep(0, 0.049, x) - 0.156 * bikeSmoothstep(0.042, 0.073, Math.abs(u)), y = 1 - 0.459 * bikeSmoothstep(-0.036, -0.072, x);
    l.multiplyScalar(Z * y * (1 - 0.327 * h)), x > -0.069 && x < -0.016 && l.multiplyScalar(1 - 0.243 * bikeSmoothstep(0.006, 0, Math.abs(x + 0.0311 + 0.003 * Math.sin(u * 68))) * bikeSmoothstep(0.027, 0.019, Math.abs(u))), t.push((u - m.x) * 1.038, x - 0.00164 * f, j - 0.003 * f), o.push(...l);
  }
  e.setAttribute("position", new THREE.Float32BufferAttribute(t, 3)), e.setAttribute("color", new THREE.Float32BufferAttribute(o, 3));
  let s = [];
  for (let r = 0;r < riderModel.head.i.length; r += 3) {
    let u = riderModel.head.i.slice(r, r + 3);
    u.every((a) => riderModel.head.p[3 * a + 1] > 0.6) && s.push(...u);
  }
  e.setIndex(s), e.computeVertexNormals(), addMesh(i, e, applySkinShader(makeStandardMaterial(16777215, 0.556, 0, { vertexColors: true, side: THREE.DoubleSide }))), buildHelmetShell(i), buildGogglesAndStrap(i), addSphere(i, TROUSERS_SEAT_MAT, 0, -0.062, 0.019, 0.073, 0.064, 0.071);
  for (let r of [-1, 1])
    for (let u = 0;u < 11; u++) {
      let a = r * (0.036 + u * 0.004);
      addTube(i, GLOVE_PALM_MAT, [bikeVec3(a, 0.012, 0.033), bikeVec3(a + 0.004 * r, -0.02, 0.049), bikeVec3(a - 0.012 * r, -0.037 - 0.013 * Math.sin(u * 1.25), 0.056)], 0.0026);
    }
  return i;
}
function buildLimbSleeve(n, i, e, t, o, m, s) {
  let r = makeSurfaceGrid(e, t, () => bikeVec3());
  r.clearGroups();
  let u = 0, a = m(0);
  for (let l = 0;l < t; l++) {
    let x = m((l + 0.5) / t);
    x !== a && (l > u && r.addGroup(u * e * 6, (l - u) * e * 6, a), u = l, a = x);
  }
  r.addGroup(u * e * 6, (t - u) * e * 6, a);
  let c = addMesh(n, r, o);
  c.frustumCulled = false, c.name = i;
  let k = r.attributes.position;
  return (l, x) => {
    for (let f = 0;f <= t; f++) {
      let h = f / t, [Z, y, d, V, M] = s(h, x, l);
      for (let p = 0;p <= e; p++) {
        let K = TAU * p / e, q = Math.cos(K * 3 + M), I = Math.sin(h * 51 + 2 * q + 1.759 * Math.sin(3 * K + 9 * h)) * Math.sin(h * 26 - 2 * Math.cos(K * 3)), R = 0.011 * Math.cos(K * 7 + 0.7 * M) + 0.007 * Math.sin(K * 12 + Math.sin(22 * h)) + 0.015 * Math.cos(K * 4 - 12 * h), g = i === "shell" ? 1 - bikeSmoothstep(0.03, 0.216, h) : 0, S = Math.sin(i === "shell" ? K - 2.87 * h + 0.178 * Math.sin(l.t * 8.21 + h * 1.336) : K * 2 + M), Y = i === "shell" ? (0.014 * Math.sin(13 * K + S * 6.31 + h * 1.638) + 0.007 * Math.cos(K * 8 + S * 2 + 15 * h)) * (0.916 - 0.718 * h) + 0.009 * S * Math.sin(h * 34.8 + 1.6 * M) : 0, _ = i === "shell" ? 1 : 0.52, T = Math.sin(3 * K + 17.721 * h + M * 0.28), O = i === "sleeve" ? Math.exp(-(((h - 0.438) / 0.148) ** 2)) : 0, b = 0.0175 * Math.sin(7 * K + h * 13.89 + 0.884 * M) * Math.sin(31 * h + 3 * T), W = 1 + (0.859 * V * I + R + Y + _ * b + 0.033 * O * Math.sin(53.3 * h + T * 5.19)) * (1 - 0.76 * g), z = Math.cos(K) * W, G = Math.sin(K) * W, L = g * (0.063 * Math.max(0, -G) + 0.009 * (1 - 2 * G) + 0.014 * l.mode.carve * z + 0.016 * l.mode.impact), A = x.bones.hip.q;
        k.setXYZ(f * (e + 1) + p, Z.x + y.x * z + d.x * G + L * 2 * (A.x * A.y - A.w * A.z), Z.y + y.y * z + d.y * G + L * (1 - 2 * (A.x * A.x + A.z * A.z)), Z.z + y.z * z + d.z * G + L * 2 * (A.y * A.z + A.w * A.x));
      }
    }
    k.needsUpdate = true, r.computeVertexNormals();
    let j = r.attributes.normal;
    for (let f = 0;f <= t; f++) {
      let h = f * (e + 1), Z = h + e, y = bikeVec3().fromBufferAttribute(j, h).add(bikeVec3().fromBufferAttribute(j, Z)).normalize();
      j.setXYZ(h, ...y), j.setXYZ(Z, ...y);
    }
    j.needsUpdate = true;
  };
}
function buildGloveCuff(n, i) {
  for (let e = 1;e < i.length; e++) {
    let [t, o, m] = i[e - 1], [s, r, u] = i[e];
    if (n <= s) {
      let a = bikeSmoothstep(t, s, n);
      return [bikeLerp(o, r, a), bikeLerp(m, u, a)];
    }
  }
}
var ARM_SLEEVE_PROFILE = [[0, 0.044, 0.041], [0.12, 0.046, 0.048], [0.272, 0.059, 0.058], [0.37, 0.063, 0.065], [0.481, 0.071, 0.072], [0.522, 0.074, 0.077], [0.538, 0.094, 0.094], [0.661, 0.097, 0.097], [0.837, 0.101, 0.104], [0.939, 0.096, 0.097], [1, 0.071, 0.074]], LEG_SLEEVE_PROFILE = [[0, 0.042, 0.041], [0.064, 0.042, 0.041], [0.076, 0.05, 0.05], [0.107, 0.057, 0.055], [0.229, 0.061, 0.056], [0.385, 0.062, 0.06], [0.42, 0.061, 0.061], [0.524, 0.061, 0.061], [0.683, 0.069, 0.069], [0.819, 0.077, 0.075], [0.938, 0.074, 0.076], [1, 0.051, 0.056]];
function buildRiderHands(n, i, e) {
  let t = e ? TROUSER_MATERIALS : [JACKET_SLEEVE_MAT, JACKET_LINING_MAT, TROUSERS_SEAT_MAT, COLLAR_FABRIC_MAT], o = i < 0 ? "L" : "R", m = e ? ["ankle", "knee", "femur"] : ["wrist", "elbow", "arm"];
  return buildLimbSleeve(n, e ? "bib" : "sleeve", 38, 60, t, (r) => e ? r < 0.24 ? 2 : r < 0.54 ? 1 : r < 0.61 ? 2 : 0 : r < 0.079 ? 2 : r < 0.188 ? 1 : r > 0.576 && r < 0.595 ? 3 : r > 0.585 && r < 0.65 ? 1 : 0, (r, u, a) => {
    let [c, k, l] = m.map((p) => u.points[p + o]);
    e || (l = l.clone().lerp(u.points.spine01, 0.27));
    let x = e ? -0.039 + 1.039 * r : r, j = (p) => {
      let K = p - 0.5, q = 0.078, I = Math.abs(K) < q ? (K + q) ** 2 / (4 * q) : Math.max(0, K);
      return c.clone().multiplyScalar(1 - 2 * p + 2 * I).addScaledVector(k, 2 * p - 4 * I).addScaledVector(l, 2 * I);
    }, f = j(x + 0.001).sub(j(x - 0.001)).normalize(), h = e ? bikeVec3(0.81 * i, 0.374, -0.001) : bikeVec3(0.113 * i, 0.827, -0.911), Z = bikeVec3().crossVectors(f, h).normalize(), y = Z.clone().cross(f), [d, V] = buildGloveCuff(r, e ? ARM_SLEEVE_PROFILE : LEG_SLEEVE_PROFILE), M = 0.017 + 0.041 * Math.exp(-(((r - 0.45) / 0.15) ** 2)) + 0.04 * Math.exp(-(((r - 0.175) / 0.088) ** 2));
    return [j(x), Z.multiplyScalar(d), y.multiplyScalar(V), M, a.mode.compress + 0.391 * i + 5.23 * r];
  });
}
var HELMET_SHELL_MAT = applyMicroGrainShader(makeStandardMaterial(4215125, 0.373, 0.172, { side: THREE.DoubleSide }), 1.05, 0.46), HELMET_LINER_MAT = makeStandardMaterial(1316377, 0.543, 0.11, { side: THREE.DoubleSide }), GOGGLE_LENS_MAT = makeStandardMaterial(16105821, 0.42, 0.18), HELMET_VISOR_MAT = makeStandardMaterial(11245941, 0.48), GOGGLE_STRAP_MAT = makeFabricMaterial(5450040, 0.526), GOGGLE_FOAM_MAT = makeFabricMaterial(9584714, 0.491);
function buildGogglesAndStrap(n) {
  let i = addGroup(n), e = (s, r, u = 0) => {
    let a = 0.0005 + r * (1.576 + 0.843 * (1 - Math.cos(s)) * 0.5);
    return bikeVec3((0.117 + u) * Math.sin(a) * Math.sin(s), 0.067 + (0.13 + u) * Math.cos(a), -0.015 - (0.147 + u) * Math.sin(a) * Math.cos(s));
  };
  addMesh(i, makeSurfaceGrid(92, 36, (s, r) => e(s * TAU, r)), HELMET_SHELL_MAT);
  for (let s of [-1, 1]) {
    for (let c = 0;c < 5; c++) {
      let k = s * (0.25 + c * 0.556), l = c % 2 ? 0.28 : 0.49, x = (j, f) => e(k + s * (j - 0.5) * (0.117 + 0.053 * Math.sin(f * Math.PI)), l + f * 0.328, 0.0031 * Math.sin(f * Math.PI) + 0.002);
      addMesh(i, makeSurfaceGrid(5, 12, x), HELMET_LINER_MAT), addTube(i, HELMET_SHELL_MAT, [0, 0.25, 0.5, 0.75, 1].map((j) => x(0.94, j)), 0.0038);
    }
    let r = [0.21, 0.36, 0.46, 0.54, 0.622, 0.71].map((c) => e(Math.PI + 0.14 * s, c, 0.0027));
    addTube(i, HELMET_LINER_MAT, r, 0.0046), addTube(i, GOGGLE_LENS_MAT, [0.63, 0.69, 0.76, 0.85].map((c) => e(Math.PI + 0.46 * s, c, 0.0019)), 0.0027), addSphere(i, HELMET_LINER_MAT, s * 0.091, 0.002, -0.003, 0.021, 0.063, 0.05), addSphere(i, HELMET_SHELL_MAT, s * 0.104, 0.002, -0.003, 0.016, 0.064, 0.053), addTube(i, HELMET_LINER_MAT, [bikeVec3(s * 0.092, 0.021, -0.054), bikeVec3(s * 0.092, -0.008, -0.021), bikeVec3(s * 0.071, -0.046, -0.032), bikeVec3(0, -0.076, -0.049)], 0.0103);
    let u = addCylinderBetween(i, HELMET_LINER_MAT, bikeVec3(0.105 * s, 0.032, -0.032), bikeVec3(0.133 * s, 0.032, -0.032), 0.013, 0.013, 16);
    addCylinderBetween(i, ZIPPER_METAL_MAT, bikeVec3(0.133 * s, 0.032, -0.032), bikeVec3(0.136 * s, 0.032, -0.032), 0.007, 0.007, 6);
    let a = (c, k) => e((1.37 + 0.66 * c + 0.103 * k) * s, 0.692 + k * (0.053 + 0.059 * Math.sin(c * Math.PI)) - 0.159 * c, 0.0034);
    addMesh(i, makeSurfaceGrid(18, 6, a), HELMET_LINER_MAT), addTube(i, HELMET_SHELL_MAT, Array.from({ length: 10 }, (c, k) => a(k / 9, 0)), 0.00225);
    for (let c = 0;c < 5; c++)
      addTube(i, HELMET_SHELL_MAT, [a(0.4 + c * 0.087, 0.02), a(0.4 + c * 0.087, 0.52), a(0.4 + c * 0.087, 0.99)], 0.00163, 4);
  }
  buildBrakeRotor(i, HELMET_LINER_MAT, HELMET_VISOR_MAT, GOGGLE_LENS_MAT), buildWheelAssembly(i, HELMET_SHELL_MAT, HELMET_LINER_MAT, HELMET_VISOR_MAT, ZIPPER_METAL_MAT), addTube(i, HELMET_LINER_MAT, Array.from({ length: 64 }, (s, r) => e(TAU * r / 64, 1)), 0.0052, 8, true);
  let t = (s, r) => {
    let u = (s - 0.5) * 2.788;
    return bikeVec3(0.122 * Math.sin(u), 0.09 + 0.019 * r - 0.043 * u * u, -0.029 - 0.117 * Math.cos(u) - r * 0.089 * (1 - 0.483 * u * u));
  };
  addMesh(i, makeSurfaceGrid(44, 8, t), HELMET_SHELL_MAT), addTube(i, HELMET_LINER_MAT, Array.from({ length: 39 }, (s, r) => t(r / 38, 1)), 0.004), addTube(i, GOGGLE_LENS_MAT, Array.from({ length: 13 }, (s, r) => t(0.721 + r * 0.015, 1)), 0.0024);
  let o = (s, r) => {
    let u = (s - 0.5) * 2.24;
    return bikeVec3(0.11 * Math.sin(u), 0.032 + (r - 0.5) * 0.064 * (1 - 0.17 * u * u) + 0.024 * (1 - r) * Math.exp(-u * u * 39), -0.023 - 0.105 * Math.cos(u));
  }, m = makeStandardMaterial(8616299, 0.124, 0.396, { side: THREE.DoubleSide, transparent: true, opacity: 0.462, depthWrite: false, envMapIntensity: 1.319 });
  for (let s of [0, 1])
    addTube(i, STRAP_BUCKLE_MAT, Array.from({ length: 35 }, (r, u) => o(u / 34, s)), 0.0064);
  for (let s of [0, 1])
    addTube(i, STRAP_BUCKLE_MAT, [0, 0.5, 1].map((r) => o(s, r)), 0.0066);
  for (let s of [-1, 1])
    addBox(i, HELMET_LINER_MAT, s * 0.101, 0.029, -0.069, 0.023, 0.042, 0.018, 0.006).rotation.y = -s * 0.78, addBox(i, GOGGLE_LENS_MAT, s * 0.112, 0.029, -0.067, 0.005, 0.021, 0.005, 0.002);
  mergeGroupByMaterial(i), addMesh(n, makeSurfaceGrid(42, 16, o), m).castShadow = false;
}
function buildVisorAndVents(n, i) {
  let e = addGroup(n), t = addGroup(e);
  addSphere(t, TROUSERS_SEAT_MAT, 0, 0.029, 0.036, 0.049, 0.026, 0.059), addSphere(t, HELMET_SHELL_MAT, 0, 0.023, 0.005, 0.048, 0.023, 0.035);
  for (let k = 0;k < 3; k++) {
    let l = (k - 1) * 0.019;
    addTube(t, HELMET_LINER_MAT, [bikeVec3(l, 0.052, 0.022), bikeVec3(l + 0.001, 0.053, 0.038), bikeVec3(l + 0.003, 0.05, 0.052)], 0.0028);
  }
  addTube(t, TROUSERS_MAIN_MAT, [bikeVec3(0.042 * i, 0.021, 0.05), bikeVec3(0.046 * i, 0.03, 0.032), bikeVec3(0.045 * i, 0.029, 0.008), bikeVec3(0.037 * i, 0.024, -0.004)], 0.0037), addSphere(t, GLOVE_PALM_MAT, 0.007 * i, 0.037, 0.081, 0.044, 0.036, 0.034), addBox(t, HELMET_LINER_MAT, 0.006 * i, 0.044, 0.079, 0.084, 0.044, 0.037, 0.013), addBox(t, HELMET_VISOR_MAT, 0.021 * i, 0.066, 0.079, 0.029, 0.002, 0.013);
  for (let k = 0;k < 3; k++)
    addBox(t, HELMET_LINER_MAT, (0.012 + k * 0.007) * i, 0.067, 0.079, 0.003, 0.0016, 0.011);
  addTube(t, TROUSERS_SEAT_MAT, [bikeVec3(-0.022 * i, 0.017, 0.058), bikeVec3(-0.04 * i, -0.003, 0.033), bikeVec3(-0.034 * i, -0.029, 0.014), bikeVec3(-0.012 * i, -0.025, -0.008)], 0.0148, 10);
  for (let k = 1;k <= 3; k++) {
    let l = i * (k - 1.6) * 0.021;
    addTube(t, GLOVE_PALM_MAT, [bikeVec3(l, 0.031, 0.011), bikeVec3(l, 0.024, -0.014), bikeVec3(l, 0.001, -0.029), bikeVec3(l, -0.022, -0.015), bikeVec3(l, -0.027, 0.001)], 0.011, 10), addSphere(t, HELMET_SHELL_MAT, l, 0.032, 0.002, 0.009, 0.012, 0.014), addTube(t, TROUSERS_MAIN_MAT, [bikeVec3(l, 0.017, -0.034), bikeVec3(l, 0.008, -0.038), bikeVec3(l, 0.001, -0.038)], 0.003);
  }
  for (let k = 0;k < 3; k++)
    addTube(t, HELMET_SHELL_MAT, [bikeVec3((k - 1) * 0.017, 0.053, 0.041), bikeVec3((k - 1) * 0.019, 0.051, 0.023), bikeVec3((k - 1) * 0.021, 0.042, 0.006)], 0.0035);
  mergeGroupByMaterial(t);
  let o = bikeVec3(-i * 0.032, 0.026, -0.0103), m = addSphere(e, GLOVE_PALM_MAT, ...o, 0.013, 0.012, 0.014), s = addSphere(e, GLOVE_PALM_MAT, 0, 0, 0, 0.0114, 0.0126, 0.0125), r = addSphere(e, HELMET_LINER_MAT, 0, 0, 0, 0.0092, 0.0061, 0.0075), u = addSphere(e, GLOVE_PALM_MAT, 0, 0, 0, 0.0109, 0.0106, 0.0102), a = addSphere(e, GLOVE_PALM_MAT, 0, 0, 0, 0.0095, 0.0094, 0.0093), c = [0.011, 0.0102, 0.0094].map((k, l) => {
    let x = addGroup(e);
    if (addCylinderBetween(x, TROUSERS_SEAT_MAT, bikeVec3(0, 0, -0.5), bikeVec3(0, 0, 0.5), k + 0.0016, k - 0.00047, 16), l !== 2)
      for (let j of [-0.178, -0.059, 0.063])
        addCylinderBetween(x, GLOVE_PALM_MAT, bikeVec3(0, 0, j), bikeVec3(0, 0, j + 0.049), k + 0.0016, k + 0.0016, 15);
    return (j, f) => {
      let h = f.clone().sub(j);
      x.position.copy(j).lerp(f, 0.5), x.scale.z = h.length(), x.quaternion.setFromUnitVectors(FORWARD, h.normalize());
    };
  });
  return (k, l) => {
    e.quaternion.copy(k.bar), e.position.copy(k.palms[l]);
    let { proximal: x, curve: j, tip: f } = attachBoneMesh(i, k.mode.brake);
    c[0](o, x), c[1](x, j), c[2](j, f), s.position.copy(x), u.position.copy(j), a.position.copy(f), r.position.copy(x).add(bikeVec3(0, 0.008, -0.004));
  };
}
function attachBoneMesh(n, i) {
  let e = bikeVec3(-n * 0.032, 0.026, -0.0103), t = buildPedal(n, i).sub(bikeVec3(0.333 * n, 0.107, 0.035)), o = t.clone().add(bikeVec3(0, 0.001, -0.0179)), m = t.clone().add(bikeVec3(0.00064 * n, -0.0179, -0.0024)), s = solveTwoBoneIK(e, o, bikeVec3(0.032 * n, 0.599, -0.791), 0.046, 0.044);
  return { base: e, contact: t, proximal: s, curve: o, tip: m };
}
function buildSkinnedLimbs(n) {
  let i = addGroup(n);
  buildTyreTread(i, GLOVE_PALM_MAT, TROUSERS_MAIN_MAT, HELMET_VISOR_MAT, HELMET_LINER_MAT, GLOVE_BACK_MAT), addBox(i, GLOVE_PALM_MAT, 0, 0.032, 0.167, 0.311, 0.172, 0.095, 0.044);
  for (let e of [-1, 1]) {
    addTube(i, TROUSERS_SEAT_MAT, [bikeVec3(e * 0.077, 0.038, 0.251), bikeVec3(e * 0.119, 0.074, 0.236), bikeVec3(e * 0.16, 0.079, 0.173), bikeVec3(e * 0.196, 0.036, 0.088)], 0.009, 8);
    for (let t = 0;t < 5; t++)
      addBox(i, GLOVE_PALM_MAT, e * (0.061 + t * 0.019), 0.078, 0.207, 0.012, 0.024, 0.044, 0.002).rotation.y = 0.18 * e;
    addSphere(i, HELMET_SHELL_MAT, 0.161 * e, 0.074, 0.154, 0.021, 0.022, 0.035), addBox(i, HELMET_VISOR_MAT, 0.161 * e, 0.093, 0.149, 0.032, 0.006, 0.028, 0.002);
  }
  addBox(i, GOGGLE_STRAP_MAT, 0, 0.025, 0.201, 0.285, 0.148, 0.096, 0.045), addBox(i, GOGGLE_FOAM_MAT, 0, 0.027, 0.235, 0.203, 0.12, 0.064, 0.031), addTube(i, GLOVE_BACK_MAT, [bikeVec3(-0.131, 0.012, 0.234), bikeVec3(-0.083, 0.081, 0.258), bikeVec3(0, 0.089, 0.256), bikeVec3(0.083, 0.081, 0.258), bikeVec3(0.133, 0.012, 0.234)], 0.0046), addBox(i, TROUSERS_SEAT_MAT, 0, 0.042, 0.268, 0.073, 0.03, 0.004, 0.002);
  for (let e of [-1, 1])
    addBox(i, HELMET_VISOR_MAT, e * 0.009, 0.042, 0.272, 0.025, 0.004, 0.005).rotation.z = -0.785 * e, addBox(i, GLOVE_PALM_MAT, e * 0.102, 0.036, 0.247, 0.023, 0.133, 0.012, 0.003), addBox(i, HELMET_SHELL_MAT, e * 0.102, 0.039, 0.254, 0.029, 0.041, 0.014, 0.003), addBox(i, GLOVE_BACK_MAT, e * 0.102, 0.043, 0.263, 0.017, 0.008, 0.006), addBox(i, HELMET_LINER_MAT, 0.152 * e, 0.021, 0.136, 0.089, 0.088, 0.116, 0.039), addTube(i, GLOVE_BACK_MAT, [bikeVec3(e * 0.104, 0.083, 0.162), bikeVec3(e * 0.14, 0.065, 0.201), bikeVec3(e * 0.165, 0.014, 0.189)], 0.0041);
  return addTube(i, HELMET_VISOR_MAT, [bikeVec3(0.072, 0.081, 0.26), bikeVec3(0.087, 0.055, 0.267), bikeVec3(0.082, 0.036, 0.267)], 0.0031), mergeGroupByMaterial(i);
}
function buildBikeAndRider(n) {
  let i = addGroup(n), e = buildFrontFork(i), t = buildRiderHead(i), o = buildSkinnedLimbs(i), m = addGroup(i), s = addGroup(i), r = [], u = [], a = [];
  addSphere(m, JACKET_LINING_MAT, 0, -0.031, 0.066, 0.136, 0.07, 0.131), addSphere(m, JACKET_BASE_MAT, 0, 0.001, 0.038, 0.132, 0.066, 0.126), addTube(m, JACKET_LINING_MAT, [bikeVec3(-0.124, -0.026, 0.018), bikeVec3(-0.111, 0.021, 0.103), bikeVec3(0, 0.01, 0.179), bikeVec3(0.11, 0.027, 0.093), bikeVec3(0.122, -0.03, 0.024)], 0.0169), addTube(m, COLLAR_FABRIC_MAT, [bikeVec3(-0.117, -0.026, 0.104), bikeVec3(0, -0.013, 0.191), bikeVec3(0.117, -0.026, 0.105)], 0.0037), addSphere(m, TROUSERS_SEAT_MAT, 0, 0.044, 0, 0.093, 0.052, 0.086), addSphere(s, TROUSERS_MAIN_MAT, 0, -0.034, 0, 0.185, 0.118, 0.137);
  let c = [[0, 0.174, 0.133], [0.029, 0.194, 0.143], [0.063, 0.193, 0.141], [0.183, 0.185, 0.144], [0.281, 0.174, 0.14], [0.552, 0.174, 0.142], [0.722, 0.202, 0.137], [0.811, 0.214, 0.122], [0.941, 0.158, 0.112], [1, 0.084, 0.093]], k = [buildLimbSleeve(i, "shell", 72, 68, [JACKET_SHELL_MAT, JACKET_LINING_MAT, TROUSERS_SEAT_MAT, COLLAR_FABRIC_MAT], (x) => x < 0.029 ? 2 : x < 0.13 || x > 0.914 ? 1 : x > 0.791 && x < 0.811 ? 3 : 0, (x, j, f) => {
    let h = x * 1.072 - 0.072, Z = j.bones.hip, y = j.bones.spine01, d = Z.q.clone().slerp(y.q, bikeSmoothstep(0, 0.733, x)), V = h < 0.71 ? Z.goal.clone().lerp(y.goal, h / 0.71) : y.goal.clone().lerp(j.points.neck01, (h - 0.71) / 0.29);
    V.addScaledVector(bikeVec3(0, 0, 1).applyQuaternion(d), 0.028 * Math.sin(Math.PI * h));
    let [M, p] = buildGloveCuff(x, c), K = p + 0.0048 * Math.sin(f.t * 3.431 + 0.917 * Math.sin(f.t * 1.417)) * bikeSmoothstep(0.32, 0.68, x);
    return [V, bikeVec3(M, 0, 0).applyQuaternion(d), bikeVec3(0, 0, K).applyQuaternion(d), 0.018 + 0.013 * (1 - x), x * 2 + f.mode.compress * 0.72];
  })];
  for (let x of [-1, 1]) {
    k.push(buildRiderHands(i, x, true), buildRiderHands(i, x, false)), a.push(buildVisorAndVents(i, x)), u.push(buildRiderTorso(i, x));
    let j = addGroup(i);
    addSphere(j, GLOVE_PALM_MAT, 0, -0.011, -0.023, 0.074, 0.119, 0.067), addSphere(j, STRAP_BUCKLE_MAT, 0, -0.019, -0.062, 0.068, 0.084, 0.039), addSphere(j, HELMET_LINER_MAT, 0, -0.011, -0.047, 0.07, 0.097, 0.049), addSphere(j, HELMET_SHELL_MAT, 0, -0.026, -0.071, 0.063, 0.071, 0.036);
    for (let f = 0;f < 3; f++)
      addBox(j, HELMET_LINER_MAT, 0, -0.015 - f * 0.017, -0.107 + f * 0.0017, 0.05, 0.007, 0.008, 0.003);
    addBox(j, GLOVE_PALM_MAT, 0.065 * x, -0.024, -0.032, 0.018, 0.112, 0.038, 0.009), addBox(j, STRAP_BUCKLE_MAT, 0.072 * x, -0.022, -0.042, 0.011, 0.078, 0.031, 0.005);
    for (let f = 0;f < 4; f++) {
      let h = 0.006 - 0.015 * f;
      addBox(j, HELMET_SHELL_MAT, 0.077 * x, h, -0.041, 0.004, 0.006, 0.029, 0.002).rotation.x = 0.23;
    }
    for (let f of [-1, 1])
      addCylinderBetween(j, HELMET_VISOR_MAT, bikeVec3(0.058 * x, -0.022 + 0.046 * f, -0.041), bikeVec3(0.074 * x, -0.022 + 0.046 * f, -0.041), 0.004, 0.0038, 6);
    addTube(j, TROUSERS_MAIN_MAT, [bikeVec3(0.057 * x, -0.073, -0.038), bikeVec3(0.048 * x, -0.102, -0.007), bikeVec3(0.017 * x, -0.106, 0.013)], 0.0046), r.push(mergeGroupByMaterial(j));
  }
  let l = (x, j) => {
    x.quaternion.copy(j.q), x.position.copy(j.goal);
  };
  return { root: i, move(x) {
    let j = riderBodyOffset(x);
    i.position.copy(x.origin), i.quaternion.copy(x.axis), e(x, j), l(s, j.bones.hip), l(t, j.bones.head), l(o, j.bones.hip), l(m, j.bones.neck01), o.translateY(0.084 - 0.012 * x.mode.impact + 0.003 * Math.sin(x.t * 12.168) * j.active + 0.003 * Math.cos(x.t * 14.37)), o.rotateX(0.014 * Math.sin(x.t * 8.32) - 0.062 * x.mode.impact - 0.037 * x.mode.air), o.rotateY(0.021 * j.turning);
    for (let f = 0;f < 2; f++) {
      a[f](x, f), u[f].position.copy(x.steps[f]), u[f].quaternion.copy(j.shoes[f]);
      let h = f ? "R" : "L", Z = j.points["knee" + h], y = Z.clone().sub(j.points["ankle" + h]).normalize();
      r[f].position.copy(Z), r[f].quaternion.setFromUnitVectors(UP, y).multiply(eulerQuat(0.312, f ? -0.08 : 0.08, 0));
    }
    for (let f of k)
      f(x, j);
    return j;
  } };
}

export { buildBikeAndRider };
