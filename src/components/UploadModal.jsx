import React, { useState, useRef } from 'react';
import { 
  X, Check, Film, Image as ImageIcon, Sparkles, Upload, Play, 
  Volume2, VolumeX, Plus, Trash2, MapPin, Tag, Lock, 
  EyeOff, MessageSquareOff, ChevronRight, ChevronLeft, RotateCcw, 
  Layers, CheckCircle2, Loader2,
  Camera
} from 'lucide-react';
import { uploadMedia, uploadCarousel } from '../services/api.js';
import { useAuth } from '../services/useAuth.js';

// Preset CSS Filters
const FILTER_PRESETS = [
  { id: 'normal', name: 'Normal', filter: 'none', previewColor: '#fff' },
  { id: 'clarendon', name: 'Clarendon', filter: 'contrast(1.2) saturate(1.25) brightness(1.05)', previewColor: '#38bdf8' },
  { id: 'vivid', name: 'Vivid', filter: 'saturate(1.6) contrast(1.15) brightness(1.02)', previewColor: '#ec4899' },
  { id: 'warm', name: 'Warm Sunset', filter: 'sepia(0.25) saturate(1.4) hue-rotate(-10deg) brightness(1.05)', previewColor: '#f59e0b' },
  { id: 'moon', name: 'Noir Moon', filter: 'grayscale(1) contrast(1.3) brightness(0.95)', previewColor: '#94a3b8' },
  { id: 'neon', name: 'Cyberpunk', filter: 'contrast(1.3) saturate(1.5) hue-rotate(15deg) brightness(1.1)', previewColor: '#a855f7' },
  { id: 'vintage', name: 'Vintage 90s', filter: 'sepia(0.4) contrast(0.9) brightness(1.1) saturate(1.1)', previewColor: '#d97706' },
  { id: 'pastel', name: 'Tokyo Dream', filter: 'brightness(1.1) saturate(1.2) contrast(0.95)', previewColor: '#f472b6' },
];

const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1 Square', icon: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5 Portrait', icon: '4:5', ratio: 4 / 5 },
  { id: '9:16', label: '9:16 Reel', icon: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9 Landscape', icon: '16:9', ratio: 16 / 9 },
  { id: 'original', label: 'Original', icon: 'Auto', ratio: null },
];

const CATEGORIES = [
  { id: 'Reels', label: '🎬 Reels & Shorts', forType: 'reel' },
  { id: 'VIP Exclusive', label: '💎 VIP Exclusive' },
  { id: 'Fashion', label: '👗 Fashion & Style' },
  { id: 'Lifestyle', label: '🌴 Luxury Lifestyle' },
  { id: 'Glamour', label: '✨ Glamour & Beauty' },
  { id: 'Backstage', label: '🌟 Behind The Scenes' },
  { id: 'Cinema', label: '🍿 Cinema & Art' },
];

const POPULAR_HASHTAGS = [
  '#reels', '#viral', '#trending', '#explore', '#eveyka', 
  '#luxury', '#fashion', '#vip', '#exclusive', '#cinematic'
];

const POPULAR_LOCATIONS = [
  'Monaco', 'Paris', 'Dubai', 'New York', 'Mumbai', 'London', 'Tokyo', 'Los Angeles'
];

const QUICK_EMOJIS = ['🔥', '❤️', '✨', '💎', '👑', '📸', '🎬', '🌴', '💫', '⚡'];

