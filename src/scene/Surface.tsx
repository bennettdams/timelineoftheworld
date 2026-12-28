import { use, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, type BufferGeometry, type InstancedMesh, type Matrix4, type Side } from 'three'
import { finish, type Finish } from './finishes'
import { HighlightContext } from './highlight'
import type { Parts, Vec } from './kit'

export type SurfaceLook = {
  tint: string
  tile: number
  grain?: 'u' | 'v'
  finish?: Finish
  /** A broad, soft reflection, reserved for metal, enamel and glass. */
  gloss?: number
  /** The colour of the highlight, for surfaces that would blend in with their surroundings. */
  glow?: string
  side?: Side
}

/** Miniature materials share the same light and selection response. */
export function Surface({ look, plain = false }: { look: SurfaceLook; plain?: boolean }) {
  const highlight = use(HighlightContext)
  const gloss = look.gloss ?? 0
  // Tiles are centred on pale grey to allow both light and dark marks.
  const tint = useMemo(() => new Color(look.tint).multiplyScalar(look.finish ? 1.26 : 1), [look.tint, look.finish])
  return (
    <meshPhongMaterial
      color={tint}
      vertexColors={!plain}
      map={look.finish ? finish(look.finish) : null}
      specular={gloss > 0.4 ? '#b89c7a' : gloss > 0.12 ? '#544e49' : '#000000'}
      shininess={6 + gloss * 32}
      emissive={look.glow ?? '#ffc76d'}
      emissiveIntensity={highlight * 0.36}
      side={look.side}
    />
  )
}

/** A soft patch under an object supplements its directional shadow at almost no cost. */
export function Contact({ at, size, opacity = 0.4 }: { at: Vec; size: [number, number]; opacity?: number }) {
  return (
    <mesh position={at} rotation-x={-Math.PI / 2} raycast={() => null}>
      <planeGeometry args={size} />
      <meshBasicMaterial transparent opacity={opacity} color="#352344" map={finish('contact')} depthWrite={false} />
    </mesh>
  )
}

type BuiltProps<Name extends string> = {
  parts: Parts<Name>
  looks: Record<Name, SurfaceLook>
  castShadow?: boolean
  receiveShadow?: boolean
}

/** Shows what a <Kit> has built. */
export function Built<Name extends string>({ parts, looks, castShadow = true, receiveShadow = true }: BuiltProps<Name>) {
  return parts.map(({ name, geometry }) => (
    <mesh key={name} geometry={geometry} castShadow={castShadow} receiveShadow={receiveShadow}>
      <Surface look={looks[name]} />
    </mesh>
  ))
}

/** Shows many copies of what a <Kit> has built. */
export function BuiltMany<Name extends string>({ copies, ...props }: BuiltProps<Name> & { copies: Matrix4[] }) {
  return props.parts.map(({ name, geometry }) => (
    <Copies key={name} geometry={geometry} copies={copies} look={props.looks[name]} castShadow={props.castShadow ?? true} receiveShadow={props.receiveShadow ?? true} />
  ))
}

function Copies({ geometry, copies, look, castShadow, receiveShadow }: { geometry: BufferGeometry; copies: Matrix4[]; look: SurfaceLook; castShadow: boolean; receiveShadow: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    copies.forEach((matrix, i) => mesh.current!.setMatrixAt(i, matrix))
    mesh.current!.instanceMatrix.needsUpdate = true
    mesh.current!.computeBoundingSphere()
  }, [copies])
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, copies.length]} castShadow={castShadow} receiveShadow={receiveShadow}>
      <Surface look={look} />
    </instancedMesh>
  )
}
