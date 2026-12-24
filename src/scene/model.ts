/** Reuse immutable geometry across copies and return visits. Keep animation state on each mount. */
const recent = new Map<() => unknown, unknown>()

export function cachedModel<T>(build: () => T): () => T {
  return () => {
    const model = recent.has(build) ? recent.get(build) as T : build()
    recent.delete(build)
    recent.set(build, model)
    // Keep a small working set even as the timeline grows. The largest scene uses 14 models at once.
    if (recent.size > 24) recent.delete(recent.keys().next().value!)
    return model
  }
}
