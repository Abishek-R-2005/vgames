import { Scene, MeshBuilder, ShaderMaterial, Vector3 } from "./babylon";
const vertex =
  "precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; uniform mat4 world; varying vec3 place; void main(){place=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}";
export function seascape(scene: Scene, round: number) {
  const sky = MeshBuilder.CreateSphere(
    "horizon",
    { diameter: 360, segments: 20 },
    scene,
  );
  const sm = new ShaderMaterial(
    "painted sky",
    scene,
    {
      vertexSource: vertex,
      fragmentSource: `precision highp float; varying vec3 place;uniform vec3 eye;uniform vec3 sun;uniform float day;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(place-eye);float h=max(d.y,0.);vec3 horizon=mix(vec3(.89,.60,.40),vec3(.79,.85,.76),day);vec3 top=mix(vec3(.16,.35,.47),vec3(.18,.52,.66),day);vec3 col=mix(horizon,top,pow(h,.42));vec2 uv=d.xz/max(.13,d.y+.14)*1.8;float f=noise(uv)*.5+noise(uv*2.1)*.29+noise(uv*4.1)*.14+noise(uv*8.)*.07;col=mix(col,vec3(.90,.81,.68),smoothstep(.49,.74,f)*.65*smoothstep(.0,.15,h));float glow=max(dot(d,sun),0.);col+=vec3(.54,.32,.12)*pow(glow,20.)+vec3(.8,.67,.42)*smoothstep(.997,.999,glow);gl_FragColor=vec4(col,1.);}`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "eye", "sun", "day"],
    },
  );
  sm.backFaceCulling = false;
  sm.disableDepthWrite = true;
  sky.material = sm;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sm.setFloat("day", round === 2 ? 1 : 0);
  sm.setVector3("sun", new Vector3(-0.69, 0.25, 0.64).normalize());
  const sea = MeshBuilder.CreateGround(
    "open sea",
    { width: 320, height: 320, subdivisions: 1 },
    scene,
  );
  sea.position.y = round === 1 ? -1.38 : -0.4;
  const wm = new ShaderMaterial(
    "tides",
    scene,
    {
      vertexSource: vertex,
      fragmentSource: `precision highp float; varying vec3 place;uniform float t;uniform vec3 eye;uniform float sailing;
 void main(){
   vec2 p=place.xz+vec2(0.,1.25*t*sailing);
   float a=sin(p.x*.48+p.y*.62+t*.8+sin(p.y*.55))*.36+sin(p.y*1.32+p.x*.18-t*1.4)*.15;
   float b=sin(p.y*2.9+p.x*.64+t*1.3+sin(p.x*2.1))*.17;
   vec3 n=normalize(vec3(a,1.,b)), v=normalize(eye-place);
   float f=pow(1.-max(0.,dot(v,n)),3.);
   float spec=pow(max(0.,dot(reflect(-normalize(vec3(-.69,.25,.64)),n),v)),36.);
   vec3 col=mix(vec3(.025,.24,.27),vec3(.33,.55,.56),f)+vec3(.76,.57,.32)*spec+vec3(.42,.56,.52)*smoothstep(.38,.53,a+b)*.22;
   float aft=13.5-place.z;
   float edge=abs(place.x)-(1.0+sqrt(max(0.,aft))*1.37+.10*max(0.,aft-18.));
   float breakers=exp(-abs(edge)*1.2)*smoothstep(0.,4.,aft)*(1.-smoothstep(18.,52.,aft));
   float trail=exp(-abs(place.x)*.30)*smoothstep(25.,29.,aft)*(1.-smoothstep(34.,65.,aft));
   col=mix(col,vec3(.76,.85,.77),sailing*(breakers+.5*trail)*smoothstep(-.35,.36,a+b));
   float fog=smoothstep(42.,150.,distance(place,eye));
   gl_FragColor=vec4(mix(col,vec3(.63,.67,.60),fog*.8),1.);
 }`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "t", "eye", "sailing"],
    },
  );
  sea.material = wm;
  wm.setFloat("sailing", round === 1 ? 1 : 0);
  sea.isPickable = false;
  return (time: number, eye: Vector3) => {
    sm.setVector3("eye", eye);
    wm.setVector3("eye", eye);
    wm.setFloat("t", time);
  };
}
