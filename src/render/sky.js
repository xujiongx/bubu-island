import * as T from 'three';
import { TAU, cos, sin } from '../shared/math.js';
import { Sculpture } from './art.js';

export function sky(scene) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { night: { value: 0 } },
    vertexShader: `varying vec3 d;
    void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;
    uniform float night;
    void main(){
      vec3 v=normalize(d);float h=max(v.y,0.);
      vec3 c=mix(vec3(.83,.966,1.),vec3(.088,.51,.98),smoothstep(-.045,.27,h));
      c=mix(c,vec3(.038,.25,.81),smoothstep(.215,.68,h));
      float l=max(0.,dot(v,normalize(vec3(-.45,.37,-.79))));
      c+=vec3(1.,.82,.45)*.24*pow(l,22.)+vec3(1.,.8,.53)*.55*pow(l,360.);
      vec3 nc=mix(vec3(.18,.19,.45),vec3(.009,.018,.105),smoothstep(-.04,.33,h));
      c=mix(c,nc,night);
      c+=vec3(1.,.98,.8)*smoothstep(.9988,.999,l)*(1.-night);
      float moon=distance(v,normalize(vec3(.122,.206,-1.)));
      c+=night*vec3(1.,.94,.57)*((1.-smoothstep(.032,.0335,moon))+.29*exp(-23.*moon));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(360, 48, 24), mat);
  dome.renderOrder = -10;
  scene.add(dome);
  const rand = (() => {
    let i = 580;
    return () => Math.abs(sin(i++ * 136.297) * 1378.37) % 1;
  })();
  const clouds = new Sculpture();
  for (let i = 0; i < 34; i++) {
    const a = ((i + 0.2) * TAU) / 34,
      d = 125 + rand() * 63,
      y = 13 + rand() * 36,
      s = 2 + rand() * 5;
    for (let j = -3; j <= 3; j++) {
      const h = (1 - Math.abs(j) * 0.21) * s * (0.8 + rand() * 0.7);
      clouds.part(
        'leaf',
        0xffffff,
        sin(a) * d + j * s * 0.87 * cos(a),
        y + h * 0.52,
        -cos(a) * d + j * s * 0.87 * sin(a),
        1.48 * s,
        h,
        1.2 * s,
        0,
        -a,
      );
    }
  }
  const cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x98b4c3, fog: false });
  const cloud = clouds.mesh(false, cloudMat);
  cloud.receiveShadow = false;
  scene.add(cloud);
  const peaks = new Sculpture();
  for (let i = 0; i < 58; i++) {
    const a = ((i + 0.5) * TAU) / 58,
      d = 157 + rand() * 59 + (sin(a) > 0.68 ? 83 : 0),
      x = sin(a) * d,
      z = cos(a) * d;
    const h = 17 + rand() * 15 + (z < -90 ? 8 : 0),
      r = 22 + rand() * 14;
    const col = [0x5197a4, 0x5c9ca6, 0x519e93, 0x428caa][i % 4];
    peaks.part('leaf', col, x, -7, z, r, h + 6, r * 0.84, 0.06, a, 0.14);

    peaks.part('leaf', 0x58a699, x, -4, z, r * 1.3, h * 0.69, r);
  }
  const mountainMat = new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x7bb0cc });
  const mountains = peaks.mesh(false, mountainMat);
  mountains.receiveShadow = false;
  scene.add(mountains);
  const pts = [];
  for (let i = 0; i < 1500; i++) {
    const a = rand() * TAU,
      y = rand(),
      s = Math.sqrt(1 - y * y);
    pts.push(280 * sin(a) * s, 280 * y, 280 * cos(a) * s);
  }
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)),
    new T.PointsMaterial({
      color: 0xfff6d3,
      fog: false,
      transparent: true,
      size: 1.19,
      opacity: 0,
      depthWrite: false,
    }),
  );
  scene.add(stars);
  return (camera, time, night) => {
    dome.position.copy(camera.position);
    mat.uniforms.night.value = night;
    cloud.position.copy(camera.position);
    cloud.rotation.y = time * 0.0017;
    stars.position.copy(camera.position);
    stars.material.opacity = night;
    stars.visible = night > 0.02;
    cloudMat.emissiveIntensity = 0.88 - night * 0.77;
    cloudMat.color.setScalar(1 - 0.85 * night);
    cloud.visible = night < 0.5;
    mountainMat.emissiveIntensity = 1 - 0.86 * night;
    mountainMat.color.setScalar(1 - 0.54 * night);
  };
}
