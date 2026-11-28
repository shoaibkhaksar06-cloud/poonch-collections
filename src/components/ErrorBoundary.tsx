import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'We encountered an issue connecting to the store service. Please try refreshing.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendly = `Store data access issue (${parsed.operationType || 'read'}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#0E0E0E] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E6DEC8] p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-4 flex items-center justify-center bg-[#FAF7F2] border border-[#E6DEC8] text-[#A6823D]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="font-serif text-2xl font-semibold mb-2">
              Unable to Load Storefront
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E0E0E] text-white text-sm font-medium hover:bg-[#292524] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