export default function UploadModal({ token: propToken, onClose, onUploadSuccess }) {
  const { token: authToken, userEmail } = useAuth();
  const token = propToken || authToken || localStorage.getItem('eveyka_admin_token') || localStorage.getItem('eveyka_token') || '';
  
  // Creation Mode: 'post' | 'reel' | 'story'
  const [creationMode, setCreationMode] = useState('post'); 
  
  // Steps: 0 = SELECT & CROP, 1 = FILTERS & ADJUST, 2 = DETAILS & SHARE, 3 = UPLOADING/SUCCESS
  const [step, setStep] = useState(0); 

  // Media files & state
  const [files, setFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [dragActive, setDragActive] = useState(false);

  // Video / Reel controls
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoDuration, setVideoDuration] = useState(null);
  const videoPlayerRef = useRef(null);

  // Filter & Tuning state
  const [selectedFilter, setSelectedFilter] = useState('normal');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [vignette, setVignette] = useState(0);

  // Metadata & Post Details
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Fashion');
  const [location, setLocation] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [isVipOnly, setIsVipOnly] = useState(false);
  const [disableComments, setDisableComments] = useState(false);
  const [hideLikes, setHideLikes] = useState(false);

  // Upload Status
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadIndex, setUploadIndex] = useState(0);
  const [error, setError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const fileInputRef = useRef(null);

  // Auto-switch defaults when switching creation mode
  const handleModeChange = (mode) => {
    setCreationMode(mode);
    if (mode === 'reel') {
      setAspectRatio('9:16');
      setCategory('Reels');
    } else if (mode === 'story') {
      setAspectRatio('9:16');
      setCategory('VIP Exclusive');
    } else {
      setAspectRatio('1:1');
      setCategory('Fashion');
    }
  };

  // Drag & Drop
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processSelectedFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processSelectedFiles(Array.from(e.target.files));
    }
  };

  const processSelectedFiles = (incomingFiles) => {
    setError('');
    
    // In Reel mode, restrict to 1 video
    if (creationMode === 'reel') {
      const video = incomingFiles.find(f => f.type.startsWith('video/'));
      if (!video) {
        setError('Please select a video file (MP4, MOV, WEBM) for your Reel.');
        return;
      }
      clearCurrentMedia();
      const previewUrl = URL.createObjectURL(video);
      setFiles([video]);
      setPreviewUrls([{ url: previewUrl, type: 'video', name: video.name }]);
      setAspectRatio('9:16');
      return;
    }

    // In Post mode, allow up to 10 photos/videos
    if (files.length + incomingFiles.length > 10) {
      setError('Maximum 10 items allowed per carousel post.');
      return;
    }

    const newValidFiles = [];
    const newPreviews = [];

    for (const f of incomingFiles) {
      const isVideo = f.type.startsWith('video/');
      const isImage = f.type.startsWith('image/');

      if (!isVideo && !isImage) {
        setError('Unsupported file ignored. Please select image or video files.');
        continue;
      }

      newValidFiles.push(f);
      newPreviews.push({
        url: URL.createObjectURL(f),
        type: isVideo ? 'video' : 'image',
        name: f.name
      });
    }

    if (newValidFiles.length > 0) {
      setFiles(prev => [...prev, ...newValidFiles]);
      setPreviewUrls(prev => [...prev, ...newPreviews]);
      if (files.length === 0 && newValidFiles[0].type.startsWith('video/')) {
        setAspectRatio('9:16');
      }
    }
  };

  const removeFile = (indexToRemove) => {
    URL.revokeObjectURL(previewUrls[indexToRemove].url);
    const updatedFiles = files.filter((_, idx) => idx !== indexToRemove);
    const updatedPreviews = previewUrls.filter((_, idx) => idx !== indexToRemove);

    setFiles(updatedFiles);
    setPreviewUrls(updatedPreviews);
    
    if (activeSlideIndex >= updatedPreviews.length) {
      setActiveSlideIndex(Math.max(0, updatedPreviews.length - 1));
    }
  };

  const clearCurrentMedia = () => {
    previewUrls.forEach(p => URL.revokeObjectURL(p.url));
    setFiles([]);
    setPreviewUrls([]);
    setActiveSlideIndex(0);
    setProgress(0);
    setError('');
  };

  // Video duration & playback
  const handleLoadedMetadata = (e) => {
    const duration = Math.round(e.target.duration);
    const mins = Math.floor(duration / 60);
    const secs = duration % 60;
    setVideoDuration(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
  };

  const toggleVideoPlay = () => {
    if (!videoPlayerRef.current) return;
    if (isPlaying) {
      videoPlayerRef.current.pause();
      setIsPlaying(false);
    } else {
      videoPlayerRef.current.play();
      setIsPlaying(true);
    }
  };

  // Filter Styles String
  const computeFilterStyle = () => {
    const preset = FILTER_PRESETS.find(f => f.id === selectedFilter) || FILTER_PRESETS[0];
    let style = preset.filter === 'none' ? '' : preset.filter;
    if (brightness !== 100) style += ` brightness(${brightness}%)`;
    if (contrast !== 100) style += ` contrast(${contrast}%)`;
    if (saturation !== 100) style += ` saturate(${saturation}%)`;
    return style || 'none';
  };

  // Reset Filters
  const resetEdits = () => {
    setSelectedFilter('normal');
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setVignette(0);
  };

  // Hashtags & Emojis
  const toggleHashtag = (tag) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(prev => prev.filter(t => t !== tag));
    } else {
      setSelectedTags(prev => [...prev, tag]);
    }
  };

  const handleAddCustomTag = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = customTagInput.trim().replace(/^#/, '');
      if (cleaned && !selectedTags.includes(`#${cleaned}`)) {
        setSelectedTags(prev => [...prev, `#${cleaned}`]);
      }
      setCustomTagInput('');
    }
  };

  const appendEmoji = (emoji) => {
    setCaption(prev => prev + emoji);
  };

  // Publish / Upload
  const handlePublish = async () => {
    if (files.length === 0) {
      setError('Please select media files before publishing.');
      return;
    }

    setUploading(true);
    setError('');
    setProgress(5);
    setStep(3); // Go to upload progress view

    const allTags = [...selectedTags];
    if (customTagInput.trim()) {
      allTags.push(`#${customTagInput.trim().replace(/^#/, '')}`);
    }

    const extraOptions = {
      postType: creationMode,
      category,
      location,
      aspectRatio,
      filter: selectedFilter,
      isVip: isVipOnly,
      hideLikes,
      disableComments,
    };

    try {
      let response;
      if (files.length > 1 && creationMode !== 'reel') {
        // Multi-image Carousel
        response = await uploadCarousel(
          files,
          title || 'Luxury Moments',
          caption,
          token,
          (percent, currentIdx) => {
            setProgress(percent);
            if (currentIdx) setUploadIndex(currentIdx);
          },
          allTags,
          extraOptions
        );
      } else {
        // Single Post or Reel
        response = await uploadMedia(
          files[0],
          title || (creationMode === 'reel' ? 'New Reel' : 'New Post'),
          caption,
          token,
          (percent) => setProgress(percent),
          allTags,
          extraOptions
        );
      }

      setUploadSuccess(true);
      setTimeout(() => {
        if (onUploadSuccess) onUploadSuccess(response);
        clearCurrentMedia();
        onClose();
      }, 1400);

    } catch (err) {
      setError(err.message || 'Upload failed. Please check network or credentials.');
      setStep(2); // Go back to details to allow retry
    } finally {
      setUploading(false);
    }
  };

  const currentMedia = previewUrls[activeSlideIndex] || null;

  return (
    <div className="upload-studio-overlay" onClick={(e) => { if (e.target === e.currentTarget && !uploading) onClose(); }}>
      <div className="upload-studio-container">
        
        {/* TOP SYSTEMATIC HEADER */}
        <header className="upload-studio-header">
          {step > 0 && step < 3 ? (
            <button className="upload-header-btn back-btn" onClick={() => setStep(s => s - 1)} disabled={uploading}>
              <ChevronLeft size={20} />
              <span>Back</span>
            </button>
          ) : (
            <button className="upload-header-btn close-btn" onClick={onClose} disabled={uploading}>
              <X size={20} />
            </button>
          )}

          <div className="upload-header-title-box">
            <span className="upload-header-title">
              {step === 0 && (creationMode === 'reel' ? 'Create Reel' : creationMode === 'story' ? 'Add Story' : 'New Post')}
              {step === 1 && 'Filters & Tuning'}
              {step === 2 && 'Post Details'}
              {step === 3 && 'Publishing to Cloud'}
            </span>
            <div className="upload-step-dots">
              <span className={`step-dot ${step === 0 ? 'active' : ''} ${step > 0 ? 'done' : ''}`} />
              <span className={`step-dot ${step === 1 ? 'active' : ''} ${step > 1 ? 'done' : ''}`} />
              <span className={`step-dot ${step === 2 ? 'active' : ''} ${step > 2 ? 'done' : ''}`} />
            </div>
          </div>

          {step === 0 && (
            <button 
              className="upload-header-btn next-btn" 
              onClick={() => setStep(1)} 
              disabled={files.length === 0}
              style={{ opacity: files.length > 0 ? 1 : 0.4 }}
            >
              <span>Next</span>
              <ChevronRight size={18} />
            </button>
          )}

          {step === 1 && (
            <button className="upload-header-btn next-btn" onClick={() => setStep(2)}>
              <span>Next</span>
              <ChevronRight size={18} />
            </button>
          )}

          {step === 2 && (
            <button 
              className="upload-header-btn share-btn" 
              onClick={handlePublish}
              disabled={uploading}
            >
              <Check size={18} />
              <span>Share</span>
            </button>
          )}

          {step === 3 && <div style={{ width: '40px' }} />}
        </header>

        {/* ERROR NOTIFICATION */}
        {error && (
          <div className="upload-error-banner">
            <span>{error}</span>
            <button onClick={() => setError('')}><X size={14} /></button>
          </div>
        )}

        {/* STEP 0: MEDIA SELECTION & CANVAS PREVIEW */}
        {step === 0 && (
          <div className="upload-step-body select-step">
            {/* Mode Switcher: Post / Reel / Story */}
            <div className="upload-mode-switcher">
              <button 
                type="button"
                className={`mode-tab ${creationMode === 'post' ? 'active' : ''}`}
                onClick={() => handleModeChange('post')}
              >
                <ImageIcon size={15} />
                <span>Post / Carousel</span>
              </button>
              <button 
                type="button"
                className={`mode-tab ${creationMode === 'reel' ? 'active' : ''}`}
                onClick={() => handleModeChange('reel')}
              >
                <Film size={15} />
                <span>Reel (9:16)</span>
              </button>
              <button 
                type="button"
                className={`mode-tab ${creationMode === 'story' ? 'active' : ''}`}
                onClick={() => handleModeChange('story')}
              >
                <Sparkles size={15} />
                <span>Story</span>
              </button>
            </div>

            {/* If No Files Selected -> Drag & Drop Dropzone */}
            {files.length === 0 ? (
              <div 
                className={`upload-dropzone-hero ${dragActive ? 'drag-active' : ''}`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                <div className="dropzone-glow-circle">
                  {creationMode === 'reel' ? <Film size={38} /> : <Upload size={38} />}
                </div>
                
                <h3 className="dropzone-title">
                  {creationMode === 'reel' ? 'Upload Reel Video' : 'Select Photos or Videos'}
                </h3>
                <p className="dropzone-subtitle">
                  {creationMode === 'reel' 
                    ? 'High resolution MP4, MOV or WEBM vertical video'
                    : 'Drag and drop or browse high quality photos and media'}
                </p>

                <div className="dropzone-btn-row">
                  <button type="button" className="dropzone-browse-btn">
                    <Camera size={16} />
                    <span>Browse Gallery / Camera</span>
                  </button>
                </div>

                <div className="dropzone-feature-badges">
                  <span>✨ Multi-upload</span>
                  <span>⚡ Cloudflare R2</span>
                  <span>🎬 4K / HD</span>
                </div>
              </div>
            ) : (
              /* Canvas Preview with interactive toolbar */
              <div className="upload-preview-canvas-box">
                <div 
                  className={`upload-canvas-viewport aspect-${aspectRatio.replace(':', '-')}`}
                  style={{
                    filter: computeFilterStyle(),
                    position: 'relative'
                  }}
                >
                  {currentMedia && currentMedia.type === 'video' ? (
                    <div className="video-player-wrapper" onClick={toggleVideoPlay}>
                      <video 
                        ref={videoPlayerRef}
                        src={currentMedia.url} 
                        className="canvas-media video-element"
                        autoPlay
                        loop
                        muted={isMuted}
                        playsInline
                        onLoadedMetadata={handleLoadedMetadata}
                      />
                      {/* Video Play Overlay */}
                      {!isPlaying && (
                        <div className="video-play-indicator">
                          <Play size={36} fill="#fff" />
                        </div>
                      )}
                      
                      {/* Video Controls Overlay */}
                      <div className="video-overlay-controls" onClick={(e) => e.stopPropagation()}>
                        <button 
                          type="button" 
                          className="canvas-icon-btn" 
                          onClick={() => setIsMuted(!isMuted)}
                        >
                          {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                        </button>
                        {videoDuration && (
                          <span className="video-duration-pill">{videoDuration}</span>
                        )}
                        <span className="reel-badge">REEL</span>
                      </div>
                    </div>
                  ) : currentMedia ? (
                    <img 
                      src={currentMedia.url} 
                      alt="Preview" 
                      className="canvas-media"
                    />
                  ) : null}

                  {/* Vignette Shadow Overlay */}
                  {vignette > 0 && (
                    <div 
                      className="vignette-overlay" 
                      style={{ boxShadow: `inset 0 0 ${vignette * 1.5}px rgba(0,0,0,0.85)` }} 
                    />
                  )}
                </div>

                {/* Aspect Ratio & Canvas Bar */}
                <div className="canvas-tool-bar">
                  <div className="aspect-ratio-selector">
                    {ASPECT_RATIOS.map((ar) => (
                      <button
                        key={ar.id}
                        type="button"
                        className={`aspect-btn ${aspectRatio === ar.id ? 'active' : ''}`}
                        onClick={() => setAspectRatio(ar.id)}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>

                  {/* Add more button for carousel */}
                  {creationMode !== 'reel' && (
                    <button 
                      type="button" 
                      className="add-media-pill-btn"
                      onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    >
                      <Plus size={14} />
                      <span>Add ({files.length}/10)</span>
                    </button>
                  )}
                </div>

                {/* Carousel Filmstrip Tray */}
                {previewUrls.length > 1 && (
                  <div className="carousel-filmstrip">
                    {previewUrls.map((thumb, idx) => (
                      <div 
                        key={idx} 
                        className={`filmstrip-thumb ${activeSlideIndex === idx ? 'active' : ''}`}
                        onClick={() => setActiveSlideIndex(idx)}
                      >
                        {thumb.type === 'video' ? (
                          <video src={thumb.url} className="thumb-img" muted />
                        ) : (
                          <img src={thumb.url} alt="Thumbnail" className="thumb-img" />
                        )}
                        <span className="thumb-number">{idx + 1}</span>
                        <button 
                          type="button"
                          className="thumb-delete-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFile(idx);
                          }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <input 
              ref={fileInputRef} 
              type="file" 
              accept={creationMode === 'reel' ? 'video/*' : 'image/*,video/*'} 
              multiple={creationMode !== 'reel'}
              onChange={handleFileInput} 
              style={{ display: 'none' }} 
            />
          </div>
        )}

        {/* STEP 1: FILTERS & ADJUSTMENTS STUDIO */}
        {step === 1 && (
          <div className="upload-step-body filter-step">
            {/* Live Filter Preview Canvas */}
            <div className="filter-preview-stage">
              <div 
                className={`filter-canvas-box aspect-${aspectRatio.replace(':', '-')}`}
                style={{ filter: computeFilterStyle() }}
              >
                {currentMedia && currentMedia.type === 'video' ? (
                  <video src={currentMedia.url} autoPlay loop muted playsInline className="canvas-media" />
                ) : currentMedia ? (
                  <img src={currentMedia.url} alt="Filter preview" className="canvas-media" />
                ) : null}
              </div>
            </div>

            {/* Filter Presets Carousel */}
            <div className="filter-presets-shelf">
              <div className="shelf-header">
                <span className="shelf-title">Visual Aesthetic Presets</span>
                <button type="button" className="reset-edits-btn" onClick={resetEdits}>
                  <RotateCcw size={12} />
                  <span>Reset</span>
                </button>
              </div>

              <div className="filter-pills-row">
                {FILTER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`filter-card-btn ${selectedFilter === p.id ? 'active' : ''}`}
                    onClick={() => setSelectedFilter(p.id)}
                  >
                    <div className="filter-swatch-circle" style={{ filter: p.filter }}>
                      {currentMedia ? (
                        <img src={currentMedia.url} alt={p.name} className="swatch-img" />
                      ) : (
                        <div style={{ width: '100%', height: '100%', background: p.previewColor }} />
                      )}
                    </div>
                    <span className="filter-name">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Fine-Tuning Sliders */}
            <div className="adjustments-panel">
              <div className="adjustment-row">
                <span className="adjust-label">Brightness</span>
                <input 
                  type="range" 
                  min="50" 
                  max="150" 
                  value={brightness} 
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="adjust-range"
                />
                <span className="adjust-val">{brightness}%</span>
              </div>

              <div className="adjustment-row">
                <span className="adjust-label">Contrast</span>
                <input 
                  type="range" 
                  min="50" 
                  max="150" 
                  value={contrast} 
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="adjust-range"
                />
                <span className="adjust-val">{contrast}%</span>
              </div>

              <div className="adjustment-row">
                <span className="adjust-label">Saturation</span>
                <input 
                  type="range" 
                  min="0" 
                  max="200" 
                  value={saturation} 
                  onChange={(e) => setSaturation(Number(e.target.value))}
                  className="adjust-range"
                />
                <span className="adjust-val">{saturation}%</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: STRUCTURED DETAILS & COMPOSER */}
        {step === 2 && (
          <div className="upload-step-body details-step">
            <div className="details-composer-layout">
              
              {/* Creator Info & Preview Card Header */}
              <div className="details-creator-bar">
                <div className="creator-avatar">
                  <span>{(userEmail || 'U').charAt(0).toUpperCase()}</span>
                </div>
                <div className="creator-meta">
                  <span className="creator-name">{userEmail || 'Creator'}</span>
                  <span className="creator-scope">
                    {creationMode === 'reel' ? 'Posting to Reels & Explore' : 'Posting to Feed & Gallery'}
                  </span>
                </div>
                <div className="details-thumb-mini">
                  {currentMedia && currentMedia.type === 'video' ? (
                    <video src={currentMedia.url} muted className="mini-thumb-img" />
                  ) : currentMedia ? (
                    <img src={currentMedia.url} alt="Mini" className="mini-thumb-img" />
                  ) : null}
                  <span className="mini-badge">{creationMode.toUpperCase()}</span>
                </div>
              </div>

              {/* Title & Caption Box */}
              <div className="composer-input-section">
                <input 
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={creationMode === 'reel' ? 'Reel Title (e.g. Backstage Magic)' : 'Title / Headline...'}
                  className="composer-title-input"
                />

                <div className="caption-container">
                  <textarea 
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write a luxury caption, describe the vibe, mention collaborators..."
                    rows={4}
                    maxLength={2200}
                    className="composer-caption-textarea"
                  />
                  
                  {/* Quick Emoji Strip */}
                  <div className="quick-emoji-bar">
                    <div className="emojis-strip">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button 
                          key={emoji} 
                          type="button" 
                          className="emoji-tap-btn"
                          onClick={() => appendEmoji(emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <span className="caption-char-count">{caption.length}/2200</span>
                  </div>
                </div>
              </div>

              {/* Category / Channel Selection */}
              <div className="composer-metadata-card">
                <label className="meta-card-label">
                  <Layers size={15} />
                  <span>Category & Channel</span>
                </label>
                <div className="category-chips-grid">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`cat-chip-btn ${category === cat.id ? 'active' : ''}`}
                      onClick={() => setCategory(cat.id)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Location Tagging */}
              <div className="composer-metadata-card">
                <label className="meta-card-label">
                  <MapPin size={15} />
                  <span>Add Location</span>
                </label>
                <input 
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Where was this captured? (e.g. Monaco Harbor)"
                  className="meta-text-input"
                />
                <div className="popular-pills-row">
                  {POPULAR_LOCATIONS.map((loc) => (
                    <button 
                      key={loc}
                      type="button"
                      className={`quick-pill ${location === loc ? 'active' : ''}`}
                      onClick={() => setLocation(loc)}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Smart Hashtags Section */}
              <div className="composer-metadata-card">
                <label className="meta-card-label">
                  <Tag size={15} />
                  <span>Tags & Hashtags</span>
                </label>
                
                <div className="tag-input-row">
                  <input 
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={handleAddCustomTag}
                    placeholder="Type tag and press Enter..."
                    className="meta-text-input"
                  />
                  <button 
                    type="button" 
                    className="add-tag-action-btn"
                    onClick={() => {
                      if (customTagInput.trim()) {
                        setSelectedTags(prev => [...prev, `#${customTagInput.trim().replace(/^#/, '')}`]);
                        setCustomTagInput('');
                      }
                    }}
                  >
                    Add
                  </button>
                </div>

                {/* Active Selected Tags */}
                {selectedTags.length > 0 && (
                  <div className="selected-tags-strip">
                    {selectedTags.map((t) => (
                      <span key={t} className="active-tag-bubble">
                        {t}
                        <button type="button" onClick={() => toggleHashtag(t)}><X size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Popular Hashtags suggestions */}
                <div className="popular-pills-row">
                  {POPULAR_HASHTAGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`quick-pill tag-pill ${selectedTags.includes(t) ? 'active' : ''}`}
                      onClick={() => toggleHashtag(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Advanced Privacy & Settings */}
              <div className="composer-metadata-card toggles-card">
                <div className="toggle-setting-row">
                  <div className="toggle-info">
                    <div className="toggle-title">
                      <Lock size={15} style={{ color: 'var(--accent-pink)' }} />
                      <span>VIP Members Only</span>
                    </div>
                    <span className="toggle-desc">Only verified VIP subscribers can view</span>
                  </div>
                  <label className="switch-toggle">
                    <input 
                      type="checkbox" 
                      checked={isVipOnly} 
                      onChange={(e) => setIsVipOnly(e.target.checked)} 
                    />
                    <span className="slider-round"></span>
                  </label>
                </div>

                <div className="toggle-setting-row">
                  <div className="toggle-info">
                    <div className="toggle-title">
                      <MessageSquareOff size={15} />
                      <span>Turn Off Comments</span>
                    </div>
                    <span className="toggle-desc">Disable public comments on this post</span>
                  </div>
                  <label className="switch-toggle">
                    <input 
                      type="checkbox" 
                      checked={disableComments} 
                      onChange={(e) => setDisableComments(e.target.checked)} 
                    />
                    <span className="slider-round"></span>
                  </label>
                </div>

                <div className="toggle-setting-row">
                  <div className="toggle-info">
                    <div className="toggle-title">
                      <EyeOff size={15} />
                      <span>Hide Like & View Count</span>
                    </div>
                    <span className="toggle-desc">Only you will see total likes and plays</span>
                  </div>
                  <label className="switch-toggle">
                    <input 
                      type="checkbox" 
                      checked={hideLikes} 
                      onChange={(e) => setHideLikes(e.target.checked)} 
                    />
                    <span className="slider-round"></span>
                  </label>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* STEP 3: UPLOAD HUD & CELEBRATION */}
        {step === 3 && (
          <div className="upload-step-body uploading-step">
            <div className="upload-progress-card">
              {uploadSuccess ? (
                <div className="success-celebration-box">
                  <div className="success-sparkle-circle">
                    <CheckCircle2 size={64} className="success-icon-animated" />
                  </div>
                  <h3 className="success-title">Published Successfully!</h3>
                  <p className="success-subtitle">
                    Your {creationMode === 'reel' ? 'Reel' : 'Post'} is live on Cloudflare R2 and synced to Feed.
                  </p>
                </div>
              ) : (
                <div className="uploading-state-box">
                  <div className="upload-spinner-ring">
                    <Loader2 size={54} className="spinning-loader" />
                    <span className="upload-pct-badge">{progress}%</span>
                  </div>
                  <h3 className="uploading-title">
                    Uploading to Cloudflare R2...
                  </h3>
                  <p className="uploading-subtitle">
                    {files.length > 1 ? `Uploading slide ${uploadIndex} of ${files.length}` : 'Processing high-resolution media asset'}
                  </p>

                  <div className="studio-progress-bar-track">
                    <div 
                      className="studio-progress-bar-fill" 
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
