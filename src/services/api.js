const API_BASE = '/api';

function getAuthHeaders(token) {
  const authToken = token || localStorage.getItem('eveyka_admin_token') || localStorage.getItem('eveyka_token');
  return authToken ? { 'Authorization': `Bearer ${authToken}` } : {};
}

// Ensure media items have proper defaults
function secureMediaItem(item) {
  if (!item) return item;
  return {
    ...item,
    likes: typeof item.likes === 'number' ? item.likes : 0,
    views: typeof item.views === 'number' ? item.views : 0,
    comments: Array.isArray(item.comments) ? item.comments : []
  };
}

// --- 1. MEDIA FEED ENDPOINTS ---

export async function fetchMedia() {
  const res = await fetch(`${API_BASE}/media`);
  if (!res.ok) throw new Error('Failed to fetch media');
  const items = await res.json();
  return Array.isArray(items) ? items.map(secureMediaItem) : [];
}

export async function likeMedia(id) {
  const res = await fetch(`${API_BASE}/media/${id}/like`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to like post');
  return res.json();
}

export async function fetchComments(mediaId) {
  const res = await fetch(`${API_BASE}/media/${mediaId}/comments`);
  if (!res.ok) throw new Error('Failed to fetch comments');
  return res.json();
}

export async function addComment(mediaId, text, username, userAvatar) {
  const res = await fetch(`${API_BASE}/media/${mediaId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, username, userAvatar })
  });
  if (!res.ok) throw new Error('Failed to add comment');
  return res.json();
}

export async function uploadMedia(file, title, description, token, onProgress, tags, extraOptions = {}) {
  const formData = new FormData();
  formData.append('mediaFile', file);
  if (title) formData.append('title', title);
  if (description) formData.append('description', description);
  if (tags) formData.append('tags', Array.isArray(tags) ? tags.join(',') : tags);
  
  if (extraOptions.postType) formData.append('postType', extraOptions.postType);
  if (extraOptions.category) formData.append('category', extraOptions.category);
  if (extraOptions.location) formData.append('location', extraOptions.location);
  if (extraOptions.aspectRatio) formData.append('aspectRatio', extraOptions.aspectRatio);
  if (extraOptions.filter) formData.append('filter', extraOptions.filter);
  if (extraOptions.isVip !== undefined) formData.append('isVip', extraOptions.isVip);
  if (extraOptions.hideLikes !== undefined) formData.append('hideLikes', extraOptions.hideLikes);
  if (extraOptions.disableComments !== undefined) formData.append('disableComments', extraOptions.disableComments);

  // If onProgress callback is provided, we can use XMLHttpRequest for upload tracking
  if (onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/media/upload`);
      
      const headers = getAuthHeaders(token);
      Object.keys(headers).forEach(k => xhr.setRequestHeader(k, headers[k]));

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            resolve(xhr.responseText);
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.message || 'Media upload failed'));
          } catch {
            reject(new Error(`Media upload failed (${xhr.status})`));
          }
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.send(formData);
    });
  }

  const res = await fetch(`${API_BASE}/media/upload`, {
    method: 'POST',
    headers: getAuthHeaders(token),
    body: formData
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Media upload failed');
  }

  return res.json();
}

export async function deleteMedia(id, tokenOrR2Key, token) {
  let effectiveToken = token;
  let r2Key = null;
  if (!token && typeof tokenOrR2Key === 'string') {
    // Called as deleteMedia(id, token)
    effectiveToken = tokenOrR2Key;
  } else if (token) {
    // Called as deleteMedia(id, r2Key, token)
    r2Key = tokenOrR2Key;
    effectiveToken = token;
  }
  let url = `${API_BASE}/media/${id}`;
  if (r2Key) url += `?r2Key=${encodeURIComponent(r2Key)}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: getAuthHeaders(effectiveToken)
  });

  if (!res.ok) throw new Error('Failed to delete media');
  return res.json();
}

export async function updateMedia(id, dataOrTitle, descOrToken, token) {
  let title = '';
  let description = '';
  let effectiveToken = token;

  if (typeof dataOrTitle === 'object' && dataOrTitle !== null) {
    // Called as updateMedia(id, { title, description }, token)
    title = dataOrTitle.title;
    description = dataOrTitle.description;
    effectiveToken = descOrToken;
  } else {
    // Called as updateMedia(id, title, description, token)
    title = dataOrTitle;
    description = descOrToken;
    effectiveToken = token;
  }

  const res = await fetch(`${API_BASE}/media/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(effectiveToken)
    },
    body: JSON.stringify({ title, description })
  });

  if (!res.ok) throw new Error('Failed to update media');
  return res.json();
}

