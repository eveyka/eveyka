import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Play, Sparkles, ShieldCheck } from 'lucide-react';
import AdSenseBanner from '../components/AdSenseBanner.jsx';
import { markUnlocked } from '../services/adUnlock.js';

const AD_DURATION_SECONDS = 5;

export default function WatchAdPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};

  const targetType = state.type || 'post';
  const targetId = state.id || null;
  const returnTo = state.returnTo || '/';
  const title = state.title || 'Watch Short Ad to Unlock Free';
  const subtitle =
    state.subtitle ||
    'Everything on Eveyka is 100% free — wait a few seconds while this ad plays to unlock.';

  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    setSecondsLeft(AD_DURATION_SECONDS);
    setUnlocked(false);

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setUnlocked(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [targetId, targetType]);

  const progressPercent = ((AD_DURATION_SECONDS - secondsLeft) / AD_DURATION_SECONDS) * 100;

  const handleUnlockAndReturn = () => {
    if (!unlocked) return;
    markUnlocked(targetType, targetId);
    navigate(returnTo, { replace: true });
  };

  return (
    <div
      style={{
        minHeight: 'calc(100dvh - 80px)',
        display: 'flex',
        flexDirection: 'column',
        padding: '16px',
        boxSizing: 'border-box',
        color: '#fff'
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px'
        }}
      >
        <button
          type="button"
          onClick={() => navigate(returnTo, { replace: true })}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            color: '#fff',
            padding: '7px 12px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={14} />
          Back
        </button>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '20px',
            background: unlocked
              ? 'rgba(16, 185, 129, 0.16)'
              : 'rgba(245, 158, 11, 0.16)',
            border: unlocked
              ? '1px solid rgba(16, 185, 129, 0.4)'
              : '1px solid rgba(245, 158, 11, 0.4)',
            color: unlocked ? '#10b981' : '#fbbf24',
            fontSize: '12px',
            fontWeight: '800'
          }}
        >
          {unlocked ? <CheckCircle2 size={14} /> : <Clock size={14} />}
          {unlocked ? 'Reward Ready!' : `Reward in ${secondsLeft}s`}
        </div>
      </div>

      {/* Countdown Progress Bar */}
      <div
        style={{
          width: '100%',
          height: '5px',
          borderRadius: '999px',
          background: 'rgba(255, 255, 255, 0.08)',
          overflow: 'hidden',
          marginBottom: '20px'
        }}
      >
        <div
          style={{
            width: `${progressPercent}%`,
            height: '100%',
            background: unlocked
              ? 'linear-gradient(90deg, #10b981, #00f0ff)'
              : 'linear-gradient(90deg, var(--accent-pink), var(--accent-purple))',
            transition: 'width 0.9s linear'
          }}
        />
      </div>

      {/* Main Ad Card */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          maxWidth: '460px',
          width: '100%',
          margin: '0 auto'
        }}
      >
        <div
          style={{
            borderRadius: '22px',
            background: 'linear-gradient(160deg, rgba(22, 24, 38, 0.96), rgba(10, 11, 18, 0.99))',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
            padding: '20px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: unlocked
                  ? 'linear-gradient(135deg, #10b981, #059669)'
                  : 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {unlocked ? <CheckCircle2 size={22} /> : <Play size={20} fill="currentColor" />}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#fff' }}>
                {title}
              </h2>
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.4
                }}
              >
                {subtitle}
              </p>
            </div>
          </div>

          <AdSenseBanner variant="large" style={{ margin: '14px 0' }} />

          <button
            type="button"
            disabled={!unlocked}
            onClick={handleUnlockAndReturn}
            style={{
              width: '100%',
              padding: '14px 18px',
              borderRadius: '14px',
              border: 'none',
              background: unlocked
                ? 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple))'
                : 'rgba(255, 255, 255, 0.08)',
              color: unlocked ? '#fff' : 'var(--text-secondary)',
              fontSize: '14px',
              fontWeight: '800',
              cursor: unlocked ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: unlocked ? '0 8px 24px rgba(255, 0, 127, 0.35)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            {unlocked ? (
              <>
                <Sparkles size={16} />
                Unlocked! Continue Free
              </>
            ) : (
              <>
                <Clock size={16} />
                Please wait {secondsLeft}s...
              </>
            )}
          </button>

          <div
            style={{
              marginTop: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              fontSize: '11px',
              color: 'var(--text-muted)'
            }}
          >
            <ShieldCheck size={13} style={{ color: '#10b981' }} />
            <span>No subscription or payment required</span>
          </div>
        </div>
      </div>
    </div>
  );
}
