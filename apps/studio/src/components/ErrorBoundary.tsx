import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { RotateCw, Home } from "lucide-react";
import { Button } from "./ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "./ui/empty";

/** Catches render errors so a bug shows a way back instead of a black screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Studio crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="flex h-full items-center justify-center p-6">
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>Something broke.</EmptyTitle>
            <EmptyDescription>Your work is saved in this browser. Reload the page, or go back to your stories.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center">
            <Button onClick={() => location.reload()}>
              <RotateCw /> Reload
            </Button>
            <Button variant="outline" onClick={() => this.setState({ error: null })}>
              <Home /> Back to projects
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    );
  }
}
