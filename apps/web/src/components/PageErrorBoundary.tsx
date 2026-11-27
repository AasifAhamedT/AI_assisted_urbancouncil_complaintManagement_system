import { Component, type ReactNode } from "react";

export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="page-wrap narrow-page" role="alert">
        <h1>This page could not load</h1>
        <p>Reload the page to try again.</p>
        <button className="button button-primary" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }
}
