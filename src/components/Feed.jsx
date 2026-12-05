import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Grid, List, Play, Volume2, VolumeX, RotateCcw, Crown, CheckCircle2, Loader2, MoreHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchMedia, likeMedia, deleteMedia, updateMedia, fetchPublicAdminProfile } from '../services/api.js';
import { useAuth } from '../services/useAuth.js';
import { getUnlockedIds } from '../services/adUnlock.js';
import StoriesBar from './StoriesBar.jsx';
import CategoryFilter from './CategoryFilter.jsx';
import AdSenseBanner from './AdSenseBanner.jsx';

// Custom Modern Advanced SVG Icons
const LikeIcon = ({ active, size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={active ? "url(#like-gradient-feed)" : "none"}
    stroke={active ? "none" : "currentColor"}
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <defs>
      <linearGradient id="like-gradient-feed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ff007f" />
        <stop offset="100%" stopColor="#ff7b00" />
      </linearGradient>
    </defs>
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

const CommentIcon = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const ShareIcon = ({ size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);

const BookmarkIcon = ({ active, size = 22, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={active ? "url(#bookmark-gradient-feed)" : "none"}
    stroke={active ? "none" : "currentColor"}
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <defs>
      <linearGradient id="bookmark-gradient-feed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00f0ff" />
        <stop offset="100%" stopColor="#7928ca" />
      </linearGradient>
    </defs>
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);

// Advanced IntersectionObserver video element player with Mute/Unmute and Play Once + Replay controls
function ObservedVideo({ src }) {
  const videoRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);
  const [hasEnded, setHasEnded] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Only auto-play if video hasn't ended its single run
            if (!video.ended) {
              video.play().catch((err) => {
                console.log("Autoplay blocked:", err.message);
              });
            }
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.6 } // Play when at least 60% of the video card is visible
    );

    observer.observe(video);

    return () => {
      if (video) {
        observer.unobserve(video);
      }
    };
  }, []);

  const handleEnded = () => {
    setHasEnded(true);
  };

  const handlePlayAgain = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      setHasEnded(false);
      video.play().catch((err) => console.log("Play error:", err));
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (video) {
      const nextMuted = !isMuted;
      video.muted = nextMuted;
      setIsMuted(nextMuted);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <video
        ref={videoRef}
        src={src}
        muted={isMuted}
        playsInline
        onEnded={handleEnded}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />

      {/* Floating Mute / Unmute Button */}
      <button
        onClick={toggleMute}
        title={isMuted ? "Unmute" : "Mute"}
        style={{
          position: 'absolute',
          bottom: '12px',
          right: '12px',
          background: 'rgba(10, 11, 16, 0.75)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.25)',
          borderRadius: '50%',
          width: '36px',
          height: '36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          cursor: 'pointer',
          zIndex: 10,
          boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
      >
        {isMuted ? (
          <VolumeX size={16} strokeWidth={2.4} />
        ) : (
          <Volume2 size={16} strokeWidth={2.4} color="#00f0ff" />
        )}
      </button>

      {/* Play Again Overlay */}
      {hasEnded && (
        <div
          onClick={handlePlayAgain}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(10, 11, 16, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            zIndex: 15,
            cursor: 'pointer'
          }}
        >
          <div
            style={{
              width: '58px',
              height: '58px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #ff007f 0%, #7928ca 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 24px rgba(255, 0, 127, 0.65)',
              color: '#fff',
              transition: 'transform 0.2s ease'
            }}
          >
            <RotateCcw size={26} strokeWidth={2.5} />
          </div>
          <span
            style={{
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: '700',
              letterSpacing: '0.6px',
              textShadow: '0 2px 8px rgba(0,0,0,0.8)'
            }}
          >
            Play Again
          </span>
        </div>
      )}
    </div>
  );
}

