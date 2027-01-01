import type { MaterialKind } from './Materials'
import { Html } from '@react-three/drei'
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber'
import { createContext, use, useLayoutEffect, useMemo, useRef } from 'react'
import type { Group, Object3D, Side } from 'three'
import { HighlightContext } from './highlight'
import { Surface } from './Surface'

type Selection = {
  titles: Record<string, string>
  selectedId: string | null
  hoveredId: string | null
  onSelect: (id: string | null) => void
  onHover: (id: string | null) => void
  hotspots: Map<Object3D, string>
}

export const SelectionContext = createContext<Selection>({
  titles: {},
  selectedId: null,
  hoveredId: null,
  onSelect: () => {},
  onHover: () => {},
  hotspots: new Map(),
})

type PartProps = Omit<ThreeElements['group'], 'id'> & {
  /** Matches an annotation in details.json. */
  id: string
  /** Where the name appears on hover, relative to the part. */
  labelAt?: [number, number, number]
  /** Mark a few well-separated parts visitors can discover before hovering. */
  hotspot?: boolean | [number, number, number]
}

/** A group the user can hover over and select. Use <Surface> or <Paint> for its materials, so it lights up on hover and selection. */
export function Part({ id, labelAt, hotspot, children, ...props }: PartProps) {
  const { titles, selectedId, hoveredId, onSelect, onHover, hotspots } = use(SelectionContext)
  const anchor = useRef<Group>(null)
  const marked = !!hotspot
  useLayoutEffect(() => {
    const point = anchor.current
    if (!point) return
    hotspots.set(point, id)
    return () => { hotspots.delete(point) }
  }, [hotspots, id, marked])
  const hovered = hoveredId === id
  const selected = selectedId === id
  return (
    <group
      {...props}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        if (!isShown(event.object)) return
        event.stopPropagation()
        onHover(id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (!isShown(event.object)) return
        event.stopPropagation()
        // Turning the scene also ends in a click. Only a still pointer selects.
        if (event.delta < 6) onSelect(selected ? null : id)
      }}
    >
      <HighlightContext value={selected ? 1 : hovered ? 0.6 : 0}>{children}</HighlightContext>
      {hotspot && <group ref={anchor} position={hotspot === true ? labelAt : hotspot} />}
      {hovered && <WhileShown onHidden={() => onHover(null)} />}
      {labelAt && (hovered || selected) && (
        <Html position={labelAt} center zIndexRange={[5, 0]} className="part-label">
          {titles[id]}
        </Html>
      )}
    </group>
  )
}

/** A part can disappear while the pointer rests on it. Its name should go too. */
function WhileShown({ onHidden }: { onHidden: () => void }) {
  const spot = useRef<Group>(null)
  useFrame(() => {
    if (!isShown(spot.current)) onHidden()
  })
  return <group ref={spot} />
}

/** The pointer also finds hidden objects. They should not react. */
export function isShown(object: Object3D | null): boolean {
  return !object || (object.visible && isShown(object.parent))
}

type PaintProps = { color: string; material?: MaterialKind; side?: Side }

export function Paint({ color, material, side }: PaintProps) {
  const look = useMemo(() => ({ tile: 1, tint: color, material, side }), [color, material, side])
  return <Surface look={look} plain />
}
