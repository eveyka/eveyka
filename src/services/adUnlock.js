const STORAGE_KEYS = {
  post: 'eveyka_ad_unlocked_posts',
  chat_photo: 'eveyka_ad_unlocked_msgs',
};

const CHAT_AD_COUNT_KEY = 'eveyka_chat_ad_count';
const GUEST_ID_KEY = 'eveyka_guest_chat_id';
export const CHAT_FREE_MSG_BATCH = 10;

function getKey(type) {
  return STORAGE_KEYS[type] || STORAGE_KEYS.post;
}

export function getUnlockedIds(type) {
  try {
    const raw = sessionStorage.getItem(getKey(type));
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markUnlocked(type, id) {
  if (type === 'chat_quota') {
    resetChatAdCount();
    return;
  }
  if (!id) return;
  try {
    const existing = getUnlockedIds(type);
    if (!existing.includes(id)) {
      sessionStorage.setItem(getKey(type), JSON.stringify([...existing, id]));
    }
  } catch {
    // Ignore sessionStorage quota or private-mode errors
  }
}

export function getChatAdCount() {
  try {
    const val = parseInt(localStorage.getItem(CHAT_AD_COUNT_KEY) || '0', 10);
    return Number.isNaN(val) ? 0 : val;
  } catch {
    return 0;
  }
}

export function incrementChatAdCount() {
  const next = getChatAdCount() + 1;
  try {
    localStorage.setItem(CHAT_AD_COUNT_KEY, String(next));
  } catch {
    // Ignore localStorage errors
  }
  return next;
}

export function resetChatAdCount() {
  try {
    localStorage.setItem(CHAT_AD_COUNT_KEY, '0');
  } catch {
    // Ignore localStorage errors
  }
}

export function getOrCreateGuestChatId() {
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@eveyka.guest`;
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch {
    return 'guest@eveyka.com';
  }
}
