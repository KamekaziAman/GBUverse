import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { MessagingProvider } from './context/MessagingContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/auth/ProtectedRoute';

import HomePage from './pages/HomePage';
import OnboardingPage from './pages/OnboardingPage';
import CommunitiesPage from './pages/CommunitiesPage';
import CommunityDetailPage from './pages/CommunityDetailPage';
import TimeTablePage from './pages/TimeTablePage';
import EventsPage from './pages/EventsPage';
import EventDetailPage from './pages/EventDetailPage';
import NoticesPage from './pages/NoticesPage';
import LibraryPage from './pages/LibraryPage';
import MarketplacePage from './pages/MarketplacePage';
import CampusMapPage from './pages/CampusMapPage';
import MessagesPage from './pages/MessagesPage';
import ProfilePage from './pages/ProfilePage';
import PeoplePage from './pages/PeoplePage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <MessagingProvider>
            <Router>
        <Routes>
          {/* Public Auth & Onboarding Routes */}
          <Route path="/register" element={<OnboardingPage />} />
          <Route path="/signup" element={<OnboardingPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/login" element={<OnboardingPage isLoginDefault={true} />} />

          {/* Protected Routes - Sign in required */}
          <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/communities" element={<ProtectedRoute><CommunitiesPage /></ProtectedRoute>} />
          <Route path="/communities/:identifier" element={<ProtectedRoute><CommunityDetailPage /></ProtectedRoute>} />
          <Route path="/timetable" element={<ProtectedRoute><TimeTablePage /></ProtectedRoute>} />
          <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
          <Route path="/events/:identifier" element={<ProtectedRoute><EventDetailPage /></ProtectedRoute>} />
          <Route path="/notices" element={<ProtectedRoute><NoticesPage /></ProtectedRoute>} />
          <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
          <Route path="/marketplace" element={<ProtectedRoute><MarketplacePage /></ProtectedRoute>} />
          <Route path="/campus-map" element={<ProtectedRoute><CampusMapPage /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/profile/:username" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/people" element={<ProtectedRoute><PeoplePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
          </Router>
          </MessagingProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
