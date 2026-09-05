import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null; info: ErrorInfo | null };

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null, info: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error, info: null };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.setState({ info });
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ error: null, info: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          padding: 40,
          background: "#141413",
          color: "#faf9f5",
          fontFamily: "'Space Grotesk', sans-serif",
          textAlign: "center",
        }}>
          <div style={{
            width: 80, height: 80, borderRadius: 20,
            background: "linear-gradient(135deg,rgba(139,92,246,0.3),rgba(109,40,217,0.2))",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 32, marginBottom: 24,
          }}>A</div>
          <h1 style={{ fontSize: 24, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: "#f87171", margin: "0 0 8px", maxWidth: 600, wordBreak: "break-word" }}>
            {this.state.error.message || this.state.error.toString() || "Unknown error"}
          </p>
          {this.state.info && (
            <pre style={{
              fontSize: 11, color: "#6b6b66", maxWidth: 600, maxHeight: 200,
              overflow: "auto", background: "#1c1c1a", padding: 12, borderRadius: 8,
              marginBottom: 24, textAlign: "left",
            }}>
              {this.state.info.componentStack}
            </pre>
          )}
          <button
            onClick={this.handleReset}
            style={{
              padding: "10px 24px", borderRadius: 8, border: "none",
              background: "#7c3aed", color: "#fff", fontSize: 14,
              cursor: "pointer",
            }}
          >
            Reload Aether
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
