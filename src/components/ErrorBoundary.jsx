import { Component } from 'react';
import Icon from './Icon.jsx';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <div className="problem" role="alert">
          <span className="problem-icon"><Icon name="alert" size={20} /></span>
          <div className="problem-body">
            <p className="problem-title">Something went wrong on this screen</p>
            <p className="problem-text">
              An unexpected display error occurred. Try reloading the page or returning home.
            </p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}>
                Try again
              </button>
              <a href="/" className="btn btn-soft">Back to home</a>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
