import React, { useState } from 'react';

const LogUp = ({ onSignUp }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !password || !confirm) {
      setError('Please fill in all fields.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    onSignUp && onSignUp({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/10 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 p-10 bg-surface/90 rounded-2xl shadow-2xl border border-border">
        <div className="flex flex-col items-center mb-4">
          <span className="inline-block bg-primary text-white rounded-full p-3 shadow mb-2">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </span>
          <h2 className="text-3xl font-extrabold text-primary-text mb-1">Create Account</h2>
          <p className="text-center text-base text-secondary-text">Join Lexi-Genius today</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-1 text-secondary-text">Email</label>
            <input
              type="email"
              className="w-full px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-neutral-lighter text-primary-text"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-secondary-text">Password</label>
            <input
              type="password"
              className="w-full px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-neutral-lighter text-primary-text"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-secondary-text">Confirm Password</label>
            <input
              type="password"
              className="w-full px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-neutral-lighter text-primary-text"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          {error && <div className="text-danger text-sm text-center font-semibold">{error}</div>}
          <button type="submit" className="w-full bg-gradient-to-r from-primary to-accent text-white font-semibold py-2 rounded-lg hover:from-primary-dark hover:to-accent-dark transition">Sign Up</button>
        </form>
      </div>
    </div>
  );
};

export default LogUp;
