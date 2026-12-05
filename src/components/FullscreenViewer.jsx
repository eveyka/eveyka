import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, Volume2, VolumeX, Play, Pause, MessageSquare, Loader2, CheckCircle2, MoreHorizontal, LogIn } from 'lucide-react';
import { fetchComments, addComment, fetchPublicAdminProfile } from '../services/api.js';

// Custom Modern Advanced SVG Icons
const LikeIcon = ({ active, size = 22, ...props }) => (
  <svg 
    viewBox="0 0 24 24" 
    width={size} 
    height={size} 
    fill={active ? "url(#like-gradient-viewer)" : "none"} 
    stroke={active ? "none" : "currentColor"} 
    strokeWidth="1.8" 
    strokeLinecap="round" 
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <defs>
      <linearGradient id="like-gradient-viewer" x1="0%" y1="0%" x2="100%" y2="100%">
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
    fill={active ? "url(#bookmark-gradient-viewer)" : "none"} 
    stroke={active ? "none" : "currentColor"} 
    strokeWidth="1.8" 
    strokeLinecap="round" 
    strokeLinejoin="round"
    style={{ display: 'block' }}
    {...props}
  >
    <defs>
      <linearGradient id="bookmark-gradient-viewer" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00f0ff" />
        <stop offset="100%" stopColor="#7928ca" />
      </linearGradient>
    </defs>
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);

