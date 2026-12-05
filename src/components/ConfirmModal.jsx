import React from 'react';
import { AlertTriangle, AlertCircle, Loader2 } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'OK',
  cancelText = 'Cancel',
  isDestructive = false,
  onConfirm,
  onCancel,
  isLoading = false
}) {
  if (!isOpen) return null;

  return (
    <div className="dialog-overlay" onClick={isLoading ? undefined : onCancel}>
      <div 
        className={`dialog-card ${isDestructive ? 'destructive' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-icon-wrapper">
          {isDestructive ? (
            <AlertTriangle size={28} />
          ) : (
            <AlertCircle size={28} style={{ color: 'var(--accent-cyan)' }} />
          )}
        </div>

        <h3 className="dialog-title">{title}</h3>
        <p className="dialog-message">{message}</p>

        <div className="dialog-actions">
          {onCancel && (
            <button 
              className="dialog-btn cancel" 
              onClick={onCancel}
              disabled={isLoading}
            >
              {cancelText}
            </button>
          )}
          <button 
            className="dialog-btn confirm" 
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="pulse-active" />
                <span>Processing...</span>
              </>
            ) : (
              <span>{confirmText}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
