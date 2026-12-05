import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Shield, ArrowLeft, Home, LogIn, User, Check, MessageCircle, Maximize, Minimize, Plus, Search, X } from 'lucide-react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import Feed from './components/Feed.jsx';
import InstallPrompt from './components/InstallPrompt.jsx';
import { initAnalytics } from './services/analytics.js';
import { likeMedia, fetchMedia } from './services/api.js';
import { useAuth } from './services/useAuth.js';

const FullscreenViewer = lazy(() => import('./components/FullscreenViewer.jsx'));
const AdminLogin = lazy(() => import('./pages/AdminLogin.jsx'));
const AdminRegister = lazy(() => import('./pages/AdminRegister.jsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));
const UserProfile = lazy(() => import('./pages/UserProfile.jsx'));
const UploadModal = lazy(() => import('./components/UploadModal.jsx'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy.jsx'));
const TermsOfService = lazy(() => import('./pages/TermsOfService.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const ForgotPasswordModal = lazy(() => import('./components/ForgotPasswordModal.jsx'));
const WatchAdPage = lazy(() => import('./pages/WatchAdPage.jsx'));

export default function App() {
  const { token, userEmail, isAdmin, isPremium, isLoggedIn, authReady, loginSuccess, logout } = useAuth();
  
  const navigate = useNavigate();
  const location = useLocation();

  // Media details viewer states
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [currentPlaylist, setCurrentPlaylist] = useState([]);
  const [likedPosts, setLikedPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('eveyka_liked_posts') || '[]');
    } catch {
      return [];
    }
  });

  const [bookmarkedPosts, setBookmarkedPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('eveyka_bookmarked_posts') || '[]');
    } catch {
      return [];
    }
  });

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);

  // Dynamic Auto-Hiding Header states
  const [showHeader, setShowHeader] = useState(true);
  const lastScrollTop = useRef(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [backgroundToast, setBackgroundToast] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Clear unread indicator when entering chat screen
  useEffect(() => {
    if (location.pathname === '/contact') {
      setHasUnreadChat(false);
      setBackgroundToast(null);
    }
  }, [location.pathname]);

  // Listen to background reply custom events
  useEffect(() => {
    const handleBackgroundReply = (e) => {
      if (location.pathname !== '/contact') {
        setHasUnreadChat(true);
        setBackgroundToast({
          text: e.detail.text,
          senderName: e.detail.senderName,
          avatarUrl: e.detail.avatarUrl
        });
      }
    };

    window.addEventListener('eveyka_background_reply', handleBackgroundReply);
    return () => {
      window.removeEventListener('eveyka_background_reply', handleBackgroundReply);
    };
  }, [location.pathname]);

  // Auto-dismiss background toast after 5s
  useEffect(() => {
    if (backgroundToast) {
      const timer = setTimeout(() => {
        setBackgroundToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [backgroundToast]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(err => console.warn(`Fullscreen toggle notice: ${err.message}`));
    } else {
      document.exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(err => console.warn(`Exit fullscreen notice: ${err.message}`));
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleScroll = (e) => {
    const scrollTop = e.currentTarget.scrollTop;
    
    // Always show header at the very top of page
    if (scrollTop <= 10) {
      setShowHeader(true);
      return;
    }
    
    // Scroll down (hide), Scroll up/Pull down (show)
    if (scrollTop > lastScrollTop.current) {
      setShowHeader(false);
    } else {
      setShowHeader(true);
    }
    lastScrollTop.current = scrollTop;
  };

  // Toast notifications states
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
    }, 2500);
  };

  // Initialize analytics session telemetry on startup
  useEffect(() => {
    const cleanUp = initAnalytics();
    return () => {
      if (cleanUp) cleanUp();
    };
  }, []);

  // Handle direct linking / query parameter loading on startup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mediaId = params.get('media');
    if (mediaId) {
      const loadSharedMedia = async () => {
        try {
          const allMedia = await fetchMedia();
          const targetItem = allMedia.find(item => item.id === mediaId);
          if (targetItem) {
            setSelectedMedia(targetItem);
            setCurrentPlaylist(allMedia);
          }
        } catch (err) {
          console.error('Failed to load direct linked media:', err);
        }
      };
      loadSharedMedia();
    }
  }, []);

  const handleShare = async (e, mediaItem) => {
    if (e) e.stopPropagation();
    if (!mediaItem) return;

    const shareUrl = `${window.location.origin}/?media=${mediaItem.id}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: mediaItem.title || 'Eveyka Exclusive',
          text: mediaItem.description || 'Check out this post on Eveyka!',
          url: shareUrl,
        });
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        triggerToast('Link copied to clipboard!');
      } catch (err) {
        console.error('Failed to copy link:', err);
        triggerToast('Failed to copy link.');
      }
    }
  };

  const handleSelectMedia = (media, playlist) => {
    setSelectedMedia(media);
    setCurrentPlaylist(playlist);
    const url = new URL(window.location.href);
    url.searchParams.set('media', media.id);
    window.history.replaceState({}, '', url.pathname + url.search);
  };

  const handleCloseViewer = () => {
    setSelectedMedia(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('media');
    window.history.replaceState({}, '', url.pathname + url.search);
  };

  // Dynamically load Google AdSense script if Publisher ID is configured
  useEffect(() => {
    const pubId = import.meta.env.VITE_ADSENSE_PUB_ID;
    if (pubId && pubId !== 'YOUR_ADSENSE_PUB_ID') {
      const script = document.createElement('script');
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pubId}`;
      script.async = true;
      script.crossOrigin = "anonymous";
      document.head.appendChild(script);
    }
  }, []);

  const handleLoginSuccess = (newToken, email) => {
    loginSuccess(newToken, email);
    if (email === 'heyeveyka@gmail.com') {
      navigate('/admin');
    } else {
      navigate('/profile');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  // Centralized like toggle handler (works in Feed card and Fullscreen details)
  const handleLikeToggle = async (e, id) => {
    if (e) e.stopPropagation();
    
    const isLiked = likedPosts.includes(id);
    let newLiked;
    if (isLiked) {
      newLiked = likedPosts.filter(x => x !== id);
    } else {
      newLiked = [...likedPosts, id];
      try {
        const result = await likeMedia(id);
        // Sync playlist state
        setSelectedMedia(prev => prev && prev.id === id ? { ...prev, likes: result.likes } : prev);
        setCurrentPlaylist(prev => prev.map(m => m.id === id ? { ...m, likes: result.likes } : m));
      } catch (err) {
        console.error(err);
      }
    }
    setLikedPosts(newLiked);
    localStorage.setItem('eveyka_liked_posts', JSON.stringify(newLiked));
  };

  const handleBookmarkToggle = (e, id) => {
    if (e) e.stopPropagation();
    const isBookmarked = bookmarkedPosts.includes(id);
    let newBookmarks;
    if (isBookmarked) {
      newBookmarks = bookmarkedPosts.filter(x => x !== id);
    } else {
      newBookmarks = [...bookmarkedPosts, id];
    }
    setBookmarkedPosts(newBookmarks);
    localStorage.setItem('eveyka_bookmarked_posts', JSON.stringify(newBookmarks));
    triggerToast(isBookmarked ? 'Removed from saved items.' : 'Saved to bookmarks!');
  };

  // Routing navigation helpers
  const handleProfileClick = () => {
    if (isLoggedIn) {
      navigate('/profile');
    } else {
      navigate('/login');
    }
  };

  const handleBack = () => {
    if (location.pathname === '/register') {
      navigate('/login');
    } else {
      navigate('/');
    }
  };

  if (!authReady) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#0d0f17',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontFamily: 'system-ui, sans-serif'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(255,255,255,0.05)', width: '32px', height: '32px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.2)', borderTopColor: 'var(--accent-pink)', animation: 'spin 0.8s linear infinite' }}></div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Restoring secure session...</div>
        </div>
      </div>
    );
  }

  const isContactPage = location.pathname === '/contact';

  return (
    <div className="app-wrapper">
      <div className="app-container">
        
        {/* Top Header Section */}
        {!isContactPage && (
          <header 
            className="app-header"
            style={{
              transform: showHeader ? 'translateY(0)' : 'translateY(-80px)',
              opacity: showHeader ? 1 : 0,
              transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease'
            }}
          >
            {location.pathname !== '/' && !searchOpen && (
              <button className="icon-btn" onClick={handleBack} style={{ marginRight: '12px' }}>
                <ArrowLeft size={18} />
              </button>
            )}

            {searchOpen ? (
              <div style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '20px',
                padding: '0 10px',
                height: '34px'
              }}>
                <Search size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (location.pathname !== '/') navigate('/');
                  }}
                  placeholder="Search feeds, reels, #tags..."
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#fff',
                    fontSize: '13px',
                    minWidth: 0
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '2px'
                  }}
                  aria-label="Close search"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <>
                <div className="logo-container" onClick={() => navigate('/')} style={{ cursor: 'pointer', gap: 0, marginRight: 'auto' }}>
                  <span className="logo-text">Eveyka</span>
                </div>

                {/* Header Action Buttons */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    className="icon-btn"
                    onClick={() => {
                      if (location.pathname !== '/') navigate('/');
                      setSearchOpen(true);
                    }}
                    title="Search"
                  >
                    <Search size={18} />
                  </button>

                  {isAdmin && (
                    <>
                      <button 
                        className="icon-btn"
                        onClick={() => setUploadOpen(true)}
                        title="Create Post / Reel"
                        style={{ color: 'var(--accent-pink)', border: '1px solid rgba(255, 0, 127, 0.3)', background: 'rgba(255, 0, 127, 0.1)' }}
                      >
                        <Plus size={18} />
                      </button>
                      <button 
                        className="icon-btn"
                        onClick={() => navigate('/admin')}
                        title="Admin Dashboard"
                        style={{ color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)', background: 'rgba(245, 158, 11, 0.1)' }}
                      >
                        <Shield size={17} />
                      </button>
                    </>
                  )}

                  <button 
                    className="icon-btn"
                    onClick={toggleFullscreen}
                    title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                  >
                    {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                  </button>

                  <button 
                    className={`icon-btn ${isContactPage ? 'active' : ''}`}
                    onClick={() => navigate('/contact')}
                    title="Chat with Support"
                    style={{ position: 'relative' }}
                  >
                    <MessageCircle size={18} />
                    {hasUnreadChat && (
                      <span style={{
                        position: 'absolute',
                        top: '2px',
                        right: '2px',
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: 'var(--accent-pink)',
                        boxShadow: '0 0 6px var(--accent-pink)'
                      }} />
                    )}
                  </button>

                  {!isLoggedIn ? (
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: '18px',
                        border: 'none',
                        background: 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple))',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(255, 0, 127, 0.3)',
                        flexShrink: 0
                      }}
                    >
                      <LogIn size={14} />
                      <span>Login</span>
                    </button>
                  ) : (
                    <button
                      className={`icon-btn ${location.pathname === '/profile' ? 'active' : ''}`}
                      onClick={() => navigate('/profile')}
                      title="Profile"
                    >
                      <User size={18} />
                    </button>
                  )}
                </div>
              </>
            )}
          </header>
        )}

        {/* Scroll Content Body Area */}
        <main 
          className="app-content" 
          onScroll={handleScroll}
          style={isContactPage ? { padding: 0, height: '100dvh', display: 'flex', flexDirection: 'column' } : {}}
        >
          <Suspense fallback={
            <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Loading...
            </div>
          }>
          <Routes>
            <Route path="/" element={
              <div className="page-transition">
                <Feed 
                  searchQuery={searchQuery}
                  onSelectMedia={handleSelectMedia}
                  onShare={handleShare}
                  bookmarkedList={bookmarkedPosts}
                  onBookmarkToggle={handleBookmarkToggle}
                />
              </div>
            } />

            <Route path="/about" element={
              <div className="page-transition">
                <AboutPage />
              </div>
            } />

            <Route path="/contact" element={
              <div className="page-transition" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <ContactPage 
                  isLoggedIn={isLoggedIn} 
                  userEmail={userEmail}
                  isPremium={isPremium}
                  onGoToLogin={() => navigate('/login')} 
                  onBack={() => navigate('/')}
                />
              </div>
            } />

            <Route path="/watch-ad" element={
              <div className="page-transition">
                <WatchAdPage />
              </div>
            } />

            <Route path="/privacy" element={
              <div className="page-transition">
                <PrivacyPolicy />
              </div>
            } />

            <Route path="/terms" element={
              <div className="page-transition">
                <TermsOfService />
              </div>
            } />

            <Route path="/login" element={
              <div className="page-transition">
                <AdminLogin 
                  onLoginSuccess={handleLoginSuccess} 
                  onGoToRegister={() => navigate('/register')} 
                />
              </div>
            } />

            <Route path="/register" element={
              <div className="page-transition">
                <AdminRegister 
                  onGoToLogin={() => navigate('/login')} 
                />
              </div>
            } />

            <Route path="/forgot-password" element={
              <div className="page-transition">
                <ForgotPasswordModal 
                  onClose={() => navigate('/login')}
                  onGoToLogin={() => navigate('/login')}
                />
              </div>
            } />

            <Route path="/profile" element={
              isLoggedIn ? (
                <div className="page-transition">
                  <UserProfile 
                    email={userEmail} 
                    token={token}
                    onLogout={handleLogout} 
                    onOpenUpload={() => setUploadOpen(true)}
                    onSelectMedia={handleSelectMedia}
                    bookmarkedList={bookmarkedPosts}
                    onBookmarkToggle={handleBookmarkToggle}
                  />
                </div>
              ) : (
                <Navigate to="/login" replace />
              )
            } />

            <Route path="/admin" element={
              isAdmin ? (
                <div className="page-transition">
                  <AdminDashboard 
                    token={token} 
                    email={userEmail}
                    onLogout={handleLogout} 
                    onOpenUpload={() => setUploadOpen(true)}
                  />
                </div>
              ) : (
                <div className="page-transition" style={{ padding: '40px 20px', textAlign: 'center' }}>
                  <Shield size={48} style={{ color: 'var(--accent-pink)', marginBottom: '16px' }} />
                  <h3 style={{ fontSize: '18px', fontWeight: '800', marginBottom: '8px' }}>Access Denied</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>You do not have administrative privileges to access this page.</p>
                  <button className="icon-btn" style={{ width: 'auto', padding: '0 20px', borderRadius: '20px', fontSize: '13px', fontWeight: '700' }} onClick={() => navigate('/')}>
                    Return Home
                  </button>
                </div>
              )
            } />
          </Routes>
          </Suspense>

          {/* Site Footer — only visible on feed and legal pages, inside scrollable content */}
          {!selectedMedia && !isContactPage && (
            <footer className="app-footer">
              <div className="footer-links">
                <button className="footer-link" onClick={() => navigate('/about')}>About</button>
                <span className="footer-sep">·</span>
                <button className="footer-link" onClick={() => navigate('/contact')}>Contact</button>
                <span className="footer-sep">·</span>
                <button className="footer-link" onClick={() => navigate('/privacy')}>Privacy Policy</button>
                <span className="footer-sep">·</span>
                <button className="footer-link" onClick={() => navigate('/terms')}>Terms of Service</button>
              </div>
              <p className="footer-copy">© {new Date().getFullYear()} Eveyka. All rights reserved.</p>
            </footer>
          )}
        </main>

        {/* Navigation bottom bar */}
        {!isContactPage && (
          <nav className="app-nav">
            <button 
              className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}
              onClick={() => navigate('/')}
            >
              <span className="nav-icon-wrapper">
                <Home size={20} strokeWidth={1.8} />
              </span>
              {location.pathname === '/' && <span>Feed</span>}
            </button>

            {/* Admin sees a Dashboard tab in bottom bar as well */}
            {isAdmin && (
              <button 
                className={`nav-item ${location.pathname === '/admin' ? 'active' : ''}`}
                onClick={() => navigate('/admin')}
              >
                <span className="nav-icon-wrapper">
                  <Shield size={20} strokeWidth={1.8} />
                </span>
                {location.pathname === '/admin' && <span>Dashboard</span>}
              </button>
            )}

            <button 
              className={`nav-item ${location.pathname === '/profile' || location.pathname === '/login' || location.pathname === '/register' ? 'active' : ''}`}
              onClick={handleProfileClick}
            >
              <span className="nav-icon-wrapper">
                {isLoggedIn ? <User size={20} strokeWidth={1.8} /> : <LogIn size={20} strokeWidth={1.8} />}
              </span>
              {(location.pathname === '/profile' || location.pathname === '/login' || location.pathname === '/register') && (
                <span>{isLoggedIn ? 'Profile' : 'Access'}</span>
              )}
            </button>
          </nav>
        )}

        {/* Swipe Fullscreen media details modal overlay */}
        {selectedMedia && (
          <Suspense fallback={null}>
            <FullscreenViewer 
              media={selectedMedia} 
              playlist={currentPlaylist}
              likedList={likedPosts}
              bookmarkedList={bookmarkedPosts}
              onClose={handleCloseViewer} 
              onLikeToggle={handleLikeToggle}
              onBookmarkToggle={handleBookmarkToggle}
              onShare={handleShare}
              isLoggedIn={isLoggedIn}
            />
          </Suspense>
        )}

        {/* Instagram-Grade Creation & Upload Studio modal */}
        {uploadOpen && isAdmin && (
          <Suspense fallback={null}>
            <UploadModal 
              token={token} 
              onClose={() => setUploadOpen(false)} 
              onUploadSuccess={() => {
                window.dispatchEvent(new CustomEvent('eveyka_feed_refresh'));
                triggerToast('Published successfully!');
                if (location.pathname !== '/') {
                  navigate('/');
                }
              }}
            />
          </Suspense>
        )}

        {/* Background Toast Notification */}
        {backgroundToast && (
          <div 
            onClick={() => {
              navigate('/contact');
              setBackgroundToast(null);
            }}
            style={{
              position: 'fixed',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 10000,
              width: '90%',
              maxWidth: '360px',
              background: 'rgba(15, 17, 26, 0.85)',
              border: '1px solid rgba(255, 0, 127, 0.3)',
              borderRadius: '16px',
              padding: '12px 16px',
              boxShadow: '0 12px 32px rgba(0,0,0,0.5), 0 0 20px rgba(255,0,127,0.15)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              cursor: 'pointer',
              animation: 'slideDownFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards'
            }}
          >
            <img 
              src={backgroundToast.avatarUrl} 
              alt="Avatar" 
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid var(--accent-pink)',
                boxShadow: '0 0 8px rgba(255,0,127,0.3)',
                flexShrink: 0
              }}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
              <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>
                {backgroundToast.senderName}
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {backgroundToast.text}
              </span>
            </div>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: 'var(--accent-pink)',
              boxShadow: '0 0 8px var(--accent-pink)',
              flexShrink: 0
            }} />
          </div>
        )}

        <style>{`
          @keyframes slideDownFadeIn {
            from {
              transform: translate(-50%, -20px);
              opacity: 0;
            }
            to {
              transform: translate(-50%, 0);
              opacity: 1;
            }
          }
        `}</style>

        {/* Toast notification component overlay */}
        <div className={`toast-container ${showToast ? 'show' : ''}`}>
          <Check size={16} className="toast-icon" />
          <span>{toastMessage}</span>
        </div>

        {/* PWA Mobile Install Prompt */}
        <InstallPrompt />

      </div>
    </div>
  );
}
