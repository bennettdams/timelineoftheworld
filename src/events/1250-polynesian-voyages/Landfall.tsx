import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { CanvasTexture, CatmullRomCurve3, DoubleSide, PlaneGeometry, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three'
import { drawCoastlines } from '../../scene/coastlines'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Built } from '../../scene/Surface'
import { TextSprite } from '../../scene/TextSprite'

const terrain = {
  fern: { tint: '#39735c', tile: 1 }, ridge: { tint: '#366074', tile: 1 },
  sand: { material: 'sand' as const, tint: '#dbb277', tile: 1 }, bush: { tint: '#214f47', tile: 1 },
}
const land = cachedModel(() => build(terrain, k => {
  const rand = seeded(447)
  for (let i = 0; i < 13; i++) {
    const z = i * 5 - 32
    const height = 2.8 + 5.2 * rand()
    k.ball('ridge', 1, { at: [13 + rand() * 5, -0.5, z], scale: [10, height, 8], segments: 8 })
    k.ball('fern', 1, { at: [6, -0.7, z], scale: [7, height * 0.74, 6], segments: 9 })
    k.ball('sand', 1, { at: [4, -0.68, z], scale: [8, 1.16, 5], segments: 10 })
  }
  for (let i = 0; i < 170; i++) {
    k.ball(i % 3 ? 'bush' : 'fern', rand() * 0.64 + 0.35, { at: [rand() * 2 - 1.5, 0.75, rand() * 60 - 31], scale: [1, 1.34, 1], segments: 7 })
  }
}))

const feathers = {
  white: { tint: '#fff6db', tile: 1, side: DoubleSide }, black: { tint: '#21283b', tile: 1 },
  bill: { tint: '#d04f23', tile: 1 },
}
const tern = cachedModel(() => build(feathers, k => {
  k.ball('white', 0.085, { scale: [2.4, 1, 1] })
  k.ball('white', 0.077, { at: [0.16, 0.042, 0] })
  k.ball('black', 0.08, { at: [0.16, 0.073, 0], scale: [1, 0.7, 0.9] })
  k.ball('bill', 0.029, { at: [0.26, 0.04, 0], scale: [2.8, 1, 0.85] })
  for (const sign of [-1, 1]) k.ball('white', 0.045, { at: [-0.23, 0, sign * 0.055], scale: [3.7, 0.4, 1], turn: [0, sign * 0.36, 0] })
}))
const wing = cachedModel(() => build(feathers, k => {
  const shape = new PlaneGeometry(1, 1, 1, 8)
  const { position, uv } = shape.attributes
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i)
    position.setXYZ(i, (uv.getX(i) - 0.5) * 0.22 * (1 - t ** 2) + 0.08 * Math.sin(t * 4.5), 0.18 * Math.sin(t * 3.8), t * 0.69)
  }
  shape.computeVertexNormals()
  k.shape('white', shape)
}))

export function Landfall({ position }: { position: RefObject<number> }) {
  const shore = useRef<Group>(null)
  const flock = useRef<Group>(null)
  useFrame(() => {
    const t = position.current - 3
    shore.current!.visible = t > 0.2
    shore.current!.position.x = 83 - 60 * ramp(t, 0.2, 0.98)
    flock.current!.visible = t >= 0
    flock.current!.children.forEach((bird, i) => {
      const beat = t * 62 + i * 1.7
      bird.position.set(-5 + 21 * t + Math.sin(i * 3.7) * 2.6, 4.1 + Math.cos(i * 5) * 0.81 + Math.sin(beat) * 0.075, 3.7 - 1.25 * i - t * 2)
      bird.rotation.x = Math.cos(t * 9 + i) * 0.28
      for (let j = 0; j < 2; j++) bird.children[j].rotation.x = (j ? -1 : 1) * Math.sin(beat) * 0.57
    })
  })
  return (
    <>
      <group ref={shore}><Built looks={terrain} parts={land()} castShadow={false} /></group>
      <group ref={flock}>
        {Array.from({ length: 5 }, (_, i) => (
          <group key={i}>
            {[-1, 1].map(side => <group key={side} scale-z={side}><Built parts={wing()} looks={feathers} castShadow={false} /></group>)}
            <Built parts={tern()} looks={feathers} castShadow={false} />
          </group>
        ))}
      </group>
    </>
  )
}