function PostMedia({ item, onSelectMedia, filteredMedia, doubleTapId, handleDoubleTap, isAdUnlocked, onUnlockVip }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);
  const clickTimeoutRef = useRef(null);

  // Clean up click timeout on unmount
  useEffect(() => {
    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
    };
  }, []);

  const handleMediaClick = (e) => {
    e.stopPropagation();
    if (clickTimeoutRef.current) {
      // It's a double tap!
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      handleDoubleTap(item.id);
    } else {
      // It's a single tap!
      clickTimeoutRef.current = setTimeout(() => {
        clickTimeoutRef.current = null;
        // If the user swiped (touch-moved position significantly), don't trigger fullscreen
        if (Math.abs(touchStart - touchEnd) > 15) {
          return;
        }
        onSelectMedia(item, filteredMedia);
      }, 250);
    }
  };

  const handleTouchStart = (e) => {
    const x = e.targetTouches[0].clientX;
    setTouchStart(x);
    setTouchEnd(x); // Initialize touchEnd to touchStart to prevent false swipes on simple taps
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    const diff = touchStart - touchEnd;
    if (diff > 30) {
      if (activeSlide < item.urls.length - 1) {
        setActiveSlide(prev => prev + 1);
      }
    } else if (diff < -30) {
      if (activeSlide > 0) {
        setActiveSlide(prev => prev - 1);
      }
    }
  };

  if (item.type !== 'carousel' || !item.urls || item.urls.length === 0) {
    const isVideo = item.type === 'video' || item.type === 'reel' || item.mediaType === 'video';
    const isLockedVip = item.isVip && !isAdUnlocked;

    return (
      <div
        className="post-media-wrapper"
        onClick={(e) => {
          if (isLockedVip) {
            e.stopPropagation();
            if (onUnlockVip) onUnlockVip();
          } else {
            handleMediaClick(e);
          }
        }}
        style={{ position: 'relative', overflow: 'hidden' }}
      >
        <Heart
          size={80}
          fill="currentColor"
          className={`double-tap-heart ${doubleTapId === item.id ? 'animate' : ''}`}
        />
        {isVideo ? (
          <div style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            filter: isLockedVip ? 'blur(20px) brightness(0.6)' : 'none',
            transform: isLockedVip ? 'scale(1.06)' : 'none'
          }}>
            <ObservedVideo src={item.url} />
            {item.type === 'reel' && (
              <span style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                background: 'linear-gradient(135deg, #ff007f 0%, #ff5e36 100%)',
                color: '#fff',
                fontSize: '9px',
                fontWeight: '800',
                padding: '3px 7px',
                borderRadius: '6px',
                letterSpacing: '0.5px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
                zIndex: 3
              }}>
                REEL
              </span>
            )}
          </div>
        ) : (
          <img
            src={item.url}
            alt={item.title}
            loading="lazy"
            decoding="async"
            style={{
              filter: isLockedVip ? 'blur(20px) brightness(0.6)' : 'none',
              transform: isLockedVip ? 'scale(1.06)' : 'none'
            }}
          />
        )}

        {/* VIP Lock Overlay */}
        {isLockedVip && (
          <div
            onClick={(e) => { e.stopPropagation(); if (onUnlockVip) onUnlockVip(); }}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0, 0, 0, 0.5)',
              backdropFilter: 'blur(6px)',
              cursor: 'pointer',
              padding: '20px',
              textAlign: 'center',
              zIndex: 4
            }}
          >
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: '0 0 20px rgba(245, 158, 11, 0.7)',
              marginBottom: '10px'
            }}>
              <Crown size={26} />
            </div>
            <span style={{ fontSize: '15px', fontWeight: '900', color: '#fff' }}>Exclusive Post (Free)</span>
            <span style={{ fontSize: '11px', color: '#fbbf24', marginTop: '2px' }}>Watch a quick ad to unlock this exclusive post for free</span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); if (onUnlockVip) onUnlockVip(); }}
              style={{
                marginTop: '12px',
                padding: '8px 20px',
                borderRadius: '16px',
                border: 'none',
                background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                color: '#fff',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(236, 72, 153, 0.4)'
              }}
            >
              Watch Ad to Unlock Free
            </button>
          </div>
        )}

        {/* VIP Badge on Top Left */}
        {item.isVip && !isLockedVip && (
          <div style={{
            position: 'absolute',
            top: '10px',
            left: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
            color: '#fff',
            fontSize: '9px',
            fontWeight: '900',
            padding: '3px 8px',
            borderRadius: '6px',
            letterSpacing: '0.5px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
            zIndex: 3
          }}>
            <Crown size={10} /> VIP EXCLUSIVE
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="post-media-wrapper"
      onClick={handleMediaClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ overflow: 'hidden', position: 'relative' }}
    >
      <Heart
        size={80}
        fill="currentColor"
        className={`double-tap-heart ${doubleTapId === item.id ? 'animate' : ''}`}
      />

      {/* Slide index pill (e.g. 1/3) */}
      <div className="carousel-index-pill">
        {activeSlide + 1}/{item.urls.length}
      </div>

      {/* Navigation chevrons (left/right) */}
      {activeSlide > 0 && (
        <button
          className="carousel-nav-btn left"
          onClick={(e) => {
            e.stopPropagation();
            setActiveSlide(prev => prev - 1);
          }}
          aria-label="Previous slide"
        >
          <ChevronLeft size={16} strokeWidth={2.5} />
        </button>
      )}

      {activeSlide < item.urls.length - 1 && (
        <button
          className="carousel-nav-btn right"
          onClick={(e) => {
            e.stopPropagation();
            setActiveSlide(prev => prev + 1);
          }}
          aria-label="Next slide"
        >
          <ChevronRight size={16} strokeWidth={2.5} />
        </button>
      )}

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'flex',
          width: `${item.urls.length * 100}%`,
          height: '100%',
          flexShrink: 0,
          transform: `translateX(-${(activeSlide * 100) / item.urls.length}%)`,
          transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {item.urls.map((slideUrl, idx) => (
          <div key={idx} style={{ width: `${100 / item.urls.length}%`, height: '100%', flexShrink: 0 }}>
            <img
              src={slideUrl}
              alt={`${item.title} slide ${idx + 1}`}
              loading="lazy"
              decoding="async"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        ))}
      </div>

      <div className="carousel-indicators">
        {item.urls.map((_, idx) => (
          <div
            key={idx}
            className={`carousel-dot ${activeSlide === idx ? 'active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function Feed({ onSelectMedia, onShare, bookmarkedList = [], onBookmarkToggle }) {
  const { token, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [adUnlockedIds] = useState(() => getUnlockedIds('post'));
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [editingPostId, setEditingPostId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingDesc, setEditingDesc] = useState('');
  const [mediaItems, setMediaItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'grid' or 'list'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(5);
  const loaderRef = useRef(null);
  const [likedPosts, setLikedPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('eveyka_liked_posts') || '[]');
    } catch {
      return [];
    }
  });

  const [adminProfile, setAdminProfile] = useState(() => ({
    displayName: localStorage.getItem('eveyka_admin_name') || 'Eveyka',
    photoURL: localStorage.getItem('eveyka_admin_photo') || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
  }));

  useEffect(() => {
    const loadLiveProfile = async () => {
      try {
        const liveProfile = await fetchPublicAdminProfile();
        if (liveProfile && (liveProfile.photoURL || liveProfile.displayName)) {
          const photo = (liveProfile.photoURL && liveProfile.photoURL !== '[object Object]')
            ? liveProfile.photoURL
            : (localStorage.getItem('eveyka_admin_photo') || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80');
          const name = liveProfile.displayName || localStorage.getItem('eveyka_admin_name') || 'Eveyka';
          setAdminProfile({ displayName: name, photoURL: photo });
          if (photo) localStorage.setItem('eveyka_admin_photo', photo);
          if (name) localStorage.setItem('eveyka_admin_name', name);
        }
      } catch (err) {
        console.warn('Failed to load live admin profile in Feed:', err);
      }
    };

    loadLiveProfile();

    const handleProfileUpdate = (e) => {
      if (e.detail) {
        setAdminProfile(prev => ({
          displayName: e.detail.displayName || prev.displayName,
          photoURL: e.detail.photoURL || prev.photoURL
        }));
      } else {
        loadLiveProfile();
      }
    };

    window.addEventListener('eveyka_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('eveyka_profile_updated', handleProfileUpdate);
  }, []);

  // Filter criteria logic
  const filteredMedia = mediaItems.filter(item => {
    // Category filter
    let matchesCategory = true;
    if (selectedCategory !== 'all') {
      if (selectedCategory === 'reels') {
        matchesCategory = item.type === 'video' || item.type === 'reel' || item.postType === 'reel' || item.category === 'Reels' || (item.tags && item.tags.some(t => t.toLowerCase().includes('reel')));
      } else if (selectedCategory === 'aesthetic') {
        matchesCategory = item.type === 'image' || item.type === 'carousel';
      } else if (selectedCategory === 'vip') {
        matchesCategory = item.isVip || (item.tags && item.tags.some(t => t.toLowerCase().includes('vip')));
      } else if (selectedCategory === 'cyberpunk') {
        matchesCategory = (item.title && item.title.toLowerCase().includes('cyber')) ||
          (item.description && item.description.toLowerCase().includes('neon')) ||
          (item.tags && item.tags.some(t => t.toLowerCase().includes('cyber')));
      } else if (selectedCategory === 'nature') {
        matchesCategory = (item.title && item.title.toLowerCase().includes('forest')) ||
          (item.title && item.title.toLowerCase().includes('sunset')) ||
          (item.description && item.description.toLowerCase().includes('ocean'));
      }
    }

    // Search Query filter
    let matchesSearch = true;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const titleMatch = (item.title || '').toLowerCase().includes(q);
      const descMatch = (item.description || '').toLowerCase().includes(q);
      const tagMatch = item.tags && item.tags.some(t => t.toLowerCase().includes(q));
      matchesSearch = titleMatch || descMatch || tagMatch;
    }

    return matchesCategory && matchesSearch;
  });

  const visibleMedia = filteredMedia.slice(0, visibleCount);

  useEffect(() => {
    loadMedia();
    const handleRefresh = () => {
      loadMedia();
    };
    window.addEventListener('eveyka_feed_refresh', handleRefresh);
    return () => window.removeEventListener('eveyka_feed_refresh', handleRefresh);
  }, []);

  // Reset pagination on filter change
  useEffect(() => {
    setVisibleCount(5);
  }, [selectedCategory, searchQuery]);

  // Set up intersection observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const target = entries[0];
      if (target.isIntersecting && visibleCount < filteredMedia.length) {
        setVisibleCount(prev => prev + 5);
      }
    }, {
      rootMargin: '100px',
      threshold: 0.1
    });

    const loaderEl = loaderRef.current;
    if (loaderEl) {
      observer.observe(loaderEl);
    }

    return () => {
      if (loaderEl) {
        observer.unobserve(loaderEl);
      }
    };
  }, [visibleCount, filteredMedia.length]);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const data = await fetchMedia();
      setMediaItems(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePost = async (id) => {
    if (window.confirm('Are you sure you want to permanently delete this post?')) {
      try {
        await deleteMedia(id, token);
        setMediaItems(prev => prev.filter(item => item.id !== id));
      } catch (err) {
        console.error('Failed to delete media post:', err);
        alert(err.message || 'Deletion failed');
      }
    }
  };

  const handleStartEdit = (item) => {
    setEditingPostId(item.id);
    setEditingTitle(item.title || '');
    setEditingDesc(item.description || '');
  };

  const handleSaveEdit = async () => {
    try {
      const updated = await updateMedia(editingPostId, {
        title: editingTitle,
        description: editingDesc
      }, token);

      setMediaItems(prev => prev.map(item => {
        if (item.id === editingPostId) {
          return {
            ...item,
            title: updated.title || editingTitle,
            description: updated.description || editingDesc
          };
        }
        return item;
      }));
      setEditingPostId(null);
    } catch (err) {
      console.error('Failed to update media details:', err);
      alert(err.message || 'Update failed');
    }
  };

  const handleLike = async (e, id) => {
    e.stopPropagation();

    // Toggle state locally
    const isLiked = likedPosts.includes(id);
    let newLiked;
    if (isLiked) {
      newLiked = likedPosts.filter(x => x !== id);
    } else {
      newLiked = [...likedPosts, id];
      // Fire backend API call
      try {
        const result = await likeMedia(id);
        setMediaItems(prev => prev.map(m => m.id === id ? { ...m, likes: result.likes } : m));
      } catch (err) {
        console.error(err);
      }
    }
    setLikedPosts(newLiked);
    localStorage.setItem('eveyka_liked_posts', JSON.stringify(newLiked));
  };

  // double tap handler
  const [doubleTapId, setDoubleTapId] = useState(null);

  const handleDoubleTap = async (id) => {
    // Trigger like if not already liked
    if (!likedPosts.includes(id)) {
      const newLiked = [...likedPosts, id];
      setLikedPosts(newLiked);
      localStorage.setItem('eveyka_liked_posts', JSON.stringify(newLiked));
      try {
        const result = await likeMedia(id);
        setMediaItems(prev => prev.map(m => m.id === id ? { ...m, likes: result.likes } : m));
      } catch (err) {
        console.error(err);
      }
    }

    // Trigger floating animation & gentle haptic vibration
    if (navigator.vibrate) {
      navigator.vibrate(40);
    }
    setDoubleTapId(id);
    setTimeout(() => setDoubleTapId(null), 800);
  };

  return (
    <div>
      {/* Dynamic Stories Carousel */}
      <StoriesBar mediaList={mediaItems} />

      {/* Category Pills and Live Search */}
      <CategoryFilter
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Grid vs List View Filter Options */}
      <div className="feed-filter-bar">
        <button
          className={`filter-tab ${viewMode === 'list' ? 'active' : ''}`}
          onClick={() => setViewMode('list')}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <List size={16} /> Posts
          </span>
        </button>
        <button
          className={`filter-tab ${viewMode === 'grid' ? 'active' : ''}`}
          onClick={() => setViewMode('grid')}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Grid size={16} /> Grid
          </span>
        </button>
      </div>

      {/* Media Feed Content */}
      <div style={{ minHeight: '300px' }}>
        {loading ? (
          // Skeletons
          <div className="media-list">
            {[1, 2].map(n => (
              <div key={n} className="post-card" style={{ height: '420px' }}>
                <div style={{ display: 'flex', gap: '10px', padding: '12px' }}>
                  <div className="skeleton" style={{ width: '34px', height: '34px', borderRadius: '50%' }}></div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                    <div className="skeleton" style={{ width: '40%', height: '12px', borderRadius: '4px' }}></div>
                    <div className="skeleton" style={{ width: '25%', height: '8px', borderRadius: '4px' }}></div>
                  </div>
                </div>
                <div className="skeleton" style={{ width: '100%', height: '280px' }}></div>
              </div>
            ))}
          </div>
        ) : filteredMedia.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ea5c0' }}>
            <p style={{ fontSize: '15px', fontWeight: '500' }}>No exclusive content available right now.</p>
            <p style={{ fontSize: '12px', color: '#5c627a', marginTop: '4px' }}>Admin will upload amazing videos soon!</p>
          </div>
        ) : viewMode === 'grid' ? (
          // Grid View Layout
          <div className="media-grid">
            {visibleMedia.map(item => (
              <div
                key={item.id}
                className="grid-item"
                onClick={() => onSelectMedia(item, filteredMedia)}
              >
                {item.type !== 'image' && (
                  <div className="grid-item-badge">
                    {item.type === 'video' ? (
                      <Play size={10} fill="currentColor" style={{ display: 'block' }} />
                    ) : (
                      <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style={{ display: 'block' }}>
                        <path d="M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm-1.5 12.5H6.5v-9h11v9ZM21.5 7v11a1.5 1.5 0 0 1-1.5 1.5H9v-1.5h11V7h1.5Z" />
                      </svg>
                    )}
                  </div>
                )}
                {item.type === 'video' ? (
                  <video src={item.url} muted playsInline style={{ pointerEvents: 'none' }} />
                ) : (
                  <img src={item.url} alt={item.title} loading="lazy" decoding="async" />
                )}
                <div className="grid-item-overlay">
                  <div className="overlay-stats">
                    <span className="overlay-stat"><Heart size={14} fill="#fff" /> {(item.likes || 0) + (item.fakeLikes || 0)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          // Instagram-like Card List Layout
          <div className="media-list">
            {visibleMedia.map((item, idx) => {
              const isLiked = likedPosts.includes(item.id);
              return (
                <React.Fragment key={item.id}>
                  <div className="post-card">
                    {/* Header */}
                    <div className="post-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px' }}>
                      <div className="post-user" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
                          padding: '1.8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxSizing: 'border-box',
                          flexShrink: 0
                        }}>
                          <img
                            src={adminProfile.photoURL || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'}
                            alt={adminProfile.displayName || 'Eveyka'}
                            className="post-avatar"
                            onError={(e) => {
                              e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80';
                            }}
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: '2px solid #0d0f17',
                              display: 'block',
                              margin: 0,
                              boxSizing: 'border-box'
                            }}
                          />
                        </div>
                        <div>
                          <div className="post-username" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--text-primary)' }}>{adminProfile.displayName || 'Eveyka'}</span>
                            <CheckCircle2 size={13} style={{ color: 'var(--accent-pink)', fill: 'rgba(255, 0, 127, 0.15)' }} />
                          </div>
                          <div className="post-date" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {new Date(item.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </div>
                        </div>
                      </div>

                      {/* Options Button / 3-Dot Dropdown Menu */}
                      <div style={{ position: 'relative' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(activeMenuId === item.id ? null : item.id);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            padding: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '50%',
                            transition: 'color 0.2s, background-color 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = '#fff';
                            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = 'var(--text-secondary)';
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <MoreHorizontal size={18} strokeWidth={2.2} />
                        </button>

                        {activeMenuId === item.id && (
                          <div style={{
                            position: 'absolute',
                            top: '32px',
                            right: '0',
                            background: 'rgba(15, 17, 26, 0.95)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: '8px',
                            padding: '4px',
                            zIndex: 10,
                            display: 'flex',
                            flexDirection: 'column',
                            minWidth: '120px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                            backdropFilter: 'blur(8px)'
                          }}>
                            {isAdmin ? (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(null);
                                    handleStartEdit(item);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#fff',
                                    padding: '6px 10px',
                                    textAlign: 'left',
                                    fontSize: '11px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                  Edit Post
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(null);
                                    handleDeletePost(item.id);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#ff3b30',
                                    padding: '6px 10px',
                                    textAlign: 'left',
                                    fontSize: '11px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 59, 48, 0.08)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                  Delete Post
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(null);
                                    if (onShare) onShare(e, item);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#fff',
                                    padding: '6px 10px',
                                    textAlign: 'left',
                                    fontSize: '11px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    borderRadius: '4px'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                  Share Post
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(null);
                                    navigator.clipboard.writeText(`${window.location.origin}/?media=${item.id}`);
                                    alert('Link copied to clipboard!');
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#fff',
                                    padding: '6px 10px',
                                    textAlign: 'left',
                                    fontSize: '11px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    borderRadius: '4px'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                  Copy Link
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Visual Content Wrapper */}
                    <PostMedia
                      item={item}
                      onSelectMedia={onSelectMedia}
                      filteredMedia={filteredMedia}
                      doubleTapId={doubleTapId}
                      handleDoubleTap={handleDoubleTap}
                      isAdUnlocked={isAdmin || adUnlockedIds.includes(item.id)}
                      onUnlockVip={() =>
                        navigate('/watch-ad', {
                          state: {
                            type: 'post',
                            id: item.id,
                            returnTo: '/',
                            title: 'Unlock Exclusive Post Free',
                            subtitle: 'Watch this short 5s ad to unlock this post for free!'
                          }
                        })
                      }
                    />

                    {/* Actions & Likes count */}
                    <div className="post-actions">
                      <div className="action-buttons" style={{ display: 'flex', width: '100%' }}>
                        <button
                          className={`post-btn ${isLiked ? 'liked' : ''}`}
                          onClick={(e) => handleLike(e, item.id)}
                        >
                          <LikeIcon active={isLiked} size={22} />
                        </button>
                        <button className="post-btn" onClick={() => onSelectMedia(item, filteredMedia)}>
                          <CommentIcon size={22} />
                        </button>
                        <button className="post-btn share-btn" onClick={(e) => onShare && onShare(e, item)}>
                          <ShareIcon size={22} />
                        </button>
                        <button
                          className="post-btn"
                          onClick={(e) => onBookmarkToggle && onBookmarkToggle(e, item.id)}
                          style={{ marginLeft: 'auto' }}
                        >
                          <BookmarkIcon active={bookmarkedList.includes(item.id)} size={22} />
                        </button>
                      </div>
                    </div>

                    {/* Text details */}
                    <div className="post-info">
                      <div className="post-likes">
                        {((item.likes || 0) + (item.fakeLikes || 0)).toLocaleString()} likes
                      </div>
                      <div className="post-caption">
                        <span>{adminProfile.displayName.toLowerCase().replace(/\s+/g, '_')}</span>
                        {item.title}
                        {item.description && (
                          <p style={{ marginTop: '6px', fontSize: '12px', color: '#9ea5c0', fontWeight: 'normal', lineHeight: '1.4' }}>
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  {(idx + 1) % 3 === 0 && <AdSenseBanner variant="banner" />}
                </React.Fragment>
              );
            })}
            <AdSenseBanner variant="banner" />
          </div>
        )}
      </div>

      {/* Infinite Scroll Loader Trigger */}
      {visibleCount < filteredMedia.length && (
        <div ref={loaderRef} style={{ display: 'flex', justifyContent: 'center', padding: '24px 0', width: '100%' }}>
          <Loader2 className="pulse-active" style={{ color: 'var(--accent-pink)', animation: 'spin 1s linear infinite' }} />
        </div>
      )}
      {/* Edit Post Modal Overlay */}
      {editingPostId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(10, 11, 16, 0.85)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          backdropFilter: 'blur(8px)',
          fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>
          <div style={{
            background: '#0d0f17',
            border: '1px solid var(--border-glass)',
            borderRadius: '16px',
            padding: '24px',
            width: '100%',
            maxWidth: '400px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
          }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#fff', fontWeight: '800' }}>Edit Post Details</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>Title</label>
              <input
                type="text"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '8px',
                  padding: '10px',
                  color: '#fff',
                  outline: 'none',
                  fontSize: '13px'
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>Description</label>
              <textarea
                value={editingDesc}
                onChange={(e) => setEditingDesc(e.target.value)}
                rows={3}
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '8px',
                  padding: '10px',
                  color: '#fff',
                  outline: 'none',
                  fontSize: '13px',
                  resize: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button
                type="button"
                onClick={() => setEditingPostId(null)}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.05)',
                  border: 'none',
                  color: '#fff',
                  padding: '10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                style={{
                  flex: 1,
                  background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                  border: 'none',
                  color: '#fff',
                  padding: '10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
