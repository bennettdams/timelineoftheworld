import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <main className="not-found">
      <h1>Nothing happened here</h1>
      <p>There is no event at this address. It may have been misspelled.</p>
      <Link to="/" className="button">Open the timeline</Link>
    </main>
  )
}
