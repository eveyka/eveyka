import React, { useEffect } from 'react';
import { Sparkles } from 'lucide-react';

const DEFAULT_ADSENSE_PUB_ID = 'ca-pub-6434494026178547';

export default function AdSenseBanner({ variant = 'banner', style = {} }) {
  const pubId = import.meta.env.VITE_ADSENSE_PUB_ID || DEFAULT_ADSENSE_PUB_ID;
  const slotId = import.meta.env.VITE_ADSENSE_SLOT_ID || '';
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const shouldLoadLiveAd = !isLocalhost && Boolean(pubId && pubId !== 'YOUR_ADSENSE_PUB_ID' && slotId);
  const isCompact = variant === 'compact';
  const isLarge = variant === 'large';

  useEffect(() => {
    if (!shouldLoadLiveAd) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense push can throw if ad-blocker is active or slot already filled
    }
  }, [shouldLoadLiveAd]);

  if (!pubId || pubId === 'YOUR_ADSENSE_PUB_ID') {
    return null;
  }

  const slotHeight = isCompact ? '60px' : isLarge ? '250px' : '100px';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        margin: isCompact ? '8px 0' : '16px 0',
        padding: isCompact ? '8px 10px' : '12px 14px',
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: '14px',
        background: 'rgba(18, 20, 32, 0.78)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        overflow: 'hidden',
        ...style
      }}
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '6px',
          fontSize: '10px',
          fontWeight: '700',
          letterSpacing: '0.6px',
          textTransform: 'uppercase',
          color: 'var(--text-muted)'
        }}
      >
        <span>Sponsored</span>
        <span>Ad • Free Access</span>
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          minHeight: slotHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '10px',
          background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.06), rgba(124, 58, 237, 0.08))',
          border: '1px dashed rgba(255, 255, 255, 0.1)',
          overflow: 'hidden'
        }}
      >
        {/* Subtle placeholder visible when AdSense has not filled (e.g. localhost) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            pointerEvents: 'none',
            color: 'var(--text-secondary)',
            fontSize: isCompact ? '11px' : '12px',
            textAlign: 'center',
            padding: '8px'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: '700', color: '#fff' }}>
            <Sparkles size={13} style={{ color: 'var(--accent-pink)' }} />
            Eveyka Ad Space
          </span>
          {!isCompact && (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Ads keep all posts, chat & calls 100% free
            </span>
          )}
        </div>

        {shouldLoadLiveAd && (
          <ins
            className="adsbygoogle"
            style={{
              display: 'block',
              position: 'relative',
              zIndex: 1,
              width: '100%',
              minWidth: '250px',
              maxWidth: '480px',
              height: slotHeight
            }}
            data-ad-client={pubId}
            data-ad-slot={slotId}
            data-ad-format={isLarge ? 'rectangle' : 'auto'}
            data-full-width-responsive="true"
          />
        )}
      </div>
    </div>
  );
}
