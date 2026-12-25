import { Color, GreaterDepth, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// Layer zero also renders into water. Reserve this layer for small, view-only details.
export const mainView = 1;

// Only draw the badge where opaque scenery is closer than the bear's face.
// Keep the walls, furniture and plants fully opaque and leave their depth intact.
export function addOcclusionBadge(rig) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: GreaterDepth,
    uniforms: { fur: { value: new Color(rig.white ? 0xfff8ef : 0xffc988) } },
    vertexShader: `varying vec2 p;
      void main() {
        p = 2. * uv - 1.;
        vec3 v = modelViewMatrix[3].xyz;
        v.xy += position.xy;
        // Test just in front of the fur, without moving the icon in screen space.
        v *= 1. - .72 / max(-v.z, .73);
        gl_Position = projectionMatrix * vec4(v, 1.);
      }`,
    fragmentShader: `varying vec2 p;
      uniform vec3 fur;
      void main() {
        vec2 q = vec2(abs(p.x), p.y);
        float face = length(q * vec2(.86,1.)) - .62;
        float ear = length(q - vec2(.49,.47)) - .19;
        float edge = min(face, ear);
        float aa = max(fwidth(p.x), .01);
        float eyes = length(q - vec2(.26,.02)) - .064;
        float nose = length(q - vec2(0.,-.13)) - .055;
        float outline = smoothstep(-aa, aa, max(edge, -min(eyes,nose)));
        vec3 color = mix(fur, vec3(.13,.054,.031), outline);
        color = mix(color, vec3(1.,.95,.76), smoothstep(.068-aa,.068+aa,edge));
        gl_FragColor = vec4(color, .86 * (1.-smoothstep(.12-aa,.12+aa,edge)));
        #include <colorspace_fragment>
      }`,
  });
  const badge = new Mesh(new PlaneGeometry(0.52, 0.52), material);
  badge.name = '遮挡提示';
  badge.layers.set(mainView);
  badge.position.y = 0.85;
  badge.raycast = () => {};
  rig.head.add(badge);
  return badge;
}
