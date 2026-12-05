import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, LogOut, BarChart2, Key, Trash2, Plus, CheckCircle2, XCircle, Activity, Image as ImageIcon, ArrowLeft, Server, Clock, Loader2, MessageSquare, Search, Eye, EyeOff, Crown, Zap, Sparkles, AlertTriangle, Check, Play, Layers, Edit2, Copy, RotateCcw, Sliders, Users, ChevronRight, X, CreditCard, DollarSign } from 'lucide-react';
import { fetchStats, uploadPrivateImage, fetchPrivateImages, deletePrivateImage, fetchUserTelemetry, fetchAIKeys, saveAIKey, deleteAIKey, verifyAIKey, updatePrivateImage, fetchOpenRouterFreeModels, fetchAdminVipSettings, saveAdminVipSettings, fetchAdminVipPlans, saveAdminVipPlan, deleteAdminVipPlan, fetchAdminPayments, grantVipToUser, revokeVipFromUser } from '../services/api.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { useAuth } from '../services/useAuth.js';

export default function AdminDashboard({ onLogout: propLogout }) {
  const { token, logout: authLogout } = useAuth();
  const navigate = useNavigate();

  const handleLogoutClick = async () => {
    if (propLogout) {
      await propLogout();
    } else {
      await authLogout();
      navigate('/');
    }
  };
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('telemetry'); // telemetry | gemini | private_images | users | vip_plans

  // User chat & login telemetry states
  const [userTelemetry, setUserTelemetry] = useState(null);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [selectedUserChat, setSelectedUserChat] = useState(null);
  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [userFilterTab, setUserFilterTab] = useState('all'); // 'all' | 'active' | 'premium'

  // VIP & Payment Management States
  const [vipSettings, setVipSettings] = useState({
    freeDailyMsgLimit: 100,
    freeDailyImgLimit: 2,
    razorpayKeyId: '',
    razorpayKeySecret: '',
    isRazorpayEnabled: true
  });
  const [, setLoadingVipSettings] = useState(false);
  const [savingVipSettings, setSavingVipSettings] = useState(false);
  const [vipSettingsSuccess, setVipSettingsSuccess] = useState('');
  const [vipSettingsError, setVipSettingsError] = useState('');
  const [showRazorpaySecret, setShowRazorpaySecret] = useState(false);

  const [vipPlans, setVipPlans] = useState([]);
  const [, setLoadingVipPlans] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlanData, setEditingPlanData] = useState(null);
  const [planToDelete, setPlanToDelete] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [vipSubTab, setVipSubTab] = useState('limits'); // 'limits' | 'razorpay' | 'plans' | 'orders'

  // OpenRouter keys management states
  const [keysList, setKeysList] = useState([]);
  const [, setKeyProvider] = useState('openrouter');
  const [newLabel, setNewLabel] = useState('');
  const [newKeyString, setNewKeyString] = useState('');
  const [showAddKeySecret, setShowAddKeySecret] = useState(false);
  const [, setNewModelString] = useState('');
  const [tempModelsList, setTempModelsList] = useState([]);
  const [syncingKeyId, setSyncingKeyId] = useState(null);
  const [showAddKeyForm, setShowAddKeyForm] = useState(false);
  const [editingKeyModalData, setEditingKeyModalData] = useState(null);
  const [keySecretsRevealed, setKeySecretsRevealed] = useState({});
  const [copiedKeyId, setCopiedKeyId] = useState(null);
  const [keyPingState, setKeyPingState] = useState({});
  const [keyToDeleteConfirm, setKeyToDeleteConfirm] = useState(null);
  const [isBulkSyncingAll, setIsBulkSyncingAll] = useState(false);

  // Model health inspection & testing states
  const [verificationStates, setVerificationStates] = useState({}); // { [modelId]: 'idle' | 'loading' | 'success' | 'failed' }
  const [verificationErrors, setVerificationErrors] = useState({}); // { [modelId]: string }
  const [verificationLatencies, setVerificationLatencies] = useState({}); // { [modelId]: number }
  const [testingAllModelsKeyId, setTestingAllModelsKeyId] = useState(null);
  const [testingProgress, setTestingProgress] = useState({ current: 0, total: 0 });
  const [autoDeletedNotification, setAutoDeletedNotification] = useState(null);
  const [modelSearchQuery, setModelSearchQuery] = useState({}); // { [keyId]: string }
  const [addModelInputForKey, setAddModelInputForKey] = useState({}); // { [keyId]: string }

  // Model details states
  const [selectedKeyForDetails, setSelectedKeyForDetails] = useState(null);
  const [detailsNewModelString, setDetailsNewModelString] = useState('');
  const [modelToDeleteInfo, setModelToDeleteInfo] = useState(null);

  // Private chat images states
  const [privateImages, setPrivateImages] = useState([]);
  const [privateFilesList, setPrivateFilesList] = useState([]); // [{ file: File, title: string, previewUrl: string }]
  const [selectedCategoriesList, setSelectedCategoriesList] = useState([]);
  const [customCategoriesText, setCustomCategoriesText] = useState('');
  const [sessionCustomCategories, setSessionCustomCategories] = useState([]);
  const [bulkUploadStatus, setBulkUploadStatus] = useState('');
  const [uploadingPrivate, setUploadingPrivate] = useState(false);
  const [privateUploadProgress, setPrivateUploadProgress] = useState(0);
  const [privateError, setPrivateError] = useState('');
  const privateFileInputRef = useRef(null);
  const [dragOverActive, setDragOverActive] = useState(false);
  const [fullscreenImageUrl, setFullscreenImageUrl] = useState(null);
  const [searchGalleryQuery, setSearchGalleryQuery] = useState('');

  // Private image categories filter & edit states
  const [selectedPrivateFilter, setSelectedPrivateFilter] = useState('all');
  const [editingImageId, setEditingImageId] = useState(null);
  const [editingImageCategory, setEditingImageCategory] = useState('');
  const [editingImageTitle, setEditingImageTitle] = useState('');

  const loadVipSettings = useCallback(async () => {
    setLoadingVipSettings(true);
    try {
      const data = await fetchAdminVipSettings(token);
      if (data) {
        setVipSettings({
          freeDailyMsgLimit: data.freeDailyMsgLimit ?? 100,
          freeDailyImgLimit: data.freeDailyImgLimit ?? 2,
          razorpayKeyId: data.razorpayKeyId || '',
          razorpayKeySecret: data.razorpayKeySecret || '',
          isRazorpayEnabled: data.isRazorpayEnabled !== false
        });
      }
    } catch (err) {
      console.error('Failed to load VIP settings:', err);
    } finally {
      setLoadingVipSettings(false);
    }
  }, [token]);

  const loadVipPlans = useCallback(async () => {
    setLoadingVipPlans(true);
    try {
      const plans = await fetchAdminVipPlans(token);
      if (Array.isArray(plans)) {
        setVipPlans(plans);
      }
    } catch (err) {
      console.error('Failed to load VIP plans:', err);
    } finally {
      setLoadingVipPlans(false);
    }
  }, [token]);

  const loadPayments = useCallback(async () => {
    setLoadingPayments(true);
    try {
      const txs = await fetchAdminPayments(token);
      if (Array.isArray(txs)) {
        setPayments(txs);
      }
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoadingPayments(false);
    }
  }, [token]);

  const handleSaveVipSettings = async (e) => {
    e?.preventDefault();
    setSavingVipSettings(true);
    setVipSettingsSuccess('');
    setVipSettingsError('');
    try {
      await saveAdminVipSettings({
        freeDailyMsgLimit: Number(vipSettings.freeDailyMsgLimit) || 100,
        freeDailyImgLimit: Number(vipSettings.freeDailyImgLimit) || 2,
        razorpayKeyId: vipSettings.razorpayKeyId.trim(),
        razorpayKeySecret: vipSettings.razorpayKeySecret.trim(),
        isRazorpayEnabled: vipSettings.isRazorpayEnabled
      }, token);
      setVipSettingsSuccess('Settings saved successfully!');
      setTimeout(() => setVipSettingsSuccess(''), 3000);
    } catch (err) {
      setVipSettingsError(err.message || 'Failed to save settings');
    } finally {
      setSavingVipSettings(false);
    }
  };

  const handleSaveVipPlan = async (planData) => {
    setSavingPlan(true);
    try {
      await saveAdminVipPlan(planData, token);
      setShowPlanModal(false);
      setEditingPlanData(null);
      await loadVipPlans();
    } catch (err) {
      alert(err.message || 'Failed to save plan');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeleteVipPlan = async (planId) => {
    try {
      await deleteAdminVipPlan(planId, token);
      setPlanToDelete(null);
      await loadVipPlans();
    } catch (err) {
      alert(err.message || 'Failed to delete plan');
    }
  };

  const handleTogglePlanActive = async (plan) => {
    try {
      await saveAdminVipPlan({
        ...plan,
        isActive: !plan.isActive
      }, token);
      await loadVipPlans();
    } catch (err) {
      alert(err.message || 'Failed to toggle plan status');
    }
  };

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const statsData = await fetchStats(token);
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load dashboard telemetry stats:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadUserTelemetry = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const telemetry = await fetchUserTelemetry(token);
      setUserTelemetry({ users: Array.isArray(telemetry) ? telemetry : [], chats: {} });
    } catch (err) {
      console.error('Failed to load user chats telemetry:', err);
      setUserTelemetry({ users: [], chats: {} });
    } finally {
      setLoadingUsers(false);
    }
  }, [token]);

  // Toggle premium status for a user
  const [togglingPremium, setTogglingPremium] = useState(null);
  const togglePremium = async (userItem) => {
    const userId = userItem.id || userItem.uid;
    if (!userId) return;
    setTogglingPremium(userId);
    try {
      setUserTelemetry(prev => ({
        ...prev,
        users: (prev.users || []).map(u =>
          (u.id || u.uid) === userId ? { ...u, isPremium: !u.isPremium } : u
        )
      }));
    } catch (err) {
      console.error('Failed to toggle premium:', err);
    } finally {
      setTogglingPremium(null);
    }
  };

  // Keys database loading & syncing
  const loadKeys = useCallback(async () => {
    let localKeys = [];
    try {
      localKeys = JSON.parse(localStorage.getItem('eveyka_gemini_keys') || '[]');
    } catch {}

    try {
      const keys = await fetchAIKeys(token);
      if (Array.isArray(keys) && keys.length > 0) {
        setKeysList(keys);
        localStorage.setItem('eveyka_gemini_keys', JSON.stringify(keys));
        return;
      }
    } catch (e) {
      console.warn('Failed to fetch AI keys from server:', e);
    }
    setKeysList(localKeys);
  }, [token]);

  const saveKeys = async (updatedKeys) => {
    setKeysList(updatedKeys);
    localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updatedKeys));
    try {
      for (const k of updatedKeys) {
        await saveAIKey(k, token);
      }
    } catch (e) {
      console.warn('Failed to sync keys with backend:', e);
    }
  };

  const formatModelTitle = (model) => {
    if (!model) return '';
    if (model.includes('/')) {
      const parts = model.split('/');
      const name = parts[1] || parts[0];
      return name
        .replace(':free', '')
        .replace(/-/g, ' ')
        .replace(/_/g, ' ')
        .split(' ')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
    return model;
  };

  // Get dynamic model presets from existing keys in the system
  const getRecommendedPresets = () => {
    const modelsSet = new Set();
    keysList.forEach(k => {
      if (k.models && Array.isArray(k.models)) {
        k.models.forEach(m => {
          if (m && m.trim()) modelsSet.add(m.trim());
        });
      } else if (k.model && k.model.trim()) {
        modelsSet.add(k.model.trim());
      }
    });

    return Array.from(modelsSet).map(model => ({
      label: formatModelTitle(model),
      value: model
    }));
  };

  const TOP_FREE_MODELS = [
    'meta-llama/llama-3.3-70b-instruct:free',
    'google/gemini-2.0-flash-exp:free',
    'google/gemini-2.0-flash-lite-preview-02-05:free',
    'deepseek/deepseek-chat:free',
    'deepseek/deepseek-r1:free',
    'qwen/qwen-2.5-72b-instruct:free',
    'mistralai/mistral-7b-instruct:free'
  ];

  const handleAutoSyncKeyModels = async (keyItem) => {
    if (!keyItem) return;
    setSyncingKeyId(keyItem.id);
    try {
      const freeModels = await fetchOpenRouterFreeModels(token, keyItem.key);
      if (freeModels && freeModels.length > 0) {
        const updated = keysList.map(k => {
          if (k.id === keyItem.id) {
            return {
              ...k,
              models: freeModels,
              model: freeModels[0] || k.model
            };
          }
          return k;
        });
        await saveKeys(updated);
        if (selectedKeyForDetails && selectedKeyForDetails.id === keyItem.id) {
          setSelectedKeyForDetails(prev => ({
            ...prev,
            models: freeModels,
            model: freeModels[0] || prev?.model
          }));
        }
      }
    } catch (err) {
      console.warn(`Failed to auto sync models for key ${keyItem.id}:`, err);
    } finally {
      setSyncingKeyId(null);
    }
  };

  // Step 1: Add API Key (Models can be added before or after)
  const handleAddKey = async () => {
    if (!newKeyString.trim()) return;
    const label = newLabel.trim() || `OpenRouter Key ${keysList.length + 1}`;
    const initialModels = tempModelsList.length > 0 ? tempModelsList : TOP_FREE_MODELS;
    const newKeyObj = {
      id: `key-${Date.now()}`,
      label: label,
      key: newKeyString.trim(),
      models: initialModels,
      provider: 'openrouter',
      status: 'active', // active | rate_limited
      requests: 0,
      accepted: 0,
      rejected: 0,
      lastUsed: null,
      modelStats: {}
    };
    const updated = [...keysList, newKeyObj];
    await saveKeys(updated);
    setNewLabel('');
    setNewKeyString('');
    setKeyProvider('openrouter');
    setTempModelsList([]);
    setNewModelString('');
  };

  const handleDeleteKey = async (id) => {
    const updated = keysList.filter(k => k.id !== id);
    setKeysList(updated);
    localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updated));
    try {
      if (token) {
        await deleteAIKey(id, token);
      }
    } catch (e) {
      console.warn('Failed to delete key from backend:', e);
    }
  };

  const handleCopyKey = (keyItem) => {
    if (!keyItem?.key) return;
    navigator.clipboard.writeText(keyItem.key);
    setCopiedKeyId(keyItem.id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleToggleKeySecret = (id) => {
    setKeySecretsRevealed(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handlePingKey = async (keyItem) => {
    if (!keyItem) return;
    const modelToTest = (keyItem.models && keyItem.models[0]) || keyItem.model || 'meta-llama/llama-3.3-70b-instruct:free';
    setKeyPingState(prev => ({ ...prev, [keyItem.id]: { loading: true, message: 'Pinging OpenRouter...' } }));
    const startTime = Date.now();
    try {
      const res = await verifyAIKey(keyItem.key, modelToTest, 'openrouter', token);
      const latency = Date.now() - startTime;
      if (res.success || res.verified) {
        setKeyPingState(prev => ({
          ...prev,
          [keyItem.id]: { loading: false, success: true, latency, message: `Active & Valid (${latency}ms)` }
        }));
      } else {
        setKeyPingState(prev => ({
          ...prev,
          [keyItem.id]: { loading: false, success: false, latency, message: res.error || 'Verification failed' }
        }));
      }
    } catch (e) {
      const latency = Date.now() - startTime;
      setKeyPingState(prev => ({
        ...prev,
        [keyItem.id]: { loading: false, success: false, latency, message: e.message || 'Ping test failed' }
      }));
    }
  };

  const handleBulkSyncAllKeys = async () => {
    if (keysList.length === 0) return;
    setIsBulkSyncingAll(true);
    try {
      let updatedAll = [...keysList];
      for (let i = 0; i < updatedAll.length; i++) {
        const item = updatedAll[i];
        try {
          const freeModels = await fetchOpenRouterFreeModels(token, item.key, true);
          if (freeModels && freeModels.length > 0) {
            updatedAll[i] = {
              ...item,
              models: freeModels,
              model: freeModels[0] || item.model
            };
          }
        } catch {}
      }
      await saveKeys(updatedAll);
    } catch (err) {
      console.warn('Bulk sync failed:', err);
    } finally {
      setIsBulkSyncingAll(false);
    }
  };

  const handleResetAllKeysStats = async () => {
    const updated = keysList.map(k => ({
      ...k,
      requests: 0,
      accepted: 0,
      rejected: 0,
      lastUsed: null,
      status: 'active',
      modelStats: {}
    }));
    await saveKeys(updated);
  };

  const handleOpenEditKeyModal = (keyItem) => {
    setEditingKeyModalData({
      id: keyItem.id,
      label: keyItem.label || '',
      key: keyItem.key || '',
      status: keyItem.status || 'active',
      models: [...(keyItem.models || (keyItem.model ? [keyItem.model] : []))],
      newModelInput: '',
      isFetching: false
    });
  };

  const handleSaveEditedKey = async () => {
    if (!editingKeyModalData || !editingKeyModalData.key.trim()) return;
    const updated = keysList.map(k => {
      if (k.id === editingKeyModalData.id) {
        return {
          ...k,
          label: editingKeyModalData.label.trim() || k.label,
          key: editingKeyModalData.key.trim(),
          status: editingKeyModalData.status,
          models: editingKeyModalData.models,
          model: editingKeyModalData.models[0] || k.model
        };
      }
      return k;
    });
    await saveKeys(updated);
    setEditingKeyModalData(null);
  };

  const handleResetStats = (id) => {
    const updated = keysList.map(k => 
      k.id === id 
        ? { ...k, requests: 0, accepted: 0, rejected: 0, lastUsed: null, status: 'active', modelStats: {} } 
        : k
    );
    saveKeys(updated);
  };

  const handleToggleStatus = (id) => {
    const updated = keysList.map(k => 
      k.id === id 
        ? { ...k, status: k.status === 'active' ? 'rate_limited' : 'active' } 
        : k
    );
    saveKeys(updated);
  };

  const handleDeleteModelFromKey = (keyId, modelId) => {
    const updated = keysList.map(k => {
      if (k.id === keyId) {
        const filteredModels = (k.models || []).filter(m => m !== modelId);
        const updatedModelStats = { ...(k.modelStats || {}) };
        delete updatedModelStats[modelId];
        return {
          ...k,
          models: filteredModels,
          modelStats: updatedModelStats
        };
      }
      return k;
    });
    saveKeys(updated);

    if (selectedKeyForDetails && selectedKeyForDetails.id === keyId) {
      setSelectedKeyForDetails(prev => {
        if (!prev) return null;
        const filteredModels = (prev.models || []).filter(m => m !== modelId);
        const updatedModelStats = { ...(prev.modelStats || {}) };
        delete updatedModelStats[modelId];
        return {
          ...prev,
          models: filteredModels,
          modelStats: updatedModelStats
        };
      });
    }
  };

  const handleAddModelToKey = (keyId, modelId) => {
    const val = modelId.trim();
    if (!val) return;
    const updated = keysList.map(k => {
      if (k.id === keyId) {
        const modelsList = k.models || [];
        if (!modelsList.includes(val)) {
          return {
            ...k,
            models: [...modelsList, val]
          };
        }
      }
      return k;
    });
    saveKeys(updated);

    if (selectedKeyForDetails && selectedKeyForDetails.id === keyId) {
      setSelectedKeyForDetails(prev => {
        if (!prev) return null;
        const modelsList = prev.models || [];
        if (!modelsList.includes(val)) {
          return {
            ...prev,
            models: [...modelsList, val]
          };
        }
        return prev;
      });
    }
  };

  // Test single model health & enforce 5-consecutive-failures auto deletion
  const handleVerifyModel = async (keyItem, modelId) => {
    const apiKey = keyItem.key;
    const keyId = keyItem.id;
    setVerificationStates(prev => ({ ...prev, [modelId]: 'loading' }));
    setVerificationErrors(prev => ({ ...prev, [modelId]: '' }));

    const endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    const startTime = Date.now();

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Eveyka App'
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: 'Ping' }],
          max_tokens: 5
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errMsg = `HTTP ${response.status}`;
        try {
          const parsed = JSON.parse(errorText);
          if (parsed.error && parsed.error.message) {
            errMsg = parsed.error.message;
          }
        } catch {}
        throw new Error(errMsg);
      }

      const data = await response.json();
      if (!data.choices || data.choices.length === 0) {
        throw new Error("Empty response choices");
      }

      const latency = Date.now() - startTime;
      setVerificationStates(prev => ({ ...prev, [modelId]: 'success' }));
      setVerificationLatencies(prev => ({ ...prev, [modelId]: latency }));

      // Success: reset consecutive failures for this model in key
      setKeysList(prevKeys => {
        const updated = prevKeys.map(k => {
          if (k.id === keyId) {
            const stats = { ...(k.modelStats || {}) };
            const mStats = stats[modelId] || { requests: 0, accepted: 0, rejected: 0 };
            stats[modelId] = {
              ...mStats,
              requests: (mStats.requests || 0) + 1,
              accepted: (mStats.accepted || 0) + 1,
              consecutiveFailures: 0,
              lastLatency: latency,
              lastStatus: 'working',
              lastUsed: new Date().toISOString()
            };
            return {
              ...k,
              modelStats: stats,
              accepted: (k.accepted || 0) + 1,
              requests: (k.requests || 0) + 1
            };
          }
          return k;
        });
        localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updated));
        return updated;
      });

      return { success: true, latency };
    } catch (err) {
      const errMsg = err.message || 'Verification failed';
      setVerificationStates(prev => ({ ...prev, [modelId]: 'failed' }));
      setVerificationErrors(prev => ({ ...prev, [modelId]: errMsg }));

      // Failure count & 5-times consecutive fail auto-deletion rule!
      setKeysList(prevKeys => {
        let deletedModelName = null;
        const updated = prevKeys.map(k => {
          if (k.id === keyId) {
            const stats = { ...(k.modelStats || {}) };
            const mStats = stats[modelId] || { requests: 0, accepted: 0, rejected: 0, consecutiveFailures: 0 };
            const nextFailures = (mStats.consecutiveFailures || 0) + 1;

            if (nextFailures >= 5) {
              // AUTO-DELETE MODEL!
              deletedModelName = modelId;
              const newModels = (k.models || []).filter(m => m !== modelId);
              delete stats[modelId];
              return {
                ...k,
                models: newModels,
                modelStats: stats,
                rejected: (k.rejected || 0) + 1,
                requests: (k.requests || 0) + 1
              };
            } else {
              stats[modelId] = {
                ...mStats,
                requests: (mStats.requests || 0) + 1,
                rejected: (mStats.rejected || 0) + 1,
                consecutiveFailures: nextFailures,
                lastError: errMsg,
                lastStatus: 'failed',
                lastUsed: new Date().toISOString()
              };
              return {
                ...k,
                modelStats: stats,
                rejected: (k.rejected || 0) + 1,
                requests: (k.requests || 0) + 1
              };
            }
          }
          return k;
        });

        localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updated));
        for (const k of updated) {
          saveAIKey(k, token).catch(() => {});
        }

        if (deletedModelName) {
          setAutoDeletedNotification(`🚨 Model "${deletedModelName}" failed 5 consecutive times and was automatically deleted from key "${keyItem.label}".`);
        }

        return updated;
      });

      return { success: false, error: errMsg };
    }
  };

  // Test all models for a specific key sequentially
  const handleVerifyAllModelsForKey = async (keyItem) => {
    if (!keyItem || !keyItem.models || keyItem.models.length === 0) return;
    setTestingAllModelsKeyId(keyItem.id);
    const modelsToTest = [...keyItem.models];
    setTestingProgress({ current: 0, total: modelsToTest.length });

    for (let i = 0; i < modelsToTest.length; i++) {
      const modelId = modelsToTest[i];
      setTestingProgress({ current: i + 1, total: modelsToTest.length });
      await handleVerifyModel(keyItem, modelId);
      await new Promise(r => setTimeout(r, 350));
    }

    setTestingAllModelsKeyId(null);
  };

  const loadPrivateImages = useCallback(async () => {
    try {
      const list = await fetchPrivateImages();
      setPrivateImages(list || []);
    } catch (e) {
      console.error('Failed to load private images:', e);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    loadKeys();
    loadPrivateImages();
    loadUserTelemetry();
    loadVipSettings();
    loadVipPlans();
    loadPayments();
  }, [loadDashboardData, loadKeys, loadPrivateImages, loadUserTelemetry, loadVipSettings, loadVipPlans, loadPayments]);

  useEffect(() => {
    if (activeTab === 'private_images') {
      loadPrivateImages();
    } else if (activeTab === 'users') {
      loadUserTelemetry();
    } else if (activeTab === 'vip_plans') {
      loadVipSettings();
      loadVipPlans();
      loadPayments();
    }
  }, [activeTab, loadPrivateImages, loadUserTelemetry, loadVipSettings, loadVipPlans, loadPayments]);

  const handleAddFiles = (files) => {
    const newFiles = Array.from(files).map(file => ({
      file,
      title: '',
      previewUrl: URL.createObjectURL(file)
    }));
    setPrivateFilesList(prev => [...prev, ...newFiles]);
  };

  const handleAddCustomCategory = () => {
    if (!customCategoriesText.trim()) return;
    const newCats = customCategoriesText.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    
    setSessionCustomCategories(prev => {
      const next = [...prev];
      newCats.forEach(c => {
        if (!next.includes(c)) next.push(c);
      });
      return next;
    });

    setSelectedCategoriesList(prev => {
      const next = [...prev];
      newCats.forEach(c => {
        if (!next.includes(c)) next.push(c);
      });
      return next;
    });

    setCustomCategoriesText('');
  };

  const handlePrivateUpload = async (e) => {
    e.preventDefault();
    const finalCategories = [
      ...selectedCategoriesList,
      ...(customCategoriesText.split(',').map(s => s.trim()).filter(Boolean))
    ].join(', ');

    if (privateFilesList.length === 0) {
      setPrivateError('Please select at least one image file.');
      return;
    }
    if (!finalCategories.trim()) {
      setPrivateError('Please select or type at least one category.');
      return;
    }

    setUploadingPrivate(true);
    setPrivateError('');
    setPrivateUploadProgress(0);

    try {
      for (let i = 0; i < privateFilesList.length; i++) {
        const item = privateFilesList[i];
        setBulkUploadStatus(`Uploading image ${i + 1} of ${privateFilesList.length}...`);
        
        await uploadPrivateImage(item.file, finalCategories, item.title, token, (p) => {
          const currentTotalProgress = Math.round(((i * 100) + p) / privateFilesList.length);
          setPrivateUploadProgress(currentTotalProgress);
        });
      }

      privateFilesList.forEach(item => {
        try { URL.revokeObjectURL(item.previewUrl); } catch {}
      });

      setPrivateFilesList([]);
      setSelectedCategoriesList([]);
      setCustomCategoriesText('');
      setSessionCustomCategories([]);
      setBulkUploadStatus('');
      if (privateFileInputRef.current) privateFileInputRef.current.value = '';
      await loadPrivateImages();
    } catch (err) {
      setPrivateError(err.message || 'Upload failed');
    } finally {
      setUploadingPrivate(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOverActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOverActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOverActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAddFiles(e.dataTransfer.files);
    }
  };

  const handleDeletePrivate = async (id) => {
    if (window.confirm('Delete this private image?')) {
      try {
        await deletePrivateImage(id);
        await loadPrivateImages();
      } catch (e) {
        console.error('Failed to delete private image:', e);
      }
    }
  };

  const handleUpdatePrivateDetails = async (id, newCategory, newTitle) => {
    if (!newCategory.trim()) return;
    try {
      await updatePrivateImage(id, newTitle.trim(), newCategory.toLowerCase().trim(), token);
      setEditingImageId(null);
      await loadPrivateImages();
    } catch (e) {
      console.error('Failed to update private image details:', e);
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '0s';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  // --- Render custom SVG line chart ---
  const renderSVGChart = (data) => {
    if (!data || data.length === 0) {
      return (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
          No timeline activity logged yet.
        </div>
      );
    }

    const width = 360;
    const height = 120;
    const paddingX = 20;
    const paddingTop = 15;
    const paddingBottom = 25;

    const maxVal = Math.max(...data.map(d => d.visits), 5); // Fallback min height to scale 5 visits

    // Generate points
    const points = data.map((d, index) => {
      const x = paddingX + (index * (width - paddingX * 2)) / Math.max(data.length - 1, 1);
      const y = height - paddingBottom - (d.visits * (height - paddingTop - paddingBottom)) / maxVal;
      return { x, y, val: d.visits, date: d.date };
    });

    const pathData = points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, '');

    // Area path closing coordinates for fill gradient
    const areaPathData = points.length > 0 
      ? `${pathData} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z` 
      : '';

    return (
      <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
        <defs>
          <linearGradient id="neonGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-pink)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--accent-pink)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        <line x1={paddingX} y1={height - paddingBottom} x2={width - paddingX} y2={height - paddingBottom} stroke="rgba(255,255,255,0.05)" />
        <line x1={paddingX} y1={paddingTop} x2={width - paddingX} y2={paddingTop} stroke="rgba(255,255,255,0.03)" />

        {/* Filled gradient area */}
        {areaPathData && <path d={areaPathData} fill="url(#neonGradient)" />}

        {/* Line path */}
        {pathData && (
          <path 
            d={pathData} 
            fill="none" 
            stroke="var(--accent-pink)" 
            strokeWidth="2.5" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            filter="drop-shadow(0px 0px 4px rgba(255, 0, 127, 0.4))"
          />
        )}

        {/* Data points */}
        {points.map((p, idx) => (
          <g key={idx}>
            <circle 
              cx={p.x} 
              cy={p.y} 
              r="4.5" 
              fill="#0a0b10" 
              stroke="var(--accent-cyan)" 
              strokeWidth="2" 
            />
            {/* Tooltip labels for points */}
            <text 
              x={p.x} 
              y={p.y - 8} 
              fill="var(--text-primary)" 
              fontSize="8.5" 
              fontWeight="700" 
              textAnchor="middle"
            >
              {p.val}
            </text>
            {/* Axis date labels */}
            <text 
              x={p.x} 
              y={height - 6} 
              fill="var(--text-secondary)" 
              fontSize="8" 
              fontWeight="600" 
              textAnchor="middle"
            >
              {p.date}
            </text>
          </g>
        ))}
      </svg>
    );
  };

  if (selectedKeyForDetails) {
    const keyItem = selectedKeyForDetails;
    const totalReqs = keyItem.requests || 0;
    const acceptedReqs = keyItem.accepted || 0;
    const rejectedReqs = keyItem.rejected || 0;
    const successRate = totalReqs > 0 ? ((acceptedReqs / totalReqs) * 100).toFixed(1) : '0.0';

    return (
      <div 
        className="key-details-screen" 
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxSizing: 'border-box'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <button 
            onClick={() => {
              setSelectedKeyForDetails(null);
              setVerificationStates({});
              setVerificationErrors({});
            }}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
          >
            <ArrowLeft size={18} />
          </button>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {keyItem.label}
            </h3>
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
              Key Details & Models Management
            </span>
          </div>
          <span style={{
            fontSize: '9px',
            padding: '2px 8px',
            borderRadius: '12px',
            fontWeight: '700',
            textTransform: 'uppercase',
            background: keyItem.status === 'active' ? 'rgba(57, 255, 20, 0.08)' : 'rgba(255, 59, 48, 0.08)',
            border: keyItem.status === 'active' ? '1px solid rgba(57, 255, 20, 0.2)' : '1px solid rgba(255, 59, 48, 0.2)',
            color: keyItem.status === 'active' ? '#39ff14' : '#ff3b30'
          }}>
            {keyItem.status === 'active' ? 'Active' : 'Rate Limited'}
          </span>
        </div>

        {/* Masked Key & ID */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.015)',
          border: '1px solid var(--border-glass)',
          borderRadius: '12px',
          padding: '12px 16px',
          marginBottom: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px'
        }}>
          <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '600' }}>API Key String:</span>
          <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {keyItem.key.substring(0, 12)}...{keyItem.key.substring(keyItem.key.length - 8)}
          </span>
        </div>

        {/* Stats Grid */}
        <h4 style={{ margin: '0 0 10px 0', fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Overall Key Telemetry
        </h4>
        <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '20px' }}>
          <div className="stat-card" style={{ padding: '12px 16px', background: 'rgba(255, 255, 255, 0.01)' }}>
            <span className="stat-label" style={{ fontSize: '10px' }}>Requests</span>
            <span className="stat-value" style={{ fontSize: '18px', fontWeight: '800' }}>{totalReqs}</span>
            <span className="stat-detail" style={{ fontSize: '9px' }}>Total attempts</span>
          </div>
          <div className="stat-card" style={{ padding: '12px 16px', background: 'rgba(255, 255, 255, 0.01)' }}>
            <span className="stat-label" style={{ fontSize: '10px' }}>Success Rate</span>
            <span className="stat-value" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--accent-cyan)' }}>{successRate}%</span>
            <span className="stat-detail" style={{ fontSize: '9px' }}>Accepted completions</span>
          </div>
          <div className="stat-card" style={{ padding: '12px 16px', background: 'rgba(255, 255, 255, 0.01)' }}>
            <span className="stat-label" style={{ fontSize: '10px' }}>Accepted</span>
            <span className="stat-value" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--accent-green)' }}>{acceptedReqs}</span>
            <span className="stat-detail" style={{ fontSize: '9px' }}>Successful responses</span>
          </div>
          <div className="stat-card" style={{ padding: '12px 16px', background: 'rgba(255, 255, 255, 0.01)' }}>
            <span className="stat-label" style={{ fontSize: '10px' }}>Rejected</span>
            <span className="stat-value" style={{ fontSize: '18px', fontWeight: '800', color: '#ff3b30' }}>{rejectedReqs}</span>
            <span className="stat-detail" style={{ fontSize: '9px' }}>Failed requests</span>
          </div>
        </div>

        {/* Models Manager Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
          <h4 style={{ margin: 0, fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Models & Telemetry Details
          </h4>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => handleAutoSyncKeyModels(keyItem)}
              disabled={syncingKeyId === keyItem.id}
              style={{
                background: 'rgba(0, 240, 255, 0.1)',
                border: '1px solid rgba(0, 240, 255, 0.3)',
                color: 'var(--accent-cyan)',
                borderRadius: '8px',
                padding: '4px 10px',
                fontSize: '10px',
                fontWeight: '700',
                cursor: syncingKeyId === keyItem.id ? 'default' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {syncingKeyId === keyItem.id ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
              {syncingKeyId === keyItem.id ? 'Auto Syncing...' : 'Auto-Sync Free Models'}
            </button>
            <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', fontWeight: '700' }}>
              {keyItem.models?.length || 0} Configured
            </span>
          </div>
        </div>

        {/* Models List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
          {(keyItem.models || []).map((modelId) => {
            const mStats = (keyItem.modelStats && keyItem.modelStats[modelId]) || { requests: 0, accepted: 0, rejected: 0, lastUsed: null };
            const mRate = mStats.requests > 0 ? ((mStats.accepted / mStats.requests) * 100).toFixed(1) : '0.0';
            
            const verifyState = verificationStates[modelId] || 'idle';
            const verifyError = verificationErrors[modelId] || '';
            
            return (
              <div 
                key={modelId}
                style={{
                  background: 'rgba(255, 255, 255, 0.01)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                {/* Model Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flex: 1, minWidth: 0 }}>
                    <Server size={14} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
                    <span style={{
                      fontSize: '11px',
                      fontWeight: '700',
                      color: 'var(--accent-cyan)',
                      fontFamily: 'monospace',
                      wordBreak: 'break-all',
                      background: 'rgba(0, 240, 255, 0.05)',
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}>
                      {modelId}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    {/* Verify Button */}
                    <button
                      onClick={() => handleVerifyModel(keyItem.key, modelId)}
                      disabled={verifyState === 'loading'}
                      style={{
                        background: verifyState === 'success' 
                          ? 'rgba(57, 255, 20, 0.08)' 
                          : verifyState === 'failed' 
                            ? 'rgba(255, 59, 48, 0.08)' 
                            : 'rgba(0, 240, 255, 0.06)',
                        border: verifyState === 'success'
                          ? '1px solid rgba(57, 255, 20, 0.2)'
                          : verifyState === 'failed'
                            ? '1px solid rgba(255, 59, 48, 0.2)'
                            : '1px solid rgba(0, 240, 255, 0.15)',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        color: verifyState === 'success'
                          ? '#39ff14'
                          : verifyState === 'failed'
                            ? '#ff3b30'
                            : 'var(--accent-cyan)',
                        fontSize: '9px',
                        fontWeight: '700',
                        cursor: verifyState === 'loading' ? 'default' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {verifyState === 'loading' && <Loader2 size={10} className="animate-spin" />}
                      {verifyState === 'success' && <CheckCircle2 size={10} />}
                      {verifyState === 'failed' && <XCircle size={10} />}
                      {verifyState === 'idle' && <Activity size={10} />}
                      <span>
                        {verifyState === 'loading' ? 'Verifying...' : verifyState === 'success' ? 'Working' : verifyState === 'failed' ? 'Failed' : 'Verify'}
                      </span>
                    </button>

                    {/* Delete button */}
                    <button 
                      onClick={() => setModelToDeleteInfo({ keyId: keyItem.id, modelId })}
                      style={{
                        background: 'rgba(255, 59, 48, 0.06)',
                        border: '1px solid rgba(255, 59, 48, 0.15)',
                        borderRadius: '6px',
                        padding: '4px',
                        color: '#ff3b30',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        transition: 'all 0.2s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 59, 48, 0.12)';
                        e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.3)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255, 59, 48, 0.06)';
                        e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.15)';
                      }}
                      title="Delete Model"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Live Error Banner if verification failed */}
                {verifyState === 'failed' && verifyError && (
                  <div style={{
                    background: 'rgba(255, 59, 48, 0.04)',
                    border: '1px solid rgba(255, 59, 48, 0.12)',
                    borderRadius: '6px',
                    padding: '6px 10px',
                    fontSize: '10px',
                    color: '#ff3b30',
                    lineHeight: '1.4',
                    wordBreak: 'break-word',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px'
                  }}>
                    <strong style={{ fontWeight: '700' }}>Error details:</strong>
                    <span>{verifyError}</span>
                  </div>
                )}

                {/* Model Stats */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'rgba(255,255,255,0.008)',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  border: '1px solid rgba(255,255,255,0.02)'
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ fontSize: '8px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Requests</span>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#fff' }}>{mStats.requests}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ fontSize: '8px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Accepted</span>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-green)' }}>{mStats.accepted}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ fontSize: '8px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Failed</span>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#ff3b30' }}>{mStats.rejected}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ fontSize: '8px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Rate</span>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-cyan)' }}>{mRate}%</span>
                  </div>
                </div>

                {/* Last Used Timestamp */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9px', color: 'var(--text-secondary)' }}>
                  <Clock size={10} style={{ color: 'var(--text-muted)' }} />
                  <span>Last Used:</span>
                  <span style={{ color: '#fff', fontWeight: '500' }}>
                    {mStats.lastUsed ? new Date(mStats.lastUsed).toLocaleTimeString() : 'Never'}
                  </span>
                </div>
              </div>
            );
          })}

          {(!keyItem.models || keyItem.models.length === 0) && (
            <div style={{
              padding: '20px',
              textAlign: 'center',
              background: 'rgba(255, 255, 255, 0.01)',
              border: '1px dashed var(--border-glass)',
              borderRadius: '12px',
              color: 'var(--text-secondary)',
              fontSize: '11px',
              fontStyle: 'italic'
            }}>
              No models configured. Add at least one below!
            </div>
          )}
        </div>

        {/* Add Model Form */}
        <div style={{
          background: 'rgba(255,255,255,0.015)',
          border: '1px solid var(--border-glass)',
          borderRadius: '12px',
          padding: '16px',
          marginTop: '12px'
        }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Add Model to Key
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input 
                type="text" 
                value={detailsNewModelString}
                onChange={(e) => setDetailsNewModelString(e.target.value)}
                placeholder="e.g. your-openrouter-model-id" 
                style={{
                  flex: 1,
                  background: 'rgba(0,0,0,0.2)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: '#fff',
                  outline: 'none',
                  fontSize: '12px'
                }}
              />
              <button
                type="button"
                onClick={() => {
                  handleAddModelToKey(keyItem.id, detailsNewModelString);
                  setDetailsNewModelString('');
                }}
                disabled={!detailsNewModelString.trim()}
                style={{
                  background: detailsNewModelString.trim() ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'rgba(255,255,255,0.05)',
                  border: 'none',
                  color: '#fff',
                  padding: '0 16px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: detailsNewModelString.trim() ? 'pointer' : 'default',
                  transition: 'all 0.2s ease'
                }}
              >
                Add
              </button>
            </div>

            {/* Quick Presets */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
              {getRecommendedPresets().map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setDetailsNewModelString(preset.value)}
                  style={{
                    background: detailsNewModelString === preset.value ? 'rgba(0, 240, 255, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                    border: detailsNewModelString === preset.value ? '1px solid rgba(0, 240, 255, 0.25)' : '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    padding: '3px 8px',
                    color: detailsNewModelString === preset.value ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                    fontSize: '9px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Delete Model Confirmation Modal */}
        <ConfirmModal 
          isOpen={!!modelToDeleteInfo}
          title="Delete Model?"
          message={`Are you sure you want to remove model "${modelToDeleteInfo?.modelId}" from key "${keyItem.label}"?`}
          confirmText="Yes, Delete"
          cancelText="Cancel"
          isDestructive={true}
          onConfirm={() => {
            if (modelToDeleteInfo) {
              handleDeleteModelFromKey(modelToDeleteInfo.keyId, modelToDeleteInfo.modelId);
              setModelToDeleteInfo(null);
            }
          }}
          onCancel={() => setModelToDeleteInfo(null)}
        />
      </div>
    );
  }

  return (
    <div className="admin-dashboard" style={{ paddingBottom: '40px' }}>
      <div className="dashboard-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '20px', fontWeight: '700', margin: 0 }}>
            {activeTab === 'telemetry' ? (
              <BarChart2 size={22} style={{ color: 'var(--accent-cyan)' }} />
            ) : activeTab === 'gemini' ? (
              <Key size={22} style={{ color: 'var(--accent-pink)' }} />
            ) : activeTab === 'private_images' ? (
              <ImageIcon size={22} style={{ color: 'var(--accent-purple)' }} />
            ) : (
              <MessageSquare size={22} style={{ color: 'var(--accent-pink)' }} />
            )}
            {activeTab === 'telemetry' ? 'Admin Dashboard' : activeTab === 'gemini' ? 'OpenRouter Keys' : activeTab === 'private_images' ? 'Chat Private Images' : 'User Chats'}
          </h2>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {activeTab === 'telemetry' ? 'Live engagement logs' : activeTab === 'gemini' ? 'Manage key rotations' : activeTab === 'private_images' ? 'Manage images sent in private chat' : 'Monitor visitor logins and AI chat logs'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {activeTab === 'telemetry' && (
            <button className="icon-btn" onClick={loadDashboardData} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'pulse-active' : ''} />
            </button>
          )}
          {activeTab === 'users' && (
            <button className="icon-btn" onClick={loadUserTelemetry} disabled={loadingUsers}>
              <RefreshCw size={16} className={loadingUsers ? 'pulse-active' : ''} />
            </button>
          )}
          <button className="icon-btn" onClick={handleLogoutClick} style={{ color: '#ff3b30', background: 'rgba(255, 59, 48, 0.05)' }}>
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Tab Switcher Selector */}
      <div style={{
        display: 'flex',
        gap: '6px',
        marginBottom: '20px',
        background: 'rgba(255, 255, 255, 0.02)',
        padding: '4px',
        borderRadius: '12px',
        border: '1px solid var(--border-glass)',
        flexWrap: 'wrap'
      }}>
        <button 
          className={activeTab === 'telemetry' ? 'active' : ''}
          onClick={() => setActiveTab('telemetry')}
          style={{
            flex: 1,
            minWidth: '80px',
            background: activeTab === 'telemetry' ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'none',
            border: 'none',
            color: activeTab === 'telemetry' ? '#fff' : 'var(--text-secondary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease'
          }}
        >
          <BarChart2 size={14} /> Stats
        </button>
        <button 
          className={activeTab === 'gemini' ? 'active' : ''}
          onClick={() => setActiveTab('gemini')}
          style={{
            flex: 1,
            minWidth: '100px',
            background: activeTab === 'gemini' ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'none',
            border: 'none',
            color: activeTab === 'gemini' ? '#fff' : 'var(--text-secondary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease'
          }}
        >
          <Key size={14} /> Keys
        </button>
        <button 
          className={activeTab === 'private_images' ? 'active' : ''}
          onClick={() => setActiveTab('private_images')}
          style={{
            flex: 1,
            minWidth: '100px',
            background: activeTab === 'private_images' ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'none',
            border: 'none',
            color: activeTab === 'private_images' ? '#fff' : 'var(--text-secondary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease'
          }}
        >
          <ImageIcon size={14} /> Images
        </button>
        <button 
          className={activeTab === 'users' ? 'active' : ''}
          onClick={() => setActiveTab('users')}
          style={{
            flex: 1,
            minWidth: '100px',
            background: activeTab === 'users' ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'none',
            border: 'none',
            color: activeTab === 'users' ? '#fff' : 'var(--text-secondary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease'
          }}
        >
          <MessageSquare size={14} /> Chats
        </button>
        <button 
          className={activeTab === 'vip_plans' ? 'active' : ''}
          onClick={() => setActiveTab('vip_plans')}
          style={{
            flex: 1,
            minWidth: '110px',
            background: activeTab === 'vip_plans' ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'none',
            border: 'none',
            color: activeTab === 'vip_plans' ? '#fff' : 'var(--text-secondary)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            transition: 'all 0.2s ease',
            boxShadow: activeTab === 'vip_plans' ? '0 0 12px rgba(245, 158, 11, 0.4)' : 'none'
          }}
        >
          <Crown size={14} style={{ color: activeTab === 'vip_plans' ? '#fff' : '#f59e0b' }} /> VIP & Plans
        </button>
      </div>

      {/* RENDER TELEMETRY TAB */}
      {activeTab === 'telemetry' && (
        loading && !stats ? (
          <div>
            <div className="stats-grid">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="stat-card" style={{ height: '80px' }}>
                  <div className="skeleton" style={{ width: '60%', height: '10px', borderRadius: '4px' }}></div>
                  <div className="skeleton" style={{ width: '80%', height: '22px', borderRadius: '4px', marginTop: '6px' }}></div>
                </div>
              ))}
            </div>
            <div className="chart-card" style={{ height: '190px', marginTop: '20px' }}>
              <div className="skeleton" style={{ width: '100%', height: '100%', borderRadius: '8px' }}></div>
            </div>
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card views">
                <span className="stat-label">Total Visits</span>
                <span className="stat-value">{stats?.totalPageViews || 0}</span>
                <span className="stat-detail">Page impressions</span>
              </div>

              <div className="stat-card active">
                <span className="stat-label">Active Users</span>
                <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
                  {stats?.activeSessions || 0}
                </span>
                <span className="stat-detail">Visits in last 30s</span>
              </div>

              <div className="stat-card duration">
                <span className="stat-label">Avg. Duration</span>
                <span className="stat-value">{formatDuration(stats?.averageDuration)}</span>
                <span className="stat-detail">Per browser session</span>
              </div>

              <div className="stat-card media">
                <span className="stat-label">Exclusives</span>
                <span className="stat-value">{stats?.mediaCount || 0}</span>
                <span className="stat-detail">Uploaded items</span>
              </div>
            </div>

            <div className="chart-card">
              <div className="chart-header">
                <span>Visitor Timeline</span>
                <div className="chart-legend">
                  <div className="legend-item">
                    <span className="legend-dot pink"></span>
                    <span>Daily Sessions</span>
                  </div>
                </div>
              </div>
              <div className="chart-wrapper">
                {renderSVGChart(stats?.timelineData)}
              </div>
            </div>

            <div className="chart-card">
              <div className="chart-header" style={{ marginBottom: '14px' }}>
                <span>Device Profile Breakdown</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {stats?.deviceBreakdown?.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '600' }}>
                      <span style={{ textTransform: 'capitalize' }}>{item.device}</span>
                      <span>{item.percentage}% ({item.count})</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div 
                        style={{ 
                          height: '100%', 
                          background: item.device === 'mobile' 
                            ? 'var(--accent-pink)' 
                            : (item.device === 'tablet' ? 'var(--accent-purple)' : 'var(--accent-cyan)'), 
                          width: `${item.percentage}%` 
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )
      )}

      {/* RENDER OPENROUTER KEYS TAB */}
      {activeTab === 'gemini' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Auto-Deletion Notification Banner */}
          {autoDeletedNotification && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(255, 59, 48, 0.15), rgba(255, 0, 127, 0.15))',
              border: '1px solid rgba(255, 59, 48, 0.4)',
              borderRadius: '12px',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: '0 4px 20px rgba(255, 59, 48, 0.15)',
              animation: 'fadeIn 0.3s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle size={18} style={{ color: '#ff3b30', flexShrink: 0 }} />
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#fff' }}>
                  {autoDeletedNotification}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutoDeletedNotification(null)}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  color: '#fff',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TOP CONTROLS & ADD KEY TOGGLE */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Key size={18} style={{ color: 'var(--accent-pink)' }} /> API Key Management Hub
              </h3>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                Add, configure, test, rotate and manage OpenRouter AI API credentials
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleBulkSyncAllKeys}
                disabled={isBulkSyncingAll || keysList.length === 0}
                style={{
                  background: 'rgba(0, 240, 255, 0.08)',
                  border: '1px solid rgba(0, 240, 255, 0.25)',
                  color: 'var(--accent-cyan)',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  cursor: isBulkSyncingAll ? 'default' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease'
                }}
              >
                <RefreshCw size={13} className={isBulkSyncingAll ? 'pulse-active' : ''} />
                {isBulkSyncingAll ? 'Syncing All...' : '⚡ Auto-Sync Free Models'}
              </button>

              <button
                type="button"
                onClick={handleResetAllKeysStats}
                disabled={keysList.length === 0}
                style={{
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-glass)',
                  color: 'var(--text-secondary)',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '11.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <RotateCcw size={13} /> Reset All Stats
              </button>

              <button
                type="button"
                onClick={() => setShowAddKeyForm(!showAddKeyForm)}
                style={{
                  background: showAddKeyForm ? 'rgba(255, 255, 255, 0.1)' : 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                  border: 'none',
                  color: '#fff',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: showAddKeyForm ? 'none' : '0 4px 14px rgba(255, 0, 127, 0.25)'
                }}
              >
                <Plus size={14} /> {showAddKeyForm ? 'Close Add Form' : 'Add New API Key'}
              </button>
            </div>
          </div>

          {/* STEP 1: ADD OPENROUTER API KEY FORM (COLLAPSIBLE/DIRECT) */}
          {showAddKeyForm && (
            <div className="chart-card" style={{ padding: '20px', border: '1px solid rgba(255, 0, 127, 0.3)', animation: 'fadeIn 0.25s ease' }}>
              <div className="chart-header" style={{ marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: '800' }}>
                  <Key size={17} style={{ color: 'var(--accent-pink)' }} /> Add New OpenRouter API Key
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Credentials will be stored securely on server and synchronized with chat
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '12px'
                }}>
                  {/* Account Label Input */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                      Account Label / Key Name
                    </label>
                    <input 
                      type="text" 
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={`e.g. OpenRouter Primary (${keysList.length + 1})`}
                      style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid var(--border-glass)',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        color: '#fff',
                        outline: 'none',
                        fontSize: '13px'
                      }}
                    />
                  </div>

                  {/* API Key String Input */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                      OpenRouter API Key String (sk-or-v1-...) *
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input 
                        type={showAddKeySecret ? "text" : "password"}
                        value={newKeyString}
                        onChange={(e) => setNewKeyString(e.target.value)}
                        placeholder="sk-or-v1-..." 
                        autoComplete="off"
                        style={{
                          width: '100%',
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid var(--border-glass)',
                          borderRadius: '8px',
                          padding: '10px 38px 10px 12px',
                          color: '#fff',
                          outline: 'none',
                          fontSize: '13px',
                          fontFamily: 'monospace'
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAddKeySecret(!showAddKeySecret)}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          padding: '4px',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                      >
                        {showAddKeySecret ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Add Key Submit Button */}
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddKeyForm(false)}
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid var(--border-glass)',
                      color: 'var(--text-secondary)',
                      padding: '10px 16px',
                      borderRadius: '8px',
                      fontWeight: '600',
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleAddKey();
                      setShowAddKeyForm(false);
                    }}
                    disabled={!newKeyString.trim()}
                    style={{
                      background: newKeyString.trim() ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'rgba(255,255,255,0.05)',
                      border: 'none',
                      color: '#fff',
                      padding: '10px 20px',
                      borderRadius: '8px',
                      fontWeight: '700',
                      fontSize: '13px',
                      cursor: newKeyString.trim() ? 'pointer' : 'default',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: newKeyString.trim() ? '0 4px 14px rgba(255,0,127,0.25)' : 'none',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <Plus size={16} /> Save & Register API Key
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: CONFIGURED KEYS & DEDICATED MODEL BARS LIST */}
          <div className="chart-card" style={{ padding: '20px' }}>
            <div className="chart-header" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={17} style={{ color: 'var(--accent-cyan)' }} />
                <span style={{ fontSize: '14px', fontWeight: '800' }}>Active Keys & Model Fleet</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', padding: '3px 10px', background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.25)', color: 'var(--accent-cyan)', borderRadius: '12px', fontWeight: '700' }}>
                  {keysList.filter(k => k.status === 'active').length} / {keysList.length} Keys Active
                </span>
              </div>
            </div>

            {keysList.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', textAlign: 'center', gap: '12px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(255, 0, 127, 0.1)', border: '1px solid rgba(255, 0, 127, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-pink)' }}>
                  <Key size={22} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>No OpenRouter API Keys Configured</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Add your OpenRouter key above to enable AI chat and voice companion</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddKeyForm(true)}
                  style={{
                    marginTop: '8px',
                    background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                    border: 'none',
                    color: '#fff',
                    padding: '8px 18px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={14} /> Add First API Key
                </button>
              </div>
            ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {keysList.map((keyItem) => {
                const keyModels = keyItem.models || (keyItem.model ? [keyItem.model] : []);
                const currentSearch = (modelSearchQuery[keyItem.id] || '').toLowerCase().trim();
                const filteredKeyModels = currentSearch 
                  ? keyModels.filter(m => m.toLowerCase().includes(currentSearch) || formatModelTitle(m).toLowerCase().includes(currentSearch))
                  : keyModels;
                
                const statsMap = keyItem.modelStats || {};
                const workingCount = keyModels.filter(m => (statsMap[m]?.lastStatus === 'working' || verificationStates[m] === 'success')).length;
                const failedCount = keyModels.filter(m => (statsMap[m]?.lastStatus === 'failed' || verificationStates[m] === 'failed')).length;
                const isKeyTestingAll = testingAllModelsKeyId === keyItem.id;
                const isSecretRevealed = !!keySecretsRevealed[keyItem.id];
                const pingInfo = keyPingState[keyItem.id];

                return (
                  <div 
                    key={keyItem.id} 
                    style={{
                      background: 'rgba(255, 255, 255, 0.015)',
                      border: '1px solid var(--border-glass-bright)',
                      borderRadius: '14px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '14px',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
                    }}
                  >
                    {/* KEY HEADER BAR */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          background: 'rgba(0, 240, 255, 0.1)',
                          border: '1px solid rgba(0, 240, 255, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--accent-cyan)'
                        }}>
                          <Key size={16} />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '14px', fontWeight: '800', color: '#fff' }}>{keyItem.label}</span>
                            <span style={{
                              fontSize: '9px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: '700',
                              background: 'rgba(255, 0, 127, 0.1)',
                              border: '1px solid rgba(255, 0, 127, 0.25)',
                              color: 'var(--accent-pink)'
                            }}>
                              OpenRouter
                            </span>
                            <span style={{
                              fontSize: '9px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: '700',
                              background: keyItem.status === 'active' ? 'rgba(57, 255, 20, 0.1)' : 'rgba(255, 59, 48, 0.1)',
                              border: keyItem.status === 'active' ? '1px solid rgba(57, 255, 20, 0.25)' : '1px solid rgba(255, 59, 48, 0.25)',
                              color: keyItem.status === 'active' ? '#39ff14' : '#ff3b30'
                            }}>
                              {keyItem.status === 'active' ? '● Active' : '● Paused / Inactive'}
                            </span>

                            {/* Ping result status pill */}
                            {pingInfo && (
                              <span style={{
                                fontSize: '9px',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontWeight: '700',
                                background: pingInfo.loading ? 'rgba(0, 240, 255, 0.1)' : (pingInfo.success ? 'rgba(57, 255, 20, 0.15)' : 'rgba(255, 59, 48, 0.15)'),
                                border: '1px solid ' + (pingInfo.loading ? 'rgba(0, 240, 255, 0.3)' : (pingInfo.success ? 'rgba(57, 255, 20, 0.4)' : 'rgba(255, 59, 48, 0.4)')),
                                color: pingInfo.loading ? 'var(--accent-cyan)' : (pingInfo.success ? '#39ff14' : '#ff3b30')
                              }}>
                                {pingInfo.loading ? '⚡ Testing...' : (pingInfo.success ? `⚡ ${pingInfo.message}` : `✖ ${pingInfo.message}`)}
                              </span>
                            )}
                          </div>
                          
                          {/* Secret token view with Copy & Reveal */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                              {isSecretRevealed ? keyItem.key : `${keyItem.key.substring(0, 10)}••••••••••••••••${keyItem.key.substring(keyItem.key.length - 4)}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleKeySecret(keyItem.id)}
                              title={isSecretRevealed ? "Hide Secret Key" : "Show Full Secret Key"}
                              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }}
                            >
                              {isSecretRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyKey(keyItem)}
                              title="Copy API Key"
                              style={{ background: 'none', border: 'none', color: copiedKeyId === keyItem.id ? '#39ff14' : 'var(--text-secondary)', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center', gap: '3px', fontSize: '10px' }}
                            >
                              {copiedKeyId === keyItem.id ? <Check size={13} /> : <Copy size={13} />}
                              {copiedKeyId === keyItem.id && <span style={{ color: '#39ff14', fontWeight: '700' }}>Copied!</span>}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Key Action Toolbar */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {/* Live Ping Test Button */}
                        <button 
                          type="button"
                          onClick={() => handlePingKey(keyItem)}
                          disabled={pingInfo?.loading}
                          title="Live Ping test to verify key on OpenRouter"
                          style={{
                            background: 'rgba(0, 240, 255, 0.08)',
                            border: '1px solid rgba(0, 240, 255, 0.25)',
                            color: 'var(--accent-cyan)',
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            cursor: pingInfo?.loading ? 'default' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {pingInfo?.loading ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
                          Ping Key
                        </button>

                        {/* Edit Key Modal Button */}
                        <button 
                          type="button"
                          onClick={() => handleOpenEditKeyModal(keyItem)}
                          title="Edit Key Label, Token, or Model configuration"
                          style={{
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid var(--border-glass)',
                            color: '#fff',
                            fontSize: '11px',
                            fontWeight: '600',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Edit2 size={12} /> Edit Key
                        </button>

                        {/* Toggle Active / Paused */}
                        <button 
                          type="button"
                          onClick={() => handleToggleStatus(keyItem.id)}
                          style={{
                            background: keyItem.status === 'active' ? 'rgba(255,255,255,0.04)' : 'rgba(57, 255, 20, 0.08)',
                            border: '1px solid var(--border-glass)',
                            color: keyItem.status === 'active' ? 'var(--text-secondary)' : '#39ff14',
                            fontSize: '11px',
                            fontWeight: '600',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer'
                          }}
                        >
                          {keyItem.status === 'active' ? 'Pause' : 'Activate'}
                        </button>

                        <button 
                          type="button"
                          onClick={() => handleResetStats(keyItem.id)}
                          title="Reset request & error counters"
                          style={{
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid var(--border-glass)',
                            color: 'var(--text-secondary)',
                            fontSize: '11px',
                            fontWeight: '600',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer'
                          }}
                        >
                          Reset Stats
                        </button>

                        {/* Delete Key with Confirmation */}
                        <button 
                          type="button"
                          onClick={() => setKeyToDeleteConfirm(keyItem)}
                          style={{
                            background: 'rgba(255, 59, 48, 0.1)',
                            border: '1px solid rgba(255, 59, 48, 0.3)',
                            color: '#ff3b30',
                            fontSize: '11px',
                            fontWeight: '600',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>

                    {/* KEY TELEMETRY METRICS COUNTERS */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
                      gap: '8px',
                      background: 'rgba(0, 0, 0, 0.25)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                      borderRadius: '8px',
                      padding: '8px 12px'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Total Models</span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>{keyModels.length}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Working / Passed</span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: '#39ff14' }}>{workingCount}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Failed / Broken</span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: '#ff3b30' }}>{failedCount}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Total Requests</span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>{keyItem.requests || 0}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Success / Rejects</span>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#39ff14' }}>
                          {keyItem.accepted || 0} <span style={{ color: '#ff3b30', fontSize: '10px' }}>({keyItem.rejected || 0} err)</span>
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Last Used</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontWeight: '600' }}>
                          {keyItem.lastUsed ? new Date(keyItem.lastUsed).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}
                        </span>
                      </div>
                    </div>

                    {/* MODEL TOOLS & AUTO-ADD BAR */}
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.06), rgba(255, 0, 127, 0.06))',
                      border: '1px solid rgba(0, 240, 255, 0.2)',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Sparkles size={16} style={{ color: 'var(--accent-cyan)' }} />
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>Model Operations</span>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {/* Auto-Select All Free Models */}
                        <button
                          type="button"
                          onClick={() => handleAutoSyncKeyModels(keyItem)}
                          disabled={syncingKeyId === keyItem.id || isKeyTestingAll}
                          style={{
                            background: 'linear-gradient(45deg, var(--accent-cyan), var(--accent-purple))',
                            border: 'none',
                            color: '#fff',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: (syncingKeyId === keyItem.id || isKeyTestingAll) ? 'default' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            boxShadow: '0 2px 8px rgba(0,240,255,0.2)'
                          }}
                        >
                          {syncingKeyId === keyItem.id ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
                          {syncingKeyId === keyItem.id ? 'Detecting Free Models...' : '⚡ Auto-Select All Free Models'}
                        </button>

                        {/* Top 5 Free Models */}
                        <button
                          type="button"
                          onClick={() => {
                            const combined = Array.from(new Set([...keyModels, ...TOP_FREE_MODELS]));
                            const updated = keysList.map(k => k.id === keyItem.id ? { ...k, models: combined } : k);
                            saveKeys(updated);
                          }}
                          disabled={isKeyTestingAll}
                          style={{
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-glass)',
                            color: '#fff',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '600',
                            cursor: isKeyTestingAll ? 'default' : 'pointer'
                          }}
                        >
                          + Top 5 Free
                        </button>

                        {/* Test All Models Button */}
                        <button
                          type="button"
                          onClick={() => handleVerifyAllModelsForKey(keyItem)}
                          disabled={isKeyTestingAll || keyModels.length === 0}
                          style={{
                            background: isKeyTestingAll ? 'rgba(0, 240, 255, 0.15)' : 'rgba(57, 255, 20, 0.1)',
                            border: isKeyTestingAll ? '1px solid var(--accent-cyan)' : '1px solid rgba(57, 255, 20, 0.3)',
                            color: isKeyTestingAll ? 'var(--accent-cyan)' : '#39ff14',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: (isKeyTestingAll || keyModels.length === 0) ? 'default' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                        >
                          {isKeyTestingAll ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                          {isKeyTestingAll ? `Testing (${testingProgress.current}/${testingProgress.total})...` : '🧪 Test All Models'}
                        </button>
                      </div>
                    </div>

                    {/* MANUAL ADD MODEL ROW & SEARCH FILTER */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {/* Search / filter models */}
                      <div style={{ flex: '1 1 200px', position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <Search size={14} style={{ position: 'absolute', left: '10px', color: 'var(--text-secondary)' }} />
                        <input 
                          type="text" 
                          value={modelSearchQuery[keyItem.id] || ''}
                          onChange={(e) => setModelSearchQuery(prev => ({ ...prev, [keyItem.id]: e.target.value }))}
                          placeholder="🔍 Search / filter models..." 
                          style={{
                            width: '100%',
                            background: 'rgba(255,255,255,0.02)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: '6px',
                            padding: '8px 10px 8px 30px',
                            color: '#fff',
                            outline: 'none',
                            fontSize: '12px'
                          }}
                        />
                      </div>

                      {/* Manual Model Add */}
                      <div style={{ flex: '1 1 280px', display: 'flex', gap: '6px' }}>
                        <input 
                          type="text" 
                          value={addModelInputForKey[keyItem.id] || ''}
                          onChange={(e) => setAddModelInputForKey(prev => ({ ...prev, [keyItem.id]: e.target.value }))}
                          placeholder="e.g. meta-llama/llama-3.3-70b-instruct:free" 
                          style={{
                            flex: 1,
                            background: 'rgba(255,255,255,0.02)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: '6px',
                            padding: '8px 10px',
                            color: '#fff',
                            outline: 'none',
                            fontSize: '12px'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = (addModelInputForKey[keyItem.id] || '').trim();
                            if (val) {
                              handleAddModelToKey(keyItem.id, val);
                              setAddModelInputForKey(prev => ({ ...prev, [keyItem.id]: '' }));
                            }
                          }}
                          disabled={!(addModelInputForKey[keyItem.id] || '').trim()}
                          style={{
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-glass)',
                            color: '#fff',
                            padding: '0 12px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '600',
                            cursor: (addModelInputForKey[keyItem.id] || '').trim() ? 'pointer' : 'default',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Plus size={13} /> Add
                        </button>
                      </div>
                    </div>

                    {/* DEDICATED MODEL BARS LIST (Ek Ek Model Proper Bar Mai) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
                      {filteredKeyModels.map((modelId) => {
                        const mStat = statsMap[modelId] || {};
                        const verifyState = verificationStates[modelId] || (mStat.lastStatus === 'working' ? 'success' : mStat.lastStatus === 'failed' ? 'failed' : 'idle');
                        const verifyErr = verificationErrors[modelId] || mStat.lastError || '';
                        const latency = verificationLatencies[modelId] || mStat.lastLatency || null;
                        const failStreak = mStat.consecutiveFailures || 0;

                        return (
                          <div 
                            key={modelId}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              background: 'rgba(255, 255, 255, 0.02)',
                              border: verifyState === 'success' 
                                ? '1px solid rgba(57, 255, 20, 0.25)' 
                                : (verifyState === 'failed' ? '1px solid rgba(255, 59, 48, 0.3)' : '1px solid var(--border-glass)'),
                              borderRadius: '8px',
                              padding: '8px 12px',
                              gap: '10px',
                              flexWrap: 'wrap',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            {/* Left: Model Name & ID Bar */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '220px', flex: '1 1 auto' }}>
                              {/* Status Indicator Icon */}
                              <div style={{
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                background: verifyState === 'success' ? '#39ff14' : (verifyState === 'failed' ? '#ff3b30' : (verifyState === 'loading' ? 'var(--accent-cyan)' : 'rgba(255,255,255,0.2)')),
                                boxShadow: verifyState === 'success' ? '0 0 8px #39ff14' : (verifyState === 'failed' ? '0 0 8px #ff3b30' : 'none'),
                                flexShrink: 0
                              }} />

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>
                                    {formatModelTitle(modelId)}
                                  </span>
                                  {modelId.includes(':free') && (
                                    <span style={{
                                      fontSize: '8px',
                                      padding: '1px 4px',
                                      borderRadius: '3px',
                                      background: 'rgba(0, 240, 255, 0.1)',
                                      color: 'var(--accent-cyan)',
                                      fontWeight: '700'
                                    }}>
                                      FREE
                                    </span>
                                  )}
                                </div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                  {modelId}
                                </span>
                              </div>
                            </div>

                            {/* Middle: Live Health Status & Consecutive Failure Badge */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              {/* Status Pill */}
                              {verifyState === 'loading' && (
                                <span style={{
                                  fontSize: '10px',
                                  padding: '2px 8px',
                                  borderRadius: '12px',
                                  background: 'rgba(0, 240, 255, 0.1)',
                                  border: '1px solid rgba(0, 240, 255, 0.3)',
                                  color: 'var(--accent-cyan)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontWeight: '600'
                                }}>
                                  <Loader2 size={10} className="animate-spin" /> Checking...
                                </span>
                              )}
                              {verifyState === 'success' && (
                                <span style={{
                                  fontSize: '10px',
                                  padding: '2px 8px',
                                  borderRadius: '12px',
                                  background: 'rgba(57, 255, 20, 0.1)',
                                  border: '1px solid rgba(57, 255, 20, 0.3)',
                                  color: '#39ff14',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontWeight: '700'
                                }}>
                                  <CheckCircle2 size={11} /> Working {latency ? `(${latency}ms)` : ''}
                                </span>
                              )}
                              {verifyState === 'failed' && (
                                <span 
                                  title={verifyErr}
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    background: 'rgba(255, 59, 48, 0.1)',
                                    border: '1px solid rgba(255, 59, 48, 0.3)',
                                    color: '#ff3b30',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontWeight: '700',
                                    cursor: 'help'
                                  }}
                                >
                                  <XCircle size={11} /> Failed
                                </span>
                              )}
                              {verifyState === 'idle' && (
                                <span style={{
                                  fontSize: '10px',
                                  padding: '2px 8px',
                                  borderRadius: '12px',
                                  background: 'rgba(255, 255, 255, 0.04)',
                                  border: '1px solid var(--border-glass)',
                                  color: 'var(--text-secondary)',
                                  fontWeight: '500'
                                }}>
                                  Untested
                                </span>
                              )}

                              {/* 5-Time Failure Tracker Badge */}
                              <span 
                                title="If a model fails 5 consecutive times, it is automatically deleted."
                                style={{
                                  fontSize: '9px',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  fontWeight: '700',
                                  background: failStreak === 0 
                                    ? 'rgba(255,255,255,0.03)' 
                                    : (failStreak < 4 ? 'rgba(255, 193, 7, 0.12)' : 'rgba(255, 59, 48, 0.2)'),
                                  border: failStreak === 0 
                                    ? '1px solid rgba(255,255,255,0.08)' 
                                    : (failStreak < 4 ? '1px solid rgba(255, 193, 7, 0.3)' : '1px solid rgba(255, 59, 48, 0.4)'),
                                  color: failStreak === 0 
                                    ? 'var(--text-secondary)' 
                                    : (failStreak < 4 ? '#ffc107' : '#ff3b30'),
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                              >
                                {failStreak >= 4 && <AlertTriangle size={10} />}
                                {failStreak}/5 Fails {failStreak === 4 ? '(Deletes on next fail)' : ''}
                              </span>
                            </div>

                            {/* Right: Individual Model Actions (Test & Delete) */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {/* Single Model Test Button */}
                              <button
                                type="button"
                                onClick={() => handleVerifyModel(keyItem, modelId)}
                                disabled={verifyState === 'loading' || isKeyTestingAll}
                                style={{
                                  background: 'rgba(0, 240, 255, 0.08)',
                                  border: '1px solid rgba(0, 240, 255, 0.25)',
                                  color: 'var(--accent-cyan)',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '10px',
                                  fontWeight: '700',
                                  cursor: (verifyState === 'loading' || isKeyTestingAll) ? 'default' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                              >
                                {verifyState === 'loading' ? <Loader2 size={10} className="animate-spin" /> : <Zap size={10} />}
                                Test
                              </button>

                              {/* Single Model Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteModelFromKey(keyItem.id, modelId)}
                                style={{
                                  background: 'rgba(255, 59, 48, 0.08)',
                                  border: '1px solid rgba(255, 59, 48, 0.25)',
                                  color: '#ff3b30',
                                  padding: '4px 6px',
                                  borderRadius: '6px',
                                  fontSize: '10px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center'
                                }}
                                title="Remove this model"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {filteredKeyModels.length === 0 && (
                        <div style={{
                          padding: '20px',
                          textAlign: 'center',
                          color: 'var(--text-secondary)',
                          fontSize: '11px',
                          border: '1px dashed var(--border-glass)',
                          borderRadius: '8px'
                        }}>
                          {currentSearch ? 'No models match your search filter.' : 'No models configured for this key. Click "⚡ Auto-Select All Free Models" or add manually above!'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      )}

      {/* RENDER PRIVATE IMAGES TAB */}
      {/* RENDER PRIVATE IMAGES TAB */}
      {activeTab === 'private_images' && (
        <div style={{
          display: 'flex',
          flexDirection: 'row',
          gap: '24px',
          flexWrap: 'wrap',
          alignItems: 'start',
          width: '100%'
        }}>
          {/* LEFT PANEL: UPLOAD FORM */}
          <div className="chart-card" style={{ flex: '1 1 360px', maxWidth: '420px', padding: '20px', minWidth: '300px' }}>
            <div className="chart-header" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ImageIcon size={16} style={{ color: 'var(--accent-pink)' }} /> Add Private Chat Images (Bulk)
            </div>

            <form onSubmit={handlePrivateUpload} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Drag and Drop File Input Area */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>Select Image File(s)</label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => privateFileInputRef.current?.click()}
                  style={{
                    border: dragOverActive ? '2px dashed var(--accent-pink)' : '2px dashed rgba(255, 255, 255, 0.15)',
                    borderRadius: '12px',
                    padding: '20px 16px',
                    textAlign: 'center',
                    background: dragOverActive ? 'rgba(255, 0, 127, 0.05)' : 'rgba(255,255,255,0.01)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    minHeight: '100px',
                    position: 'relative'
                  }}
                >
                  <input
                    ref={privateFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleAddFiles(e.target.files);
                      }
                    }}
                    style={{ display: 'none' }}
                  />
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'rgba(255, 0, 127, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-pink)'
                  }}>
                    <Plus size={16} />
                  </div>
                  <div>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>Click to upload multiple</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}> or drag & drop</span>
                  </div>
                  <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>Upload one or many images at once</span>
                </div>
              </div>

              {/* Selected Files List with individual title/name setting */}
              {privateFilesList.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>
                    Selected Images ({privateFilesList.length}) - Set Optional Titles
                  </label>
                  <div style={{
                    maxHeight: '180px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-glass)',
                    borderRadius: '8px',
                    padding: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    background: 'rgba(0,0,0,0.2)'
                  }}>
                    {privateFilesList.map((item, index) => (
                      <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.02)', padding: '6px', borderRadius: '6px' }}>
                        <img
                          src={item.previewUrl}
                          alt="preview"
                          style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }}
                        />
                        <input
                          type="text"
                          placeholder="Image title (optional)"
                          value={item.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPrivateFilesList(prev => prev.map((f, idx) => idx === index ? { ...f, title: val } : f));
                          }}
                          style={{
                            flex: 1,
                            background: 'rgba(0,0,0,0.3)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: '4px',
                            padding: '6px 8px',
                            color: '#fff',
                            fontSize: '12px',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            try { URL.revokeObjectURL(item.previewUrl); } catch {}
                            setPrivateFilesList(prev => prev.filter((_, idx) => idx !== index));
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = '#ff3b30'}
                          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Category Checkboxes Selection (Multiple Categories) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>Select Categories (Select Multiple)</label>
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  maxHeight: '120px',
                  overflowY: 'auto',
                  border: '1px solid var(--border-glass)',
                  borderRadius: '8px',
                  padding: '8px',
                  background: 'rgba(0,0,0,0.1)'
                }}>
                  {Array.from(new Set([
                    ...privateImages.map(img => (img.category || '').split(',').map(s => s.trim().toLowerCase())).flat(),
                    ...sessionCustomCategories
                  ])).filter(Boolean)
                    .map(cat => {
                      const isChecked = selectedCategoriesList.includes(cat);
                      return (
                        <label
                          key={cat}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer',
                            fontSize: '11.5px',
                            color: isChecked ? '#fff' : 'var(--text-secondary)',
                            background: isChecked ? 'rgba(255, 0, 127, 0.15)' : 'rgba(255,255,255,0.02)',
                            border: isChecked ? '1px solid var(--accent-pink)' : '1px solid var(--border-glass)',
                            borderRadius: '16px',
                            padding: '4px 10px',
                            userSelect: 'none',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCategoriesList(prev => [...prev, cat]);
                              } else {
                                setSelectedCategoriesList(prev => prev.filter(c => c !== cat));
                              }
                            }}
                            style={{ display: 'none' }}
                          />
                          {isChecked && <CheckCircle2 size={10} style={{ color: 'var(--accent-pink)' }} />}
                          {cat.toUpperCase()}
                        </label>
                      );
                    })}
                </div>
              </div>

              {/* Custom Categories input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '700' }}>+ Create/Add Custom Categories</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="e.g. beach, bed, outdoor"
                    value={customCategoriesText}
                    onChange={(e) => setCustomCategoriesText(e.target.value)}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomCategory();
                      }
                    }}
                    style={{
                      flex: 1,
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      outline: 'none',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomCategory}
                    style={{
                      background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                      border: 'none',
                      borderRadius: '8px',
                      width: '42px',
                      height: '38px',
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                      fontWeight: 'bold',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    +
                  </button>
                </div>
              </div>

              <span style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                💡 Tip: Category tags determine when AI matches images (e.g., when the user asks for a \"selfie\" or a \"full body\" photo).
              </span>

              {privateError && (
                <div style={{ color: '#ff3b30', fontSize: '12px', fontWeight: '600' }}>
                  {privateError}
                </div>
              )}

              {uploadingPrivate && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <span>{bulkUploadStatus || 'Uploading...'}</span>
                    <span>{privateUploadProgress}%</span>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.05)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ background: 'var(--accent-pink)', width: `${privateUploadProgress}%`, height: '100%', transition: 'width 0.1s ease' }}></div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={uploadingPrivate || privateFilesList.length === 0}
                style={{
                  background: (privateFilesList.length > 0 && !uploadingPrivate)
                    ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))'
                    : 'rgba(255,255,255,0.05)',
                  border: 'none',
                  color: '#fff',
                  padding: '12px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '13px',
                  cursor: (privateFilesList.length > 0 && !uploadingPrivate) ? 'pointer' : 'default',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                {uploadingPrivate ? 'Uploading...' : <><Plus size={16} /> Upload {privateFilesList.length} Image(s)</>}
              </button>
            </form>
          </div>

          {/* RIGHT PANEL: IMAGES LIST */}
          <div className="chart-card" style={{ flex: '2 1 500px', minWidth: '320px', padding: '20px' }}>
            <div className="chart-header" style={{ marginBottom: '16px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>Stored Private Images ({privateImages.length})</span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>Used exclusively for direct AI conversations</span>
              </div>

              {/* Dynamic Search Box */}
              <div style={{ position: 'relative', width: '220px' }}>
                <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text"
                  placeholder="Search images..."
                  value={searchGalleryQuery}
                  onChange={(e) => setSearchGalleryQuery(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--border-glass)',
                    borderRadius: '20px',
                    padding: '6px 10px 6px 28px',
                    color: '#fff',
                    fontSize: '12px',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'all 0.2s ease'
                  }}
                  onFocus={(e) => e.target.style.borderColor = 'rgba(0, 240, 255, 0.4)'}
                  onBlur={(e) => e.target.style.borderColor = 'var(--border-glass)'}
                />
                {searchGalleryQuery && (
                  <button 
                    type="button" 
                    onClick={() => setSearchGalleryQuery('')}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      fontSize: '14px',
                      lineHeight: 1
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            {privateImages.length > 0 && (
              <div style={{
                display: 'flex',
                gap: '8px',
                overflowX: 'auto',
                paddingBottom: '12px',
                marginBottom: '16px',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none'
              }}>
                {(() => {
                  const allTags = Array.from(new Set(
                    privateImages.flatMap(img => 
                      (img.category || '')
                        .split(',')
                        .map(s => s.trim().toLowerCase())
                        .filter(Boolean)
                    )
                  ));
                  return ['all', ...allTags].map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedPrivateFilter(cat)}
                      style={{
                        background: selectedPrivateFilter === cat ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'rgba(255,255,255,0.03)',
                        border: '1px solid ' + (selectedPrivateFilter === cat ? 'transparent' : 'var(--border-glass)'),
                        borderRadius: '20px',
                        padding: '5px 12px',
                        fontSize: '10px',
                        fontWeight: '700',
                        color: selectedPrivateFilter === cat ? '#fff' : 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {cat}
                    </button>
                  ));
                })()}
              </div>
            )}

            {/* Advanced Cards Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '16px' }}>
              {privateImages
                .filter(img => {
                  const imgCatTags = (img.category || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                  const matchesFilter = selectedPrivateFilter === 'all' || imgCatTags.includes(selectedPrivateFilter);
                  const matchesSearch = !searchGalleryQuery.trim() || 
                    img.category.toLowerCase().includes(searchGalleryQuery.toLowerCase()) || 
                    (img.title || '').toLowerCase().includes(searchGalleryQuery.toLowerCase());
                  return matchesFilter && matchesSearch;
                })
                .map((img) => {
                  const isEditing = editingImageId === img.id;
                  return (
                    <div 
                      key={img.id} 
                      style={{
                        background: 'rgba(255,255,255,0.01)',
                        border: '1px solid var(--border-glass)',
                        borderRadius: '16px',
                        padding: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        position: 'relative',
                        transition: 'all 0.2s ease',
                        overflow: 'hidden'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-4px)';
                        e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.25)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.borderColor = 'var(--border-glass)';
                      }}
                    >
                      {/* Image Container */}
                      <div 
                        onClick={() => setFullscreenImageUrl(img.url)}
                        style={{ 
                          position: 'relative', 
                          width: '100%', 
                          height: '120px', 
                          borderRadius: '10px', 
                          overflow: 'hidden',
                          cursor: 'pointer'
                        }}
                      >
                        <img 
                          src={img.url} 
                          alt={img.category} 
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            background: 'rgba(0,0,0,0.2)',
                            transition: 'transform 0.3s ease'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        />
                        {/* Tap to view hint overlay */}
                        <div style={{
                          position: 'absolute',
                          bottom: '6px',
                          left: '6px',
                          background: 'rgba(0, 0, 0, 0.6)',
                          borderRadius: '12px',
                          padding: '2px 8px',
                          fontSize: '8px',
                          color: '#fff',
                          fontWeight: '700',
                          letterSpacing: '0.5px',
                          textTransform: 'uppercase',
                          pointerEvents: 'none'
                        }}>
                          Tap to View
                        </div>
                      </div>

                      {/* Content Section */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                        {isEditing ? (
                          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: '8px', background: 'rgba(0,0,0,0.3)', padding: '8px', borderRadius: '10px', boxSizing: 'border-box' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '700' }}>Title</span>
                              <input 
                                type="text"
                                value={editingImageTitle}
                                onChange={(e) => setEditingImageTitle(e.target.value)}
                                style={{
                                  background: 'rgba(255,255,255,0.03)',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: '6px',
                                  padding: '6px 8px',
                                  color: '#fff',
                                  fontSize: '12px',
                                  outline: 'none',
                                  width: '100%',
                                  boxSizing: 'border-box'
                                }}
                              />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '700' }}>Category</span>
                              <input 
                                type="text"
                                value={editingImageCategory}
                                onChange={(e) => setEditingImageCategory(e.target.value)}
                                style={{
                                  background: 'rgba(255,255,255,0.03)',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: '6px',
                                  padding: '6px 8px',
                                  color: '#fff',
                                  fontSize: '12px',
                                  outline: 'none',
                                  width: '100%',
                                  boxSizing: 'border-box'
                                }}
                              />
                              {/* Quick category selection pills */}
                              <div style={{ 
                                display: 'flex', 
                                flexWrap: 'wrap', 
                                gap: '4px', 
                                marginTop: '2px',
                                maxHeight: '60px',
                                overflowY: 'auto',
                                padding: '4px',
                                background: 'rgba(0,0,0,0.15)',
                                borderRadius: '6px',
                                border: '1px solid rgba(255,255,255,0.05)'
                              }}>
                                {Array.from(new Set(privateImages.map(img => (img.category || '').split(',').map(s => s.trim().toLowerCase())).flat()))
                                  .filter(Boolean)
                                  .map(cat => {
                                    const activeCats = editingImageCategory.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                                    const isSelected = activeCats.includes(cat);
                                    return (
                                      <span
                                        key={cat}
                                        onClick={() => {
                                          if (isSelected) {
                                            const updated = activeCats.filter(c => c !== cat).join(', ');
                                            setEditingImageCategory(updated);
                                          } else {
                                            const updated = [...activeCats, cat].join(', ');
                                            setEditingImageCategory(updated);
                                          }
                                        }}
                                        style={{
                                          fontSize: '9px',
                                          fontWeight: '700',
                                          cursor: 'pointer',
                                          padding: '2px 6px',
                                          borderRadius: '10px',
                                          background: isSelected ? 'rgba(255, 0, 127, 0.25)' : 'rgba(255,255,255,0.03)',
                                          border: isSelected ? '1px solid var(--accent-pink)' : '1px solid rgba(255,255,255,0.08)',
                                          color: isSelected ? '#fff' : 'var(--text-secondary)',
                                          userSelect: 'none',
                                          transition: 'all 0.15s ease'
                                        }}
                                      >
                                        {cat}
                                      </span>
                                    );
                                  })}
                              </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                              <button 
                                onClick={() => setEditingImageId(null)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--text-secondary)',
                                  cursor: 'pointer',
                                  fontSize: '12px',
                                  fontWeight: '700',
                                  padding: '4px'
                                }}
                              >
                                Cancel
                              </button>
                              <button 
                                onClick={() => handleUpdatePrivateDetails(img.id, editingImageCategory, editingImageTitle)}
                                style={{
                                  background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                                  border: 'none',
                                  borderRadius: '6px',
                                  padding: '4px 12px',
                                  color: '#fff',
                                  cursor: 'pointer',
                                  fontSize: '12px',
                                  fontWeight: '800'
                                }}
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: '6px' }}>
                            {/* Title & Category Badge */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <div style={{ fontSize: '12.5px', color: '#fff', fontWeight: '700', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={img.title}>
                                {img.title || 'Untitled'}
                              </div>
                              <div>
                                <span style={{
                                  fontSize: '8.5px',
                                  fontWeight: '800',
                                  textTransform: 'uppercase',
                                  color: 'var(--accent-cyan)',
                                  background: 'rgba(0,240,255,0.08)',
                                  border: '1px solid rgba(0,240,255,0.15)',
                                  padding: '2px 6px',
                                  borderRadius: '12px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}>
                                  <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'var(--accent-cyan)' }}></span>
                                  {img.category}
                                </span>
                              </div>
                            </div>

                            {/* Clean Action Buttons Row (Touch Friendly) */}
                            <div style={{
                              display: 'flex',
                              gap: '6px',
                              marginTop: '4px',
                              borderTop: '1px solid rgba(255,255,255,0.05)',
                              paddingTop: '8px'
                            }}>
                              {/* Fullscreen View */}
                              <button
                                onClick={() => setFullscreenImageUrl(img.url)}
                                title="View Fullscreen"
                                type="button"
                                style={{
                                  flex: 1,
                                  height: '32px',
                                  borderRadius: '8px',
                                  background: 'rgba(255, 255, 255, 0.03)',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                  color: '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 240, 255, 0.1)'; e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.3)'; e.currentTarget.style.color = 'var(--accent-cyan)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'; e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.color = '#fff'; }}
                              >
                                <Eye size={14} />
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => {
                                  setEditingImageId(img.id);
                                  setEditingImageCategory(img.category);
                                  setEditingImageTitle(img.title || '');
                                }}
                                title="Edit Details"
                                type="button"
                                style={{
                                  flex: 1,
                                  height: '32px',
                                  borderRadius: '8px',
                                  background: 'rgba(255, 255, 255, 0.03)',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                  color: '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 0, 127, 0.1)'; e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.3)'; e.currentTarget.style.color = 'var(--accent-pink)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'; e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.color = '#fff'; }}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeletePrivate(img.id)}
                                title="Delete Image"
                                type="button"
                                style={{
                                  flex: 1,
                                  height: '32px',
                                  borderRadius: '8px',
                                  background: 'rgba(255, 59, 48, 0.05)',
                                  border: '1px solid rgba(255, 59, 48, 0.1)',
                                  color: '#ff3b30',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 59, 48, 0.15)'; e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.3)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 59, 48, 0.05)'; e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.1)'; }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Empty State */}
            {privateImages.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic' }}>
                No private chat images uploaded yet. Create categories and upload selfies on the left!
              </div>
            )}
          </div>
        </div>
      )}

      {/* FULLSCREEN IMAGE LIGHTBOX OVERLAY */}
      {fullscreenImageUrl && (
        <div 
          onClick={() => setFullscreenImageUrl(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(10, 11, 16, 0.95)',
            backdropFilter: 'blur(15px)',
            WebkitBackdropFilter: 'blur(15px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.25s ease'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%' }} onClick={(e) => e.stopPropagation()}>
            <img 
              src={fullscreenImageUrl} 
              alt="Fullscreen Preview" 
              style={{
                maxWidth: '100%',
                maxHeight: '85vh',
                objectFit: 'contain',
                borderRadius: '12px',
                boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
              }}
            />
            <button
              onClick={() => setFullscreenImageUrl(null)}
              style={{
                position: 'absolute',
                top: '-40px',
                right: '0',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                color: '#fff',
                fontSize: '18px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* RENDER USER CHATS TELEMETRY TAB */}
      {activeTab === 'users' && (
        loadingUsers && !userTelemetry ? (
          <div>
            <div className="stats-grid">
              {[1, 2, 3].map(n => (
                <div key={n} className="stat-card" style={{ height: '80px' }}>
                  <div className="skeleton" style={{ width: '60%', height: '10px', borderRadius: '4px' }}></div>
                  <div className="skeleton" style={{ width: '80%', height: '22px', borderRadius: '4px', marginTop: '6px' }}></div>
                </div>
              ))}
            </div>
            <div className="chart-card" style={{ height: '300px', marginTop: '20px' }}>
              <div className="skeleton" style={{ width: '100%', height: '100%', borderRadius: '8px' }}></div>
            </div>
          </div>
        ) : (
          (() => {
            const getChatStats = () => {
              const totalUsers = userTelemetry?.users?.length || 0;
              const chatKeys = Object.keys(userTelemetry?.chats || {});
              const activeChats = chatKeys.length;
              let totalMessages = 0;
              chatKeys.forEach(k => {
                const userMsgs = userTelemetry?.chats?.[k]?.messages?.filter(m => m.sender === 'user') || [];
                totalMessages += userMsgs.length;
              });
              const premiumUsers = userTelemetry?.users?.filter(u => u.isPremium)?.length || 0;
              return { totalUsers, activeChats, totalMessages, premiumUsers };
            };
            const { totalUsers, activeChats, totalMessages, premiumUsers } = getChatStats();

            const filteredUsers = (userTelemetry?.users || []).filter(u => {
              const queryStr = searchUserQuery.toLowerCase().trim();
              const matchesSearch = !queryStr || (
                u.email?.toLowerCase().includes(queryStr) ||
                u.displayName?.toLowerCase().includes(queryStr)
              );
              if (!matchesSearch) return false;

              if (userFilterTab === 'active') {
                const userChat = userTelemetry?.chats?.[u.email];
                const msgCount = userChat?.messages?.filter(m => m.sender === 'user').length || 0;
                return msgCount > 0;
              }
              if (userFilterTab === 'premium') {
                return !!u.isPremium;
              }
              return true;
            });

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Modern Stats Counters Grid */}
                <div 
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: '14px'
                  }}
                >
                  {/* Total Registered Members */}
                  <div 
                    style={{
                      background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.08) 0%, rgba(10, 11, 16, 0.9) 100%)',
                      border: '1px solid rgba(255, 0, 127, 0.25)',
                      borderRadius: '16px',
                      padding: '18px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)'
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                        Total Members
                      </span>
                      <div style={{ fontSize: '28px', fontWeight: '900', color: '#ffffff', margin: '4px 0 2px' }}>
                        {totalUsers}
                      </div>
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
                        {premiumUsers} VIP Premium
                      </span>
                    </div>
                    <div 
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.2), rgba(255, 0, 127, 0.05))',
                        border: '1px solid rgba(255, 0, 127, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--accent-pink)'
                      }}
                    >
                      <Users size={22} />
                    </div>
                  </div>

                  {/* Active Conversations */}
                  <div 
                    style={{
                      background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.08) 0%, rgba(10, 11, 16, 0.9) 100%)',
                      border: '1px solid rgba(0, 240, 255, 0.25)',
                      borderRadius: '16px',
                      padding: '18px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)'
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                        Active Conversations
                      </span>
                      <div style={{ fontSize: '28px', fontWeight: '900', color: 'var(--accent-cyan)', margin: '4px 0 2px' }}>
                        {activeChats}
                      </div>
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
                        Engaged user threads
                      </span>
                    </div>
                    <div 
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.2), rgba(0, 240, 255, 0.05))',
                        border: '1px solid rgba(0, 240, 255, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--accent-cyan)'
                      }}
                    >
                      <MessageSquare size={22} />
                    </div>
                  </div>

                  {/* Total User Messages */}
                  <div 
                    style={{
                      background: 'linear-gradient(135deg, rgba(157, 78, 221, 0.08) 0%, rgba(10, 11, 16, 0.9) 100%)',
                      border: '1px solid rgba(157, 78, 221, 0.25)',
                      borderRadius: '16px',
                      padding: '18px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)'
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                        Total User Messages
                      </span>
                      <div style={{ fontSize: '28px', fontWeight: '900', color: '#c77dff', margin: '4px 0 2px' }}>
                        {totalMessages}
                      </div>
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
                        Overall messages exchanged
                      </span>
                    </div>
                    <div 
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, rgba(157, 78, 221, 0.2), rgba(157, 78, 221, 0.05))',
                        border: '1px solid rgba(157, 78, 221, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#c77dff'
                      }}
                    >
                      <Sparkles size={22} />
                    </div>
                  </div>
                </div>

                {/* Main Glassmorphic Panel for Users List */}
                <div 
                  style={{
                    background: 'rgba(15, 17, 26, 0.75)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '18px',
                    padding: '20px',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px'
                  }}
                >
                  {/* Header Title + Filter Tabs Row */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div 
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #00f0ff, #7928ca)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            boxShadow: '0 0 12px rgba(0, 240, 255, 0.4)'
                          }}
                        >
                          <MessageSquare size={16} />
                        </div>
                        <span style={{ fontSize: '16px', fontWeight: '800', color: '#fff', letterSpacing: '0.3px' }}>
                          User Conversations & Activity Logs
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span 
                          style={{
                            fontSize: '11px',
                            fontWeight: '700',
                            color: 'var(--accent-cyan)',
                            background: 'rgba(0, 240, 255, 0.1)',
                            border: '1px solid rgba(0, 240, 255, 0.25)',
                            padding: '4px 10px',
                            borderRadius: '20px'
                          }}
                        >
                          {filteredUsers.length} Users Listed
                        </span>
                      </div>
                    </div>

                    {/* Search Bar + Filter Tabs Container */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {/* Search Input */}
                      <div style={{ position: 'relative', width: '100%' }}>
                        <Search 
                          size={16} 
                          style={{ 
                            position: 'absolute', 
                            left: '14px', 
                            top: '50%', 
                            transform: 'translateY(-50%)', 
                            color: 'var(--text-muted)' 
                          }} 
                        />
                        <input 
                          type="text"
                          placeholder="Search by email or display name..."
                          value={searchUserQuery}
                          onChange={(e) => setSearchUserQuery(e.target.value)}
                          style={{
                            width: '100%',
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            borderRadius: '12px',
                            padding: '11px 36px 11px 40px',
                            color: '#fff',
                            outline: 'none',
                            fontSize: '13px',
                            boxSizing: 'border-box',
                            transition: 'all 0.2s ease'
                          }}
                          onFocus={(e) => {
                            e.target.style.borderColor = 'rgba(0, 240, 255, 0.4)';
                            e.target.style.background = 'rgba(255, 255, 255, 0.07)';
                          }}
                          onBlur={(e) => {
                            e.target.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                            e.target.style.background = 'rgba(255, 255, 255, 0.04)';
                          }}
                        />
                        {searchUserQuery && (
                          <button
                            onClick={() => setSearchUserQuery('')}
                            style={{
                              position: 'absolute',
                              right: '12px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'transparent',
                              border: 'none',
                              color: 'rgba(255,255,255,0.6)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px'
                            }}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {/* Filter Tabs */}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {[
                          { id: 'all', label: `All Members (${totalUsers})` },
                          { id: 'active', label: `Active Chats (${activeChats})` },
                          { id: 'premium', label: `VIP Premium (${premiumUsers})` }
                        ].map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => setUserFilterTab(tab.id)}
                            style={{
                              background: userFilterTab === tab.id 
                                ? 'linear-gradient(135deg, rgba(255, 0, 127, 0.25), rgba(121, 40, 202, 0.25))' 
                                : 'rgba(255, 255, 255, 0.04)',
                              border: userFilterTab === tab.id 
                                ? '1px solid rgba(255, 0, 127, 0.5)' 
                                : '1px solid rgba(255, 255, 255, 0.08)',
                              color: userFilterTab === tab.id ? '#ffffff' : 'var(--text-secondary)',
                              fontWeight: userFilterTab === tab.id ? '700' : '500',
                              fontSize: '12px',
                              padding: '6px 14px',
                              borderRadius: '20px',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* User Cards List */}
                  <div 
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '12px', 
                      maxHeight: '520px', 
                      overflowY: 'auto', 
                      paddingRight: '4px' 
                    }}
                  >
                    {filteredUsers.map((userItem) => {
                      const userChat = userTelemetry?.chats?.[userItem.email];
                      const msgCount = userChat?.messages?.filter(m => m.sender === 'user').length || 0;
                      const hasChat = msgCount > 0;
                      
                      // Format date
                      let dateText = 'Never logged in';
                      if (userItem.lastLogin) {
                        const dateObj = new Date(userItem.lastLogin);
                        dateText = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
                      }

                      const initial = (userItem.displayName || userItem.email || 'U').substring(0, 1).toUpperCase();

                      return (
                        <div 
                          key={userItem.id || userItem.email}
                          style={{
                            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.01) 100%)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: '14px',
                            padding: '14px 16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            boxShadow: '0 4px 16px rgba(0,0,0,0.25)'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.3)';
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.01) 100%)';
                            e.currentTarget.style.transform = 'none';
                          }}
                        >
                          {/* Top Section: User Identity & VIP Tag */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                              {/* Glowing Avatar */}
                              <div 
                                style={{
                                  width: '42px',
                                  height: '42px',
                                  borderRadius: '50%',
                                  background: userItem.isPremium 
                                    ? 'linear-gradient(135deg, #ffd700 0%, #ff8800 100%)' 
                                    : 'linear-gradient(135deg, #ff007f 0%, #7928ca 100%)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: userItem.isPremium ? '#000' : '#fff',
                                  fontWeight: '800',
                                  fontSize: '16px',
                                  boxShadow: userItem.isPremium 
                                    ? '0 0 14px rgba(255, 215, 0, 0.4)' 
                                    : '0 0 14px rgba(255, 0, 127, 0.3)',
                                  flexShrink: 0
                                }}
                              >
                                {initial}
                              </div>

                              {/* User Name & Email */}
                              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                  <span 
                                    style={{ 
                                      fontSize: '14px', 
                                      fontWeight: '700', 
                                      color: '#ffffff', 
                                      overflow: 'hidden', 
                                      textOverflow: 'ellipsis', 
                                      whiteSpace: 'nowrap' 
                                    }} 
                                    title={userItem.displayName || userItem.email}
                                  >
                                    {userItem.displayName || userItem.email?.split('@')[0] || 'Member'}
                                  </span>
                                  {userItem.isPremium && (
                                    <span 
                                      style={{
                                        background: 'linear-gradient(45deg, #ffd700, #ff8800)',
                                        color: '#000',
                                        fontSize: '9px',
                                        fontWeight: '900',
                                        padding: '1px 5px',
                                        borderRadius: '6px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '2px'
                                      }}
                                    >
                                      <Crown size={9} /> VIP
                                    </span>
                                  )}
                                </div>
                                <span 
                                  style={{ 
                                    fontSize: '12px', 
                                    color: 'var(--text-secondary)', 
                                    overflow: 'hidden', 
                                    textOverflow: 'ellipsis', 
                                    whiteSpace: 'nowrap' 
                                  }} 
                                  title={userItem.email}
                                >
                                  {userItem.email}
                                </span>
                              </div>
                            </div>

                            {/* Plan Badge */}
                            <div style={{ flexShrink: 0 }}>
                              <span 
                                style={{
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  padding: '3px 9px',
                                  borderRadius: '12px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: userItem.isPremium 
                                    ? 'rgba(255, 215, 0, 0.12)' 
                                    : 'rgba(255, 255, 255, 0.05)',
                                  border: userItem.isPremium 
                                    ? '1px solid rgba(255, 215, 0, 0.35)' 
                                    : '1px solid rgba(255, 255, 255, 0.1)',
                                  color: userItem.isPremium ? '#ffd700' : 'var(--text-secondary)'
                                }}
                              >
                                {userItem.isPremium ? <Crown size={12} /> : null}
                                {userItem.isPremium ? 'VIP Premium' : 'Free Member'}
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Metadata info + Action Buttons */}
                          <div 
                            style={{ 
                              display: 'flex', 
                              flexWrap: 'wrap', 
                              alignItems: 'center', 
                              justifyContent: 'space-between', 
                              gap: '10px',
                              paddingTop: '10px',
                              borderTop: '1px solid rgba(255, 255, 255, 0.05)'
                            }}
                          >
                            {/* Left Info: Chat Status & Timestamp */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span 
                                style={{
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: hasChat ? 'rgba(0, 240, 255, 0.1)' : 'rgba(255, 255, 255, 0.03)',
                                  border: hasChat ? '1px solid rgba(0, 240, 255, 0.3)' : '1px solid rgba(255, 255, 255, 0.06)',
                                  color: hasChat ? 'var(--accent-cyan)' : 'var(--text-muted)'
                                }}
                              >
                                <MessageSquare size={11} />
                                {hasChat ? `${msgCount} ${msgCount === 1 ? 'msg' : 'msgs'}` : 'No chat'}
                              </span>

                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Clock size={11} /> {dateText}
                              </span>
                            </div>

                            {/* Right Actions: Toggle VIP + View Chat */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {/* Toggle VIP */}
                              <button
                                onClick={() => togglePremium(userItem)}
                                disabled={togglingPremium === (userItem.uid || userItem.id)}
                                title={userItem.isPremium ? 'Revoke VIP Status' : 'Grant VIP Status'}
                                style={{
                                  background: userItem.isPremium
                                    ? 'rgba(255, 215, 0, 0.12)'
                                    : 'rgba(255, 255, 255, 0.04)',
                                  border: '1px solid ' + (userItem.isPremium ? 'rgba(255, 215, 0, 0.35)' : 'rgba(255, 255, 255, 0.1)'),
                                  color: userItem.isPremium ? '#ffd700' : 'var(--text-secondary)',
                                  padding: '7px 12px',
                                  borderRadius: '8px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  cursor: togglingPremium === (userItem.uid || userItem.id) ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  transition: 'all 0.2s ease',
                                  opacity: togglingPremium === (userItem.uid || userItem.id) ? 0.6 : 1
                                }}
                              >
                                {togglingPremium === (userItem.uid || userItem.id) ? (
                                  <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                ) : (
                                  <Crown size={12} />
                                )}
                                {userItem.isPremium ? 'Revoke VIP' : 'Make VIP'}
                              </button>

                              {/* View Chat Button */}
                              <button
                                onClick={() => setSelectedUserChat(userItem.email)}
                                style={{
                                  background: hasChat 
                                    ? 'linear-gradient(135deg, #ff007f 0%, #7928ca 100%)' 
                                    : 'rgba(255, 255, 255, 0.06)',
                                  border: hasChat 
                                    ? '1px solid rgba(255, 0, 127, 0.4)' 
                                    : '1px solid rgba(255, 255, 255, 0.12)',
                                  color: '#ffffff',
                                  padding: '7px 14px',
                                  borderRadius: '8px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  boxShadow: hasChat ? '0 2px 10px rgba(255, 0, 127, 0.3)' : 'none',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <MessageSquare size={13} />
                                <span>View Chat</span>
                                <ChevronRight size={13} strokeWidth={2.5} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {filteredUsers.length === 0 && (
                      <div 
                        style={{ 
                          textAlign: 'center', 
                          padding: '40px 16px', 
                          color: 'var(--text-secondary)', 
                          fontSize: '13px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '10px'
                        }}
                      >
                        <Users size={32} style={{ color: 'rgba(255,255,255,0.2)' }} />
                        <span>No users found matching your filter or search.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()
        )
      )}

      {/* ========================================================= */}
      {/* 5. VIP MEMBERSHIP, LIMITS, PLANS & RAZORPAY CONTROL PANEL */}
      {/* ========================================================= */}
      {activeTab === 'vip_plans' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* VIP Subtabs */}
          <div style={{
            display: 'flex',
            gap: '8px',
            background: 'rgba(255, 255, 255, 0.03)',
            padding: '6px',
            borderRadius: '14px',
            border: '1px solid var(--border-glass)',
            flexWrap: 'wrap'
          }}>
            <button
              onClick={() => setVipSubTab('limits')}
              style={{
                flex: 1,
                minWidth: '110px',
                background: vipSubTab === 'limits' ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'none',
                border: 'none',
                color: vipSubTab === 'limits' ? '#fff' : 'var(--text-secondary)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
            >
              <Sliders size={14} /> Daily Limits
            </button>

            <button
              onClick={() => setVipSubTab('razorpay')}
              style={{
                flex: 1,
                minWidth: '110px',
                background: vipSubTab === 'razorpay' ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'none',
                border: 'none',
                color: vipSubTab === 'razorpay' ? '#fff' : 'var(--text-secondary)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
            >
              <CreditCard size={14} /> Razorpay API
            </button>

            <button
              onClick={() => setVipSubTab('plans')}
              style={{
                flex: 1,
                minWidth: '110px',
                background: vipSubTab === 'plans' ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'none',
                border: 'none',
                color: vipSubTab === 'plans' ? '#fff' : 'var(--text-secondary)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
            >
              <Crown size={14} /> VIP Plans ({vipPlans.length})
            </button>

            <button
              onClick={() => setVipSubTab('orders')}
              style={{
                flex: 1,
                minWidth: '110px',
                background: vipSubTab === 'orders' ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'none',
                border: 'none',
                color: vipSubTab === 'orders' ? '#fff' : 'var(--text-secondary)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
            >
              <DollarSign size={14} /> Orders & Grants
            </button>
          </div>

          {/* SUBTAB 1: DAILY LIMITS */}
          {vipSubTab === 'limits' && (
            <div className="telemetry-card" style={{ padding: '24px', background: 'rgba(15, 17, 26, 0.75)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, #f59e0b, #ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                  <Sliders size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#fff', margin: 0 }}>Free User Daily Quota & Limits</h3>
                  <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: 0 }}>Configure how many free messages and clear photos un-subscribed users get per day.</p>
                </div>
              </div>

              <form onSubmit={handleSaveVipSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                  
                  {/* Messages Limit */}
                  <div style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)', borderRadius: '12px', padding: '16px' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: '700', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                      <MessageSquare size={14} style={{ color: 'var(--accent-cyan)' }} /> Free Daily Message Limit
                    </label>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                      Max text messages a free user can send every 24 hours. (Default: 100)
                    </p>
                    <input 
                      type="number"
                      min="1"
                      max="10000"
                      value={vipSettings.freeDailyMsgLimit}
                      onChange={(e) => setVipSettings({ ...vipSettings, freeDailyMsgLimit: e.target.value })}
                      style={{
                        width: '100%',
                        background: 'rgba(0, 0, 0, 0.3)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        color: '#fff',
                        fontSize: '15px',
                        fontWeight: '700',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Images Limit */}
                  <div style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-glass)', borderRadius: '12px', padding: '16px' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: '700', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                      <ImageIcon size={14} style={{ color: 'var(--accent-pink)' }} /> Free Daily Image Reply Limit
                    </label>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                      Max photos sent clearly per day. Extra photos are sent blurred with a VIP lock. (Default: 2)
                    </p>
                    <input 
                      type="number"
                      min="0"
                      max="500"
                      value={vipSettings.freeDailyImgLimit}
                      onChange={(e) => setVipSettings({ ...vipSettings, freeDailyImgLimit: e.target.value })}
                      style={{
                        width: '100%',
                        background: 'rgba(0, 0, 0, 0.3)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        color: '#fff',
                        fontSize: '15px',
                        fontWeight: '700',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                </div>

                {vipSettingsSuccess && (
                  <div style={{ color: '#10b981', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={14} /> {vipSettingsSuccess}
                  </div>
                )}
                {vipSettingsError && (
                  <div style={{ color: '#ef4444', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={14} /> {vipSettingsError}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    disabled={savingVipSettings}
                    style={{
                      background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                      border: 'none',
                      color: '#fff',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      fontWeight: '800',
                      fontSize: '13px',
                      cursor: savingVipSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 14px rgba(245, 158, 11, 0.3)'
                    }}
                  >
                    {savingVipSettings ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={15} />}
                    Save Quotas
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUBTAB 2: RAZORPAY GATEWAY */}
          {vipSubTab === 'razorpay' && (
            <div className="telemetry-card" style={{ padding: '24px', background: 'rgba(15, 17, 26, 0.75)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, #3b82f6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                    <CreditCard size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#fff', margin: 0 }}>Razorpay API Integration</h3>
                    <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: 0 }}>Enable live Indian & International UPI/Card payments for VIP upgrades.</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '4px 10px',
                    borderRadius: '20px',
                    background: vipSettings.isRazorpayEnabled && vipSettings.razorpayKeyId ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                    color: vipSettings.isRazorpayEnabled && vipSettings.razorpayKeyId ? '#10b981' : '#f59e0b',
                    border: '1px solid ' + (vipSettings.isRazorpayEnabled && vipSettings.razorpayKeyId ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)')
                  }}>
                    {vipSettings.isRazorpayEnabled && vipSettings.razorpayKeyId ? '🟢 Gateway Active' : '🟡 Demo / Test Mode'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSaveVipSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                {/* Enabled Switch */}
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}>
                  <input 
                    type="checkbox"
                    checked={vipSettings.isRazorpayEnabled}
                    onChange={(e) => setVipSettings({ ...vipSettings, isRazorpayEnabled: e.target.checked })}
                    style={{ width: '18px', height: '18px', accentColor: '#ec4899' }}
                  />
                  <span style={{ fontSize: '13px', fontWeight: '700', color: '#fff' }}>Enable Razorpay Gateway Checkout</span>
                </label>

                {/* Key ID */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                    Razorpay Key ID (Public Key)
                  </label>
                  <input 
                    type="text"
                    placeholder="rzp_live_xxxxxxxx or rzp_test_xxxxxxxx"
                    value={vipSettings.razorpayKeyId}
                    onChange={(e) => setVipSettings({ ...vipSettings, razorpayKeyId: e.target.value })}
                    style={{
                      width: '100%',
                      background: 'rgba(0, 0, 0, 0.3)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: '#fff',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* Key Secret */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                    Razorpay Key Secret (Private Signature Verification Key)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type={showRazorpaySecret ? 'text' : 'password'}
                      placeholder="Razorpay Secret Key"
                      value={vipSettings.razorpayKeySecret}
                      onChange={(e) => setVipSettings({ ...vipSettings, razorpayKeySecret: e.target.value })}
                      style={{
                        width: '100%',
                        background: 'rgba(0, 0, 0, 0.3)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        padding: '10px 42px 10px 14px',
                        color: '#fff',
                        fontSize: '13px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRazorpaySecret(!showRazorpaySecret)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showRazorpaySecret ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {vipSettingsSuccess && (
                  <div style={{ color: '#10b981', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={14} /> {vipSettingsSuccess}
                  </div>
                )}
                {vipSettingsError && (
                  <div style={{ color: '#ef4444', fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={14} /> {vipSettingsError}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    disabled={savingVipSettings}
                    style={{
                      background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                      border: 'none',
                      color: '#fff',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      fontWeight: '800',
                      fontSize: '13px',
                      cursor: savingVipSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)'
                    }}
                  >
                    {savingVipSettings ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={15} />}
                    Save Gateway Keys
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUBTAB 3: VIP PLANS MANAGER */}
          {vipSubTab === 'plans' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#fff', margin: 0 }}>VIP Membership Pricing Plans</h3>
                  <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: 0 }}>Configure plans (7 Days, 1 Month, 1 Year, Lifetime), prices, badges, and unlock perks.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingPlanData({
                      id: 'plan_' + Date.now(),
                      name: '',
                      durationType: 'days',
                      durationDays: 7,
                      price: 149,
                      originalPrice: 299,
                      badgeText: '',
                      description: '',
                      features: ['Unlimited AI Messages', 'All HD Vault Photos Unlocked', 'Priority Voice Calls'],
                      isActive: true,
                      sortOrder: vipPlans.length + 1
                    });
                    setShowPlanModal(true);
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                    border: 'none',
                    color: '#fff',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    fontWeight: '800',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.3)'
                  }}
                >
                  <Plus size={15} /> Add New Plan
                </button>
              </div>

              {/* Plans Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                {vipPlans.map((plan) => {
                  return (
                    <div 
                      key={plan.id}
                      style={{
                        background: 'rgba(15, 17, 26, 0.75)',
                        border: '1px solid ' + (plan.isActive ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 255, 255, 0.08)'),
                        borderRadius: '16px',
                        padding: '20px',
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '14px',
                        boxShadow: plan.isActive ? '0 8px 24px rgba(0,0,0,0.4)' : 'none',
                        opacity: plan.isActive ? 1 : 0.6
                      }}
                    >
                      {/* Plan Header */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                          <div>
                            <span style={{ fontSize: '15px', fontWeight: '800', color: '#fff' }}>{plan.name}</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                              ⏱️ {plan.durationDays} Days ({plan.durationType})
                            </div>
                          </div>

                          {plan.badgeText && (
                            <span style={{
                              fontSize: '10px',
                              fontWeight: '800',
                              padding: '3px 8px',
                              borderRadius: '12px',
                              background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                              color: '#fff'
                            }}>
                              {plan.badgeText}
                            </span>
                          )}
                        </div>

                        {/* Price Display */}
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '10px 0' }}>
                          <span style={{ fontSize: '24px', fontWeight: '900', color: '#ffd700' }}>₹{plan.price}</span>
                          {plan.originalPrice && (
                            <span style={{ fontSize: '14px', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                              ₹{plan.originalPrice}
                            </span>
                          )}
                        </div>

                        {plan.description && (
                          <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: '0 0 10px 0', lineHeight: '1.4' }}>
                            {plan.description}
                          </p>
                        )}

                        {/* Features List */}
                        {Array.isArray(plan.features) && plan.features.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                            {plan.features.map((feat, fIdx) => (
                              <div key={fIdx} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#e4e4e7' }}>
                                <Check size={12} style={{ color: '#10b981', flexShrink: 0 }} />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Card Actions */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                        <button
                          onClick={() => handleTogglePlanActive(plan)}
                          style={{
                            background: plan.isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid ' + (plan.isActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.1)'),
                            color: plan.isActive ? '#10b981' : 'var(--text-muted)',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer'
                          }}
                        >
                          {plan.isActive ? 'Active' : 'Disabled'}
                        </button>

                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            onClick={() => {
                              setEditingPlanData({
                                ...plan,
                                features: Array.isArray(plan.features) ? plan.features : []
                              });
                              setShowPlanModal(true);
                            }}
                            style={{
                              background: 'rgba(255, 255, 255, 0.05)',
                              border: '1px solid var(--border-glass)',
                              color: '#fff',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Edit2 size={12} /> Edit
                          </button>

                          <button
                            onClick={() => setPlanToDelete(plan)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              color: '#ef4444',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUBTAB 4: ORDERS & MANUAL VIP GRANT */}
          {vipSubTab === 'orders' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Quick Grant Box */}
              <div style={{ background: 'rgba(15, 17, 26, 0.75)', border: '1px solid rgba(245, 158, 11, 0.25)', borderRadius: '16px', padding: '20px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#ffd700', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Crown size={16} /> Direct User VIP Manager
                </h4>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '0 0 14px 0' }}>
                  Manually grant or revoke VIP membership for any user by their email address.
                </p>

                <AdminVipGrantBox token={token} />
              </div>

              {/* Transactions List */}
              <div style={{ background: 'rgba(15, 17, 26, 0.75)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <DollarSign size={16} style={{ color: '#10b981' }} /> Payment & Subscription Orders
                  </h4>

                  <button 
                    onClick={loadPayments} 
                    disabled={loadingPayments}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-glass)',
                      color: '#fff',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <RefreshCw size={12} className={loadingPayments ? 'spin' : ''} /> Refresh
                  </button>
                </div>

                {payments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No payment orders recorded yet.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>
                          <th style={{ padding: '8px' }}>User</th>
                          <th style={{ padding: '8px' }}>Plan</th>
                          <th style={{ padding: '8px' }}>Amount</th>
                          <th style={{ padding: '8px' }}>Payment ID</th>
                          <th style={{ padding: '8px' }}>Status</th>
                          <th style={{ padding: '8px' }}>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p, pIdx) => (
                          <tr key={p.id || pIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding: '8px', color: '#fff', fontWeight: '600' }}>{p.userEmail}</td>
                            <td style={{ padding: '8px', color: '#ffd700' }}>{p.planName || p.planId}</td>
                            <td style={{ padding: '8px', color: '#10b981', fontWeight: '700' }}>₹{p.amount}</td>
                            <td style={{ padding: '8px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>{p.paymentId || p.orderId}</td>
                            <td style={{ padding: '8px' }}>
                              <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', fontWeight: '700' }}>
                                {p.status || 'success'}
                              </span>
                            </td>
                            <td style={{ padding: '8px', color: 'var(--text-secondary)', fontSize: '11px' }}>
                              {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Recent'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      )}

      {/* PLAN EDIT / ADD MODAL */}
      {showPlanModal && editingPlanData && (
        <PlanModalForm
          plan={editingPlanData}
          onClose={() => { setShowPlanModal(false); setEditingPlanData(null); }}
          onSave={handleSaveVipPlan}
          saving={savingPlan}
        />
      )}

      {/* PLAN DELETE CONFIRM MODAL */}
      <ConfirmModal
        isOpen={!!planToDelete}
        title="Delete VIP Plan?"
        message={`Are you sure you want to delete plan "${planToDelete?.name}"? Users will no longer be able to purchase this plan.`}
        confirmText="Delete Plan"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={() => handleDeleteVipPlan(planToDelete.id)}
        onCancel={() => setPlanToDelete(null)}
      />

      {/* CHAT TRANSCRIPT DETAILS MODAL OVERLAY */}
      {selectedUserChat && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(5, 6, 10, 0.85)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          zIndex: 1000,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '16px',
          boxSizing: 'border-box'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass-bright)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '450px',
            height: '80vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 24px 50px rgba(0,0,0,0.8)'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border-glass)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'rgba(255,255,255,0.01)'
            }}>
              <div style={{ minWidth: 0, flex: 1, marginRight: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Chat with {selectedUserChat}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'flex', gap: '8px', marginTop: '2px' }}>
                  <span>AI Agent Logs</span>
                  <span>•</span>
                  <span>{userTelemetry?.chats?.[selectedUserChat]?.messages?.length || 0} messages</span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedUserChat(null)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: 'none',
                  color: '#fff',
                  width: '28px',
                  height: '28px',
                  borderRadius: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <XCircle size={16} />
              </button>
            </div>

            {/* Scrollable Message List */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              background: 'rgba(10, 11, 16, 0.5)'
            }}>
              {userTelemetry?.chats?.[selectedUserChat]?.messages && userTelemetry.chats[selectedUserChat].messages.length > 0 ? (
                userTelemetry.chats[selectedUserChat].messages.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  // Format time
                  let msgTime = '';
                  if (msg.createdAt) {
                    try {
                      msgTime = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    } catch {}
                  }

                  return (
                    <div 
                      key={msg.id || idx}
                      style={{
                        alignSelf: isUser ? 'flex-end' : 'flex-start',
                        maxWidth: '80%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isUser ? 'flex-end' : 'flex-start',
                        gap: '3px'
                      }}
                    >
                      <div style={{
                        background: isUser ? 'var(--accent-pink)' : 'rgba(255,255,255,0.05)',
                        border: '1px solid ' + (isUser ? 'rgba(255,0,127,0.3)' : 'var(--border-glass)'),
                        borderRadius: isUser ? '16px 16px 2px 16px' : '16px 16px 16px 2px',
                        padding: '10px 14px',
                        color: isUser ? '#fff' : 'var(--text-primary)',
                        fontSize: '12px',
                        lineHeight: '1.5',
                        wordBreak: 'break-word',
                        whiteSpace: 'pre-wrap',
                        boxShadow: isUser ? '0 4px 12px rgba(255, 0, 127, 0.15)' : 'none'
                      }}>
                        {msg.text}
                      </div>
                      <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
                        {msgTime}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '10px', color: 'var(--text-secondary)' }}>
                  <MessageSquare size={28} style={{ color: 'var(--text-muted)' }} />
                  <span style={{ fontSize: '12px' }}>No messages exchanged yet.</span>
                </div>
              )}
            </div>

            {/* Modal Footer Info */}
            <div style={{
              padding: '10px 16px',
              borderTop: '1px solid var(--border-glass)',
              background: 'rgba(255,255,255,0.01)',
              textAlign: 'center',
              fontSize: '10px',
              color: 'var(--text-muted)'
            }}>
              Secure view mode. Conversations are fully encrypted and stored inside Firestore.
            </div>
          </div>
        </div>
      )}

      {/* EDIT KEY MODAL OVERLAY */}
      {editingKeyModalData && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(5, 6, 10, 0.85)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          zIndex: 1000,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '16px',
          boxSizing: 'border-box'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-glass-bright)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '520px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 24px 50px rgba(0,0,0,0.8)',
            animation: 'fadeIn 0.2s ease'
          }}>
            {/* Header */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-glass)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit2 size={16} style={{ color: 'var(--accent-pink)' }} />
                <span style={{ fontSize: '15px', fontWeight: '800', color: '#fff' }}>Edit API Key Details</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingKeyModalData(null)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Key Label */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                  Key Label / Name
                </label>
                <input 
                  type="text"
                  value={editingKeyModalData.label}
                  onChange={(e) => setEditingKeyModalData(prev => ({ ...prev, label: e.target.value }))}
                  placeholder="e.g. OpenRouter Primary"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-glass)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: '#fff',
                    outline: 'none',
                    fontSize: '13px'
                  }}
                />
              </div>

              {/* Key Token Secret */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                  OpenRouter API Token (sk-or-v1-...)
                </label>
                <input 
                  type="text"
                  value={editingKeyModalData.key}
                  onChange={(e) => setEditingKeyModalData(prev => ({ ...prev, key: e.target.value }))}
                  placeholder="sk-or-v1-..."
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-glass)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: '#fff',
                    outline: 'none',
                    fontSize: '13px',
                    fontFamily: 'monospace'
                  }}
                />
              </div>

              {/* Status Selector */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                  Operational Status
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setEditingKeyModalData(prev => ({ ...prev, status: 'active' }))}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: editingKeyModalData.status === 'active' ? '1px solid #39ff14' : '1px solid var(--border-glass)',
                      background: editingKeyModalData.status === 'active' ? 'rgba(57, 255, 20, 0.15)' : 'rgba(255,255,255,0.03)',
                      color: editingKeyModalData.status === 'active' ? '#39ff14' : 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    ● Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingKeyModalData(prev => ({ ...prev, status: 'rate_limited' }))}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: editingKeyModalData.status !== 'active' ? '1px solid #ff3b30' : '1px solid var(--border-glass)',
                      background: editingKeyModalData.status !== 'active' ? 'rgba(255, 59, 48, 0.15)' : 'rgba(255,255,255,0.03)',
                      color: editingKeyModalData.status !== 'active' ? '#ff3b30' : 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    ● Paused / Inactive
                  </button>
                </div>
              </div>

              {/* Models Configuration */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                    Assigned Models ({editingKeyModalData.models?.length || 0})
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!editingKeyModalData.key) return;
                      setEditingKeyModalData(prev => ({ ...prev, isFetching: true }));
                      try {
                        const freeModels = await fetchOpenRouterFreeModels(token, editingKeyModalData.key, true);
                        if (freeModels && freeModels.length > 0) {
                          setEditingKeyModalData(prev => ({
                            ...prev,
                            models: Array.from(new Set([...(prev.models || []), ...freeModels])),
                            isFetching: false
                          }));
                        } else {
                          setEditingKeyModalData(prev => ({ ...prev, isFetching: false }));
                        }
                      } catch {
                        setEditingKeyModalData(prev => ({ ...prev, isFetching: false }));
                      }
                    }}
                    disabled={editingKeyModalData.isFetching}
                    style={{
                      background: 'rgba(0, 240, 255, 0.08)',
                      border: '1px solid rgba(0, 240, 255, 0.25)',
                      color: 'var(--accent-cyan)',
                      fontSize: '10px',
                      fontWeight: '700',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      cursor: 'pointer'
                    }}
                  >
                    {editingKeyModalData.isFetching ? 'Fetching...' : '⚡ Fetch Free Models'}
                  </button>
                </div>

                {/* Quick Add Model input */}
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input 
                    type="text"
                    value={editingKeyModalData.newModelInput || ''}
                    onChange={(e) => setEditingKeyModalData(prev => ({ ...prev, newModelInput: e.target.value }))}
                    placeholder="Add model ID (e.g. google/gemini-2.0-flash-exp:free)"
                    style={{
                      flex: 1,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      color: '#fff',
                      fontSize: '11.5px'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = (editingKeyModalData.newModelInput || '').trim();
                      if (val && !editingKeyModalData.models.includes(val)) {
                        setEditingKeyModalData(prev => ({
                          ...prev,
                          models: [...prev.models, val],
                          newModelInput: ''
                        }));
                      }
                    }}
                    disabled={!(editingKeyModalData.newModelInput || '').trim()}
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid var(--border-glass)',
                      color: '#fff',
                      padding: '0 12px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: '700',
                      cursor: (editingKeyModalData.newModelInput || '').trim() ? 'pointer' : 'default'
                    }}
                  >
                    Add
                  </button>
                </div>

                {/* Model List Chips */}
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                  maxHeight: '140px',
                  overflowY: 'auto',
                  background: 'rgba(0,0,0,0.2)',
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.05)'
                }}>
                  {editingKeyModalData.models?.map((m, idx) => (
                    <span 
                      key={idx}
                      style={{
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid var(--border-glass)',
                        borderRadius: '6px',
                        padding: '3px 8px',
                        fontSize: '10px',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {m}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKeyModalData(prev => ({
                            ...prev,
                            models: prev.models.filter(x => x !== m)
                          }));
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ff3b30',
                          cursor: 'pointer',
                          padding: 0,
                          fontSize: '11px',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '14px 20px',
              borderTop: '1px solid var(--border-glass)',
              background: 'rgba(255,255,255,0.01)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px'
            }}>
              <button
                type="button"
                onClick={() => setEditingKeyModalData(null)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid var(--border-glass)',
                  color: 'var(--text-secondary)',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditedKey}
                style={{
                  background: 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))',
                  border: 'none',
                  color: '#fff',
                  padding: '8px 20px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(255, 0, 127, 0.25)'
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE API KEY CONFIRMATION MODAL */}
      <ConfirmModal 
        isOpen={!!keyToDeleteConfirm}
        title="Delete API Key?"
        message={`Are you sure you want to permanently delete API key "${keyToDeleteConfirm?.label}"? This will remove the key from server storage and chat rotations.`}
        confirmText="Yes, Delete Key"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={() => {
          if (keyToDeleteConfirm) {
            handleDeleteKey(keyToDeleteConfirm.id);
            setKeyToDeleteConfirm(null);
          }
        }}
        onCancel={() => setKeyToDeleteConfirm(null)}
      />
    </div>
  );
}

// Helper Subcomponent: PlanModalForm
function PlanModalForm({ plan, onClose, onSave, saving }) {
  const [formData, setFormData] = useState({
    id: plan.id || 'plan_' + Date.now(),
    name: plan.name || '',
    durationType: plan.durationType || 'month',
    durationDays: plan.durationDays || 30,
    price: plan.price || 149,
    originalPrice: plan.originalPrice || '',
    badgeText: plan.badgeText || '',
    description: plan.description || '',
    featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
    isActive: plan.isActive !== false,
    sortOrder: plan.sortOrder || 1
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.price) {
      alert('Please fill in Plan Name and Price');
      return;
    }

    const featuresArray = formData.featuresText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    onSave({
      id: formData.id,
      name: formData.name.trim(),
      durationType: formData.durationType,
      durationDays: Number(formData.durationDays) || 30,
      price: Number(formData.price),
      originalPrice: formData.originalPrice ? Number(formData.originalPrice) : null,
      badgeText: formData.badgeText.trim(),
      description: formData.description.trim(),
      features: featuresArray,
      isActive: formData.isActive,
      sortOrder: Number(formData.sortOrder) || 0
    });
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(8px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px'
    }}>
      <div style={{
        background: '#0d0f17',
        border: '1px solid rgba(245, 158, 11, 0.3)',
        borderRadius: '20px',
        width: '100%',
        maxWidth: '520px',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(0,0,0,0.8)',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(236, 72, 153, 0.1))'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crown size={18} style={{ color: '#ffd700' }} />
            <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#fff', margin: 0 }}>
              {plan.name ? 'Edit VIP Plan' : 'Create New VIP Plan'}
            </h3>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Plan Name *</label>
              <input 
                type="text"
                placeholder="e.g. 7 Days VIP, 1 Month VIP, Lifetime"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Badge Text</label>
              <input 
                type="text"
                placeholder="e.g. 80% OFF, Most Popular"
                value={formData.badgeText}
                onChange={(e) => setFormData({ ...formData, badgeText: e.target.value })}
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Duration Type</label>
              <select
                value={formData.durationType}
                onChange={(e) => setFormData({ ...formData, durationType: e.target.value })}
                style={{
                  background: '#181b26',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none'
                }}
              >
                <option value="days">Days (e.g. 7 Days)</option>
                <option value="month">Month (e.g. 30 Days)</option>
                <option value="year">Year (e.g. 365 Days)</option>
                <option value="lifetime">Lifetime Access</option>
              </select>
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Duration (in Days) *</label>
              <input 
                type="number"
                min="1"
                max="36500"
                value={formData.durationDays}
                onChange={(e) => setFormData({ ...formData, durationDays: e.target.value })}
                required
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Price (₹) *</label>
              <input 
                type="number"
                min="1"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                required
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#ffd700',
                  fontSize: '15px',
                  fontWeight: '800',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Original Price (₹ Cut-off)</label>
              <input 
                type="number"
                placeholder="e.g. 999"
                value={formData.originalPrice}
                onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: 'var(--text-muted)',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>Short Description</label>
            <input 
              type="text"
              placeholder="e.g. Complete VIP access with priority voice calls."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '8px',
                padding: '9px 12px',
                color: '#fff',
                fontSize: '13px',
                outline: 'none'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>
              Features (One bullet point per line)
            </label>
            <textarea 
              rows="4"
              placeholder="Unlimited AI Messages&#10;All HD Vault Photos Unlocked&#10;Priority Voice Calls&#10;VIP Gold Crown Badge"
              value={formData.featuresText}
              onChange={(e) => setFormData({ ...formData, featuresText: e.target.value })}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '8px',
                padding: '9px 12px',
                color: '#fff',
                fontSize: '12px',
                outline: 'none',
                resize: 'vertical',
                lineHeight: '1.4'
              }}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
            <input 
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              style={{ width: '16px', height: '16px', accentColor: '#10b981' }}
            />
            <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#fff' }}>Plan is Active & Visible to Users</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--border-glass)',
                color: 'var(--text-secondary)',
                padding: '9px 16px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              style={{
                background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                border: 'none',
                color: '#fff',
                padding: '9px 20px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '800',
                cursor: saving ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 14px rgba(245, 158, 11, 0.3)'
              }}
            >
              {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={14} />}
              Save Plan
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

// Helper Subcomponent: AdminVipGrantBox
function AdminVipGrantBox({ token }) {
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('30');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleGrant = async (isRevoke = false) => {
    if (!email.trim()) {
      setError('Please enter user email');
      return;
    }
    setLoading(true);
    setMsg('');
    setError('');

    try {
      if (isRevoke) {
        const res = await revokeVipFromUser(email.trim(), token);
        setMsg(res.message || `Revoked VIP from ${email}`);
      } else {
        const res = await grantVipToUser(email.trim(), Number(days) || 30, token);
        setMsg(res.message || `Granted ${days} days VIP to ${email}`);
      }
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input 
          type="email"
          placeholder="User email address (e.g. user@example.com)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{
            flex: 2,
            minWidth: '220px',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '8px',
            padding: '9px 12px',
            color: '#fff',
            fontSize: '13px',
            outline: 'none'
          }}
        />

        <select
          value={days}
          onChange={(e) => setDays(e.target.value)}
          style={{
            flex: 1,
            minWidth: '130px',
            background: '#181b26',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '8px',
            padding: '9px 12px',
            color: '#fff',
            fontSize: '13px',
            outline: 'none'
          }}
        >
          <option value="7">7 Days VIP</option>
          <option value="30">30 Days (1 Month)</option>
          <option value="90">90 Days (3 Months)</option>
          <option value="365">365 Days (1 Year)</option>
          <option value="36500">Lifetime Access</option>
        </select>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleGrant(false)}
          style={{
            background: 'linear-gradient(135deg, #10b981, #059669)',
            border: 'none',
            color: '#fff',
            padding: '9px 16px',
            borderRadius: '8px',
            fontWeight: '800',
            fontSize: '12px',
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {loading ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Crown size={13} />}
          Grant VIP
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleGrant(true)}
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#ef4444',
            padding: '9px 14px',
            borderRadius: '8px',
            fontWeight: '700',
            fontSize: '12px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          Revoke VIP
        </button>
      </div>

      {msg && <span style={{ color: '#10b981', fontSize: '12px', fontWeight: '700' }}>✓ {msg}</span>}
      {error && <span style={{ color: '#ef4444', fontSize: '12px', fontWeight: '700' }}>✕ {error}</span>}
    </div>
  );
}