export async function uploadAvatar(file, token) {
  const formData = new FormData();
  formData.append('avatarFile', file);

  const res = await fetch(`${API_BASE}/avatar/upload`, {
    method: 'POST',
    headers: getAuthHeaders(token),
    body: formData
  });

  if (!res.ok) throw new Error('Avatar upload failed');
  const data = await res.json();
  return (data && typeof data === 'object' && data.url) ? data.url : data;
}

// --- 2. AUTHENTICATION & USER PROFILE ---

export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Login failed');
  }

  return res.json();
}

export async function registerUser(email, password, displayName) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, displayName })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Registration failed');
  }

  return res.json();
}

export async function sendPasswordResetOtp(email) {
  const res = await fetch(`${API_BASE}/auth/forgot-password/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to send verification code');
  }

  return res.json();
}

export async function verifyPasswordResetOtp(email, otp) {
  const res = await fetch(`${API_BASE}/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Invalid verification code');
  }

  return res.json();
}

export async function resetPasswordWithOtp(email, otp, newPassword) {
  const res = await fetch(`${API_BASE}/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, newPassword })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to reset password');
  }

  return res.json();
}

export async function fetchUserProfile(token) {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) {
    const err = new Error('Failed to fetch user profile');
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function fetchPublicAdminProfile() {
  try {
    const res = await fetch(`${API_BASE}/public/admin-profile`);
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn('Failed to fetch public admin profile:', e);
  }
  return null;
}

export async function updateUserProfile(displayName, photoURL, token) {
  const res = await fetch(`${API_BASE}/auth/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ displayName, photoURL })
  });

  if (!res.ok) throw new Error('Failed to update profile');
  return res.json();
}

