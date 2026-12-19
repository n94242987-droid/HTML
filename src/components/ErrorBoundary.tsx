import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('FaceMark UI error:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
        <div className="max-w-md w-full p-8 rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xl flex flex-col gap-4">
          <div className="flex items-center gap-3 text-warning">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h1 className="font-headline font-bold text-[20px]">Something went wrong</h1>
          </div>
          <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container font-semibold text-[14px] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload Application</span>
          </button>
        </div>
      </div>
    );
  }
}