// Face the South Pacific. The texture and the route share the same spherical projection.
const radius = 4.28
const deg = Math.PI / 180
const place = (lon: number, lat: number) => new Vector3().setFromSphericalCoords(radius + 0.05, (90 - lat) * deg, (lon - 192) * deg).applyAxisAngle(new Vector3(1, 0, 0), -27 * deg)
const departure = place(-151.45, -16.8)
const arrival = place(178.4, -37.65)

const map = cachedModel(() => {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  drawCoastlines(ctx)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#86c392'
  ctx.fillRect(0, 0, 2048, 1024)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#205994'
  ctx.fillRect(0, 0, 2048, 1024)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#b7eaff36'
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(i * 2048 / 24, 0, 1.5, 1024)
    ctx.fillRect(0, i * 2048 / 24, 2048, 1.5)
  }
  // Exaggerate small Pacific islands that would otherwise be less than a pixel.
  ctx.fillStyle = '#a5d291'
  for (const [lon, lat] of [[-151.45,-16.8],[-149.4,-17.65],[-159.8,-21.2],[-172,-13.7],[-175,-21],[178,-18],[-140,-9],[167,-16],[-146,-15],[-155,-5]]) {
    ctx.beginPath()
    ctx.arc((lon + 180) * 2048 / 360, (90 - lat) * 1024 / 180, 4.3, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
})

const path = new CatmullRomCurve3([departure, departure.clone().lerp(arrival, 0.5).setLength(radius + 0.36), arrival])

export function Pacific({ position }: { position: RefObject<number> }) {
  const globe = useRef<Group>(null)
  const route = useRef<Mesh>(null)
  const marker = useRef<Mesh>(null)
  const labels = useRef<Group>(null)
  useFrame(({ camera }) => {
    const t = position.current - 4
    globe.current!.visible = t >= 0
    if (t < 0) return
    const travel = ramp(t, 0.17, 0.77)
    const zoom = 1 + 3 * (1 - ramp(t, 0, 0.48))
    globe.current!.scale.setScalar(zoom)
    globe.current!.position.set(0, 3.1, -radius * (zoom - 1))
    route.current!.geometry.setDrawRange(0, Math.round(96 * travel) * 6 * 8)
    path.getPoint(travel, marker.current!.position)
    labels.current!.children.forEach((label, i) => {
      const point = i ? arrival : departure
      const facing = point.dot(camera.position.clone().sub(globe.current!.position)) > radius ** 2 * zoom
      label.visible = facing && t > (i ? 0.7 : 0.32)
    })
  })
  return (
    <group ref={globe}>
      <group rotation-x={-27 * deg}>
        <mesh rotation-y={(-90 - 192) * deg}>
          <sphereGeometry args={[radius, 96, 64]} />
          <meshStandardMaterial map={map()} roughness={0.65} />
        </mesh>
      </group>
      <mesh ref={route}>
        <tubeGeometry args={[path, 96, 0.031, 8]} />
        <meshBasicMaterial color="#ffbc47" />
      </mesh>
      {[departure, arrival].map((point, i) => (
        <mesh key={i} position={point}><sphereGeometry args={[0.088, 16, 10]} /><meshBasicMaterial color="#ffbc47" /></mesh>
      ))}
      <mesh ref={marker}><sphereGeometry args={[0.093, 16, 12]} /><meshBasicMaterial color="#fff4cc" /></mesh>
      <group ref={labels}>
        <TextSprite text="Society Islands" size={0.46} position={departure.clone().add(new Vector3(0, 0.42, 0))} background="#11294b" />
        <TextSprite text="Aotearoa" size={0.46} position={arrival.clone().add(new Vector3(0, -0.42, 0))} background="#11294b" />
      </group>
    </group>
  )
}
