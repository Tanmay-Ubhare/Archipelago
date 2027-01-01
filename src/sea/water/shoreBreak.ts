import { InstancedMesh, Mesh, MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three'

// Signed distance is positive offshore. One phase follows the crest onto
// dry land and back, with a longer return than the initial rush uphill.
export const shoreBreak = /* glsl */ `
struct Wash {
  float wet;
  float film;
  float foam;
  float crest;
};

Wash shoreWash(vec2 p, float d, float time, sampler2D noiseMap) {
  float bank = texture2D(noiseMap, p / 98.).b;
  float curl = texture2D(noiseMap, p / 32. + time * vec2(.005,-.004)).b;
  vec4 lace = texture2D(noiseMap, p / 9. + time * vec2(.013,.006));
  float phase = fract(time / 4.8 + p.x*.018 + p.y*.012 + .29*bank);
  float energy = smoothstep(.17,.78,bank*.64 + curl*.36);
  float reach = .49 + .54*energy + .46*(curl-.5);
  float runup = smoothstep(.32,.57,phase) * (1. - smoothstep(.58,.97,phase));
  float edge = -.095 + .17*curl - runup * reach;
  float gap = d - edge + .25*(lace.b-.5) + .06*sin(dot(p,vec2(3.7,2.6)) + time*1.6);
  float aa = clamp(fwidth(d)*.68,.016,.105);
  float film = smoothstep(-aa,.035+aa,gap);
  float drying = .48 + .52*smoothstep(.0,.36,phase) - smoothstep(.36,.56,phase)
    + .48*smoothstep(.57,.98,phase);
  float wet = smoothstep(-reach-.4,-reach+.12,d + .11*(lace.b-.5) - .21*drying);
  wet *= 1. - .30 * drying;
  float rim = film * (1. - smoothstep(.08,.22+aa,gap));
  float bubbles = (1. - smoothstep(.04,.17,lace.a)) * smoothstep(.15,.58,lace.b);
  float wash = film * (1. - smoothstep(.16,.58+.38*curl,gap));
  float foam = rim + wash * (.19 + .54*bubbles + .39*lace.b);
  foam *= .78 + .22*smoothstep(.18,.38,phase) - .49*smoothstep(.57,.84,phase)
    + .27*smoothstep(.86,1.,phase);

  // A broken crest travels towards the beach. Small fragments hang
  // behind it as the face collapses into the shallows.
  float front = 2.3 - 5.7*phase + .96*(curl-.5) + .24*(lace.b-.5);
  float activeWave = smoothstep(.0,.14,phase) * (1. - smoothstep(.32,.44,phase))
    * smoothstep(.25,.61,.62*curl + .22*bank + .16*lace.b);
  float offset = d - front;
  float lip = 1. - smoothstep(.035,.12+aa,abs(offset));
  lip *= .18 + .82 * smoothstep(.22,.54,lace.b + .12*bubbles);
  float spray = smoothstep(.03,.14,offset) * (1. - smoothstep(.17,.62,offset));
  float crest = activeWave * (lip + spray * (bubbles*.82 + .21*lace.b));
  return Wash(wet,film,min(1.,max(foam,crest)),activeWave * exp(-7.*offset*offset));
}
`

// Only the shore's terrain faces receive water. Exclude instanced props
// and reject raised turf and cliff faces by height and sand pigment.
export function bindBeach(objects: readonly Object3D[], uniforms: ShaderMaterial['uniforms']) {
  for (const mesh of objects) {
    if (!(mesh instanceof Mesh) || mesh instanceof InstancedMesh ||
        !(mesh.material instanceof MeshStandardMaterial) || !mesh.material.vertexColors) continue
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.beachMask = uniforms.shore
      shader.uniforms.beachRegion = uniforms.region
      shader.uniforms.beachTime = uniforms.seconds
      shader.uniforms.beachNoise = uniforms.ripples
      shader.vertexShader = 'varying vec3 beachPoint;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        beachPoint = (modelMatrix * vec4(position,1.)).xyz;`)
      shader.fragmentShader = /* glsl */ `
        varying vec3 beachPoint;
        uniform sampler2D beachMask, beachNoise;
        uniform vec4 beachRegion;
        uniform float beachTime;
        ${shoreBreak}
      ` + shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        vec2 beachUV = (beachPoint.xz - beachRegion.xy) / beachRegion.zw;
        float shoreD = texture2D(beachMask,beachUV).r;
        Wash beach = shoreWash(beachPoint.xz,shoreD,beachTime,beachNoise);
        float sand = smoothstep(-.12,0.,beachPoint.y) * (1. - smoothstep(.29,.57,beachPoint.y))
          * smoothstep(.31,.73,diffuseColor.r) * smoothstep(.05,.23,diffuseColor.r-diffuseColor.b);
        float damp = beach.wet * sand;
        diffuseColor.rgb *= mix(vec3(1.),vec3(.64,.60,.61),damp);
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.32,damp);`)
        .replace('#include <opaque_fragment>', `
        outgoingLight = mix(outgoingLight,vec3(.32,.86,.77),beach.film*sand*.62);
        outgoingLight = mix(outgoingLight,vec3(1.22),beach.foam*sand);
        #include <opaque_fragment>`)
    }
  }
}
