import React, { useState } from 'react';
import { BookHeart, Database, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react';

export default function LoginScreen({ health, onLogin, onOpenMysqlSetup }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const mysqlConnected = Boolean(health?.mysql?.connected);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!mysqlConnected) {
      onOpenMysqlSetup();
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="login-page">
      <div className="login-card card">
        <div className="login-brand">
          <div className="brand-icon" style={{ width: '50px', height: '50px' }}>
            <BookHeart size={26} />
          </div>
          <div>
            <h1 className="brand-title" style={{ fontSize: '1.5rem' }}>
              Sunday Shepherd
            </h1>
            <p className="brand-sub">Church Class Teacher Portal</p>
          </div>
        </div>

        {health && !mysqlConnected && (
          <div className="banner warn" style={{ marginBottom: '1rem' }}>
            <div>
              <strong>Connect MySQL Workbench First</strong>
              <div style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>
                Configure your MySQL password so teacher accounts and student records load from{' '}
                <code>{health?.mysql?.database || 'attendance'}</code>.
              </div>
            </div>
            <button type="button" className="btn btn-sm btn-gold" onClick={onOpenMysqlSetup}>
              <Database size={14} />
              Setup MySQL
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="field">
            <label htmlFor="login-user">Teacher Username</label>
            <div className="input-icon-wrap">
              <User size={16} className="input-left-icon" />
              <input
                id="login-user"
                className="input input-with-left"
                autoComplete="username"
                autoFocus
                required
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="login-pass">Password</label>
            <div className="input-icon-wrap">
              <Lock size={16} className="input-left-icon" />
              <input
                id="login-pass"
                type={showPassword ? 'text' : 'password'}
                className="input input-with-left input-with-right"
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-right-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && <div className="banner error">{error}</div>}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            <LogIn size={17} />
            {loading ? 'Signing in...' : 'Sign In to My Class'}
          </button>
        </form>

        <div className="login-helper">
          <div className="login-helper-title">Starter Accounts (created on DB init):</div>
          <div className="login-chips">
            <button
              type="button"
              className="chip-btn"
              onClick={() => quickFill('rachel', 'teacher123')}
            >
              Sister Rachel (rachel)
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => quickFill('thomas', 'teacher123')}
            >
              Brother Thomas (thomas)
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => quickFill('admin', 'admin123')}
            >
              Admin (admin)
            </button>
          </div>
        </div>

        <div className="login-footer-row">
          <button
            type="button"
            className={`status-pill ${mysqlConnected ? 'ok' : 'error'}`}
            onClick={onOpenMysqlSetup}
          >
            <span className="status-dot" />
            {mysqlConnected ? `MySQL: ${health?.mysql?.database}` : 'Setup MySQL Connection'}
          </button>
        </div>
      </div>
    </div>
  );
}
