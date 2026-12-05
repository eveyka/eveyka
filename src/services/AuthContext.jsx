import React, { useState, useEffect } from 'react';
import { fetchUserProfile } from './api.js';
import { AuthContext } from './useAuth.js';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('eveyka_admin_token') || null);
  const [userEmail, setUserEmail] = useState(localStorage.getItem('eveyka_admin_username') || null);
  const [userProfile, setUserProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPremium, setIsPremium] = useState(() => {
    return localStorage.getItem('eveyka_is_premium') === 'true';
  });

  // Restore & verify session on startup
  useEffect(() => {
    const savedToken = localStorage.getItem('eveyka_admin_token');
    const savedEmail = localStorage.getItem('eveyka_admin_username');

    if (!savedToken) {
      setAuthReady(true);
      return;
    }

    fetchUserProfile(savedToken)
      .then((userData) => {
        if (userData && (userData.email || userData.username)) {
          const email = userData.email || userData.username;
          setUserEmail(email);
          setUserProfile(userData);
          const cleanEmail = email.toLowerCase().trim();
          const isUserAdmin = cleanEmail === 'heyeveyka@gmail.com';
          const isUserPremium = isUserAdmin || userData.isPremium === true;

          setIsAdmin(isUserAdmin);
          setIsPremium(isUserPremium);
          localStorage.setItem('eveyka_is_premium', isUserPremium ? 'true' : 'false');
        } else {
          // Token invalid or expired
          logout();
        }
      })
      .catch((err) => {
        console.warn('Session verification fallback to cached values:', err);
        if (err.status === 401 || err.message?.includes('401') || err.message?.includes('Unauthorized')) {
          logout();
        } else if (savedEmail) {
          const cleanSaved = savedEmail.toLowerCase().trim();
          const isUserAdmin = cleanSaved === 'heyeveyka@gmail.com';
          setIsAdmin(isUserAdmin);
          setIsPremium(isUserAdmin || localStorage.getItem('eveyka_is_premium') === 'true');
        }
      })
      .finally(() => {
        setAuthReady(true);
      });
  }, []);

  const loginSuccess = (newToken, email, userData = null) => {
    const cleanEmail = (email || '').toLowerCase().trim();
    localStorage.setItem('eveyka_admin_token', newToken);
    localStorage.setItem('eveyka_admin_username', cleanEmail);
    setToken(newToken);
    setUserEmail(cleanEmail);

    const isUserAdmin = cleanEmail === 'heyeveyka@gmail.com';
    const isUserPremium = isUserAdmin || (userData && userData.isPremium === true);

    setIsAdmin(isUserAdmin);
    setIsPremium(isUserPremium);
    localStorage.setItem('eveyka_is_premium', isUserPremium ? 'true' : 'false');

    if (userData) {
      setUserProfile(userData);
    }
  };

  const logout = () => {
    localStorage.removeItem('eveyka_admin_token');
    localStorage.removeItem('eveyka_admin_username');
    localStorage.removeItem('eveyka_is_premium');
    setToken(null);
    setUserEmail(null);
    setUserProfile(null);
    setIsAdmin(false);
    setIsPremium(false);
  };

  const isLoggedIn = !!token;

  return (
    <AuthContext.Provider value={{
      token,
      userEmail,
      userProfile,
      setUserProfile,
      isAdmin,
      isPremium,
      isLoggedIn,
      authReady,
      loginSuccess,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}
