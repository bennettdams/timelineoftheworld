import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NoBlending,
  PerspectiveCamera,
  RedFormat,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

/** Things on this layer are drawn after everything else, untouched by light and lens. For labels. */
export const LABEL_LAYER = 1

export type LensLook = {
  exposure?: number
  /** Size of the shading in corners and under objects, in scene units. */
  contact?: number
  contactStrength?: number
  /** Glow around very bright things such as fire. */
  bloom?: number
  saturation?: number
  contrast?: number
  /** Colour of the shadows and of the lights, close to 1. */
  shadowTint?: [number, number, number]
  lightTint?: [number, number, number]
}

const BLOOM_LEVELS = 5

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const DEPTH = /* glsl */ `
uniform sampler2D tDepth;
uniform mat4 uUnproject;
uniform vec2 uRange;
float viewZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return (uRange.x * uRange.y) / ((uRange.y - uRange.x) * d - uRange.y);
}
vec3 viewPosition(vec2 uv) {
  vec4 p = uUnproject * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}`

/**
 * Turns the light of the scene into a picture, the way a camera would: soft shading in corners,
 * glow around fire, a film-like range from dark to bright. Also outlines the highlighted part.
 */
export function Lens({ look, fine }: { look: LensLook; fine: boolean }) {
  const gl = useThree((state) => state.gl)
  const size = useThree((state) => state.size)
  const dpr = useThree((state) => state.viewport.dpr)
  const pipeline = useMemo(() => createPipeline(fine), [fine])
  useEffect(() => () => pipeline.dispose(), [pipeline])
  useEffect(() => {
    const pixels = gl.getDrawingBufferSize(new Vector2())
    pipeline.setSize(pixels.x, pixels.y, dpr)
  }, [pipeline, gl, size, dpr])
  useEffect(() => pipeline.setLook(look), [pipeline, look])

  // A priority above 0 replaces the normal drawing of the scene.
  useFrame(({ scene, camera }) => {
    gl.info.autoReset = false
    gl.info.reset()
    pipeline.render(gl, () => {
      camera.layers.set(0)
      gl.render(scene, camera)
    }, camera as PerspectiveCamera)

    const { background } = scene
    scene.background = null
    gl.autoClear = false
    gl.shadowMap.autoUpdate = false
    camera.layers.set(LABEL_LAYER)
    gl.render(scene, camera)
    camera.layers.set(0)
    gl.shadowMap.autoUpdate = true
    gl.autoClear = true
    scene.background = background
  }, 1)
  return null
}

