import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Heart, Play, Pause, ChevronLeft, ChevronRight, Sparkles, Send, Volume2, VolumeX } from 'lucide-react';

const isVideoUrl = (url, type) => {
  if (type === 'video' || type === 'reel') return true;
  if (typeof url === 'string') {
    const clean = url.split('?')[0].toLowerCase();
    return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m4v') || clean.includes('/video/');
  }
  return false;
};

export default function StoriesBar({ mediaList = [] }) {
  const stories = (mediaList || []).slice(0, 15).map((m, idx) => {
    const isVideo = isVideoUrl(m.url, m.type) || isVideoUrl(m.urls?.[0], m.type);
    return {
      id: m.id,
      username: m.title || `Story #${idx + 1}`,
      avatar: m.thumbnail || (isVideo ? m.url : (m.urls?.[0] || m.url)),
      type: isVideo ? 'video' : 'image',
      mediaUrl: m.url || m.urls?.[0],
      caption: m.description || m.title || '',
      time: m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'recent',
      isVIP: !!m.isVip
    };
  });

  const [activeStoryIdx, setActiveStoryIdx] = useState(null);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isStoryMuted, setIsStoryMuted] = useState(false);
  const [likedStories, setLikedStories] = useState({});
  const [replyText, setReplyText] = useState('');
  const [showHeartPop, setShowHeartPop] = useState(false);
  
  const timerRef = useRef(null);
  const storyVideoRef = useRef(null);

  const activeStory = activeStoryIdx !== null ? stories[activeStoryIdx] : null;

  // Story progress timer for images or fallback
  useEffect(() => {
    if (activeStoryIdx === null || isPaused) return;

    // If current story is video, we let onTimeUpdate handle progress
    if (activeStory?.type === 'video') return;

    const interval = 40;
    const duration = 5000;
    const increment = (interval / duration) * 100;

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (activeStoryIdx < stories.length - 1) {
            setActiveStoryIdx((prevIdx) => prevIdx + 1);
            return 0;
          } else {
            setActiveStoryIdx(null);
            return 0;
          }
        }
        return prev + increment;
      });
    }, interval);

    return () => clearInterval(timerRef.current);
  }, [activeStoryIdx, isPaused, activeStory?.type, stories.length]);

  // Handle video pause / play sync with isPaused state
  useEffect(() => {
    if (storyVideoRef.current && activeStory?.type === 'video') {
      if (isPaused) {
        storyVideoRef.current.pause();
      } else {
        storyVideoRef.current.play().catch(() => {});
      }
    }
  }, [isPaused, activeStoryIdx, activeStory?.type]);

  const openStory = (idx) => {
    setActiveStoryIdx(idx);
    setProgress(0);
    setIsPaused(false);
    setReplyText('');
  };

  const closeStory = () => {
    setActiveStoryIdx(null);
    setProgress(0);
    setIsPaused(false);
  };

  const nextStory = (e) => {
    e?.stopPropagation();
    if (activeStoryIdx < stories.length - 1) {
      setActiveStoryIdx((prev) => prev + 1);
      setProgress(0);
      setIsPaused(false);
    } else {
      closeStory();
    }
  };

  const prevStory = (e) => {
    e?.stopPropagation();
    if (activeStoryIdx > 0) {
      setActiveStoryIdx((prev) => prev - 1);
      setProgress(0);
      setIsPaused(false);
    } else {
      setProgress(0);
      if (storyVideoRef.current) {
        storyVideoRef.current.currentTime = 0;
        storyVideoRef.current.play().catch(() => {});
      }
    }
  };

  const toggleLike = (e) => {
    e?.stopPropagation();
    if (!activeStory) return;
    const isNowLiked = !likedStories[activeStory.id];
    setLikedStories((prev) => ({
      ...prev,
      [activeStory.id]: isNowLiked
    }));
    if (isNowLiked) {
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 900);
      if (navigator.vibrate) navigator.vibrate(40);
    }
  };

  const toggleStoryMute = (e) => {
    e?.stopPropagation();
    setIsStoryMuted((prev) => !prev);
  };

  if (stories.length === 0) return null;

  return (
    <div style={{ width: '100%', marginBottom: '12px' }}>
      {/* Horizontal Scroll Circular Stories Row */}
      <div 
        style={{
          display: 'flex',
          gap: '14px',
          padding: '10px 16px 6px',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
          alignItems: 'center'
        }}
      >
        {stories.map((story, idx) => {
          const isStoryVideo = story.type === 'video' || isVideoUrl(story.avatar, story.type);

          return (
            <div
              key={story.id}
              onClick={() => openStory(idx)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                flexShrink: 0,
                userSelect: 'none'
              }}
            >
              {/* Circular Gradient Ring Avatar */}
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  padding: '2.5px',
                  background: story.isVIP 
                    ? 'linear-gradient(135deg, #ff007f 0%, #ffd700 50%, #9d4edd 100%)' 
                    : 'linear-gradient(135deg, #ff007f 0%, #9d4edd 50%, #00f0ff 100%)',
                  boxShadow: '0 4px 14px rgba(255, 0, 127, 0.28)',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'transform 0.2s ease',
                  boxSizing: 'border-box'
                }}
              >
                <div 
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: '#0a0b10',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    position: 'relative'
                  }}
                >
                  {isStoryVideo ? (
                    <video
                      src={story.avatar}
                      muted
                      playsInline
                      autoPlay
                      loop
                      preload="metadata"
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        display: 'block',
                        pointerEvents: 'none'
                      }}
                    />
                  ) : (
                    <img
                      src={story.avatar}
                      alt={story.username}
                      decoding="async"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />
                  )}
                </div>

                {story.isVIP && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '-2px',
                      right: '-2px',
                      background: 'linear-gradient(45deg, #ffd700, #ff8800)',
                      color: '#000',
                      fontSize: '8px',
                      fontWeight: '900',
                      padding: '2px 5px',
                      borderRadius: '10px',
                      border: '1.5px solid #0a0b10',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.6)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '2px',
                      zIndex: 3
                    }}
                  >
                    <Sparkles size={8} /> VIP
                  </div>
                )}
              </div>

              {/* Username Label */}
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: '600',
                  color: 'var(--text-secondary)',
                  maxWidth: '64px',
                  textAlign: 'center',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {story.username}
              </span>
            </div>
          );
        })}
      </div>

      {/* Fullscreen Story Viewer (Mounted cleanly via Portal directly into document.body) */}
      {activeStory && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.95)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            userSelect: 'none',
            overflow: 'hidden'
          }}
          onMouseDown={() => setIsPaused(true)}
          onMouseUp={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          {/* Main Story Phone Canvas */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '430px',
              height: '100%',
              maxHeight: '100dvh',
              backgroundColor: '#0a0b10',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflow: 'hidden',
              boxShadow: '0 0 50px rgba(0,0,0,0.9)'
            }}
          >
            {/* Top Multi-Segment Progress Bars */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                zIndex: 50,
                padding: '16px 14px 10px',
                display: 'flex',
                gap: '5px',
                background: 'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, transparent 100%)'
              }}
            >
              {stories.map((s, idx) => (
                <div
                  key={s.id}
                  style={{
                    flex: 1,
                    height: '2.5px',
                    backgroundColor: 'rgba(255, 255, 255, 0.35)',
                    borderRadius: '3px',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      backgroundColor: '#ffffff',
                      borderRadius: '3px',
                      width:
                        idx < activeStoryIdx
                          ? '100%'
                          : idx === activeStoryIdx
                          ? `${progress}%`
                          : '0%',
                      transition: 'width 0.04s linear'
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Story Top Header (Avatar, Name, VIP, Close Button) */}
            <div
              style={{
                position: 'absolute',
                top: '28px',
                left: 0,
                right: 0,
                zIndex: 50,
                padding: '0 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {activeStory.type === 'video' ? (
                  <video
                    src={activeStory.avatar}
                    muted
                    playsInline
                    autoPlay
                    loop
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1.8px solid #fff',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.6)',
                      display: 'block'
                    }}
                  />
                ) : (
                  <img
                    src={activeStory.avatar}
                    alt={activeStory.username}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1.8px solid #fff',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.6)',
                      display: 'block'
                    }}
                  />
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '850', color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}>
                    {activeStory.username}
                    {activeStory.isVIP && (
                      <span style={{ fontSize: '9px', fontWeight: '900', background: 'linear-gradient(45deg, #ffd700, #ff8800)', color: '#000', padding: '1px 6px', borderRadius: '8px' }}>
                        VIP
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.8)', textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>
                    {activeStory.time}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {activeStory.type === 'video' && (
                  <button
                    onClick={toggleStoryMute}
                    title={isStoryMuted ? "Unmute" : "Mute"}
                    style={{
                      background: 'rgba(0, 0, 0, 0.5)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      borderRadius: '50%',
                      width: '34px',
                      height: '34px',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)'
                    }}
                  >
                    {isStoryMuted ? <VolumeX size={15} strokeWidth={2.4} /> : <Volume2 size={15} strokeWidth={2.4} color="#00f0ff" />}
                  </button>
                )}

                <button
                  onClick={(e) => { e.stopPropagation(); setIsPaused(!isPaused); }}
                  style={{
                    background: 'rgba(0, 0, 0, 0.5)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    borderRadius: '50%',
                    width: '34px',
                    height: '34px',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)'
                  }}
                >
                  {isPaused ? <Play size={14} fill="#fff" /> : <Pause size={14} fill="#fff" />}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); closeStory(); }}
                  style={{
                    background: 'rgba(0, 0, 0, 0.5)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    borderRadius: '50%',
                    width: '34px',
                    height: '34px',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)'
                  }}
                >
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Media Content Display Container */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#000000',
                overflow: 'hidden'
              }}
            >
              {activeStory.type === 'video' ? (
                <video
                  ref={storyVideoRef}
                  src={activeStory.mediaUrl}
                  autoPlay
                  playsInline
                  muted={isStoryMuted}
                  onEnded={nextStory}
                  onTimeUpdate={(e) => {
                    if (e.target.duration) {
                      setProgress((e.target.currentTime / e.target.duration) * 100);
                    }
                  }}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block'
                  }}
                />
              ) : (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption}
                  decoding="async"
                  fetchPriority="high"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block'
                  }}
                />
              )}

              {/* Tap Left / Right Navigation Hotspots */}
              <div
                onClick={prevStory}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: '80px',
                  bottom: '100px',
                  width: '38%',
                  zIndex: 30,
                  cursor: 'pointer'
                }}
              />
              <div
                onClick={nextStory}
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '80px',
                  bottom: '100px',
                  width: '38%',
                  zIndex: 30,
                  cursor: 'pointer'
                }}
              />

              {/* Floating Heart Pop Animation */}
              {showHeartPop && (
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    zIndex: 40,
                    pointerEvents: 'none',
                    animation: 'heartPop 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
                    filter: 'drop-shadow(0 0 25px rgba(255, 0, 127, 0.9))'
                  }}
                >
                  <Heart size={84} fill="#ff007f" color="#ff007f" />
                </div>
              )}
            </div>

            {/* Bottom Caption & Interactive Reply Bar */}
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 50,
                padding: '16px 16px 24px',
                background: 'linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.6) 70%, transparent 100%)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              {activeStory.caption && (
                <div
                  style={{
                    background: 'rgba(0, 0, 0, 0.55)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    borderRadius: '14px',
                    padding: '8px 14px',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)'
                  }}
                >
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: '500', color: '#ffffff', lineHeight: 1.4, textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                    {activeStory.caption}
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    flex: 1,
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onFocus={() => setIsPaused(true)}
                    onBlur={() => setIsPaused(false)}
                    placeholder={`Reply to ${activeStory.username}...`}
                    style={{
                      width: '100%',
                      height: '42px',
                      background: 'rgba(255, 255, 255, 0.15)',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      borderRadius: '24px',
                      padding: '0 40px 0 16px',
                      color: '#fff',
                      fontSize: '13px',
                      outline: 'none',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      boxSizing: 'border-box'
                    }}
                  />
                  {replyText.trim() && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setReplyText('');
                        setIsPaused(false);
                      }}
                      style={{
                        position: 'absolute',
                        right: '6px',
                        background: 'linear-gradient(135deg, #ff007f, #9d4edd)',
                        border: 'none',
                        borderRadius: '50%',
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        cursor: 'pointer'
                      }}
                    >
                      <Send size={13} fill="#fff" />
                    </button>
                  )}
                </div>

                <button
                  onClick={toggleLike}
                  style={{
                    background: likedStories[activeStory.id] ? '#ff007f' : 'rgba(255, 255, 255, 0.15)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    borderRadius: '50%',
                    width: '42px',
                    height: '42px',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'transform 0.2s ease, background 0.2s ease',
                    boxShadow: likedStories[activeStory.id] ? '0 0 16px rgba(255, 0, 127, 0.7)' : 'none',
                    flexShrink: 0
                  }}
                >
                  <Heart size={18} fill={likedStories[activeStory.id] ? '#fff' : 'none'} />
                </button>
              </div>
            </div>

            {/* Desktop Left/Right Navigation Arrows */}
            {activeStoryIdx > 0 && (
              <button
                onClick={prevStory}
                style={{
                  position: 'absolute',
                  left: '-56px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.15)',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  color: '#fff',
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  backdropFilter: 'blur(10px)'
                }}
                className="story-desktop-nav"
              >
                <ChevronLeft size={22} />
              </button>
            )}

            {activeStoryIdx < stories.length - 1 && (
              <button
                onClick={nextStory}
                style={{
                  position: 'absolute',
                  right: '-56px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.15)',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  color: '#fff',
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  backdropFilter: 'blur(10px)'
                }}
                className="story-desktop-nav"
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
