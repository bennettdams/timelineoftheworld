import { useLayoutEffect, useRef } from 'react'
import type { BufferGeometry, InstancedMesh, Matrix4, Side } from 'three'
import { falloff } from './finishes'
import { Surface, type MaterialKind } from './Materials'
import type { Parts, Vec } from './kit'

export { Surface }

export type SurfaceLook = {
  tint: string
  tile: number
  grain?: 'u' | 'v'
  material?: MaterialKind
  /** Selection colour for surfaces that blend into their surroundings. */
  glow?: string
  side?: Side
}

/** A soft patch under an object supplements its directional shadow at almost no cost. */
export function Contact({ at, size, opacity = 0.4 }: { at: Vec; size: [number, number]; opacity?: number }) {
  return (
    <mesh position={at} rotation-x={-Math.PI / 2} raycast={() => null}>
      <planeGeometry args={size} />
      <meshBasicMaterial transparent opacity={opacity} color="#352344" map={falloff()} depthWrite={false} />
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
