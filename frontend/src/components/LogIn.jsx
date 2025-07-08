import React, { useState } from 'react';
import apiService from '../services/api';

const LogIn = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      const response = await apiService.login(email, password);
      console.log('Login successful:', response);
      onLogin && onLogin(response.user);
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/10 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 p-10 bg-surface/90 rounded-2xl shadow-2xl border border-border">
        <div className="flex flex-col items-center mb-4">
          <span className="inline-block bg-primary text-white rounded-full p-3 shadow mb-2">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c1.657 0 3-1.343 3-3S13.657 5 12 5s-3 1.343-3 3 1.343 3 3 3zm0 2c-2.67 0-8 1.337-8 4v2h16v-2c0-2.663-5.33-4-8-4z" />
            </svg>
          </span>
          <h2 className="text-3xl font-extrabold text-primary-text mb-1">Lexi-Genius</h2>
          <p className="text-center text-base text-secondary-text">Log in to your account</p>
        </div>
        <div className="space-y-4">
          <button
            type="button"
            className="group relative w-full flex justify-center py-2 px-4 border border-border rounded-lg shadow-sm text-sm font-medium text-primary-text bg-neutral-lighter hover:bg-neutral-light transition"
          >
            <span className="absolute left-0 inset-y-0 flex items-center pl-3">
              <img src="https://www.google.com/favicon.ico" alt="Google logo" className="h-5 w-5" />
            </span>
            Continue with Google
          </button>
          <button
            type="button"
            className="group relative w-full flex justify-center py-2 px-4 border border-border rounded-lg shadow-sm text-sm font-medium text-primary-text bg-neutral-lighter hover:bg-neutral-light transition"
          >
            <span className="absolute left-0 inset-y-0 flex items-center pl-3">
              <img src="https://www.apple.com/favicon.ico" alt="Apple logo" className="h-5 w-5" />
            </span>
            Continue with Apple
          </button>
        </div>
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-surface text-secondary-text">Or continue with</span>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="email" className="sr-only">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="appearance-none block w-full px-4 py-3 border border-border placeholder-secondary-text text-primary-text rounded-t-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary focus:z-10 sm:text-sm bg-neutral-lighter"
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="sr-only">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="appearance-none block w-full px-4 py-3 border border-border placeholder-secondary-text text-primary-text rounded-b-lg focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent focus:z-10 sm:text-sm bg-neutral-lighter"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>
          {error && <div className="text-danger text-sm text-center font-semibold">{error}</div>}
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <a href="#" className="font-medium text-primary hover:text-accent transition">Forgot your password?</a>
            </div>
          </div>
          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-semibold rounded-lg text-white bg-gradient-to-r from-primary to-accent hover:from-primary-dark hover:to-accent-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </form>
        <div className="text-center text-sm text-secondary-text">
          Don't have an account?{' '}
          <a href="#" className="font-semibold text-accent hover:text-primary transition">Sign up</a>
        </div>
      </div>
    </div>
  );
};

export default LogIn;
