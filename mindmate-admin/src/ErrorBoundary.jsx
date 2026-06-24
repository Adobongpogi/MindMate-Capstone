import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('MindMate Admin render error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const errMsg = this.state.error?.message || String(this.state.error);
      const errStack = this.state.error?.stack || '';
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4fbf7] p-6 text-center">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-8 max-w-2xl w-full text-left">
            <h1 className="text-xl font-bold text-slate-800 mb-2 text-center">Unable to load dashboard data.</h1>
            <p className="text-sm text-slate-500 mb-4 text-center">
              The admin UI hit an unexpected error.
            </p>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-xs font-bold text-red-700 mb-1">Error:</p>
              <p className="text-xs text-red-800 font-mono break-all">{errMsg}</p>
            </div>
            {errStack && (
              <details className="mb-4">
                <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-600">Stack trace</summary>
                <pre className="text-[10px] text-slate-500 mt-2 overflow-auto max-h-48 bg-slate-50 p-3 rounded-xl border border-slate-100">{errStack}</pre>
              </details>
            )}
            <div className="text-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold"
              >
                Reload dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
