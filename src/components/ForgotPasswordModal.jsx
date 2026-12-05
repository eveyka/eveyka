import React, { useState, useEffect, useRef } from 'react';
import { Mail, KeyRound, Lock, ArrowRight, ShieldCheck, RefreshCw, Eye, EyeOff, X, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { sendPasswordResetOtp, verifyPasswordResetOtp, resetPasswordWithOtp } from '../services/api.js';

export default function ForgotPasswordModal({ initialEmail = '', onClose, onGoToLogin }) {
  // Step 1 = Enter Email, Step 2 = Enter OTP, Step 3 = Enter New Password, Step 4 = Success
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(initialEmail || '');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const otpInputsRef = useRef([]);

  // Countdown timer for OTP resend
  useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  // Step 1: Request OTP
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const res = await sendPasswordResetOtp(email.trim().toLowerCase());
      setSuccessMessage(res.message || `Verification code sent to ${email}`);
      setResendTimer(60);
      setStep(2);
      // Focus first OTP input on transition
      setTimeout(() => {
        if (otpInputsRef.current[0]) {
          otpInputsRef.current[0].focus();
        }
      }, 200);
    } catch (err) {
      setError(err.message || 'Failed to send verification code. Please check your email.');
    } finally {
      setLoading(false);
    }
  };

  // OTP Input change handler with auto-next
  const handleOtpChange = (index, value) => {
    // Only allow alphanumeric / digits
    const cleaned = value.replace(/[^0-9]/g, '');
    if (!cleaned) {
      const updated = [...otp];
      updated[index] = '';
      setOtp(updated);
      return;
    }

    // Handle full paste
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      const updated = [...otp];
      chars.forEach((c, idx) => {
        if (idx < 6) updated[idx] = c;
      });
      setOtp(updated);
      const nextIdx = Math.min(chars.length, 5);
      if (otpInputsRef.current[nextIdx]) {
        otpInputsRef.current[nextIdx].focus();
      }
      return;
    }

    const updated = [...otp];
    updated[index] = cleaned[0];
    setOtp(updated);

    // Auto-advance
    if (index < 5 && cleaned[0]) {
      if (otpInputsRef.current[index + 1]) {
        otpInputsRef.current[index + 1].focus();
      }
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      if (otpInputsRef.current[index - 1]) {
        otpInputsRef.current[index - 1].focus();
      }
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    const fullOtp = otp.join('');
    if (fullOtp.length < 6) {
      setError('Please enter all 6 digits of the verification code');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await verifyPasswordResetOtp(email.trim().toLowerCase(), fullOtp);
      setSuccessMessage('Code verified! Set your new password.');
      setStep(3);
    } catch (err) {
      setError(err.message || 'Invalid or expired code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    if (e) e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const fullOtp = otp.join('');
      await resetPasswordWithOtp(email.trim().toLowerCase(), fullOtp, newPassword);
      setStep(4);
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please restart the request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 99999,
      background: 'rgba(0, 0, 0, 0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <div style={{
        background: '#13131a',
        border: '1px solid rgba(255, 0, 127, 0.25)',
        borderRadius: '24px',
        width: '100%',
        maxWidth: '440px',
        padding: '32px 28px',
        position: 'relative',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(255, 0, 127, 0.15)',
        animation: 'modalSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
      }}>
        {/* Close Button */}
        {onClose && (
          <button 
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            <X size={18} />
          </button>
        )}

        {/* Header Badge */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.2), rgba(121, 40, 202, 0.2))',
            border: '1px solid rgba(255, 0, 127, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            color: 'var(--accent-pink)',
            boxShadow: '0 0 20px rgba(255, 0, 127, 0.25)'
          }}>
            {step === 4 ? (
              <CheckCircle2 size={28} style={{ color: '#10b981' }} />
            ) : (
              <KeyRound size={26} />
            )}
          </div>

          <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
            {step === 1 && 'Reset Password'}
            {step === 2 && 'Enter Verification Code'}
            {step === 3 && 'Create New Password'}
            {step === 4 && 'Password Reset Complete!'}
          </h2>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            {step === 1 && 'Enter your registered email address to receive a 6-digit security code from heyeveyka@gmail.com.'}
            {step === 2 && `We sent a 6-digit code to ${email}. Enter it below.`}
            {step === 3 && 'Choose a strong new password for your account.'}
            {step === 4 && 'Your password has been updated securely. You can now log in.'}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '12.5px',
            color: '#ef4444',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontWeight: '700' }}>Error:</span> {error}
          </div>
        )}

        {/* Success Alert */}
        {successMessage && step !== 4 && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '12.5px',
            color: '#10b981',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <ShieldCheck size={16} /> {successMessage}
          </div>
        )}

        {/* STEP 1: Enter Email */}
        {step === 1 && (
          <form onSubmit={handleSendOtp}>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail 
                  size={18} 
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} 
                />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. heyeveyka@gmail.com"
                  className="form-input"
                  style={{ paddingLeft: '44px', width: '100%', height: '46px', fontSize: '14px' }}
                  disabled={loading}
                  autoFocus
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="submit-btn" 
              disabled={loading}
              style={{
                width: '100%',
                height: '46px',
                background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(255, 0, 127, 0.35)',
                transition: 'all 0.2s'
              }}
            >
              {loading ? 'Sending Code...' : (
                <>
                  Send Verification Code <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: Enter OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp}>
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '12px', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                6-Digit Verification Code
              </label>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                {otp.map((digit, idx) => (
                  <input 
                    key={idx}
                    ref={(el) => (otpInputsRef.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    style={{
                      width: '46px',
                      height: '52px',
                      textAlign: 'center',
                      fontSize: '22px',
                      fontWeight: '800',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: digit ? '2px solid var(--accent-pink)' : '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '12px',
                      color: '#fff',
                      outline: 'none',
                      transition: 'border-color 0.2s',
                      boxShadow: digit ? '0 0 10px rgba(255, 0, 127, 0.25)' : 'none'
                    }}
                    disabled={loading}
                  />
                ))}
              </div>
            </div>

            <button 
              type="submit" 
              className="submit-btn" 
              disabled={loading || otp.join('').length < 6}
              style={{
                width: '100%',
                height: '46px',
                background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(255, 0, 127, 0.35)',
                transition: 'all 0.2s',
                opacity: otp.join('').length < 6 ? 0.6 : 1
              }}
            >
              {loading ? 'Verifying...' : (
                <>
                  Verify Code <ArrowRight size={16} />
                </>
              )}
            </button>

            {/* Resend & Change email controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '18px', fontSize: '12.5px' }}>
              <button 
                type="button"
                onClick={() => setStep(1)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <ArrowLeft size={14} /> Change email
              </button>

              <button 
                type="button"
                onClick={handleSendOtp}
                disabled={resendTimer > 0 || loading}
                style={{
                  background: 'none',
                  border: 'none',
                  color: resendTimer > 0 ? 'var(--text-muted)' : 'var(--accent-pink)',
                  fontWeight: '700',
                  cursor: resendTimer > 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <RefreshCw size={13} className={loading ? 'spin-icon' : ''} />
                {resendTimer > 0 ? `Resend code (${resendTimer}s)` : 'Resend Code'}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Enter New Password */}
        {step === 3 && (
          <form onSubmit={handleResetPassword}>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock 
                  size={18} 
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} 
                />
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="form-input"
                  style={{ paddingLeft: '44px', paddingRight: '44px', width: '100%', height: '46px', fontSize: '14px' }}
                  disabled={loading}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Confirm New Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock 
                  size={18} 
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} 
                />
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="form-input"
                  style={{ paddingLeft: '44px', paddingRight: '44px', width: '100%', height: '46px', fontSize: '14px' }}
                  disabled={loading}
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="submit-btn" 
              disabled={loading}
              style={{
                width: '100%',
                height: '46px',
                background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(255, 0, 127, 0.35)',
                transition: 'all 0.2s'
              }}
            >
              {loading ? 'Updating Password...' : (
                <>
                  Save New Password <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 4: Success State */}
        {step === 4 && (
          <div style={{ textAlign: 'center' }}>
            <div style={{
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              borderRadius: '16px',
              padding: '16px',
              color: '#10b981',
              fontSize: '13.5px',
              lineHeight: '1.5',
              marginBottom: '24px'
            }}>
              Your password has been successfully updated! You can now access your account using your new credentials.
            </div>

            <button 
              onClick={() => {
                if (onGoToLogin) onGoToLogin();
                else if (onClose) onClose();
              }}
              style={{
                width: '100%',
                height: '46px',
                background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                border: 'none',
                borderRadius: '12px',
                color: '#fff',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 15px rgba(255, 0, 127, 0.35)',
                transition: 'all 0.2s'
              }}
            >
              Sign In Now <ArrowRight size={16} />
            </button>
          </div>
        )}

        {/* Back to Login Link */}
        {step !== 4 && (
          <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Remember your password?{' '}
            <button 
              onClick={() => {
                if (onGoToLogin) onGoToLogin();
                else if (onClose) onClose();
              }}
              style={{ background: 'none', border: 'none', color: 'var(--accent-pink)', fontWeight: '700', cursor: 'pointer', padding: '0 4px' }}
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
