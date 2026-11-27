import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X, GraduationCap, Mail, Lock, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { modalContentVariants, modalOverlayVariants } from '../../utils/motionPresets';

export default function AuthModal() {
  const navigate = useNavigate();
  const { authModalOpen, setAuthModalOpen, authMode, setAuthMode, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (authMode === 'register') {
      setAuthModalOpen(false);
      navigate('/register');
      return;
    }

    setLoading(true);
    const res = await login(email, password);
    if (!res.success) {
      setError(res.error);
    }
    setLoading(false);
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          variants={modalOverlayVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={() => setAuthModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <motion.div
            variants={modalContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
          >
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-br from-slate-900 to-indigo-950 text-white relative">
          <button
            onClick={() => setAuthModalOpen(false)}
            className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center p-2 mb-3">
            <img src="/images/logo.png" alt="GBUverse Logo" className="w-full h-full object-contain" />
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            {authMode === 'login' ? 'Welcome back to GBUverse' : 'Create GBU Student Account'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            {authMode === 'login' 
              ? 'Enter your university email credentials to continue.' 
              : 'Join with your official university domain email address.'}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={() => { setAuthMode('login'); setError(''); }}
            className={`flex-1 py-3 text-xs font-bold transition-colors ${authMode === 'login' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setAuthMode('register'); setError(''); }}
            className={`flex-1 py-3 text-xs font-bold transition-colors ${authMode === 'register' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Register Student / Faculty
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-600">
              {error}
            </div>
          )}

          {authMode === 'register' ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-2">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Verified University Email Required
              </div>
              <p>
                New student & faculty accounts require OTP verification with an official <span className="font-mono font-semibold">@gbu.ac.in</span> address.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  University Email or Roll Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.name@student.gbu.ac.in or 235UCD010"
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Test accounts work with demo credentials, e.g. <span className="font-mono text-indigo-600">jane.cooper@student.gbu.ac.in</span>
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      navigate('/login?forgot=1');
                    }}
                    className="text-[11px] font-semibold text-[#ee6963] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-md hover:shadow transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 mt-2"
          >
            <span>{loading ? 'Verifying...' : authMode === 'login' ? 'Sign In to Campus' : 'Continue to Verified Sign Up'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {/* Quick Demo Autofill button */}
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => {
                setEmail('jane.cooper@student.gbu.ac.in');
                setPassword('password123');
              }}
              className="text-[11px] text-indigo-600 hover:underline font-medium"
            >
              Fill Demo Student Credentials (Jane Cooper)
            </button>
          </div>

        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