function FullscreenCarousel({ currentMedia }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  const handleTouchStart = (e) => {
    const x = e.targetTouches[0].clientX;
    setTouchStart(x);
    setTouchEnd(x);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    const diff = touchStart - touchEnd;
    if (diff > 30) {
      if (activeSlide < currentMedia.urls.length - 1) {
        setActiveSlide(prev => prev + 1);
      }
    }
    if (diff < -30) {
      if (activeSlide > 0) {
        setActiveSlide(prev => prev - 1);
      }
    }
  };

  return (
    <div 
      style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Slide index pill (e.g. 1/3) */}
      <div className="carousel-index-pill" style={{ top: '72px', right: '16px' }}>
        {activeSlide + 1}/{currentMedia.urls.length}
      </div>

      {/* Navigation Arrows (Left/Right) inside Carousel */}
      {activeSlide > 0 && (
        <button 
          className="icon-btn" 
          onClick={(e) => {
            e.stopPropagation();
            setActiveSlide(prev => prev - 1);
          }}
          style={{ position: 'absolute', left: '12px', zIndex: 12, background: 'rgba(0,0,0,0.6)' }}
        >
          <ChevronLeft size={22} />
        </button>
      )}

      {activeSlide < currentMedia.urls.length - 1 && (
        <button 
          className="icon-btn" 
          onClick={(e) => {
            e.stopPropagation();
            setActiveSlide(prev => prev + 1);
          }}
          style={{ position: 'absolute', right: '12px', zIndex: 12, background: 'rgba(0,0,0,0.6)' }}
        >
          <ChevronRight size={22} />
        </button>
      )}
      <div 
        style={{ 
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'flex', 
          width: `${currentMedia.urls.length * 100}%`, 
          height: '100%',
          flexShrink: 0,
          transform: `translateX(-${(activeSlide * 100) / currentMedia.urls.length}%)`,
          transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {currentMedia.urls.map((slideUrl, idx) => (
          <div key={idx} style={{ width: `${100 / currentMedia.urls.length}%`, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <img 
              src={slideUrl} 
              alt={`${currentMedia.title} slide ${idx + 1}`} 
              decoding="async"
              fetchPriority="high"
              className="viewer-media" 
            />
          </div>
        ))}
      </div>

      <div className="carousel-indicators">
        {currentMedia.urls.map((_, idx) => (
          <div 
            key={idx} 
            className={`carousel-dot ${activeSlide === idx ? 'active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function FullscreenViewer({ media, playlist, onClose, onLikeToggle, likedList, bookmarkedList = [], onBookmarkToggle, onShare, isLoggedIn }) {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  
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
        console.warn('Failed to load live profile in FullscreenViewer:', err);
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
  const [progress, setProgress] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showPlayOverlay, setShowPlayOverlay] = useState(false);
  
  // Comments states
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const videoRef = useRef(null);

  useEffect(() => {
    if (playlist && media) {
      const idx = playlist.findIndex(item => item.id === media.id);
      if (idx !== -1) {
        setCurrentIndex(idx);
      }
    }
  }, [media, playlist]);

  const currentMedia = playlist[currentIndex] || media;
  const isLiked = likedList.includes(currentMedia.id);

  // Playback state synchronization when media updates
  useEffect(() => {
    setIsPlaying(true);
    setProgress(0);
    setPlaybackRate(1);
    setCurrentTime(0);
    setDuration(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = 1;
      videoRef.current.play().catch(e => console.log('Autoplay restriction:', e));
    }
  }, [currentIndex]);

  const loadComments = useCallback(async () => {
    if (!currentMedia) return;
    setLoadingComments(true);
    try {
      const data = await fetchComments(currentMedia.id);
      setComments(data || []);
    } catch (err) {
      console.error('Failed to load comments:', err);
    } finally {
      setLoadingComments(false);
    }
  }, [currentMedia]);

  // Load comments when drawer is opened
  useEffect(() => {
    if (showComments && currentMedia) {
      loadComments();
    }
  }, [showComments, currentMedia, loadComments]);

  const getProfileInfo = () => {
    if (!isMock && auth?.currentUser) {
      return {
        displayName: auth.currentUser.displayName || 'VIP Member',
        photoURL: auth.currentUser.photoURL || ''
      };
    }
    // Mock fallbacks
    const isAdmin = localStorage.getItem('eveyka_admin_token') && localStorage.getItem('eveyka_admin_username') === 'heyeveyka@gmail.com';
    if (isAdmin) {
      return {
        displayName: localStorage.getItem('eveyka_admin_name') || 'Eveyka Admin',
        photoURL: localStorage.getItem('eveyka_admin_photo') || ''
      };
    }
    return {
      displayName: localStorage.getItem('eveyka_profile_name') || 'VIP Member',
      photoURL: localStorage.getItem('eveyka_profile_photo') || ''
    };
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setSubmittingComment(true);
    try {
      const profile = getProfileInfo();
      const newComment = await addComment(currentMedia.id, commentText, profile);
      setComments(prev => [...prev, newComment]);
      setCommentText('');
    } catch (err) {
      console.error('Failed to submit comment:', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleNext = (e) => {
    if (e) e.stopPropagation();
    if (currentIndex < playlist.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handleVideoTap = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;

    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(e => console.log(e));
      setIsPlaying(true);
    }
    setShowPlayOverlay(true);
    setTimeout(() => setShowPlayOverlay(false), 800);
  };

  const handleMuteToggle = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    const nextMute = !isMuted;
    videoRef.current.muted = nextMute;
    setIsMuted(nextMute);
  };

  const handleSpeedToggle = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    let nextRate = 1;
    if (playbackRate === 1) nextRate = 1.25;
    else if (playbackRate === 1.25) nextRate = 1.5;
    else if (playbackRate === 1.5) nextRate = 2;
    else nextRate = 1;
    
    videoRef.current.playbackRate = nextRate;
    setPlaybackRate(nextRate);
  };

  const formatTime = (timeInSeconds) => {
    if (isNaN(timeInSeconds)) return '0:00';
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const duration = videoRef.current.duration || 1;
      const current = videoRef.current.currentTime || 0;
      setCurrentTime(current);
      setDuration(videoRef.current.duration || 0);
      setProgress((current / duration) * 100);
    }
  };

  const handleVideoEnded = () => {
    // If it is the last item, loop it, otherwise go to next
    if (currentIndex < playlist.length - 1) {
      handleNext();
    } else {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(e => console.log(e));
      }
    }
  };

  return (
    <div className="viewer-modal" onClick={onClose}>
      {/* Top Header (Double Pill Floating Island) */}
      <div 
        className="viewer-header" 
        style={{ 
          position: 'absolute',
          top: '16px',
          left: '16px',
          right: '16px',
          height: '40px', 
          padding: 0,
          background: 'none', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          pointerEvents: 'none',
          boxSizing: 'border-box',
          animation: 'none' // Remove default CSS animation shifting layout
        }}
      >
        {/* Left Pill (Back Button) */}
        <button 
          onClick={onClose} 
          style={{ 
            background: 'rgba(10, 11, 16, 0.75)', 
            border: '1px solid rgba(255, 255, 255, 0.08)', 
            color: '#fff', 
            cursor: 'pointer', 
            width: '40px', 
            height: '40px', 
            borderRadius: '50%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            backdropFilter: 'blur(12px)',
            pointerEvents: 'auto',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
            transition: 'transform 0.2s ease',
            boxSizing: 'border-box',
            padding: 0
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.92)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          <ChevronLeft size={20} strokeWidth={2.5} style={{ display: 'block', marginRight: '1px' }} />
        </button>

        {/* Right Pill (Creator profile details & options menu) */}
        <div style={{
          background: 'rgba(10, 11, 16, 0.75)', 
          border: '1px solid rgba(255, 255, 255, 0.08)', 
          borderRadius: '20px', 
          height: '40px', 
          padding: '0 8px 0 8px', 
          display: 'flex', 
          alignItems: 'center', 
          backdropFilter: 'blur(12px)',
          pointerEvents: 'auto',
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          boxSizing: 'border-box'
        }}>
          {/* Creator Profile avatar */}
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
            padding: '1.2px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            flexShrink: 0,
            marginRight: '8px'
          }}>
            <img 
              src={adminProfile.photoURL || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=92'} 
              alt={adminProfile.displayName || "Eveyka"}
              onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=92'; }} 
              style={{ 
                width: '100%', 
                height: '100%', 
                borderRadius: '50%', 
                objectFit: 'cover',
                border: '1.5px solid #0c0e16',
                boxSizing: 'border-box'
              }} 
            />
          </div>

          {/* Username & Checkmark */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '-0.1px', lineHeight: '1' }}>
              {adminProfile.displayName}
            </span>
            <CheckCircle2 size={12} style={{ color: 'var(--accent-pink)', fill: 'rgba(255, 0, 127, 0.15)', display: 'block' }} />
          </div>

          {/* Thin elegant vertical divider */}
          <div style={{ width: '1px', height: '14px', background: 'rgba(255, 255, 255, 0.15)', marginRight: '6px' }} />

          {/* Options / Action menu */}
          <button 
            onClick={(e) => onShare && onShare(e, currentMedia)}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: '#fff', 
              cursor: 'pointer', 
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              opacity: 0.9,
              transition: 'background-color 0.2s ease',
              boxSizing: 'border-box',
              padding: 0
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <MoreHorizontal size={18} strokeWidth={2} style={{ display: 'block' }} />
          </button>
        </div>
      </div>

      {/* Main Interactive Window */}
      <div className="viewer-content">
        {/* Media elements */}
        {currentMedia.type === 'video' ? (
          <div 
            style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
            onClick={handleVideoTap}
          >
            <video
              ref={videoRef}
              src={currentMedia.url}
              className="viewer-media"
              playsInline
              autoPlay
              loop={currentIndex === playlist.length - 1} // Loop if it's the last video
              muted={isMuted}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleVideoEnded}
            />

            {/* Tap Action Feedback Indicator */}
            <div className={`video-overlay-btn ${showPlayOverlay ? 'show' : ''}`}>
              {isPlaying ? <Play size={24} fill="#fff" /> : <Pause size={24} fill="#fff" />}
            </div>

            {/* Modern Custom Video Control Overlay */}
            <div 
              style={{
                position: 'absolute',
                bottom: '100px',
                left: '16px',
                right: '16px',
                zIndex: 20,
                background: 'rgba(10, 11, 16, 0.7)',
                backdropFilter: 'blur(8px)',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
              onClick={(e) => e.stopPropagation()} // Prevent tap-to-pause
            >
              {/* Play/Pause Button */}
              <button 
                onClick={handleVideoTap}
                style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                {isPlaying ? <Pause size={16} fill="#fff" /> : <Play size={16} fill="#fff" />}
              </button>

              {/* Progress scrub bar */}
              <div 
                style={{ flex: 1, height: '4px', background: 'rgba(255,255,255,0.2)', borderRadius: '2px', position: 'relative', cursor: 'pointer' }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const newProgress = clickX / rect.width;
                  if (videoRef.current) {
                    videoRef.current.currentTime = newProgress * videoRef.current.duration;
                  }
                }}
              >
                <div style={{ width: `${progress}%`, height: '100%', background: 'var(--accent-pink)', borderRadius: '2px' }} />
              </div>

              {/* Time display */}
              <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              {/* Playback Rate / Speed Button */}
              <button 
                onClick={handleSpeedToggle}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px',
                  color: 'var(--accent-pink)',
                  fontSize: '10px',
                  fontWeight: '700',
                  padding: '2px 6px',
                  cursor: 'pointer'
                }}
              >
                {playbackRate}x
              </button>

              {/* Mute Button */}
              <button 
                onClick={handleMuteToggle}
                style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>
        ) : currentMedia.type === 'carousel' && currentMedia.urls ? (
          <FullscreenCarousel currentMedia={currentMedia} />
        ) : (
          <img 
            src={currentMedia.url} 
            alt={currentMedia.title} 
            decoding="async"
            fetchPriority="high"
            className="viewer-media" 
            onClick={(e) => e.stopPropagation()} 
          />
        )}
      </div>

      {/* Info Overlay at the bottom */}
      <div className="viewer-info-overlay" onClick={(e) => e.stopPropagation()} style={{
        background: 'linear-gradient(to top, rgba(10, 11, 16, 0.98) 0%, rgba(10, 11, 16, 0.8) 60%, transparent 100%)',
        padding: '36px 16px 24px',
        boxSizing: 'border-box'
      }}>
        {/* Video progress indicator bar */}
        {currentMedia.type === 'video' && (
          <div className="progress-bar-container" style={{ margin: '0 0 16px 0', background: 'rgba(255,255,255,0.1)', height: '2px' }}>
            <div className="progress-bar-fill" style={{ width: `${progress}%`, background: 'var(--accent-pink)', height: '100%' }}></div>
          </div>
        )}

        {/* Actions Row (Instagram style, above text details) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {/* Like */}
            <button 
              className={`post-btn ${isLiked ? 'liked' : ''}`}
              onClick={(e) => onLikeToggle(e, currentMedia.id)}
              style={{ padding: '4px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <LikeIcon active={isLiked} size={24} />
                <span style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--text-primary)' }}>{(currentMedia.likes || 0) + (currentMedia.fakeLikes || 0)}</span>
              </div>
            </button>
            {/* Comment */}
            <button 
              className="post-btn"
              onClick={(e) => { e.stopPropagation(); setShowComments(true); }}
              style={{ padding: '4px', color: 'var(--text-primary)' }}
            >
              <CommentIcon size={24} />
            </button>
            {/* Share */}
            <button 
              className="post-btn share-btn"
              onClick={(e) => onShare && onShare(e, currentMedia)}
              style={{ padding: '4px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <ShareIcon size={24} />
            </button>
          </div>
          {/* Bookmark */}
          <button 
            className="post-btn"
            onClick={(e) => onBookmarkToggle && onBookmarkToggle(e, currentMedia.id)}
            style={{ padding: '4px' }}
          >
            <BookmarkIcon active={bookmarkedList.includes(currentMedia.id)} size={24} />
          </button>
        </div>

        {/* Details Section (Below action buttons, Instagram layout style) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left' }}>
          <div style={{ fontSize: '13.5px', lineHeight: '1.5', color: '#fff' }}>
            <span style={{ fontWeight: '800', marginRight: '6px', cursor: 'pointer' }}>
              {adminProfile.displayName.toLowerCase().replace(/\s+/g, '_')}
            </span>
            <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{currentMedia.title}</span>
          </div>
          {currentMedia.description && (
            <div className="viewer-desc" style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0, opacity: 0.9, lineHeight: '1.4' }}>
              {currentMedia.description}
            </div>
          )}
          <div style={{ fontSize: '9.5px', fontWeight: '600', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginTop: '6px' }}>
            {currentIndex + 1}/{playlist.length} • {new Date(currentMedia.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
        </div>
      </div>

      {/* Slide-Up Comments Drawer Overlay */}
      {showComments && (
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '60%',
          background: '#0d0f17',
          borderTopLeftRadius: '20px',
          borderTopRightRadius: '20px',
          borderTop: '1px solid rgba(255, 0, 127, 0.25)',
          boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.8)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 100,
          animation: 'slideUp 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
        }} onClick={(e) => e.stopPropagation()}>
          {/* Drawer Header */}
          <div style={{
            padding: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
          }}>
            <span style={{ fontSize: '15px', fontWeight: '700' }}>Comments ({comments.length})</span>
            <button 
              onClick={() => setShowComments(false)}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Comments List */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            {loadingComments ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                <Loader2 size={24} className="pulse-active" style={{ color: 'var(--accent-pink)' }} />
              </div>
            ) : comments.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'var(--text-muted)' }}>
                <MessageSquare size={32} style={{ marginBottom: '8px' }} />
                <span style={{ fontSize: '13px' }}>No comments yet. Start the conversation!</span>
              </div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} style={{ display: 'flex', gap: '12px' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
                    padding: '1.5px',
                    flexShrink: 0
                  }}>
                    <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: '#0a0b10', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {comment.userAvatar ? (
                        <img src={comment.userAvatar} alt={comment.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{ fontSize: '10px', fontWeight: '800', color: '#fff' }}>{comment.username.substring(0,2).toUpperCase()}</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-primary)' }}>{comment.username}</span>
                      <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
                        {new Date(comment.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>{comment.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {isLoggedIn ? (
            <>
              {/* Quick Emoji Bar (Instagram Style) */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 16px',
                borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                background: '#090b0f',
                gap: '6px',
                flexShrink: 0
              }}>
                {['❤️', '🙌', '🔥', '😂', '👏', '😍', '✨', '💯'].map(emoji => (
                  <button 
                    key={emoji}
                    type="button"
                    onClick={() => setCommentText(prev => prev + emoji)}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '18px',
                      cursor: 'pointer',
                      padding: '2px 4px',
                      transition: 'transform 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.target.style.transform = 'scale(1.2)'}
                    onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              {/* Input Form (Instagram Style Pill Input) */}
              <form onSubmit={handleCommentSubmit} style={{
                padding: '10px 16px 14px',
                borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
                background: '#0d0f17',
                flexShrink: 0
              }}>
                {/* User Avatar */}
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
                  padding: '1.5px',
                  flexShrink: 0
                }}>
                  <img 
                    src={getProfileInfo().photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'} 
                    alt="Me" 
                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} 
                  />
                </div>

                {/* Pill Container */}
                <div style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '20px',
                  padding: '0 12px 0 4px',
                  height: '36px',
                  position: 'relative',
                  boxSizing: 'border-box'
                }}>
                  <input 
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    disabled={submittingComment}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--text-primary)',
                      paddingLeft: '8px',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button 
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: commentText.trim() ? 'var(--accent-pink)' : 'rgba(255, 0, 127, 0.4)',
                      fontWeight: '700',
                      fontSize: '13px',
                      cursor: 'pointer',
                      padding: '4px 8px',
                      transition: 'all 0.2s'
                    }}
                  >
                    {submittingComment ? <Loader2 size={14} className="pulse-active" /> : 'Post'}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div style={{
              padding: '16px 20px',
              borderTop: '1px solid rgba(255, 255, 255, 0.05)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              background: '#0d0f17',
              flexShrink: 0
            }}>
              <button
                onClick={() => {
                  onClose();
                  navigate('/login');
                }}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-glass)',
                  color: 'var(--accent-pink)',
                  fontSize: '13px',
                  fontWeight: '700',
                  padding: '10px 16px',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 0, 127, 0.08)'; e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.3)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'var(--border-glass)'; }}
              >
                <LogIn size={15} /> Log in to Comment
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
