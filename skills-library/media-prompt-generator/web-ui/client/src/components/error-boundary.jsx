import React from 'react';
import { Button } from './ui/button';
import { AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      // Check if it's the specific NotFoundError: Failed to execute 'insertBefore' on 'Node'
      const isInsertBeforeError = this.state.error?.message?.includes("insertBefore");
      
      return (
        <div className="flex h-screen w-full flex-col items-center justify-center space-y-4 bg-background p-4 text-center">
          <div className="rounded-full bg-destructive/10 p-4">
            <AlertTriangle className="h-10 w-10 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold">出问题了</h1>
          <p className="max-w-md text-muted-foreground">
            {isInsertBeforeError 
              ? "无法在“Node”上执行“insertBefore”操作：要插入新节点的节点不是此节点的子节点。" 
              : (this.state.error?.message || "An unexpected error occurred. Please try refreshing the page.")}
          </p>
          <Button onClick={() => window.location.reload()}>
            刷新页面
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
