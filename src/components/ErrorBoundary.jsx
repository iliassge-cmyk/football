import { Component } from 'react'
import { reloadOnce } from '../lib/lazyRetry'

/** Never an empty screen: if a page breaks, try one reload, else show a short message with a button. */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Page crashed:', error)
    if (/dynamically imported module|Importing a module script failed|Failed to fetch|MIME type/i.test(String(error?.message))) reloadOnce()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-display text-3xl font-extrabold text-white">Something went wrong</p>
        <p className="mt-2 text-sm text-white/60">Probably a new version of TopBin just went live. Reload and you're back in.</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-gradient-to-r from-orange-glow to-amber-glow px-5 py-2.5 text-sm font-bold text-ink-950"
        >
          Reload
        </button>
      </div>
    )
  }
}
