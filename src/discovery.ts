type Action = 'open' | 'zoom' | 'pan' | 'rotate' | 'inspect'

// Keep hints useful even when the browser blocks storage.
const learned = new Set<Action>()

export function hasLearned(action: Action) {
  if (learned.has(action)) return true
  try {
    return localStorage.getItem('timeline.learned.' + action) === '1'
  } catch {
    return false
  }
}

export function remember(action: Action) {
  if (learned.has(action)) return
  learned.add(action)
  try {
    localStorage.setItem('timeline.learned.' + action, '1')
  } catch {
    // The in-memory record lasts for the rest of this visit.
  }
}