function createPipeline(fine: boolean) {
  const scene = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1, UnsignedIntType) })
  const small = { type: UnsignedByteType, format: RedFormat, depthBuffer: false }
  const contact = [new WebGLRenderTarget(1, 1, small), new WebGLRenderTarget(1, 1, small)]
  const bloom = Array.from({ length: BLOOM_LEVELS }, () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter }))
  const quad = new FullScreenQuad()

  const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, options = {}) =>
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false, ...options })

  const camera = { tDepth: { value: scene.depthTexture }, uUnproject: { value: new Matrix4() }, uRange: { value: new Vector2() } }

  const occlude = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform vec2 uPixel;
    uniform float uRadius, uScale;
    ${DEPTH}
    // The flatter of the two neighbours belongs to the same surface.
    vec3 slope(vec3 p, vec2 step) {
      vec3 a = viewPosition(vUv + step) - p;
      vec3 b = p - viewPosition(vUv - step);
      return abs(a.z) < abs(b.z) ? a : b;
    }
    void main() {
      if (texture2D(tDepth, vUv).x >= 1.0) { gl_FragColor = vec4(1.0); return; }
      vec3 p = viewPosition(vUv);
      vec3 n = normalize(cross(slope(p, vec2(uPixel.x, 0.0)), slope(p, vec2(0.0, uPixel.y))));
      float spin = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float reach = min(uRadius * uScale / -p.z, 0.25);
      float sum = 0.0;
      for (int i = 0; i < SAMPLES; i++) {
        float t = (float(i) + 0.5) / float(SAMPLES);
        float angle = t * 6.2832 * 7.0 + spin;
        vec2 at = vUv + vec2(cos(angle) * uPixel.x / uPixel.y, sin(angle)) * reach * t;
        vec3 v = viewPosition(at) - p;
        float far = max(1.0 - dot(v, v) / (uRadius * uRadius), 0.0);
        sum += far * max(dot(normalize(v + 1e-5), n) - 0.12, 0.0);
      }
      gl_FragColor = vec4(vec3(clamp(1.0 - 2.2 * sum / float(SAMPLES), 0.0, 1.0)), 1.0);
    }`,
    { ...camera, uPixel: { value: new Vector2() }, uRadius: { value: 1 }, uScale: { value: 1 } },
    { defines: { SAMPLES: fine ? 18 : 9 } },
  )

  const smooth = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tContact;
    uniform vec2 uStep;
    ${DEPTH}
    void main() {
      float z = viewZ(vUv);
      float sum = 0.0, weight = 0.0;
      for (int i = -4; i <= 4; i++) {
        vec2 at = vUv + uStep * float(i);
        float w = exp(-float(i * i) / 9.0) * max(0.0, 1.0 - abs(viewZ(at) - z) * 14.0 / -z);
        sum += texture2D(tContact, at).r * w;
        weight += w;
      }
      gl_FragColor = vec4(vec3(sum / max(weight, 1e-4)), 1.0);
    }`,
    { ...camera, tContact: { value: null }, uStep: { value: new Vector2() } },
  )

  const shrink = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tInput;
    uniform vec2 uPixel;
    uniform float uThreshold;
    vec3 tap(float x, float y) {
      vec3 c = min(texture2D(tInput, vUv + uPixel * vec2(x, y)).rgb, vec3(30.0));
      return c * smoothstep(uThreshold, uThreshold * 2.0 + 1e-4, max(c.r, max(c.g, c.b)));
    }
    void main() {
      vec3 c = tap(0.0, 0.0) * 0.25;
      c += (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0)) * 0.125;
      c += (tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)) * 0.0625;
      gl_FragColor = vec4(c, 1.0);
    }`,
    { tInput: { value: null }, uPixel: { value: new Vector2() }, uThreshold: { value: 0 } },
  )

  const grow = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tInput;
    uniform vec2 uPixel;
    vec3 tap(float x, float y) { return texture2D(tInput, vUv + uPixel * vec2(x, y)).rgb; }
    void main() {
      vec3 c = tap(0.0, 0.0) * 4.0 + (tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, -1.0) + tap(0.0, 1.0)) * 2.0;
      c += tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0);
      gl_FragColor = vec4(c / 16.0, 1.0);
    }`,
    { tInput: { value: null }, uPixel: { value: new Vector2() } },
    { blending: AdditiveBlending },
  )

  const develop = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene, tContact, tBloom;
    uniform vec2 uPixel;
    uniform float uContact, uBloom, uSaturation, uContrast, uOutline, uFar;
    uniform vec3 uShadowTint, uLightTint;
    ${DEPTH}
    #include <tonemapping_pars_fragment>
    float marked(vec2 at) { return clamp((1.0 - texture2D(tScene, at).a) * 2.0, 0.0, 1.0); }
    void main() {
      vec4 light = texture2D(tScene, vUv);
      vec3 color = max(light.rgb, 0.0);
      // Haze hides the shading of distant corners. Bright things such as fire have none.
      float contact = mix(1.0, texture2D(tContact, vUv).r, uContact * (1.0 - smoothstep(uFar * 0.4, uFar, -viewZ(vUv))));
      contact = mix(contact, 1.0, smoothstep(1.5, 4.0, max(color.r, max(color.g, color.b))));
      color *= mix(vec3(contact), vec3(1.0), (1.0 - contact) * color * 0.35);
      color += texture2D(tBloom, vUv).rgb * uBloom;

      float self = marked(vUv);
      float edge = 0.0;
      if (uOutline > 0.0) {
        for (int i = 0; i < 12; i++) {
          float angle = float(i) * 0.5236;
          edge = max(edge, marked(vUv + vec2(cos(angle), sin(angle)) * uPixel * uOutline));
        }
        edge = clamp(edge - self, 0.0, 1.0);
      }
      color *= 1.0 + self * 0.35;

      color = AgXToneMapping(color);
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luma), color, uSaturation);
      // Pivot contrast at middle grey. A linear offset would clip the grain in dark wood and metal.
      color *= pow(max(luma, 0.001) / 0.18, uContrast - 1.0);
      color *= mix(uShadowTint, uLightTint, smoothstep(0.02, 0.5, luma));
      vec2 off = vUv - 0.5;
      color *= 1.0 - dot(off, off) * 0.42;
      color = mix(max(color, 0.0), vec3(1.0), edge * 0.95);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
      // A trace of grain also prevents visible bands in the sky.
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
    }`,
    {
      ...camera,
      tScene: { value: scene.texture },
      tContact: { value: contact[0].texture },
      tBloom: { value: bloom[0].texture },
      uPixel: { value: new Vector2() },
      uContact: { value: 1 },
      uBloom: { value: 0 },
      uSaturation: { value: 1 },
      uContrast: { value: 1 },
      uShadowTint: { value: [1, 1, 1] },
      uLightTint: { value: [1, 1, 1] },
      uOutline: { value: 0 },
      uFar: { value: 100 },
      toneMappingExposure: { value: 1 },
    },
  )

  const draw = (gl: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) => {
    gl.setRenderTarget(target)
    quad.material = material
    quad.render(gl)
  }
  const textureSize = (texture: Texture) => texture.image as { width: number; height: number }

  return {
    setSize(width: number, height: number, dpr: number) {
      scene.setSize(width, height)
      const half = [Math.ceil(width / 2), Math.ceil(height / 2)]
      contact.forEach((target) => target.setSize(half[0], half[1]))
      bloom.forEach((target, i) => target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))))
      occlude.uniforms.uPixel.value.set(1 / half[0], 1 / half[1])
      develop.uniforms.uPixel.value.set(1 / width, 1 / height)
      develop.uniforms.uOutline.value = 2 * dpr
    },
    setLook(look: LensLook) {
      const { exposure = 1, contact = 0.6, contactStrength = 1, bloom = 0.06, saturation = 1.18, contrast = 1.1 } = look
      develop.uniforms.toneMappingExposure.value = exposure
      develop.uniforms.uContact.value = contactStrength
      develop.uniforms.uBloom.value = bloom
      develop.uniforms.uSaturation.value = saturation
      develop.uniforms.uContrast.value = contrast
      develop.uniforms.uShadowTint.value = look.shadowTint ?? [0.97, 0.99, 1.04]
      develop.uniforms.uLightTint.value = look.lightTint ?? [1.02, 1, 0.97]
      occlude.uniforms.uRadius.value = contact
    },
    render(gl: WebGLRenderer, renderScene: () => void, view: PerspectiveCamera) {
      gl.setRenderTarget(scene)
      renderScene()

      const autoClear = gl.autoClear
      gl.autoClear = false
      camera.uUnproject.value.copy(view.projectionMatrixInverse)
      camera.uRange.value.set(view.near, view.far)
      occlude.uniforms.uScale.value = view.projectionMatrix.elements[5] / 2
      draw(gl, occlude, contact[0])
      const pixel = occlude.uniforms.uPixel.value as Vector2
      smooth.uniforms.tContact.value = contact[0].texture
      smooth.uniforms.uStep.value.set(pixel.x, 0)
      draw(gl, smooth, contact[1])
      smooth.uniforms.tContact.value = contact[1].texture
      smooth.uniforms.uStep.value.set(0, pixel.y)
      draw(gl, smooth, contact[0])

      bloom.forEach((target, i) => {
        const input = i === 0 ? scene.texture : bloom[i - 1].texture
        shrink.uniforms.tInput.value = input
        shrink.uniforms.uThreshold.value = i === 0 ? 1.6 : 0
        const { width, height } = textureSize(input)
        shrink.uniforms.uPixel.value.set(1 / width, 1 / height)
        draw(gl, shrink, target)
      })
      for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
        grow.uniforms.tInput.value = bloom[i].texture
        grow.uniforms.uPixel.value.set(1 / bloom[i].width, 1 / bloom[i].height)
        draw(gl, grow, bloom[i - 1])
      }

      draw(gl, develop, null)
      gl.autoClear = autoClear
    },
    dispose() {
      for (const target of [scene, ...contact, ...bloom]) target.dispose()
      scene.depthTexture?.dispose()
      for (const material of [occlude, smooth, shrink, grow, develop]) material.dispose()
      quad.dispose()
    },
  }
}
