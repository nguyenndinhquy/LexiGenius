import React from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';

const Fallback = ({ onRetry }) => {
  const { t } = useI18n();
  return (
    <section role="alert" className="mx-auto max-w-md py-20 text-center">
      <h1 className="text-xl font-semibold">{t('error.title')}</h1>
      <p className="mt-2 text-muted">{t('error.body')}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={onRetry} className="btn-primary">
          {t('common.retry')}
        </button>
        <button type="button" onClick={() => window.location.assign('/')} className="btn-ghost">
          {t('error.home')}
        </button>
      </div>
    </section>
  );
};

class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    // Navigating away clears the error so other pages keep working.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return <Fallback onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

/** Error boundary that resets when the route changes. */
const ErrorBoundary = ({ children }) => {
  const location = useLocation();
  return <Boundary resetKey={location.pathname}>{children}</Boundary>;
};

export default ErrorBoundary;
