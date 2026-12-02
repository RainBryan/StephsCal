import { Component, type ReactNode } from "react";

interface Props {
  /** Changing it (new options, a new size) tries again. */
  resetKey?: string;
  /** Try again on its own after this many ms. */
  retryAfter?: number;
  /** What to show instead while it's broken. */
  fallback?: ReactNode;
  children: ReactNode;
}

interface State {
  failed: boolean;
  key: string | undefined;
}

/**
 * Keeps one broken piece from taking the whole window down: a widget that
 * throws while drawing shows a short note, and the rest of the canvas keeps
 * working.
 */
export class Boundary extends Component<Props, State> {
  state: State = { failed: false, key: this.props.resetKey };
  private timer = 0;

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(p: Props, s: State): Partial<State> | null {
    return p.resetKey !== s.key ? { failed: false, key: p.resetKey } : null;
  }

  componentDidCatch(error: unknown) {
    console.error("StephsCal: a widget failed to draw", error);
    if (this.props.retryAfter) {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.setState({ failed: false }), this.props.retryAfter);
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
