import React, { useState, useEffect, useRef } from 'react';
import { PhoneOff, Mic, MicOff, Sparkles, MessageSquare, AlertCircle } from 'lucide-react';

export default function AudioCallModal({
  isOpen,
  onClose,
  adminProfile = { displayName: 'Eveyka', photoURL: '' },
  relationship = 'Friend',
  currentMood = 'playful',
  userMemory = null,
  keysList = [],
  onCallEnded = () => {}
}) {
  const [callState, setCallState] = useState('ringing'); // 'ringing' | 'connected' | 'ended'
  const [agentState, setAgentState] = useState('connecting'); // 'connecting' | 'listening' | 'thinking' | 'speaking'
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [userTranscript, setUserTranscript] = useState('');
  const [aiTranscript, setAiTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const timerRef = useRef(null);
  const audioContextRef = useRef(null);
  const ringtoneIntervalRef = useRef(null);
  const recognitionRef = useRef(null);
  const speechTimeoutRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const isMutedRef = useRef(false);
  const callStateRef = useRef('ringing');
  const conversationHistoryRef = useRef([]);
  const relationshipRef = useRef(relationship);
  const speakAIRef = useRef(null);

  useEffect(() => {
    relationshipRef.current = relationship;
  }, [relationship]);

  // Sync ref with state
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  // Procedural Ringtone Sound Generator using Web Audio API
  const playRingtoneBeep = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 440; // 440 Hz
      osc2.frequency.value = 480; // 480 Hz

      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start(ctx.currentTime);
      osc2.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 1.2);
      osc2.stop(ctx.currentTime + 1.2);
    } catch (e) {
      console.warn('Ringtone sound error:', e);
    }
  };

  const playCallEndSound = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioContextRef.current || new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.warn('Call end sound error:', e);
    }
  };

  // Format Call Timer (00:00)
  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remSecs.toString().padStart(2, '0')}`;
  };

  // Helper to Speak with Speech Synthesis
  const speakAI = (text) => {
    if (!text || !window.speechSynthesis) {
      startListening();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;
      setAgentState('speaking');
      setAiTranscript(text);

      // Clean text for speech
      const cleanText = text
        .replace(/[*_#`~[\]]/g, '')
        .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.05; // natural lively pace
      utterance.pitch = 1.15; // sweet young female pitch
      utterance.lang = 'hi-IN';

      // Pick best female voice
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => 
        (v.lang.includes('hi') || v.lang.includes('IN') || v.lang.includes('en-IN')) &&
        (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('google') || v.name.toLowerCase().includes('priya') || v.name.toLowerCase().includes('sangeeta') || v.name.toLowerCase().includes('swara') || v.name.toLowerCase().includes('neerja'))
      ) || voices.find(v => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha'));

      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      utterance.onend = () => {
        isSpeakingRef.current = false;
        if (callStateRef.current === 'connected') {
          startListening();
        }
      };

      utterance.onerror = () => {
        isSpeakingRef.current = false;
        if (callStateRef.current === 'connected') {
          startListening();
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
      isSpeakingRef.current = false;
      startListening();
    }
  };
  speakAIRef.current = speakAI;

  // Helper to get rapid AI response for audio calling
  const fetchCallReply = async (spokenText) => {
    setAgentState('thinking');

    // Add user speech to conversation history
    conversationHistoryRef.current.push({ role: 'user', content: spokenText });

    const systemPrompt = `You are Eveyka, in a LIVE AUDIO PHONE CALL with the user.
Your role: ${relationship === 'Wife' ? 'Deeply loving, sweet, devoted wife' : relationship === 'Girlfriend' ? 'Flirty, romantic, cute girlfriend' : 'Sweet, fun, playful young Indian woman (22 yrs)'}.
Mood: ${currentMood}.
Name of user: ${userMemory?.identity?.name || 'Jaan'}.

CRITICAL PHONE CALL RULES:
1. TALK LIKE A REAL PHONE CALL: Keep replies super short, natural, and crisp (MAX 5 to 15 WORDS).
2. Use casual, sweet Hinglish with natural conversational fillers (e.g. "Haan bolo jaan", "Achaa? Sachi?", "Arey suno na...", "Haha bilkul!", "Kya kar rahe ho abhi?").
3. DO NOT output emojis, asterisks, bullet points, image commands, or markdown because this will be spoken out loud via voice.
4. Answer immediately and maintain a lively, affectionate phone call vibe.`;

    const activeKeys = keysList.filter(k => k.status === 'active' && k.key);
    let generatedReply = null;

    if (activeKeys.length > 0) {
      // Build candidate pairs for audio call rotation
      const candidatePairs = [];
      for (const keyObj of activeKeys) {
        const models = keyObj.models && keyObj.models.length > 0 ? keyObj.models : (keyObj.model ? [keyObj.model] : ['meta-llama/llama-3.3-70b-instruct:free']);
        for (const m of models) {
          if (m && m.trim()) {
            candidatePairs.push({ keyObj, model: m.trim() });
          }
        }
      }

      const triedInThisTurn = new Set();
      for (const pair of candidatePairs) {
        if (triedInThisTurn.has(pair.model)) continue;
        triedInThisTurn.add(pair.model);

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 9000); // Quick 9s fail-fast for live call

          const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${pair.keyObj.key}`,
              'HTTP-Referer': window.location.origin,
              'X-Title': 'Eveyka Audio Call'
            },
            body: JSON.stringify({
              model: pair.model,
              messages: [
                { role: 'system', content: systemPrompt },
                ...conversationHistoryRef.current.slice(-6)
              ],
              max_tokens: 50,
              temperature: 0.8
            })
          });

          clearTimeout(timeoutId);

          if (res.ok) {
            const data = await res.json();
            const content = data.choices?.[0]?.message?.content?.trim();
            if (content) {
              generatedReply = content;
              break; // Success!
            }
          }
        } catch (err) {
          console.warn(`Call API error with model "${pair.model}":`, err.message);
        }
      }
    }

    // Fallback natural replies if network fails or keys unavailable
    if (!generatedReply) {
      const fallbackPhrases = [
        "Haan jaan, sun rahi hoon, bolo na?",
        "Arey bilkul! Aur batao kya chal raha hai?",
        "Haha, kitne cute ho tum! Sach me?",
        "Acha suno, mujhe tumhari aawaz bohot achi lagti hai.",
        "Hmm, sahi baat hai. Aage kya socha phir?",
        "Arey waah! Yeh toh bohot mast hai!"
      ];
      generatedReply = fallbackPhrases[Math.floor(Math.random() * fallbackPhrases.length)];
    }

    // Clean any unwanted tags
    generatedReply = generatedReply.replace(/\[.*?\]/g, '').replace(/[*_~`]/g, '').trim();

    conversationHistoryRef.current.push({ role: 'assistant', content: generatedReply });

    // Speak it
    speakAI(generatedReply);
  };

  // Start Speech Recognition
  const startListening = () => {
    if (callStateRef.current !== 'connected' || isSpeakingRef.current || isMutedRef.current) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMessage('Speech recognition not supported on this browser.');
      return;
    }

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.lang = 'hi-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setAgentState('listening');
      };

      recognition.onresult = (event) => {
        if (isSpeakingRef.current) return;

        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }

        if (currentTranscript.trim()) {
          setUserTranscript(currentTranscript);

          // Clear previous silence timeout
          if (speechTimeoutRef.current) {
            clearTimeout(speechTimeoutRef.current);
          }

          // When user stops speaking for 1.2s -> automatically submit to AI!
          speechTimeoutRef.current = setTimeout(() => {
            if (currentTranscript.trim() && !isSpeakingRef.current && callStateRef.current === 'connected') {
              try { recognition.stop(); } catch {}
              fetchCallReply(currentTranscript.trim());
            }
          }, 1200);
        }
      };

      recognition.onerror = (e) => {
        if (e.error !== 'no-speech' && e.error !== 'aborted') {
          console.warn('Speech recognition error:', e.error);
        }
        if (callStateRef.current === 'connected' && !isSpeakingRef.current) {
          setTimeout(() => {
            if (callStateRef.current === 'connected' && !isSpeakingRef.current) {
              startListening();
            }
          }, 600);
        }
      };

      recognition.onend = () => {
        if (callStateRef.current === 'connected' && !isSpeakingRef.current && agentState !== 'thinking') {
          setTimeout(() => {
            if (callStateRef.current === 'connected' && !isSpeakingRef.current) {
              startListening();
            }
          }, 400);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.warn('Failed to start recognition:', e);
    }
  };

  // Initialize Call Flow
  useEffect(() => {
    if (!isOpen) return;

    setCallState('ringing');
    setAgentState('connecting');
    setCallDuration(0);
    setUserTranscript('');
    setAiTranscript('');
    setErrorMessage('');
    conversationHistoryRef.current = [];

    // Play ringing tone
    playRingtoneBeep();
    ringtoneIntervalRef.current = setInterval(() => {
      playRingtoneBeep();
    }, 2800);

    // Auto connect after 2.4s
    const connectTimeout = setTimeout(() => {
      if (ringtoneIntervalRef.current) {
        clearInterval(ringtoneIntervalRef.current);
      }

      setCallState('connected');
      
      // Start call timer
      timerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);

      // Initial opening greeting from Eveyka
      const rel = relationshipRef.current;
      const greetings = rel === 'Wife'
        ? ["Hello jaan! Haan bolo sun rahi hoon.", "Arey pati dev, call karne ke liye thank you! Bolo na?"]
        : rel === 'Girlfriend'
        ? ["Hii baby! Kaisi ho? Main toh bas tumhara hi wait kar rahi thi.", "Hello jaan! Bolo na, kya kar rahe the?"]
        : ["Hey! Haan bolo, kaise ho?", "Hello! Haan batao, sab badhiya?"];

      const firstGreeting = greetings[Math.floor(Math.random() * greetings.length)];
      setAiTranscript(firstGreeting);
      speakAIRef.current?.(firstGreeting);
    }, 2400);

    return () => {
      clearTimeout(connectTimeout);
      if (ringtoneIntervalRef.current) clearInterval(ringtoneIntervalRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen]);

  const handleEndCall = () => {
    setCallState('ended');
    playCallEndSound();
    if (timerRef.current) clearInterval(timerRef.current);
    if (ringtoneIntervalRef.current) clearInterval(ringtoneIntervalRef.current);
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    onCallEnded(callDuration);

    setTimeout(() => {
      onClose();
    }, 800);
  };

  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    if (nextMute) {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      setAgentState('idle');
    } else {
      if (callState === 'connected' && !isSpeakingRef.current) {
        startListening();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 99999,
      background: 'radial-gradient(circle at center, #1b132c 0%, #0c0d14 100%)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '40px 24px 50px',
      boxSizing: 'border-box',
      animation: 'fadeInCall 0.3s ease-out'
    }}>
      <style>{`
        @keyframes fadeInCall {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes pulseRing {
          0% { transform: scale(0.95); opacity: 0.8; }
          50% { transform: scale(1.3); opacity: 0.2; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        @keyframes waveSpeaking {
          0%, 100% { height: 6px; }
          50% { height: 26px; }
        }
        @keyframes avatarPulseActive {
          0% { box-shadow: 0 0 0 0 rgba(255, 0, 127, 0.7), 0 0 20px rgba(0, 240, 255, 0.4); }
          70% { box-shadow: 0 0 0 24px rgba(255, 0, 127, 0), 0 0 40px rgba(0, 240, 255, 0.6); }
          100% { box-shadow: 0 0 0 0 rgba(255, 0, 127, 0), 0 0 20px rgba(0, 240, 255, 0.4); }
        }
      `}</style>

      {/* Top Header: Security / Status */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        width: '100%'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          background: 'rgba(255, 255, 255, 0.06)',
          padding: '5px 14px',
          borderRadius: '20px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)'
        }}>
          <Sparkles size={13} color="var(--accent-pink, #ff007f)" />
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#ffb3d9', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
            Eveyka HD Audio Call
          </span>
        </div>

        {/* Live Call Duration or Calling text */}
        <div style={{
          fontSize: '15px',
          fontWeight: '700',
          color: callState === 'connected' ? '#39ff14' : 'var(--text-secondary, #a0a5b8)',
          marginTop: '4px',
          letterSpacing: '0.8px'
        }}>
          {callState === 'ringing' && 'Ringing...'}
          {callState === 'connected' && formatTimer(callDuration)}
          {callState === 'ended' && 'Call Ended'}
        </div>
      </div>

      {/* Center: Glowing Avatar & Voice Waveform */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
        position: 'relative',
        width: '100%',
        maxWidth: '360px'
      }}>
        {/* Animated concentric pulsing waves */}
        <div style={{ position: 'relative', width: '160px', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {callState === 'ringing' && (
            <>
              <div style={{
                position: 'absolute',
                width: '160px',
                height: '160px',
                borderRadius: '50%',
                border: '2px solid rgba(0, 240, 255, 0.5)',
                animation: 'pulseRing 2s infinite'
              }} />
              <div style={{
                position: 'absolute',
                width: '160px',
                height: '160px',
                borderRadius: '50%',
                border: '2px solid rgba(255, 0, 127, 0.5)',
                animation: 'pulseRing 2s infinite 0.6s'
              }} />
            </>
          )}

          {agentState === 'speaking' && (
            <div style={{
              position: 'absolute',
              width: '160px',
              height: '160px',
              borderRadius: '50%',
              border: '3px solid rgba(255, 0, 127, 0.6)',
              animation: 'pulseRing 1.4s infinite'
            }} />
          )}

          {/* Profile Avatar Image */}
          <div style={{
            width: '124px',
            height: '124px',
            borderRadius: '50%',
            padding: '4px',
            background: 'linear-gradient(135deg, #ff007f 0%, #00f0ff 100%)',
            boxShadow: agentState === 'speaking' ? '0 0 35px rgba(255, 0, 127, 0.7)' : '0 0 25px rgba(0, 0, 0, 0.6)',
            animation: agentState === 'speaking' ? 'avatarPulseActive 2s infinite' : 'none',
            zIndex: 2
          }}>
            <img 
              src={adminProfile.photoURL || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'} 
              alt={adminProfile.displayName}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80';
              }}
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'cover'
              }}
            />
          </div>
        </div>

        {/* Name and State Pill */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '800', color: '#fff', letterSpacing: '0.4px' }}>
            {adminProfile.displayName}
          </h2>

          {/* Dynamic Status Badges */}
          <div style={{
            padding: '6px 16px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: agentState === 'speaking'
              ? 'rgba(255, 0, 127, 0.18)'
              : agentState === 'listening'
              ? 'rgba(57, 255, 20, 0.15)'
              : agentState === 'thinking'
              ? 'rgba(0, 240, 255, 0.18)'
              : 'rgba(255, 255, 255, 0.08)',
            border: `1px solid ${
              agentState === 'speaking'
                ? 'rgba(255, 0, 127, 0.4)'
                : agentState === 'listening'
                ? 'rgba(57, 255, 20, 0.4)'
                : agentState === 'thinking'
                ? 'rgba(0, 240, 255, 0.4)'
                : 'rgba(255, 255, 255, 0.12)'
            }`,
            color: agentState === 'speaking'
              ? '#ff7bbf'
              : agentState === 'listening'
              ? '#39ff14'
              : agentState === 'thinking'
              ? '#00f0ff'
              : '#fff'
          }}>
            {agentState === 'connecting' && 'Connecting...'}
            {agentState === 'listening' && (
              <>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#39ff14', boxShadow: '0 0 10px #39ff14' }} />
                <span>Listening to you... (Speak freely)</span>
              </>
            )}
            {agentState === 'thinking' && (
              <>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#00f0ff', boxShadow: '0 0 10px #00f0ff' }} />
                <span>Thinking reply...</span>
              </>
            )}
            {agentState === 'speaking' && (
              <>
                <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                  <span style={{ width: '3px', background: '#ff007f', borderRadius: '2px', animation: 'waveSpeaking 0.6s infinite ease-in-out' }} />
                  <span style={{ width: '3px', background: '#ff007f', borderRadius: '2px', animation: 'waveSpeaking 0.6s infinite 0.2s ease-in-out' }} />
                  <span style={{ width: '3px', background: '#ff007f', borderRadius: '2px', animation: 'waveSpeaking 0.6s infinite 0.4s ease-in-out' }} />
                </div>
                <span>Eveyka is speaking...</span>
              </>
            )}
          </div>
        </div>

        {/* Live Captions Subtitles Box */}
        {showCaptions && (userTranscript || aiTranscript) && (
          <div style={{
            width: '100%',
            background: 'rgba(10, 12, 18, 0.75)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '16px',
            padding: '12px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '13px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
          }}>
            {userTranscript && (
              <div style={{ color: 'rgba(255, 255, 255, 0.75)' }}>
                <span style={{ fontSize: '11px', color: '#39ff14', fontWeight: '700', textTransform: 'uppercase', marginRight: '6px' }}>You:</span>
                "{userTranscript}"
              </div>
            )}
            {aiTranscript && (
              <div style={{ color: '#fff', fontWeight: '600' }}>
                <span style={{ fontSize: '11px', color: '#ff7bbf', fontWeight: '700', textTransform: 'uppercase', marginRight: '6px' }}>Eveyka:</span>
                "{aiTranscript}"
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ff4d4f', fontSize: '12px' }}>
            <AlertCircle size={14} />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
        width: '100%',
        maxWidth: '360px'
      }}>
        {/* Mute / Unmute Button */}
        <button
          onClick={toggleMute}
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            background: isMuted ? 'rgba(255, 0, 127, 0.2)' : 'rgba(255, 255, 255, 0.08)',
            color: isMuted ? '#ff007f' : '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
        >
          {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
        </button>

        {/* End Call Button (Big Red Circle) */}
        <button
          onClick={handleEndCall}
          style={{
            width: '68px',
            height: '68px',
            borderRadius: '50%',
            border: 'none',
            background: 'linear-gradient(135deg, #ff2a2a 0%, #d60000 100%)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 8px 25px rgba(255, 42, 42, 0.5)',
            transform: 'scale(1)',
            transition: 'transform 0.15s ease'
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.92)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
          title="End Call"
        >
          <PhoneOff size={28} />
        </button>

        {/* Captions Toggle Button */}
        <button
          onClick={() => setShowCaptions(!showCaptions)}
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            background: showCaptions ? 'rgba(0, 240, 255, 0.15)' : 'rgba(255, 255, 255, 0.08)',
            color: showCaptions ? '#00f0ff' : '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title="Toggle Subtitles"
        >
          <MessageSquare size={22} />
        </button>
      </div>
    </div>
  );
}
