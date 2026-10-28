import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-3 border-[#ee6963] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Checking GBUverse session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    // Redirect unauthenticated user to registration / sign up
    return <Navigate to="/register" state={{ from: location }} replace />;
  }

  return children;
}
