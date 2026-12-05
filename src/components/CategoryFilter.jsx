import React from 'react';
import { Search, X, Sparkles, Film, Image as ImageIcon, Lock, Compass, Trees } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'reels', label: 'Reels', icon: Film },
  { id: 'cyberpunk', label: 'Cyberpunk', icon: Compass },
  { id: 'vip', label: 'VIP Vault', icon: Lock },
  { id: 'aesthetic', label: 'Aesthetics', icon: ImageIcon },
  { id: 'nature', label: 'Nature', icon: Trees },
];

export default function CategoryFilter({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '0 16px', marginBottom: '16px' }}>
      {/* Search Input Bar */}
      <div 
        style={{ 
          position: 'relative', 
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          boxSizing: 'border-box'
        }}
      >
        <div 
          style={{ 
            position: 'absolute', 
            left: '14px', 
            display: 'flex', 
            alignItems: 'center', 
            color: 'var(--text-secondary)',
            pointerEvents: 'none'
          }}
        >
          <Search size={15} />
        </div>
        
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search feeds, reels, #tags..."
          style={{
            width: '100%',
            height: '38px',
            backgroundColor: 'rgba(18, 20, 30, 0.75)',
            border: '1px solid var(--border-glass)',
            borderRadius: '20px',
            padding: '0 36px 0 38px',
            color: '#fff',
            fontSize: '13px',
            outline: 'none',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            boxSizing: 'border-box',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
          }}
          onFocus={(e) => {
            e.target.style.borderColor = 'rgba(255, 0, 127, 0.4)';
            e.target.style.boxShadow = '0 0 12px rgba(255, 0, 127, 0.15)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = 'var(--border-glass)';
            e.target.style.boxShadow = 'none';
          }}
        />

        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            style={{
              position: 'absolute',
              right: '12px',
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Category Pills Carousel */}
      <div 
        style={{
          display: 'flex',
          gap: '8px',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
          paddingBottom: '2px'
        }}
      >
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.id;

          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '18px',
                fontSize: '11.5px',
                fontWeight: '700',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                flexShrink: 0,
                border: isActive 
                  ? '1px solid rgba(255, 0, 127, 0.5)' 
                  : '1px solid var(--border-glass)',
                background: isActive 
                  ? 'linear-gradient(135deg, rgba(255, 0, 127, 0.25) 0%, rgba(157, 78, 221, 0.25) 100%)' 
                  : 'rgba(18, 20, 30, 0.6)',
                color: isActive ? '#fff' : 'var(--text-secondary)',
                boxShadow: isActive ? '0 0 10px rgba(255, 0, 127, 0.25)' : 'none'
              }}
            >
              <Icon size={13} color={isActive ? '#ff007f' : 'currentColor'} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
