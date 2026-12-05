import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, LogOut, Heart, ShieldCheck, Camera, Edit2, Check, X, Loader2, Plus, Trash2, AlertCircle, CheckCircle2, Grid, List, Play, Sparkles, Shield } from 'lucide-react';
import { uploadAvatar, fetchMedia, deleteMedia, updateMedia, fetchUserProfile, updateUserProfile } from '../services/api.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import AdSenseBanner from '../components/AdSenseBanner.jsx';
import { useAuth } from '../services/useAuth.js';

// Client-side WebP image compressor using HTML5 canvas
const compressImageToWebP = (file, maxWidth = 300, maxHeight = 300, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Resize calculation maintaining aspect ratio
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) {
            // Re-wrap compressed blob into File
            const compressedFile = new File([blob], file.name.substring(0, file.name.lastIndexOf('.')) + '.webp', {
              type: 'image/webp',
              lastModified: Date.now()
            });
            resolve(compressedFile);
          } else {
            reject(new Error('Canvas blob generation failed'));
          }
        }, 'image/webp', quality);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

export default function UserProfile({ onLogout, onOpenUpload, onSelectMedia, bookmarkedList = [] }) {
  const { token, isAdmin, logout: authLogout } = useAuth();
  const navigate = useNavigate();

  const handleLogoutClick = async () => {
    if (onLogout) {
      await onLogout();
    } else {
      await authLogout();
      navigate('/login');
    }
  };

  // Count local liked posts (computed in loadMediaData)

  // Common Profile States
  const [displayName, setDisplayName] = useState(() => {
    return localStorage.getItem(isAdmin ? 'eveyka_admin_name' : 'eveyka_profile_name') || (isAdmin ? 'Eveyka Admin' : 'VIP Member');
  });
  
  const [photoURL, setPhotoURL] = useState(() => {
    return localStorage.getItem(isAdmin ? 'eveyka_admin_photo' : 'eveyka_profile_photo') || '';
  });

  const [bio, setBio] = useState(() => {
    if (isAdmin) {
      return localStorage.getItem('eveyka_admin_bio') || 'Eveyka Official Administrator account. Content upload and telemetry management profile.';
    } else {
      return localStorage.getItem('eveyka_profile_bio') || 'Exclusive VIP Member stream account. Full access to Eveyka premium media and content collections.';
    }
  });

  // Modal Editing States
  const [isEditing, setIsEditing] = useState(false);
  const [tempDisplayName, setTempDisplayName] = useState('');
  const [tempPhotoURL, setTempPhotoURL] = useState('');
  const [tempBio, setTempBio] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewURL, setPreviewURL] = useState(null);
  const [compressing, setCompressing] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // Sync profile details on start
  useEffect(() => {
    if (token) {
      fetchUserProfile(token)
        .then((userData) => {
          if (userData) {
            if (userData.displayName) setDisplayName(userData.displayName);
            if (userData.photoURL) setPhotoURL(userData.photoURL);
          }
        })
        .catch(err => console.warn('Failed to load profile from server:', err));
    }
  }, [token, isAdmin]);

  // Gallery view and items states
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [profileTab, setProfileTab] = useState('posts'); // 'posts' | 'saved'
  const [mediaList, setMediaList] = useState([]);
  const [likedMediaList, setLikedMediaList] = useState([]);
  const [bookmarkedMediaList, setBookmarkedMediaList] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingMedia, setEditingMedia] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editFakeLikes, setEditFakeLikes] = useState('');
  const [updatingMedia, setUpdatingMedia] = useState(false);
  const [editError, setEditError] = useState('');

  // Custom modal dialog states
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  // Fetch admin exclusive gallery or user's liked posts list
  const loadMediaData = useCallback(async () => {
    setLoadingMedia(true);
    try {
      const currentLiked = JSON.parse(localStorage.getItem('eveyka_liked_posts') || '[]');
      const data = await fetchMedia();
      if (isAdmin) {
        setMediaList(data);
      } else {
        const filtered = data.filter(item => currentLiked.includes(item.id));
        setLikedMediaList(filtered);
      }
      
      const bookmarked = data.filter(item => bookmarkedList.includes(item.id));
      setBookmarkedMediaList(bookmarked);
    } catch (err) {
      console.error('Failed to load media gallery:', err);
    } finally {
      setLoadingMedia(false);
    }
  }, [isAdmin, bookmarkedList]);

  useEffect(() => {
    loadMediaData();
  }, [loadMediaData]);

  const handleStartEdit = () => {
    setTempDisplayName(displayName);
    setTempPhotoURL(photoURL);
    setTempBio(bio);
    setSelectedFile(null);
    setPreviewURL(null);
    setError('');
    setIsEditing(true);
  };

  const handleAvatarSelect = () => {
    if (!saving && !compressing) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.');
      return;
    }

    setCompressing(true);
    setError('');

    try {
      // Compress the image client-side to WebP
      const compressed = await compressImageToWebP(file, 300, 300, 0.85);
      setSelectedFile(compressed);
      
      // Create local preview blob URL
      const localPreview = URL.createObjectURL(compressed);
      setPreviewURL(localPreview);
    } catch (err) {
      setError(err.message || 'Image compression failed.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!tempDisplayName.trim()) {
      setError('Name is required');
      return;
    }

    setSaving(true);
    setError('');

    try {
      let finalPhotoURL = tempPhotoURL;

      // If a compressed image file is waiting to be uploaded
      if (selectedFile) {
        const uploadRes = await uploadAvatar(selectedFile, token);
        finalPhotoURL = (typeof uploadRes === 'object' && uploadRes !== null) ? (uploadRes.url || tempPhotoURL) : (uploadRes || tempPhotoURL);
      }

      // Sync user profile state changes via native API
      if (token) {
        await updateUserProfile(tempDisplayName, finalPhotoURL, token);
      }

      if (isAdmin) {
        localStorage.setItem('eveyka_admin_name', tempDisplayName);
        localStorage.setItem('eveyka_admin_photo', finalPhotoURL);
        localStorage.setItem('eveyka_admin_bio', tempBio);
      } else {
        localStorage.setItem('eveyka_profile_name', tempDisplayName);
        localStorage.setItem('eveyka_profile_photo', finalPhotoURL);
        localStorage.setItem('eveyka_profile_bio', tempBio);
      }

      setDisplayName(tempDisplayName);
      setPhotoURL(finalPhotoURL);
      setBio(tempBio);
      setIsEditing(false);

      window.dispatchEvent(new CustomEvent('eveyka_profile_updated', {
        detail: { displayName: tempDisplayName, photoURL: finalPhotoURL }
      }));
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  // Admin Media Management functions
  const handleDeleteMedia = (id) => {
    setDeleteTargetId(id);
    setDeleteConfirmOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!deleteTargetId) return;
    setDeletingLoading(true);
    setDeletingId(deleteTargetId);
    try {
      await deleteMedia(deleteTargetId, token);
      if (isAdmin) {
        setMediaList(prev => prev.filter(item => item.id !== deleteTargetId));
      }
      setDeleteConfirmOpen(false);
      setDeleteTargetId(null);
    } catch (err) {
      setDeleteConfirmOpen(false);
      triggerCustomAlert('Error Deleting Media', err.message || 'Failed to delete media');
    } finally {
      setDeletingLoading(false);
      setDeletingId(null);
    }
  };

  const triggerCustomAlert = (title, message) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertDialogOpen(true);
  };  const handleStartEditMedia = (item) => {
    setEditingMedia(item);
    setEditTitle(item.title);
    setEditDescription(item.description || '');
    setEditFakeLikes(item.fakeLikes !== undefined ? String(item.fakeLikes) : '0');
    setEditError('');
  };

  const handleSaveEditMedia = async () => {
    if (!editTitle.trim()) {
      setEditError('Title is required');
      return;
    }

    setUpdatingMedia(true);
    setEditError('');
    try {
      const parsedFakeLikes = parseInt(editFakeLikes, 10) || 0;
      await updateMedia(editingMedia.id, {
        title: editTitle,
        description: editDescription,
        fakeLikes: parsedFakeLikes
      }, token);

      if (isAdmin) {
        setMediaList(prev => prev.map(item => item.id === editingMedia.id ? { ...item, title: editTitle, description: editDescription, fakeLikes: parsedFakeLikes } : item));
      }
      setEditingMedia(null);
    } catch (err) {
      setEditError(err.message || 'Failed to save changes');
    } finally {
      setUpdatingMedia(false);
    }
  };
  const activeList = profileTab === 'posts' 
    ? (isAdmin ? mediaList : likedMediaList) 
    : bookmarkedMediaList;

  return (
    <div className="login-screen" style={{ minHeight: 'calc(100vh - 124px)', padding: '24px 16px', justifyContent: 'flex-start', gap: '16px' }}>
      <div className="login-card" style={{ width: '100%', boxSizing: 'border-box' }}>
        
        {/* Instagram-style Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '20px' }}>
          {/* Avatar Column */}
          <div 
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '50%',
              background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
              padding: '2.5px',
              position: 'relative',
              overflow: 'hidden',
              flexShrink: 0
            }}
          >
            <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: '#0a0b10' }}>
              {photoURL ? (
                <img 
                  src={photoURL} 
                  alt={displayName} 
                  onError={(e) => {
                    e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80';
                  }}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justify: 'center' }}>
                  <User size={36} color="#fff" />
                </div>
              )}
            </div>
          </div>

          {/* Stats Column */}
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', textAlign: 'center' }}>
            {isAdmin ? (
              <>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '18px', fontWeight: '800' }}>{mediaList.length}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Posts</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '18px', fontWeight: '800' }}>
                    {mediaList.reduce((acc, item) => acc + (item.likes || 0) + (item.fakeLikes || 0), 0)}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Likes</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: 'var(--accent-pink)', display: 'flex', alignItems: 'center', gap: '2px', justifyContent: 'center' }}>
                    <ShieldCheck size={14} /> Admin
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Role</div>
                </div>
              </>
            ) : (
              <>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '18px', fontWeight: '800' }}>{likedMediaList.length}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Liked</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: 'var(--accent-green)', display: 'flex', alignItems: 'center', gap: '2px', justifyContent: 'center' }}>
                    <ShieldCheck size={14} /> Active
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Status</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                    <Sparkles size={13} /> Free
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Access</div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Name and Bio */}
        <div style={{ marginBottom: '16px', textAlign: 'left' }}>
          <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {displayName}
            {isAdmin && <CheckCircle2 size={14} style={{ color: 'var(--accent-pink)', fill: 'rgba(255, 0, 127, 0.1)' }} />}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', lineHeight: '1.4' }}>
            {bio}
          </div>
        </div>

        {/* Free Ad-Supported Access Banner */}
        <div style={{
          width: '100%',
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(0, 240, 255, 0.08) 100%)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          borderRadius: '14px',
          padding: '12px 16px',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxSizing: 'border-box'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={18} style={{ color: '#10b981', flexShrink: 0 }} />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>
                100% Free Unlimited Access
              </div>
              <div style={{ fontSize: '10.5px', color: '#10b981' }}>
                All features, HD chat photos & voice calls are free (Ad-Supported)
              </div>
            </div>
          </div>
        </div>

        <AdSenseBanner variant="banner" style={{ marginTop: 0, marginBottom: '16px' }} />

        {/* Profile Quick Actions Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
          {isAdmin && (
            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button 
                onClick={onOpenUpload}
                style={{
                  flex: 1,
                  background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                  border: 'none',
                  color: '#fff',
                  borderRadius: '10px',
                  padding: '10px',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  height: '40px',
                  transition: 'all 0.2s',
                  boxShadow: 'var(--shadow-neon-pink)'
                }}
              >
                <Plus size={15} /> Upload Media
              </button>

              <button 
                onClick={() => navigate('/admin')}
                style={{
                  flex: 1,
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(236, 72, 153, 0.2) 100%)',
                  border: '1.5px solid rgba(245, 158, 11, 0.5)',
                  color: '#fbbf24',
                  borderRadius: '10px',
                  padding: '10px',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  height: '40px',
                  transition: 'all 0.2s',
                  boxShadow: '0 0 15px rgba(245, 158, 11, 0.2)'
                }}
              >
                <Shield size={15} /> Admin Panel
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
            <button 
              onClick={handleStartEdit}
              style={{
                flex: 1,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-glass)',
                color: 'var(--text-primary)',
                borderRadius: '8px',
                padding: '10px',
                fontSize: '12.5px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                height: '38px',
                transition: 'all 0.2s'
              }}
            >
              <Edit2 size={13} /> Edit Profile
            </button>

            <button 
              onClick={handleLogoutClick}
              style={{
                flex: 1,
                background: 'rgba(255, 59, 48, 0.08)',
                border: '1px solid rgba(255, 59, 48, 0.2)',
                color: '#ff3b30',
                borderRadius: '8px',
                padding: '10px',
                fontSize: '12.5px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                height: '38px',
                transition: 'all 0.2s'
              }}
            >
              <LogOut size={13} /> Log Out
            </button>
          </div>
        </div>
      </div>
      {/* Saved vs Posts Switcher */}
      <div style={{
        display: 'flex',
        borderTop: '1px solid var(--border-glass)',
        width: '100%',
        justifyContent: 'space-around',
        padding: '12px 0 0 0',
        marginTop: '8px'
      }}>
        <button 
          onClick={() => setProfileTab('posts')}
          style={{
            background: 'none',
            border: 'none',
            color: profileTab === 'posts' ? 'var(--accent-pink)' : 'var(--text-muted)',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: '700',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            paddingBottom: '8px',
            borderBottom: profileTab === 'posts' ? '2px solid var(--accent-pink)' : '2px solid transparent',
            transition: 'all 0.3s'
          }}
        >
          {isAdmin ? 'Uploads' : 'Liked'}
        </button>
        <button 
          onClick={() => setProfileTab('saved')}
          style={{
            background: 'none',
            border: 'none',
            color: profileTab === 'saved' ? 'var(--accent-pink)' : 'var(--text-muted)',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: '700',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            paddingBottom: '8px',
            borderBottom: profileTab === 'saved' ? '2px solid var(--accent-pink)' : '2px solid transparent',
            transition: 'all 0.3s'
          }}
        >
          Saved
        </button>
      </div>

      {/* Instagram Grid / List Tab Switcher */}
      <div style={{
        display: 'flex',
        borderTop: '1px solid var(--border-glass)',
        borderBottom: '1px solid rgba(255,255,255,0.02)',
        padding: '10px 0',
        marginTop: '8px',
        width: '100%',
        justifyContent: 'center',
        gap: '40px'
      }}>
        <button 
          onClick={() => setViewMode('grid')}
          style={{
            background: 'none',
            border: 'none',
            color: viewMode === 'grid' ? 'var(--accent-pink)' : 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s',
            borderBottom: viewMode === 'grid' ? '1.5px solid var(--accent-pink)' : '1.5px solid transparent'
          }}
        >
          <Grid size={18} />
        </button>
        <button 
          onClick={() => setViewMode('list')}
          style={{
            background: 'none',
            border: 'none',
            color: viewMode === 'list' ? 'var(--accent-pink)' : 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s',
            borderBottom: viewMode === 'list' ? '1.5px solid var(--accent-pink)' : '1.5px solid transparent'
          }}
        >
          <List size={18} />
        </button>
      </div>

      {/* Conditional Media Feed Section */}
      <div style={{ width: '100%', marginTop: '4px' }}>
        {loadingMedia && activeList.length === 0 ? (
          <div className="skeleton" style={{ width: '100%', height: '160px', borderRadius: '16px' }}></div>
        ) : viewMode === 'grid' ? (
          /* Instagram 3-column Square Grid */
          <div className="instagram-grid">
            {activeList.map(item => (
              <div 
                key={item.id} 
                className="instagram-grid-item"
                onClick={() => onSelectMedia && onSelectMedia(item, activeList)}
              >
                {item.type === 'video' ? (
                  <video src={item.url} muted playsInline style={{ pointerEvents: 'none' }} />
                ) : (
                  <img src={item.url} alt={item.title} />
                )}

                {/* Video / Carousel badge */}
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

                {/* Hover Overlay */}
                <div className="grid-action-overlay">
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '700' }}>
                    <Heart size={12} fill="#fff" /> {(item.likes || 0) + (item.fakeLikes || 0)}
                  </span>
                  {isAdmin && (
                    <div 
                      style={{ display: 'flex', gap: '8px', marginTop: '6px' }}
                      onClick={(e) => e.stopPropagation()} // Prevent card details open
                    >
                      <button 
                        onClick={() => handleStartEditMedia(item)}
                        style={{
                          background: 'rgba(0, 240, 255, 0.2)',
                          border: '1px solid rgba(0, 240, 255, 0.4)',
                          color: 'var(--accent-cyan)',
                          padding: '4px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '26px',
                          height: '26px'
                        }}
                      >
                        <Edit2 size={12} />
                      </button>
                      <button 
                        onClick={() => handleDeleteMedia(item.id)}
                        disabled={deletingId === item.id}
                        style={{
                          background: 'rgba(255, 59, 48, 0.2)',
                          border: '1px solid rgba(255, 59, 48, 0.4)',
                          color: '#ff3b30',
                          padding: '4px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '26px',
                          height: '26px',
                          margin: 0
                        }}
                      >
                        {deletingId === item.id ? <Loader2 size={12} className="pulse-active" /> : <Trash2 size={12} />}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {activeList.length === 0 && (
              <div style={{ gridColumn: 'span 3', textAlign: 'center', padding: '60px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                {profileTab === 'saved' ? 'No saved bookmarks.' : (isAdmin ? 'No media uploaded yet.' : 'No liked posts yet.')}
              </div>
            )}
          </div>
        ) : (
          /* List view (Horizontal items) */
          <div className="admin-media-list">
            {activeList.map(item => (
              <div key={item.id} className="admin-media-item">
                {item.type === 'video' ? (
                  <video src={item.url} className="admin-item-thumb" muted />
                ) : (
                  <img src={item.url} alt={item.title} className="admin-item-thumb" />
                )}
                <div className="admin-item-info">
                  <div className="admin-item-title">{item.title}</div>
                  <div className="admin-item-meta">
                    {item.type.toUpperCase()} • {(item.likes || 0) + (item.fakeLikes || 0)} Likes • {new Date(item.createdAt).toLocaleDateString('en-US')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    className="admin-edit-btn" 
                    onClick={() => handleStartEditMedia(item)}
                    style={{
                      background: 'rgba(0, 240, 255, 0.05)',
                      border: '1px solid rgba(0, 240, 255, 0.1)',
                      color: 'var(--accent-cyan)',
                      padding: '6px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Edit2 size={14} />
                  </button>
                  {isAdmin && (
                    <button 
                      className="admin-delete-btn" 
                      onClick={() => handleDeleteMedia(item.id)}
                      disabled={deletingId === item.id}
                      style={{ margin: 0 }}
                    >
                      {deletingId === item.id ? <Loader2 size={14} className="pulse-active" /> : <Trash2 size={14} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {activeList.length === 0 && (
              <div style={{ textAlign: 'center', padding: '60px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                {profileTab === 'saved' ? 'No saved bookmarks.' : (isAdmin ? 'No media uploaded yet.' : 'No liked posts yet.')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Modal Popup */}
      {isEditing && (
        <div className="upload-modal" style={{ zIndex: 210 }}>
          <div className="upload-header">
            <button className="icon-btn" onClick={() => setIsEditing(false)} disabled={saving || compressing}>
              <X size={20} />
            </button>
            <span className="modal-title">Edit Profile</span>
            <button 
              className="icon-btn" 
              onClick={handleSaveProfile} 
              disabled={saving || compressing}
              style={{ color: 'var(--accent-pink)' }}
            >
              {saving ? <Loader2 size={20} className="pulse-active" /> : <Check size={20} />}
            </button>
          </div>

          <div className="upload-body edit-profile-body">
            {error && (
              <div className="login-error" style={{ width: '100%', boxSizing: 'border-box' }}>
                <AlertCircle size={16} /> {error}
              </div>
            )}

            {/* Avatar Preview */}
            <div 
              onClick={saving || compressing ? undefined : handleAvatarSelect}
              className={`premium-avatar-wrapper ${(saving || compressing) ? 'disabled' : ''}`}
            >
              <div className="premium-avatar-inner">
                {previewURL ? (
                  <img src={previewURL} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : tempPhotoURL ? (
                  <img src={tempPhotoURL} alt="Current Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <User size={40} color="#fff" />
                  </div>
                )}

                <div className="avatar-hover-overlay">
                  <Camera size={20} />
                  <span className="avatar-upload-text">Upload</span>
                </div>
              </div>
            </div>

            <button 
              onClick={handleAvatarSelect} 
              disabled={saving || compressing}
              className="premium-avatar-btn"
            >
              {compressing ? 'Compressing image...' : 'Change Profile Photo'}
            </button>

            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept="image/*" 
              style={{ display: 'none' }} 
            />

            {/* Display Name Input */}
            <div className="premium-input-group">
              <label className="premium-input-label">Display Name</label>
              <input 
                type="text" 
                className="premium-input" 
                value={tempDisplayName} 
                onChange={(e) => setTempDisplayName(e.target.value)} 
                disabled={saving || compressing}
                placeholder="Enter display name"
              />
            </div>

            {/* Bio Input */}
            <div className="premium-input-group">
              <label className="premium-input-label">Bio</label>
              <textarea 
                className="premium-input" 
                style={{ height: '80px', resize: 'none', padding: '10px', fontFamily: 'inherit', lineHeight: '1.4' }}
                value={tempBio} 
                onChange={(e) => setTempBio(e.target.value)} 
                disabled={saving || compressing}
                placeholder="Enter bio"
                maxLength={160}
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Post Details Modal */}
      {editingMedia && (
        <div className="upload-modal" style={{ zIndex: 210 }}>
          <div className="upload-header">
            <button className="icon-btn" onClick={() => setEditingMedia(null)} disabled={updatingMedia}>
              <X size={20} />
            </button>
            <span className="modal-title">Edit Details</span>
            <button 
              className="icon-btn" 
              onClick={handleSaveEditMedia} 
              disabled={updatingMedia}
              style={{ color: 'var(--accent-cyan)' }}
            >
              <Check size={20} />
            </button>
          </div>

          <div className="upload-body edit-details-body">
            {editError && (
              <div className="login-error">
                <AlertCircle size={16} /> {editError}
              </div>
            )}
            
            <div className="premium-input-group">
              <label className="premium-input-label cyan">Title</label>
              <input 
                type="text" 
                className="premium-input cyan-focus" 
                value={editTitle} 
                onChange={(e) => setEditTitle(e.target.value)} 
                disabled={updatingMedia}
                placeholder="Enter title"
              />
            </div>
            
            <div className="premium-input-group">
              <label className="premium-input-label cyan">Description</label>
              <textarea 
                className="premium-input premium-textarea cyan-focus" 
                value={editDescription} 
                onChange={(e) => setEditDescription(e.target.value)} 
                disabled={updatingMedia}
                placeholder="Enter description"
              />
            </div>
            
            <div className="premium-input-group">
              <label className="premium-input-label cyan">Likes (Manual Fake Count)</label>
              <input 
                type="number" 
                className="premium-input cyan-focus" 
                value={editFakeLikes} 
                onChange={(e) => setEditFakeLikes(e.target.value)} 
                disabled={updatingMedia}
                placeholder="Enter likes count to add"
                min="0"
              />
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Dialog */}
      <ConfirmModal
        isOpen={deleteConfirmOpen}
        title="Delete Content?"
        message="Are you sure you want to permanently delete this media? This cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={handleExecuteDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setDeleteTargetId(null);
        }}
        isLoading={deletingLoading}
      />

      {/* Custom Alert Dialog */}
      <ConfirmModal
        isOpen={alertDialogOpen}
        title={alertTitle}
        message={alertMessage}
        confirmText="OK"
        onConfirm={() => setAlertDialogOpen(false)}
      />
    </div>
  );
}
