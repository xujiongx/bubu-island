import { Vector3 } from 'three';
// Layer zero also renders into water. Reserve this layer for small, view-only details.
export const mainView = 1;

// In tight spaces the camera cannot always move between the player and a wall.
// Keep an unobstructed sight line, feathering the edge with screen-space dithering.
export const focusPoint = { value: new Vector3() };
export function keepInView(shader) {
  shader.uniforms.focusPoint = focusPoint;
  shader.fragmentShader =
    'uniform vec3 focusPoint;\n' +
    shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `
    #include <clipping_planes_fragment>
    vec3 focus=(viewMatrix*vec4(focusPoint,1.)).xyz;
    vec3 ray=-vViewPosition;
    float fraction=dot(ray,focus)/dot(focus,focus);
    if(fraction<.99 && dot(ray-focus,viewMatrix[1].xyz)>-.89){
      float r=length(ray-focus*fraction);
      float cut=mix(2.02,1.04,fraction);
      float edge=smoothstep(cut,cut+.41,r);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(noise>=edge)discard;
    }`,
    );
}
