import { logVisit, sendHeartbeat } from './api.js';

const SESSION_KEY = 'eveyka_analytics_session_id';
const START_TIME_KEY = 'eveyka_analytics_start_time';

export function initAnalytics() {
  // Get or create sessionId
  let sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = 'sess-' + Math.random().toString(36).substring(2, 15) + '-' + Date.now();
    sessionStorage.setItem(SESSION_KEY, sessionId);
  }

  // Identify device type
  const width = window.innerWidth;
  const deviceType = width < 768 ? 'mobile' : (width < 1024 ? 'tablet' : 'desktop');

  // Log initial visit
  logVisit(sessionId, deviceType);

  // Track session duration using elapsed timestamp
  const startTime = Date.now();
  sessionStorage.setItem(START_TIME_KEY, startTime.toString());

  const getDuration = () => {
    return Math.round((Date.now() - startTime) / 1000);
  };

  // Heartbeat interval (every 10 seconds)
  const intervalId = setInterval(() => {
    sendHeartbeat(sessionId, getDuration());
  }, 10000);

  // Send final update when page hides or unloads
  const sendFinalUpdate = () => {
    sendHeartbeat(sessionId, getDuration());
  };

  window.addEventListener('beforeunload', sendFinalUpdate);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      sendFinalUpdate();
    }
  });

  return () => {
    clearInterval(intervalId);
    window.removeEventListener('beforeunload', sendFinalUpdate);
  };
}
