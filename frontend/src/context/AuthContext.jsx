import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [demoUsers, setDemoUsers] = useState([]);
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
    } catch (err) {
      console.warn('Session expired or token invalid');
      localStorage.removeItem('gbu_token');
      localStorage.removeItem('gbu_social_token');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchDemoUsers = async () => {
    try {
      const res = await api.get('/auth/demo-users/');
      if (res.data && res.data.length > 0) {
        setDemoUsers(res.data);
      }
    } catch (e) {
      console.warn('Demo users list fetch fallback', e);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
    fetchDemoUsers();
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
        error: err.response?.data?.error || 'Invalid credentials. Please verify your university email.' 
      };
    }
  };

  const register = async (userData) => {
    try {
      const res = await api.post('/auth/register/', userData);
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
        error: Object.values(err.response?.data || {})[0] || 'Registration failed'
      };
    }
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
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Could not update profile' };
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
