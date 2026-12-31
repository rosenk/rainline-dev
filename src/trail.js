import * as THREE from "three";
import { mossAlbedoUrl, mudNormalUrl, trailDetailUrl, mudAlbedoUrl, rockNormalUrl, rockAlbedoUrl } from "./assets.js";
import { trailBank, BRIDGE_LIP_DISTANCE, trailPointXZ, vec3, distanceAtTime, smoothstep, headingAt, eulerQuat, trailElevation, lerp } from "./track.js";
import { bridgeGapMask, mergeGroupByMaterial, makeSurfaceGrid, farLeftBankOffset, applyRockShader, terrainPoint, addMesh, loadTexture, ROCK_NOISE_GLSL, cliffElevation, makePrng, addGroup, TAU, rightBankOffset, makeStandardMaterial, leftBankOffset, addBox } from "./geometry.js";

async function buildTrail(n, i = false) {
  let [e, t, o, m, s, r] = await Promise.all([rockAlbedoUrl, rockNormalUrl, trailDetailUrl, mudAlbedoUrl, mudNormalUrl, mossAlbedoUrl].map((I, R) => loadTexture(I, R === 0 || R === 3 || R === 5))), u = { value: new THREE.Vector3 }, a = { value: new THREE.Vector3 }, c = new Uint8Array(512), k = new THREE.DataTexture(c, 128, 1);
  k.minFilter = k.magFilter = THREE.LinearFilter, k.needsUpdate = true;
  let l = { value: 0 }, x = null;
  function j(I) {
    let R = Math.floor(I.u * 16), g = I.x, S = 1 - smoothstep(0.008, 0.066, I.lift), Y = x ? R - x.b : 128;
    if ((Y < 0 || Y >= 128) && (c.fill(0), Y = 1, x = null), Y > 0) {
      c.copyWithin(Y * 4, 0, (128 - Y) * 4);
      for (let _ = 0;_ < Y; _++) {
        let T = x ? Math.min(1, Math.max(0, ((R - _) / 16 - x.s) / Math.max(0.0001, I.u - x.s))) : 1;
        c[_ * 4] = Math.round(127.5 + 63 * lerp(x?.x ?? g, g, T)), c[_ * 4 + 1] = Math.round(255 * lerp(x?.push ?? S, S, T));
      }
      l.value = R, k.needsUpdate = true;
    }
    x = { x: g, b: R, s: I.u, push: S };
  }
  let f = makeStandardMaterial(16777215, 0.806, 0.017, { map: e, roughnessMap: o, normalMap: t, normalScale: new THREE.Vector2(0.65, 0.65) });
  f.onBeforeCompile = (I) => {
    I.uniforms.marks = { value: k }, I.uniforms.markHead = l, I.uniforms.rear = u, I.uniforms.front = a, I.uniforms.earth = { value: m }, I.uniforms.grit = { value: s }, I.uniforms.moss = { value: r }, I.fragmentShader = ROCK_NOISE_GLSL + `uniform sampler2D marks;uniform float markHead;uniform sampler2D earth,grit,moss;uniform vec3 front,rear;
` + I.fragmentShader.replace("#include <map_fragment>", `
   vec2 b=vMapUv;
   vec2 small=b*.419;
   vec3 stone=texture2D(map,small).rgb;
   vec3 dirt=texture2D(earth,small*.84).rgb;
   vec3 lichen=texture2D(moss,small).rgb*vec3(.413,.51,.337);
   float dim=f2(b*.37)*.47+f2(b*1.73)*.29+.17*f2(b*6.79)+.07*f2(b*27.3);
   float road=abs(b.x+.132*cos(b.y*.39)+.081*sin(.22*b.y));
   float verge=smoothstep(.978,1.512,road+.61*(dim-.5));
   float ramp=smoothstep(.024,.831,road+dim-.413);
   float rock=smoothstep(.359,.649,dim+.128*ramp);
   vec2 gridPos=vec2((b.x+.125*sin(.37*b.y))*.79,b.y*.986);
   vec2 crack=abs(fract(gridPos+.009*f2(b*4.77))-.5);
   float gap=1.-smoothstep(.0,.018,min(crack.x,crack.y));
   float wet=1.-smoothstep(.318,.648,dim+.087*rock);
   float hollow=smoothstep(.28,.6,f2(b*.74));
   float grey=dot(stone,vec3(.345,.552,.103));
   vec3 basalt=mix(stone,vec3(grey),.576)*vec3(.561,.601,.627);
   vec3 dirtRoad=mix(basalt,dirt*1.11,rock*.85);
   float gravel=dot(dirt,vec3(.251,.493,.256));
   vec2 r=b-rear.xy,f=b-front.xy;
   vec2 v=(r+f)*.5;
   float contact=exp(-134.*r.x*r.x-43.*r.y*r.y-13.*rear.z)+exp(-134.*f.x*f.x-43.*f.y*f.y-13.*front.z);
   float occl=exp(-4.65*v.x*v.x-1.561*v.y*v.y-1.3*(rear.z+front.z));
   float alpha=clamp(.41*contact+.297*occl,0.,.712);
   float weather=f2(vec2(b.x*.837+.69*b.y,b.y*.44));
   // Basalt weathers into the edge of the washout. Protect the wheel
   // corridor, keep the wet wheel mark and sharp mineral seams separate.
   float span=b.y-${BRIDGE_LIP_DISTANCE.toFixed(5)};
   float margins=1.-smoothstep(.06,1.08,min(abs(span-.491),abs(span-3.98)));
   float slopeFlake=f2(b*17.82);
   float split=1.-smoothstep(.013,.083,abs(.387-f2(b*vec2(1.47,3.98)+slopeFlake*.117)));
   float loadEdge=margins*split*(1.-smoothstep(.02,.141,fwidth(b.y)));
   dirtRoad*=mix(vec3(1.),vec3(.764,.691,.625),margins*.537);
   dirtRoad*=1.-loadEdge*.521;
   dirtRoad+=vec3(.044,.045,.049)*loadEdge*smoothstep(.57,.831,slopeFlake);
   wet=mix(wet,min(1.,wet+.122*weather),1.-smoothstep(1.87,6.42,abs(span-8.42)));
   float back=markHead-b.y*16.;
   vec2 tyre=texture2D(marks,vec2((back+.5)/128.,.5)).rg;
   float lateral=b.x-(tyre.x*255.-127.5)/63.;
   float treadDetail=1.-smoothstep(.007,.036,fwidth(b.y));
   float treadLug=smoothstep(.22,.39,abs(fract(b.y*17.+abs(lateral)*7.)-.5));
   float lineWidth=.034+.008*treadLug*treadDetail+.005*(slopeFlake-.5);
   float print=(1.-smoothstep(lineWidth-.011,lineWidth+.008+fwidth(b.x),abs(lateral)))*tyre.y
     *smoothstep(-2.,1.,back)*(1.-smoothstep(80.,120.,back));
   wet=mix(wet,.947,.64*print);
   dirtRoad*=1.-print*(.147+.126*treadLug*treadDetail);
   float wash=smoothstep(.35,.91,weather*.662+dim*.47);
   dirtRoad*=mix(vec3(.692,.756,.772),vec3(1.13,1.019,.981),wash);
   diffuseColor.rgb=mix(dirtRoad,lichen,verge*.86)*(1.-.299*wet)*(1.-.44*gap*hollow)*(1.+.179*ramp)*(1.-alpha);
 `).replace("#include <roughnessmap_fragment>", `
  float roughnessFactor=clamp((texture2D(roughnessMap,small).g*.56+.236)*(1.-.707*wet)+verge*.197+alpha*.345+.152*margins,.148,.92);
 `).replace("#include <normal_fragment_maps>", `
   vec3 mapN=mix(texture2D(normalMap,small).xyz,texture2D(grit,small*.84).xyz,rock)*2.-1.;
   mapN.xy*=.534-.341*wet+.139*verge;
   normal=normalize(tbn*mapN);
 `);
  };
  let h = applyRockShader(makeStandardMaterial(16777215, 0.842, 0, { map: e, roughnessMap: o, normalMap: t, normalScale: new THREE.Vector2(0.846, 0.846), side: THREE.DoubleSide }), r), Z = applyRockShader(makeStandardMaterial(13160134, 0.758, 0, { map: e, normalMap: t, roughnessMap: o, normalScale: new THREE.Vector2(0.529, 0.529), side: THREE.DoubleSide }), r, true), y = [], d = cliffElevation, V = makePrng(5873), M = () => V() * 2 - 1;
  function p(I, R, g, S, Y) {
    let _ = [], T = makeSurfaceGrid(g, R, (b, W) => {
      let [z, G, L] = Y(b, W);
      return _.push(G, L), z;
    });
    return T.setAttribute("uv", new THREE.Float32BufferAttribute(_, 2)), addMesh(I, T, S);
  }
  function K(I, R = 6) {
    let g = [], S = [], Y = [], _ = 0, T = makePrng(I), O = [];
    for (let W = 0;W < R; W++) {
      let z = TAU * (W / R + T() * 0.046), G = 0.89 + 0.23 * T();
      O.push(vec3(Math.cos(z) * G, -T() * 0.168, Math.sin(z) * G));
    }
    for (let W = 0;W < R; W++) {
      let z = O[W], G = O[(W + 1) % R];
      for (let [L, A] of [[0.667, -43], [0.968, -14], [0.975, -8], [1, -5.7], [0.873, -5.41], [0.987, -5.13], [1.061, -3.1], [0.96, -2.36], [0.889, -2.294], [1, -2.187], [1.051, -1.37], [1, -0.423], [0.951, -0.161], [0.864, 0], [0.052, 0]])
        for (let s0 of [z, G])
          g.push(s0.x * L + 0.156 * Math.cos(A * 1.61 + s0.z + I) + 0.108 * Math.cos(A * 0.564 + I), s0.y + A + 0.127 * Math.cos(s0.z * 1.4 + A * 0.8 + I), s0.z * L + 0.157 * Math.sin(A * 0.94 + s0.x + I)), S.push(W * 1.319 + (s0 === G ? 0.68 : 0), s0.y * 0.41 + A * 0.357 + L * 0.349);
      for (let L = 0;L < 14; L++) {
        let A = _ + L * 2;
        Y.push(A, A + 2, A + 1, A + 1, A + 2, A + 3);
      }
      _ += 30;
    }
    let b = new THREE.BufferGeometry;
    return b.setAttribute("position", new THREE.Float32BufferAttribute(g, 3)), b.setAttribute("uv", new THREE.Float32BufferAttribute(S, 2)), b.setIndex(Y), b.computeVertexNormals(), b;
  }
  let q = Array.from({ length: 5 }, (I, R) => K(138 + R * 98, 5 + R % 3));
  for (let I = -40;I < 620; I += 20) {
    if (i && Math.abs(I + 10 - BRIDGE_LIP_DISTANCE) > 23)
      continue;
    let R = I + 20, g = addGroup(n), S = addGroup(g), Y = addGroup(g);
    (I < distanceAtTime(13.76) || R > distanceAtTime(31.311) && I < distanceAtTime(37.39)) && p(g, 92, 34, h, (b, W) => {
      let z = I + 20 * W, G = 1.026 + 13.54 * b, L = trailPointXZ(z, G);
      return L.y = d(z, G) - 1.046 * (1 - smoothstep(1.02, 1.97, G)) - smoothstep(12.615, 14.515, G) * 64, [L, G * 0.416, z * 0.483];
    });
    let _ = Array.from({ length: 5 }, () => []), T = I + 10;
    p(g, 260, 20, f, (b, W) => {
      let z = lerp(I, R, W), G = lerp(leftBankOffset(z), rightBankOffset(z), b);
      return [terrainPoint(z, G), G, z];
    });
    for (let b of [-1, 1])
      p(g, 114, 3, Z, (W, z) => {
        let G = lerp(I, R, z), L = b > 0 ? rightBankOffset(G) : leftBankOffset(G), A = terrainPoint(G, L, -2.21 * Math.abs(b > 0 ? W : 1 - W));
        return [A, G * 0.496, A.y * 0.52];
      });
    p(g, 87, 16, Z, (b, W) => {
      let z = lerp(I, R, W), G = lerp(farLeftBankOffset(z) - 1, leftBankOffset(z), b), L = trailPointXZ(z, G);
      return L.y = trailElevation(z) - 0.473 + 0.047 * Math.sin(G * 11 + z) * Math.cos(z * 4) + smoothstep(-2.51, -3.04, G) * (0.493 + 0.256 * Math.cos(G * 3.26 + z * 0.75) + 0.289 * Math.sin(z * 1.463 - G * 0.412) + 0.268 * Math.max(0, -G - 3)), [L, G * 0.663, z * 0.663];
    }), p(g, 139, 14, h, (b, W) => {
      let z = lerp(I, R, W), G = farLeftBankOffset(z) + 0.685 * Math.sin(z * 0.491) * Math.sin(b * 2.9) - b * 1.543 + 0.313 * Math.cos(29.3 * b + z * 0.724) - 0.456 * Math.sin(6.7 * b + 0.2 * z) * Math.cos(z * 0.91), L = trailPointXZ(z, G);
      return L.y = trailElevation(z) - 1.03 + b * (8.1 + 11.82 * smoothstep(distanceAtTime(10), distanceAtTime(13), z) + 2.4 * Math.sin(z * 0.191) + 1.2 * Math.cos(z * 0.384) + 0.441 * Math.cos(z * 1.181)), [L, z * 0.251, L.y * 0.247];
    }), p(g, 104, 4, h, (b, W) => {
      let z = lerp(I, R, W), G = rightBankOffset(z) - 0.336 + 0.176 * Math.sin(z * 0.742 + b), L = trailPointXZ(z, G);
      return L.y = trailElevation(z) - 0.423 - b * 147 - 2.278 * bridgeGapMask(z), [L, z * 0.276, L.y * 0.162];
    });
    for (let b of [-1, 1])
      for (let W = 0;W < 2; W++)
        for (let z = 0;z < 20; ) {
          let G = I + z, L = trailElevation(G), A = b < 0, s0 = (0.53 + 0.66 * V()) * (W ? 2.45 : 1), P = A ? farLeftBankOffset(G) - s0 * (W ? 0.974 : 0.286) : rightBankOffset(G) - s0 * (W ? 0.194 : 0.088), t0 = A ? W ? 5.7 + V() * 16 : 1.06 + 7 * V() : -(W ? 10.3 + V() * 4 : 0.732 + V() * 2.49);
          !A && Math.abs(G - distanceAtTime(50.44)) < 3.36 && (t0 -= 4.94), A && (t0 *= 0.81 + 0.34 * Math.sin(G * 0.168) + 0.158 * Math.cos(G * 0.327), P -= 0.263 + 0.176 * Math.cos(G * 0.791));
          let k0 = trailPointXZ(G, P);
          k0.y = L + t0;
          let r0 = eulerQuat(0.093 * M(), V() * TAU, b * 0.062 * M()), S0 = Math.floor(5 * V());
          _[S0].push(new THREE.Matrix4().compose(k0, r0, vec3(0.771 * s0, 1.04 + V() * 0.32, s0))), z += s0 * 1.27;
        }
    for (let b = 0;b < 5; b++) {
      let W = _[b];
      if (!W.length)
        continue;
      let z = new THREE.InstancedMesh(q[b], h, W.length);
      W.forEach((G, L) => z.setMatrixAt(L, G)), z.castShadow = z.receiveShadow = true, Y.add(z);
    }
    let O = S;
    if (BRIDGE_LIP_DISTANCE + 1.9 > I && BRIDGE_LIP_DISTANCE + 1.9 <= R) {
      let b = addGroup(g);
      for (let W = 0;W < 20; W++) {
        let z = BRIDGE_LIP_DISTANCE - 1.6 + W * 0.39, G = trailPointXZ(z, -2.337);
        G.y = trailElevation(z) - 1.557;
        let L = addBox(b, Z, ...G, 1.663, 2.644, 0.443, 0.045);
        L.rotation.y = -headingAt(z);
      }
      for (let W = 0;W < 34; W++) {
        let z = W % 2 ? 0.557 : 3.942, G = -1.38 + 2.781 * (((W >> 1) + 0.5) / 17), L = 0.567 + 0.356 * Math.cos(17.67 * G + 3.46 * z), A = BRIDGE_LIP_DISTANCE + z, s0 = trailPointXZ(A, G);
        s0.y = trailElevation(A) - 0.933 - 0.497 * L, addBox(b, h, ...s0, 0.168 + 0.087 * L, 1.264 + 0.178 * L, 0.25 + 0.08 * L, 0.028).rotation.set(-0.164 + 0.127 * L, -headingAt(A) + 0.239 * Math.sin(W * 7.31), 0.184 * Math.cos(W * 0.246));
      }
      mergeGroupByMaterial(b);
    }
    for (let b = I;b < R - 0.15; ) {
      let W = 0.68 + 0.61 * V(), z = b + W * 0.5;
      for (let G of [-2.633, leftBankOffset(z) - 0.126]) {
        let L = trailPointXZ(z, G);
        L.y = trailElevation(z) - 0.27 + 0.042 * M() + trailBank(z) * G * 0.225;
        let A = addBox(O, Z, ...L, 0.267 + 0.081 * V(), 0.585, W - 0.012, 0.038);
        A.rotation.order = "YXZ", A.rotation.set(-0.087 + 0.05 * M(), -headingAt(z) + 0.012 * M(), 0.074 * M());
      }
      b += W;
    }
    mergeGroupByMaterial(O), y.push({ z: g, near: S, edge: Y, centre: T });
  }
  return (I) => {
    j(I.rear), u.value.set(I.rear.x, I.rear.u, I.rear.lift), a.value.set(I.front.x, I.front.u, I.front.lift);
    for (let { z: R, near: g, edge: S, centre: Y } of y) {
      let _ = Math.abs(I.s - Y);
      R.visible = _ < 309, g.visible = _ < 145;
    }
  };
}

export { buildTrail };
