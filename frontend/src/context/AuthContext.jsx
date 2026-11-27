import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [demoUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'

  const fetchCurrentUser = async () => {
    const token = localStorage.getItem('gbu_token') || localStorage.getItem('gbu_social_token');
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      if (res.data.profile) {
        setProfile(res.data.profile);
      }
    } catch {
      console.warn('Session expired or token invalid');
      localStorage.removeItem('gbu_token');
      localStorage.removeItem('gbu_social_token');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const switchPersona = async (userId) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/switch-persona/', { user_id: userId });
      if (res.data.token) {
        localStorage.setItem('gbu_token', res.data.token);
      }
      setUser(res.data.user);
      if (res.data.user.profile) {
        setProfile(res.data.user.profile);
      }
    } catch (err) {
      console.error('Failed to switch persona', err);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login/', { email, password });
      if (res.data.token) {
        localStorage.setItem('gbu_token', res.data.token);
      }
      setUser(res.data.user);
      if (res.data.user.profile) {
        setProfile(res.data.user.profile);
      }
      setAuthModalOpen(false);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err.response?.data?.error || err.response?.data?.detail || 'Invalid credentials. Please verify your university email.'
      };
    }
  };

  const register = async () => {
    return {
      success: false,
      error: 'Please complete the verified university email onboarding flow at /register.',
    };
  };

  const logout = () => {
    localStorage.removeItem('gbu_token');
    localStorage.removeItem('gbu_social_token');
    localStorage.removeItem('gbu_social_user');
    setUser(null);
    setProfile(null);
  };

  const updateProfile = async (updatedData) => {
    try {
      const res = await api.patch('/profiles/me/', updatedData);
      setProfile(res.data);
      return { success: true, data: res.data };
    } catch (err) {
      const msg =
        err?.response?.data?.cover_image?.[0] ||
        err?.response?.data?.avatar?.[0] ||
        err?.response?.data?.error ||
        'Could not update profile';
      return { success: false, error: msg };
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      demoUsers,
      loading,
      authModalOpen,
      setAuthModalOpen,
      authMode,
      setAuthMode,
      switchPersona,
      login,
      register,
      logout,
      updateProfile,
      refreshUser: fetchCurrentUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
