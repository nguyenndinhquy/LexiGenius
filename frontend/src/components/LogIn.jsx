import React, { useState } from 'react';

const LogIn = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    // Dummy validation
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setError('');
    onLogin && onLogin({ email, password });
  };

  return (
    
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 p-10 bg-white/90 rounded-2xl shadow-2xl border border-blue-100">
        <div className="flex flex-col items-center mb-4">
          <span className="inline-block bg-blue-500 text-white rounded-full p-3 shadow mb-2">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c1.657 0 3-1.343 3-3S13.657 5 12 5s-3 1.343-3 3 1.343 3 3 3zm0 2c-2.67 0-8 1.337-8 4v2h16v-2c0-2.663-5.33-4-8-4z" />
            </svg>
          </span>
          <h2 className="text-3xl font-extrabold text-blue-700 mb-1">LexiGenius</h2>
          <p className="text-center text-base text-blue-400">Log in to your account</p>
        </div>
        <div className="space-y-4">
          <button
            type="button"
            className="group relative w-full flex justify-center py-2 px-4 border border-blue-200 rounded-lg shadow-sm text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition"
          >
            <span className="absolute left-0 inset-y-0 flex items-center pl-3">
              <img src="https://www.google.com/favicon.ico" alt="Google logo" className="h-5 w-5" />
            </span>
            Continue with Google
          </button>
          <button
            type="button"
            className="group relative w-full flex justify-center py-2 px-4 border border-gray-200 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 transition"
          >
            <span className="absolute left-0 inset-y-0 flex items-center pl-3">
              <img src="https://www.apple.com/favicon.ico" alt="Apple logo" className="h-5 w-5" />
            </span>
            Continue with Apple
          </button>
        </div>
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-blue-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-blue-400">Or continue with</span>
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
              className="appearance-none block w-full px-4 py-3 border border-blue-200 placeholder-blue-300 text-blue-900 rounded-t-lg focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 focus:z-10 sm:text-sm bg-blue-50"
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
              className="appearance-none block w-full px-4 py-3 border border-blue-200 placeholder-blue-300 text-blue-900 rounded-b-lg focus:outline-none focus:ring-2 focus:ring-pink-300 focus:border-pink-300 focus:z-10 sm:text-sm bg-blue-50"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>
          {error && <div className="text-pink-500 text-sm text-center font-semibold">{error}</div>}
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <a href="#" className="font-medium text-blue-500 hover:text-pink-500 transition">Forgot your password?</a>
            </div>
          </div>
          <div>
            <button
              type="submit"
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-semibold rounded-lg text-white bg-gradient-to-r from-blue-500 to-pink-400 hover:from-blue-600 hover:to-pink-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-400 transition"
            >
              Sign in
            </button>
          </div>
        </form>
        <div className="text-center text-sm text-blue-400">
          Don't have an account?{' '}
          <a href="#" className="font-semibold text-pink-500 hover:text-blue-500 transition">Sign up</a>
        </div>
      </div>
    </div>
  );
};

export default LogIn;