export async function fetchUserTelemetry(token) {
  const res = await fetch(`${API_BASE}/users`, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to fetch user telemetry');
  return res.json();
}

// --- 3. CHAT MESSAGES & HISTORY ---

export async function fetchChatMessages(token, targetEmail) {
  let url = `${API_BASE}/chat/messages`;
  if (targetEmail) url += `?email=${encodeURIComponent(targetEmail)}`;

  const res = await fetch(url, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to fetch chat messages');
  return res.json();
}

export async function saveChatMessage(messageObj, token) {
  const res = await fetch(`${API_BASE}/chat/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(messageObj)
  });

  if (!res.ok) throw new Error('Failed to save chat message');
  return res.json();
}

export async function clearChatMessages(token, targetEmail) {
  let url = `${API_BASE}/chat/messages`;
  if (targetEmail) url += `?email=${encodeURIComponent(targetEmail)}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to clear chat messages');
  return res.json();
}

// --- 4. ADMIN AI KEYS & MODELS ---

export async function fetchAIKeys(token) {
  const res = await fetch(`${API_BASE}/admin/keys`, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to fetch AI keys');
  return res.json();
}

export async function saveAIKey(keyObj, token) {
  const res = await fetch(`${API_BASE}/admin/keys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(keyObj)
  });

  if (!res.ok) throw new Error('Failed to save AI key');
  return res.json();
}

export async function deleteAIKey(id, token) {
  const res = await fetch(`${API_BASE}/admin/keys/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to delete AI key');
  return res.json();
}

export async function verifyAIKey(apiKey, model, provider, token) {
  const res = await fetch(`${API_BASE}/admin/keys/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ apiKey, model, provider })
  });

  return res.json();
}

const CURATED_FREE_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemini-2.0-flash-exp:free',
  'google/gemini-2.0-flash-lite-preview-02-05:free',
  'deepseek/deepseek-chat:free',
  'deepseek/deepseek-r1:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'mistralai/mistral-7b-instruct:free',
  'nousresearch/hermes-3-llama-3.1-405b:free',
  'cognitivecomputations/dolphin3.0-r1-mistral-24b:free',
  'microsoft/phi-3-medium-128k-instruct:free'
];

export async function fetchOpenRouterFreeModels(token, apiKey, forceRefresh = false) {
  try {
    const headers = { ...getAuthHeaders(token) };
    if (apiKey) headers['x-api-key'] = apiKey;
    const url = `${API_BASE}/admin/keys/free-models${forceRefresh ? '?refresh=true' : ''}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data.models && Array.isArray(data.models) && data.models.length > 0) {
        return Array.from(new Set(data.models.filter(id => id && (id.toLowerCase().endsWith(':free') || !id.includes(':')))));
      }
    }
  } catch (e) {
    console.warn('Backend free models endpoint unavailable, falling back to direct fetch:', e);
  }

  // Fallback to direct OpenRouter API
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
    const directRes = await fetch('https://openrouter.ai/api/v1/models', { headers });
    if (directRes.ok) {
      const data = await directRes.json();
      if (data.data && Array.isArray(data.data)) {
        const freeModels = data.data
          .filter(m => {
            if (!m || !m.id) return false;
            const isFreeSuffix = m.id.toLowerCase().endsWith(':free');
            const isZeroPrice = m.pricing && 
              parseFloat(m.pricing.prompt || '1') === 0 && 
              parseFloat(m.pricing.completion || '1') === 0;
            return isFreeSuffix || isZeroPrice;
          })
          .map(m => m.id);
        if (freeModels.length > 0) {
          return Array.from(new Set(freeModels));
        }
      }
    }
  } catch (e2) {
    console.warn('Direct OpenRouter models query failed:', e2);
  }

  return CURATED_FREE_MODELS;
}

export async function autoSyncFreeModels(token) {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(token)
  };
  const res = await fetch(`${API_BASE}/admin/keys/auto-sync-free`, {
    method: 'POST',
    headers
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to auto-sync free models');
  }
  return res.json();
}

// --- 5. PRIVATE VAULT IMAGES ---

export async function fetchPrivateImages(token) {
  const res = await fetch(`${API_BASE}/admin/private-images`, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to fetch private images');
  return res.json();
}

export async function uploadPrivateImage(fileOrUrl, title, category, token) {
  let res;
  if (fileOrUrl instanceof File) {
    const formData = new FormData();
    formData.append('imageFile', fileOrUrl);
    if (title) formData.append('title', title);
    if (category) formData.append('category', category);

    res = await fetch(`${API_BASE}/admin/private-images`, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: formData
    });
  } else {
    res = await fetch(`${API_BASE}/admin/private-images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(token)
      },
      body: JSON.stringify({ url: fileOrUrl, title, category })
    });
  }

  if (!res.ok) throw new Error('Failed to upload private image');
  return res.json();
}

export async function deletePrivateImage(id, token) {
  const res = await fetch(`${API_BASE}/admin/private-images/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to delete private image');
  return res.json();
}

export async function updatePrivateImage(id, title, category, token) {
  const res = await fetch(`${API_BASE}/admin/private-images/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ title, category })
  });

  if (!res.ok) throw new Error('Failed to update private image');
  return res.json();
}

// --- 6. ANALYTICS & TELEMETRY ---

export async function fetchStats(token) {
  const res = await fetch(`${API_BASE}/analytics/stats`, {
    headers: getAuthHeaders(token)
  });

  if (!res.ok) throw new Error('Failed to fetch stats');
  return res.json();
}

export async function recordVisit(sessionId, deviceType, userAgent) {
  return fetch(`${API_BASE}/analytics/visit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, deviceType, userAgent })
  }).catch(() => {});
}

export async function recordHeartbeat(sessionId, durationSeconds) {
  return fetch(`${API_BASE}/analytics/heartbeat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, durationSeconds })
  }).catch(() => {});
}

export async function uploadCarousel(files, title, description, token, onProgress, tags, extraOptions = {}) {
  const urls = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (onProgress) onProgress(Math.round((i / files.length) * 100), i + 1);
    const uploaded = await uploadMedia(file, `${title} - slide ${i + 1}`, description, token, null, tags, extraOptions);
    if (uploaded && uploaded.url) {
      urls.push(uploaded.url);
    }
  }
  if (onProgress) onProgress(100, files.length);

  const res = await fetch(`${API_BASE}/media/confirm-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({
      title: title || 'Carousel Post',
      description: description || '',
      url: urls[0] || '',
      urls: urls,
      type: 'image',
      postType: 'carousel',
      tags: tags,
      ...extraOptions
    })
  });

  if (!res.ok) throw new Error('Failed to confirm carousel post');
  return res.json();
}

