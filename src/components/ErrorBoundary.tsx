import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message ?? 'Unexpected error' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.operationType && parsed?.error) {
          friendly = `${parsed.operationType} (${parsed.path ?? 'root'}): ${parsed.error}`;
        }
      } catch {
        // non-JSON error
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">
              حدث خطأ غير متوقع / Unexpected Error
            </h2>
            <p className="text-sm text-slate-600 mb-6 break-words font-mono">{friendly}</p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 text-sm font-medium bg-[#0b1e2d] text-white rounded-lg hover:bg-[#132d42] transition-colors"
            >
              إعادة تحميل المنصة / Reload Platform
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
