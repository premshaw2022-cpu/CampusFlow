import React, { useState } from 'react';
import { ArrowRight, Cpu, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const [email, setEmail] = useState('admin@campusflow.edu');
  const [password, setPassword] = useState('Admin@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      addToast('Welcome back to CampusFlow Admin Portal.', 'success');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Subtle SaaS background gradients */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-indigo-200/40 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-blue-200/40 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl gradient-primary text-white shadow-glow mb-4">
            <Cpu className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">CampusFlow</h1>
          <p className="text-sm text-slate-500 mt-1">
            AI-Powered Academic Timetable & Conflict Management
          </p>
        </div>

        <div className="glass-panel rounded-2xl border border-slate-200/80 shadow-soft p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Administrator Sign In</h2>
              <p className="text-xs text-slate-500">Access scheduling studio and academic records</p>
            </div>
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  placeholder="admin@campusflow.edu"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl gradient-primary text-white text-sm font-semibold shadow-glow hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : 'Sign In to Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs bg-indigo-50/70 border border-indigo-100 rounded-xl p-3">
              <div>
                <p className="font-semibold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Demo Admin Credentials
                </p>
                <p className="text-indigo-700 font-mono text-[11px] mt-0.5">
                  admin@campusflow.edu / Admin@123
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@campusflow.edu');
                  setPassword('Admin@123');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white text-indigo-700 font-semibold border border-indigo-200 hover:bg-indigo-50 transition"
              >
                Fill
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