export const logVisit = recordVisit;
export const sendHeartbeat = recordHeartbeat;

// --- 7. VIP MEMBERSHIP, RAZORPAY & COUPONS ENDPOINTS ---

export async function fetchVipPlans() {
  const res = await fetch(`${API_BASE}/vip/plans`);
  if (!res.ok) throw new Error('Failed to fetch VIP plans');
  return res.json();
}

export async function fetchVipStatus(token) {
  const res = await fetch(`${API_BASE}/vip/status`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch VIP status');
  return res.json();
}

export async function validateCoupon(planId, couponCode, token) {
  const res = await fetch(`${API_BASE}/vip/validate-coupon`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ planId, couponCode })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Invalid coupon code');
  return data;
}

export async function createPaymentOrder(planId, couponCode, token) {
  const res = await fetch(`${API_BASE}/payment/create-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ planId, couponCode })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to create payment order');
  return data;
}

export async function verifyPayment(paymentData, token) {
  const res = await fetch(`${API_BASE}/payment/verify-payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(paymentData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Payment verification failed');
  return data;
}

export async function fetchAdminVipPlans(token) {
  const res = await fetch(`${API_BASE}/admin/vip-plans`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch VIP plans for admin');
  return res.json();
}

export async function saveAdminVipPlan(planData, token) {
  const res = await fetch(`${API_BASE}/admin/vip-plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(planData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to save VIP plan');
  return data;
}

export async function deleteAdminVipPlan(id, token) {
  const res = await fetch(`${API_BASE}/admin/vip-plans/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to delete VIP plan');
  return res.json();
}

export async function fetchAdminCoupons(token) {
  const res = await fetch(`${API_BASE}/admin/coupons`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch coupons');
  return res.json();
}

export async function saveAdminCoupon(couponData, token) {
  const res = await fetch(`${API_BASE}/admin/coupons`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(couponData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to save coupon');
  return data;
}

export async function deleteAdminCoupon(id, token) {
  const res = await fetch(`${API_BASE}/admin/coupons/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to delete coupon');
  return res.json();
}

export async function fetchVipSettings() {
  const res = await fetch(`${API_BASE}/vip/settings`);
  if (!res.ok) throw new Error('Failed to fetch VIP settings');
  return res.json();
}

export async function fetchAdminVipSettings(token) {
  const res = await fetch(`${API_BASE}/admin/vip-settings`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch admin VIP settings');
  return res.json();
}

export async function saveAdminVipSettings(settingsData, token) {
  const res = await fetch(`${API_BASE}/admin/vip-settings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(settingsData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to update VIP settings');
  return data;
}

export async function fetchPaymentSettings(token) {
  const res = await fetch(`${API_BASE}/admin/vip-settings`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch payment settings');
  return res.json();
}

export async function savePaymentSettings(settingsData, token) {
  const res = await fetch(`${API_BASE}/admin/vip-settings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify(settingsData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to update payment settings');
  return data;
}

export async function fetchAdminTransactions(token) {
  const res = await fetch(`${API_BASE}/admin/payments`, {
    headers: getAuthHeaders(token)
  });
  if (!res.ok) throw new Error('Failed to fetch transactions');
  return res.json();
}

export async function fetchAdminPayments(token) {
  return fetchAdminTransactions(token);
}

export async function grantVipToUser(userEmail, days, token) {
  const res = await fetch(`${API_BASE}/admin/users/grant-vip`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ userEmail, days })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to grant VIP');
  return data;
}

export async function revokeVipFromUser(userEmail, token) {
  const res = await fetch(`${API_BASE}/admin/users/revoke-vip`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token)
    },
    body: JSON.stringify({ userEmail })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to revoke VIP');
  return data;
}

