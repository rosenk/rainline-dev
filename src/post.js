import * as THREE from "three";
import { riderPose } from "./track.js";
import { applyFilmCamera } from "./camera.js";
import { closeFocusUniform, smoothRange, makeVec3 } from "./geometry.js";

var FULLSCREEN_VERT = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", makeUniform = (n) => ({ value: n });
function createPostPipeline(n, i, e) {
  let t = n.domElement.width, o = n.domElement.height, m = Math.ceil(t * 0.5), s = Math.ceil(o * 0.5), r = i.userData.horizon, u = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2), a = new THREE.PlaneGeometry(2, 2), c = new THREE.WebGLRenderTarget(t, o, { samples: window.__samples, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(t, o, THREE.UnsignedIntType) }), k = new THREE.WebGLRenderTarget(m, s, { type: THREE.HalfFloatType, depthBuffer: false }), l = [0, 1, 2].map((K) => new THREE.WebGLRenderTarget(Math.ceil(t / (4 * 2 ** K)), Math.ceil(o / (4 * 2 ** K)), { type: THREE.HalfFloatType, depthBuffer: false })), x = e.clone(), j = new THREE.Matrix4, f = new THREE.Matrix4, h = makeVec3(1, 1, 1), Z = { adjacent: makeUniform(j), intoBike: makeUniform(f), strength: makeUniform(0), depth: makeUniform(c.depthTexture), beauty: makeUniform(c.texture), texel: makeUniform(new THREE.Vector2(1 / t, 1 / o)), halfTexel: makeUniform(new THREE.Vector2(1 / m, 1 / s)), inverseClip: makeUniform(e.projectionMatrixInverse), c2w: makeUniform(e.matrixWorld), farShadow: makeUniform(null), lightView: makeUniform(r.shadow.matrix), mist: makeUniform(0), occluded: makeUniform(0), shadowing: makeUniform(k.texture) };
  function y(K, q, I) {
    let R = new THREE.Scene, g = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: I, vertexShader: FULLSCREEN_VERT, fragmentShader: q }), S = new THREE.Mesh(a, g);
    return S.frustumCulled = false, R.add(S), () => {
      n.setRenderTarget(K), n.render(R, u);
    };
  }
  let d = `
 varying vec2 v;
 uniform vec2 texel,halfTexel;
 uniform mat4 inverseClip;
 uniform sampler2D depth;
 vec3 unproject(vec2 uv){
 float z=texture2D(depth,uv).x*2.-1.;
 vec4 ray=inverseClip*vec4(uv*2.-1.,z,1.);
 return ray.xyz/ray.w;
 }
 `, V = y(k, d + `
 #include <packing>
 uniform sampler2D farShadow;
 uniform mat4 lightView,c2w;
 uniform float mist;
 float occlusion(vec3 p,vec3 n,vec2 origin,float radius){
  // Eight opposing pairs on a spiral, integrated across adjacent pixels in the final bilateral pass.
  float result=0.;
  vec2 dir=vec2(.787,.616);
  for(int j=0;j<16;j++){
     dir=mat2(-.73737,-.67549,.67549,-.73737)*dir;
     float a=(float(j)+.5)/16.;
     vec2 delta=texel*dir*(2.28+radius*a*a);
     vec3 d=unproject(origin+delta)-p;
     float r=dot(d,d);
     float facing=max(0.,dot(n,d)*inversesqrt(.0000001+r)-.088);
     result+=facing*max(0.,1.-r*.884);
  }
  return min(.652,result*.163)*(1.-smoothstep(42.,94.,-p.z));
 }
 void main(){
  vec2 uv=(floor(v/texel)+.5)*texel;
  vec3 p=unproject(uv);
  vec3 a=unproject(uv+vec2(texel.x,0.))-p,b=p-unproject(uv-vec2(texel.x,0.));
  vec3 c=unproject(uv+vec2(0.,texel.y))-p,d=p-unproject(uv-vec2(0.,texel.y));
  vec3 normal=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)+vec3(0,0,1e-10));
  float size=clamp(.318/(texel.y*max(.21,-p.z)),3.,64.);
  float contact=occlusion(p,normal,uv,size);
  vec3 ray=mat3(c2w)*normalize(p);
  vec3 start=(lightView*c2w[3]).xyz;
  float dist=min(length(p),58.);
  vec3 stepSize=(lightView*vec4(ray*dist,0.)).xyz;
  // In-scatter from a finite length of the view ray lit through the real animated shadow field.
  float air=0.;
  float dither=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int j=0;j<26;j++){
     float travel=(dither+float(j))*(1./26.);
     vec3 pt=start+stepSize*travel;
     float line=unpackRGBAToDepth(texture2D(farShadow,pt.xy));
     float transmission=smoothstep(-.00051,.00049,line-pt.z);
     air+=transmission*(1.-travel*.61);
  }
  float mu=max(0.,dot(ray,normalize(vec3(.782,.626,-.435))));
  float scattering=air*(1./26.)*dist*(.00121+mist*.00206)*(.811+3.717*pow(mu,4.));
  gl_FragColor=vec4(contact,scattering,-p.z,1.);
 }`, Z), M = l.map((K, q) => {
    let I = q ? l[q - 1] : c;
    return y(K, `
    varying vec2 v;
    uniform sampler2D image;uniform vec2 pixel;
    void main(){
      vec3 c=texture2D(image,v).rgb*4.;
      c+=(texture2D(image,v+pixel*vec2(-1.,1.)).rgb+texture2D(image,v+pixel*vec2(1.,1.)).rgb+
        texture2D(image,v+pixel*vec2(1.,-1.)).rgb+texture2D(image,v+pixel*vec2(-1.,-1.)).rgb)*1.5;
      c+=texture2D(image,v+pixel*vec2(-2.,0.)).rgb+texture2D(image,v+pixel*vec2(2.,0.)).rgb+
        texture2D(image,v+pixel*vec2(0.,-2.)).rgb+texture2D(image,v+pixel*vec2(0.,2.)).rgb;
      c/=14.;
      ${q === 0 ? "c=min(c,vec3(6.))*smoothstep(.463,1.32,dot(c,vec3(.3,.57,.13)));" : ""}
      gl_FragColor=vec4(c,1.);
    }`, { image: makeUniform(I.texture), pixel: makeUniform(new THREE.Vector2((q ? 1.57 : 1.482) / I.width, (q ? 1.57 : 1.482) / I.height)) });
  }), p = y(null, d + `
uniform sampler2D beauty,shadowing,halation,diffuseGlow;
uniform float mist,occluded,strength;
uniform mat4 adjacent,intoBike;
vec3 integrate(vec3 p){
  vec3 core=texture2D(beauty,v).rgb;
  if(strength<.001)return core;
  // Lock texture sampling to the athlete, spokes and grips. Only the
  // world, whose projection is actually represented by this matrix,
  // should travel during this portion of the exposure.
  vec3 local=(intoBike*vec4(p,1.)).xyz;
  vec3 outside=abs(local-vec3(.0,.632,-.18))-vec3(.472,1.097,1.08);
  float bg=smoothstep(.002,.143,max(outside.x,max(outside.y,outside.z)));
  if(bg<.001)return core;
  vec4 q=adjacent*vec4(p,1.);
  vec2 shift=(q.xy/q.w*.5+.5-v)/texel;
  float px=length(shift);
  if(px<.39)return core;
  vec2 move=shift/max(1.,px*.191);
  vec3 sum=core;
  float total=1.;
  for(int k=1;k<=3;k++){
    float stepLen=float(k)*.287;
    float w=1.088-.14*float(k);
    for(int d=-1;d<=1;d+=2){
      vec2 uv=v+texel*move*stepLen*float(d);
      float dz=abs(unproject(uv).z-p.z);
      float pass=w*(1.-smoothstep(.007,.062,dz/max(.01,-p.z)));
      sum+=texture2D(beauty,uv).rgb*pass;
      total+=pass;
    }
  }
  return mix(core,sum/total,bg*strength*smoothstep(.39,1.088,px)*.901);
}
void main(){
  vec3 viewPoint=unproject(v);
  vec3 rgb=integrate(viewPoint);
  float z=-viewPoint.z;
  float total=.001;
  vec2 shading=vec2(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 ij=vec2(float(i),float(j));
     vec3 a=texture2D(shadowing,v+ij*halfTexel*.886).rgb;
     float delta=abs(z-a.z)/(.046+.039*z);
     float weight=(1./(1.+delta*delta))*(1.-.336*dot(ij,ij));
     shading+=weight*a.xy;total+=weight;
  }
  shading/=total;
  // The projected shadows behind the moving cloud cannot land on the air.
  float trans=texture2D(beauty,v).a;
  shading.r*=mix(1.,trans*trans,occluded);
  rgb*=1.-shading.r*vec3(.938,.881,.772);
  rgb+=mix(vec3(1.,.943,.812),vec3(.447,.812,.931),mist)*shading.g;
  vec3 fog=texture2D(diffuseGlow,v).rgb*.044+texture2D(halation,v).rgb*.051;
  rgb+=fog*(.821+.483*mist);
  float luma=dot(rgb,vec3(.213,.715,.072));
  float warm=smoothstep(.35,1.38,luma);
  float mid=smoothstep(.045,.6,luma)*(1.-smoothstep(.96,1.88,luma));
  rgb=mix(vec3(luma),rgb,1.+.041*mid);
  rgb*=mix(vec3(.972,.995,1.029),vec3(1.019,1.01,.993),smoothstep(.085,1.12,luma));
  rgb*=.981+.038*mid;
  rgb+=vec3(.0017,.0024,.0032)*(1.-mid);
  rgb*=mix(vec3(.948,.992,1.023),vec3(1.018,1.009,.963),warm);
  vec2 d=v-.5;
  float stop=1.-.466*dot(d,d);
  rgb=pow(max(rgb,vec3(0.)),vec3(1.034))*stop;
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { ...Z, halation: makeUniform(l[1].texture), diffuseGlow: makeUniform(l[2].texture) });
  return (K, q = 0, I = false) => {
    if (Z.strength.value = I ? closeFocusUniform.value : 0, c.width !== n.domElement.width || c.height !== n.domElement.height) {
      let R = n.domElement.width, g = n.domElement.height;
      c.setSize(R, g), k.setSize(Math.ceil(R / 2), Math.ceil(g / 2)), l.forEach((S, Y) => S.setSize(Math.ceil(R / (4 * 2 ** Y)), Math.ceil(g / (4 * 2 ** Y)))), Z.texel.value.set(1 / R, 1 / g), Z.halfTexel.value.set(2 / R, 2 / g);
    }
    if (Z.occluded.value = q, Z.strength.value > 0.0009) {
      let g = riderPose(K);
      applyFilmCamera(x, riderPose(K + 0.000845)), j.copy(x.projectionMatrix).multiply(x.matrixWorldInverse).multiply(e.matrixWorld), f.compose(g.origin, g.axis, h).invert().multiply(e.matrixWorld);
    }
    if (n.setRenderTarget(c), !window.sceneSamples) {
      let R = n.getContext();
      window.sceneSamples = R.getParameter(R.SAMPLES);
    }
    n.render(i, e), Z.farShadow.value = r.shadow.map.texture, Z.mist.value = smoothRange(24.4, 26.67, K) * (1 - smoothRange(30.18, 32.01, K)), window.pass = { ...n.info.render }, V();
    for (let R of M)
      R();
    p();
  };
}

export { createPostPipeline };
