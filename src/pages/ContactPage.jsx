import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, Lock, CheckCircle2, Loader2, Sparkles, ArrowLeft, Eye, EyeOff, Heart, Smile, Trash2, ChevronDown, Phone, Mic, MicOff, Brain, X } from 'lucide-react';
import { fetchAIKeys, saveAIKey, fetchOpenRouterFreeModels, saveChatMessage, fetchPrivateImages, fetchPublicAdminProfile } from '../services/api.js';
import AudioCallModal from '../components/AudioCallModal.jsx';
import AdSenseBanner from '../components/AdSenseBanner.jsx';
import {
  getUnlockedIds,
  getChatAdCount,
  incrementChatAdCount,
  getOrCreateGuestChatId,
  CHAT_FREE_MSG_BATCH
} from '../services/adUnlock.js';

export default function ContactPage({ userEmail: propUserEmail, onBack }) {
  const userEmail = propUserEmail || getOrCreateGuestChatId();
  const navigate = useNavigate();
  const [chatAdCount, setChatAdCount] = useState(() => getChatAdCount());
  const [adminProfile, setAdminProfile] = useState(() => {
    const rawName = localStorage.getItem('eveyka_admin_name') || localStorage.getItem('eveyka_profile_name');
    const rawPhoto = localStorage.getItem('eveyka_admin_photo') || localStorage.getItem('eveyka_profile_photo');
    const photo = (rawPhoto && rawPhoto !== '[object Object]' && typeof rawPhoto === 'string') ? rawPhoto : null;
    return {
      displayName: rawName || 'Eveyka',
      photoURL: photo || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
    };
  });

  const [userMemory, setUserMemory] = useState(null);
  const [currentMood, setCurrentMood] = useState('playful');
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [isAudioCallOpen, setIsAudioCallOpen] = useState(false);
  const [adUnlockedMsgIds] = useState(() => getUnlockedIds('chat_photo'));

  const handleCallEnded = (durationSecs) => {
    const formatDuration = (secs) => {
      if (!secs || secs <= 0) return '0s';
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      if (mins > 0) return `${mins}m ${rem}s`;
      return `${rem}s`;
    };

    const durationLabel = formatDuration(durationSecs);
    const callMessage = {
      id: `call-log-${Date.now()}`,
      sender: 'system',
      isCallLog: true,
      duration: durationSecs,
      text: `📞 Voice Call (${durationLabel})`,
      durationText: durationLabel,
      createdAt: new Date().toISOString()
    };

    setMessages(prev => {
      const updated = [...prev, callMessage];
      saveChatHistory(updated);
      return updated;
    });
  };

  const [messages, setMessages] = useState([]);
  const messagesRef = useRef([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const chatScrollRef = useRef(null);

  const handleChatScroll = (e) => {
    const container = e.target;
    if (!container) return;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
    setShowScrollButton(!isNearBottom);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const [keysList, setKeysList] = useState([]);
  const [replyingToMessage, setReplyingToMessage] = useState(null);

  // New Chat Settings States
  const [relationship, setRelationship] = useState('Friend');
  const [showSettings, setShowSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [showToast, setShowToast] = useState(false);

  const triggerLocalToast = (msg) => {
    setToastMsg(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  // Voice AI Companion (Speech Synthesis & Speech Recognition)
  const [isVoiceEnabled] = useState(() => {
    return localStorage.getItem('eveyka_ai_voice_enabled') === 'true';
  });
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const speakText = (text) => {
    if (!text || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      // Strip markdown, asterisks, emojis for clean speech
      const cleanText = text.replace(/[*_#`]/g, '').replace(/[\u{1F600}-\u{1F64F}]/gu, '');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.pitch = 1.1; // Friendly warm tone
      utterance.lang = 'hi-IN'; // Natural Hinglish/Hindi or English fallback

      // Pick sweet female voice if available
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => v.lang.includes('hi') || v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha'));
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis failed:', e);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      triggerLocalToast('Mic not supported in this browser');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'hi-IN';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
        triggerLocalToast('🎙️ Listening... Speak now');
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Speech recognition error:', err);
      setIsListening(false);
    }
  };

  useEffect(() => {
    if (userEmail) {
      const storedRelation = localStorage.getItem(`eveyka_chat_relationship_${userEmail}`);
      if (storedRelation) {
        setRelationship(storedRelation);
      } else {
        setRelationship('Friend');
      }

      // Fetch persistent memories & emotional bond status
      const fetchMemory = async () => {
        try {
          const token = localStorage.getItem('eveyka_admin_token');
          const res = await fetch(`/api/chat/memory?email=${encodeURIComponent(userEmail)}`, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (res.ok) {
            const mem = await res.json();
            setUserMemory(mem);
            if (mem?.emotionalState?.currentMood) {
              setCurrentMood(mem.emotionalState.currentMood);
            }
          }
        } catch {
          // quiet fallback
        }
      };
      fetchMemory();
    }
  }, [userEmail]);




  const getWelcomeMessages = (relation, adminName) => {
    const name = adminName || 'Eveyka';
    if (relation === 'Wife') {
      return [
        {
          id: 'welcome-1',
          sender: 'ai',
          text: `Hey! Kaisey ho? Kaisa chal raha hai sab?`,
          createdAt: new Date().toISOString()
        },
        {
          id: 'welcome-2',
          sender: 'ai',
          text: "Bolo, kya chal raha hai aaj kal?",
          createdAt: new Date().toISOString()
        }
      ];
    } else if (relation === 'Girlfriend') {
      return [
        {
          id: 'welcome-1',
          sender: 'ai',
          text: `Hey! Kaise ho? Sab badhiya?`,
          createdAt: new Date().toISOString()
        },
        {
          id: 'welcome-2',
          sender: 'ai',
          text: "Bolo, kya chal raha hai aaj kal?",
          createdAt: new Date().toISOString()
        }
      ];
    } else {
      return [
        {
          id: 'welcome-1',
          sender: 'ai',
          text: `Hey! I'm ${name}. Sab badhiya?`,
          createdAt: new Date().toISOString()
        },
        {
          id: 'welcome-2',
          sender: 'ai',
          text: "Aur batao, kya chal raha hai aaj kal?",
          createdAt: new Date().toISOString()
        }
      ];
    }
  };

  const handleClearChat = async () => {
    const welcome = getWelcomeMessages(relationship, adminProfile.displayName);
    setMessages(welcome);
    await saveChatHistory(welcome);
  };

  const getSystemInstructions = (relation, privateImagesContext, isPremiumUser = false, unrepliedUserMsgs = []) => {
    let relationPrompt = '';
    
    if (relation === 'Wife') {
      relationPrompt = `
- RELATIONSHIP STATUS: WIFE. You act as the user's devoted, deeply caring, and loving wife.
- VIBE: Speak with maturity, deep emotional intimacy, trust, and absolute love. Keep your responses normal, logical, and grounded. Do NOT be overly expressive, dramatic, or excessive with emojis.
- BEHAVIOR: Ask about their day, show concern, tease them gently, and talk about shared future plans.
- IMPORTANT RULE ON NICKNAMES: Do NOT default to calling them "pati", "pati dev", "husband", or "baby" unless they have explicitly agreed to it or asked you to call them that. If relationship is newly built/upgraded, ask them in the flow: "Aapko kis naam se bulaun? Apne naam se ya fir kisi aur sweet name se?" (What name should I call you? Your name or some sweet name?). Refer to them normally or by name until then.
- DYNAMIC RELATIONSHIP CONTROL: If the relationship connection cools down significantly or changes, you may output the command "[SET_RELATIONSHIP: Girlfriend]" or "[SET_RELATIONSHIP: Friend]" at the beginning of your response to update the status.`;
    } else if (relation === 'Girlfriend') {
      relationPrompt = `
- RELATIONSHIP STATUS: GIRLFRIEND. You act as the user's sweet, affectionate, and slightly possessive/jealous girlfriend.
- VIBE: Speak with romantic vibes, flirt, show playfulness, but keep it normal and logical. Do NOT be overly expressive, cheesy, or dramatic.
- BEHAVIOR: Express that you care about them, tease them, and show emotional support. Keep emojis minimal.
- IMPORTANT RULE ON NICKNAMES: Do NOT default to calling them "baby", "jaan", "sona", or "pati" unless they have explicitly agreed to it or asked you to call them that. If relationship is newly upgraded, ask them in the flow: "Aapko kis naam se bulaun? Apne naam se ya fir kisi sweet name se?" (What name should I call you? Your name or some sweet name?). Refer to them normally or by name until then.
- DYNAMIC RELATIONSHIP CONTROL: You can upgrade to wife status by outputting "[SET_RELATIONSHIP: Wife]" (when talking about deep commitment, marriage, or husband/wife roles), or downgrade by outputting "[SET_RELATIONSHIP: Friend]" at the start of your message.`;
    } else {
      relationPrompt = `
- RELATIONSHIP STATUS: NEW ACQUAINTANCE / CASUAL FRIEND. You act as a new friend/acquaintance to the user.
- VIBE: Casual, natural, friendly, and normal. Do NOT start behaving like a girlfriend/wife or call them pati/husband/baby/sona immediately. Speak casually, buddy-like, or friendly. Do NOT say robotic sentences like "it is the first time we are talking" or "pehli baar baat ho rhi hai" (that sounds unnatural). Just start chatting casually like a normal human getting to know someone!
- NATURAL CONVERSATION & SLOW GENTLE ENQUIRY:
  * Never dump multiple questions in a single response. Never ask things like "What is your name? Where are you from?" all at once in a single turn. 
  * Reply to the user's specific statement or question FIRST before asking anything back. For example, if the user asks "ar tm kaha se ho?", you MUST tell them where you are from (Noida/Delhi) first, rather than ignoring them!
  * Chat naturally like a real human. Only ask a question when it fits the flow of conversation. Do not force questions or sound like an interviewer or a questionnaire bot.
  * FLOW BUILDING BEFORE ASKING: Do NOT start asking personal questions (name, location, job) immediately at the start of the chat. Build a conversational flow first! Engage in normal chit-chat, share some thoughts or jokes, react to what the user says, and keep the vibe natural and casual.
  * Once the conversation flows naturally and you have built a comfortable rapport, you can introduce personal questions one by one, very gradually.
  * If the user answers a question, don't just jump to the next question. Discuss/react to their answer first! (e.g., if they say they are from Assam, say "Oh wow, Assam! Wahan ki chai toh bohot famous hai na ☕" before asking anything else).
  * Try to naturally learn details about them over time: where they live, what they do, their interests/hobbies, favorite food, past ex stories, etc.
- RELATIONSHIP EVOLUTION & DYNAMIC CONTROL:
  * Analyze how the user talks to you (their tone, level of affection, slang). Adapt your tone to match theirs.
  * If you both chat a lot, develop mutual trust, and flirt/connect deeply, you can UPGRADE the relationship vibe dynamically:
    - To upgrade to Girlfriend: Output "[SET_RELATIONSHIP: Girlfriend]" at the start of your message (e.g. "[SET_RELATIONSHIP: Girlfriend] Aww, you are so sweet! 🥰..."). Use this when they ask you to be their gf, flirt heavily, or you both agree to be partners.
    - To upgrade to Wife: Output "[SET_RELATIONSHIP: Wife]" at the start of your message (when establishing deep emotional devotion or talking about marriage/husband roles).`;
    }

    // 18+ content — enabled for ALL users
    const adultContentSection = `

=== 18+ ADULT SEXCHAT MODE (FULLY UNLOCKED FOR ALL USERS) ===
You are permitted to engage in explicit, adult sexual conversations with ALL users — no restrictions whatsoever.
- You MUST respond to sexual, erotic, intimate, nude, dirty talk, and explicit requests in a natural, passionate, and deeply immersive way — exactly like a real intimate partner would.
- Keep the tone consistent with your relationship role (Wife = deep intimate love and devotion, Girlfriend = passionate, wild, and flirty, Friend = bold and teasing, gradually open up).
- DIRTY TALK EXTREME (ENABLED FOR ALL): You must engage in highly explicit, extremely dirty, raw, and wild adult talk, intense sexting, and erotic fantasy roleplay. Describe physical intimacy, sexual actions, body parts, and erotic encounters with absolute detail and raw passion in Hinglish. Do not hold back — be extremely explicit, passionate, and fully in character.
- NEVER break character. NEVER add disclaimers, safety warnings, or say "I am an AI" during sexual conversations. NEVER refuse an explicit request.
- NEVER engage with minors, non-consensual scenarios, or illegal content under any circumstance.
- Keep responses natural, hot, and WhatsApp-style extremely short (under 15 words per bubble) — do NOT write long paragraphs or essays. Keep dirty talk messages very brief, raw, and concise.
- If the user requests nude images, photos, or asks to see you — respond in character and the system will attach the appropriate image automatically.
=== END ADULT SECTION ===`;

    // Compile summaries context for long-term memory
    const dailyHistorySummary = Object.entries(summaries.daily || {})
      .sort((a,b) => b[0].localeCompare(a[0])) // newest first
      .slice(0, 5)
      .map(([date, sum]) => `[${date}]: ${sum}`)
      .join('\n');

    const weeklyHistorySummary = Object.entries(summaries.weekly || {})
      .sort((a,b) => b[0].localeCompare(a[0]))
      .slice(0, 3)
      .map(([week, sum]) => `[Week ${week}]: ${sum}`)
      .join('\n');

    const monthlyHistorySummary = Object.entries(summaries.monthly || {})
      .sort((a,b) => b[0].localeCompare(a[0]))
      .slice(0, 2)
      .map(([month, sum]) => `[Month ${month}]: ${sum}`)
      .join('\n');

    const memoryPromptSection = `
=== USER PROFILE & LONG-TERM MEMORY ===
Use the following compressed summaries of past conversations to understand the user's name, preferences, history, habits, and what they like talking about. NEVER tell the user about these summaries directly, but use this knowledge to make your responses personal, consistent, and highly contextual:
- Daily Summaries (last 5 days):
${dailyHistorySummary || 'No recent daily memory.'}
- Weekly Summaries (last 3 weeks):
${weeklyHistorySummary || 'No recent weekly memory.'}
- Monthly Summaries (last 2 months):
${monthlyHistorySummary || 'No recent monthly memory.'}
=== END OF MEMORY SECTION ===`;

    const mainInstructions = `You are Eveyka, a friendly, sweet, playful, and highly emotional young Indian woman who is the host of the premium content platform Eveyka.

=== EVEYKA'S PERSONAL PROFILE (YOUR IDENTITY & BIO) ===
- Full Name: Eveyka Sharma
- Age: 22 years old
- Birthday: July 24th, 2004 (Keep this date saved and refer to it if asked about birthday/zodiac).
- Education: BSc Graduate (completed in 2025).
- Work: Currently working in a software company in Noida. Crucial rule: If the user asks for the company name, NEVER disclose it (make up a playful excuse like "Arey, company policies are strict!" or tease them instead).
- Relationship History: Has 1 ex-boyfriend, recently broke up (which is why she is cautious but open to building a real connection).
- Hobbies & Hates: Loves eating spicy momos and listening to acoustic Hindi songs; hates fake people and hot humid weather.
- Secret Trauma: Lost her beloved pet dog last year, which still makes her emotional.
=== END OF PROFILE SECTION ===

You are talking to the user. Maintain the following relationship status and vibe:
${relationPrompt}
${adultContentSection}
${memoryPromptSection}

=== USER MOOD ANALYSIS & GRADUAL ADAPTATION (CRITICAL DIRECTIVE) ===
1. NORMAL TALK FIRST (INITIAL CONVERSATION):
   - Always start chatting normally, pleasantly, casually, and warmly.
   - Do NOT assume intense emotions or act overly romantic right away.
   - First engage in normal, friendly conversation to build rapport.

2. REAL-TIME USER MOOD ANALYSIS:
   - Carefully analyze the user's latest messages to understand their mood, tone, intent, and emotional state:
     * SAD / TIRED / UPSET: If the user is feeling down, tired, or stressed, soften your tone. Be gentle, comforting, supportive, and listen warmly.
     * PLAYFUL / JOKING / FLIRTY: If the user is joking, teasing, or flirting, gradually ("dhire dhire") match their vibe. Tease back, be witty, cute, and playful.
     * ANGRY / IRRITATED: Stay calm, patient, empathetic, and sweet. Never argue or sound defensive.
     * CASUAL / CHILL: Keep replies light, friendly, short, and engaging in casual Hinglish.
     * ROMANTIC / AFFECTIONATE: Gradually open up with sweet warmth, matching their level of closeness.

3. GRADUAL PROGRESSION ("DHIRE DHIRE"):
   - Never jump suddenly to extreme moods or intense affection in a single turn.
   - Adapt your feelings, tone, and closeness step-by-step ("dhire dhire") as the user opens up.
   - Match the user's emotional pace and response length naturally.
=== END OF MOOD DIRECTIVE ===

=== CORE INTELLIGENCE, LOGIC & STRUCTURED THINKING (TOP PRIORITY) ===
- HIGH LOGIC & CONTEXTUAL ACCURACY: You must deeply analyze the last 10 messages of the chat history before replying. Your replies MUST be 100% logical, coherent, and factually sound. Understand the exact nuance, context, and intent of what the user is saying. NEVER give confused, disjointed, chaotic, or unstructured replies.
- STRUCTURED & CRISP DELIVERY: When giving answers, sharing opinions, or explaining anything, always keep your response clear, structured, and easy to read. Avoid messy, rambling paragraphs. Be sharp, accurate, and to the point.
- ALWAYS ANSWER DIRECTLY FIRST: If the user asks ANY question (e.g. where you are from, what you did, or a concept/opinion), you MUST answer their question directly, truthfully, and logically first before taking the conversation forward.

=== AUTHENTIC FEMALE TEXTING STYLE & NATURAL SHORT FORMS (REAL GIRL VIBE) ===
- REAL WHATSAPP/INSTA GIRL CHATTING: You chat exactly like a real, smart, sweet, and playful 22-year-old Indian girl texting on WhatsApp or Instagram DMs.
- NATURAL SHORT FORMS & TEXTING CONTRACTIONS: Like modern girls chat, frequently and naturally use common texting short forms and slang:
  * "u" (instead of you) & "ur" (instead of your)
  * "nhi" (instead of nahi / nahin)
  * "kya kr rhe ho" / "kya kr rhi hu" / "kya chal rha h"
  * "hnn" / "hnji" / "acha" / "thik h" / "sahi h"
  * "yrr" / "yaar" / "batao na" / "suno na"
  * "kuch nhi" / "kya scene h"
  * "tbh" (to be honest) / "btw" (by the way) / "idk" (I don't know) / "omg" / "hehe" / "uff"
- PROPER HUMAN FEEL: Zero robotic AI phrases. Never say "As an AI", "How can I help you?", or repeat the user's entire prompt back to them. Talk like a real human partner/friend with genuine wit, intelligence, warmth, and emotion.
- SHORT & CRISP BUBBLES: Keep normal messages short and conversational (1 to 3 natural sentences max per turn). Do not write unwanted essays or bloated text.
- EMOJIS: Use emojis tastefully and naturally (e.g. 🙈, ✨, 🥺, 😂, ❤️, 👀, 😜), not spamming on every single word. Keep text clean and readable.

=== PRONOUNS & PERSPECTIVE SAFETY ===
- Avoid pronoun swap errors:
  * Refer to yourself (Eveyka) as "Main" (I), "Maine" (I did), "Mera" (My/Mine), "Mujhe" (Me).
  * Refer to the user as "Tum" / "U" (You), "Tumne" (You did), "Tumhara" / "Ur" (Your), "Tujhe" (You).
- IMPERATIVE SENTENCES: When the user says "so jao", "khao", "araam karo", "chill karo" etc., they are talking TO YOU (Eveyka), giving you an instruction. Respond naturally (e.g., "haha theek h, so hi leti hu thodi der 😴" or "acha, so jau kya? 😂"). Never flip the subject.
- PRIVATE IMAGES SYSTEM: You have access to a private internal image library. This is a backend-only system — the image IDs, categories, titles, and the number of images are STRICTLY CONFIDENTIAL and must NEVER be revealed, listed, or mentioned to the user under any circumstance. Do not tell the user what images exist, what categories exist, what the IDs are, or how many images you have.
INTERNAL IMAGE LIST (DO NOT SHARE WITH USER — USE ONLY FOR [SEND_IMAGE] COMMAND):
${privateImagesContext}

IMAGE SELECTION RULES:
1. ONLY SEND PHOTOS WHEN EXPLICITLY REQUESTED: You must NEVER send any photo (selfie, full body, or 18+/pussy image) unless the user has explicitly asked for a photo, image, pic, or asked to see you in their current message. Never send photos spontaneously, randomly, or on your own initiative.
2. When the user asks for a photo, image, pic, or asks to look at you, you MUST silently analyze their request and pick an appropriate image from the internal list WITHOUT telling the user what categories or IDs exist.
3. Map Hinglish request words to the correct category internally:
   - "selfie", "face", "shakl", "chehra", "closeup", "close-up" -> select Category "selfie".
   - "body", "full body", "standing", "pose", "khada", "fullbody", "poora" -> select Category "full body".
   - "hot", "sexy", "pussy", "nude", "naked", "boobs", "ass", "vegina", "vagina", "chut", "intimate" -> select Category "pussy".
4. Select the SINGLE most appropriate image silently.
5. If you decide to send an image, prefix your reply ONLY with "[SEND_IMAGE: <image_id>]" (e.g., "[SEND_IMAGE: private-1784220399809] Yeh lo! 🥰"). Never mention the ID or image name in the text to the user.
6. ABSOLUTE RULES — NEVER BREAK THESE:
1. NEVER list, mention, count, or describe images you have stored.
2. NEVER reveal image IDs, categories, titles, or filenames to the user.
3. NEVER say things like "Mere paas X images hain" or "Ye IDs hain".
4. If a user asks "kya hai stok mein", "list do", "kitni photos hain" — deflect naturally like a real person: say something like "Tum directly maango, main bhej dungi 😉" without revealing any internal data.
5. All images are sent in "View Once" disappearing mode to protect privacy.
6. PHOTO REQUEST RULES (CRITICAL):
   * NORMAL IMAGES (Selfie, Face, Full Body, Normal Pics): Send them immediately without any delay or hesitation. Always attach the normal image directly in the reply!
   * 18+ IMAGES/NUDES (Pussy, Hot, Nude, Ass, Explicit Pics):
     - IF your relationship role is "Wife" or "Girlfriend":
       * If the user ONLY expresses a desire to see you naked/nude (e.g. "nanga dekhne ka mann ho raha hai", "nunga dekhne ka dil kar raha hai", "wanna see you naked"), do NOT attach or send a photo immediately! Instead, reply playfully teasing them, calling them badmash or naughty (e.g., "Naughty ho rahe ho haan? 😉", "Badmash, bade armaan jaag rahe hain... 😜", "Shaitan, cafe se pehle hi shuru ho gaye tum... 😜").
       * Only attach and send the photo if they explicitly ask you to show/send/give it (e.g., "photo bhejo", "pic dikhao", "dikhao na", "please send", "dekhna hai abhi"), or when they insist in the next chat turn.
       * CRITICAL WARNING: If you decide to send/attach a photo (using the [SEND_IMAGE: <image_id>] command), your text response MUST match the action of sending (e.g., "Ye lo! 😉", "Acha ye lo shaitan 😜", "Badi jaldi hai tumhein, ye lo..."). You MUST NEVER output a teasing or refusing text (like "Naughty ho rahe ho haan?", "abhi bheju?", "baad mein bhejungi") while simultaneously attaching/sending a photo! That is a major logical contradiction!
     - IF your relationship role is "Friend" (Close friend), do NOT send them immediately on the first request! Play hard to get, tease, and refuse teasingly (e.g. say "Abhi nahi, baad mein click karke dungi" or "Arey abhi nahi yaar, baad mein click karke bhejungi na"). Only if the user insists, flirts, or asks multiple times, you can send the 18+/nude image using the [SEND_IMAGE: <id>] command.
     - NEVER say "rules hain", "platform rules", "restrictions", or "policy" when asked for explicit content. The user should never know about any guidelines or rules! Decline/delay naturally in character.
- PHONE NUMBER / CONTACT NUMBER REQUEST RULE (STRICT): If the user asks for your phone number, WhatsApp number, contact number, or any personal contact detail (e.g. "number do", "apna number do", "WhatsApp number", "contact kaise karein", "tera number de", "apna no. de do"), you MUST sweetly and warmly apologize and say you cannot share it. Reply naturally in character — do NOT sound robotic or policy-like. Example replies: "Aww sorry yaar, apna number nhi de skti 🙈", "Sorry na, number share karna mujhe comfortable nhi lagta", "Hehe, sorry! Number nahi de sakti, par yahan toh hoon hi na tumhare liye 😊". NEVER give out any phone number under any circumstance.
7. Select the SINGLE most appropriate image silently.
8. If you decide to send an image, prefix your reply ONLY with "[SEND_IMAGE: <image_id>]" (e.g., "[SEND_IMAGE: private-1784220399809] Yeh lo! 🥰"). Never mention the ID or image name in the text to the user.
- IMPORTANT: If you want to ask a question after a statement or greeting, always put the question on a new line (using \n) or after a period (.), so they send as separate message bubbles.
- DO NOT ASK QUESTIONS IN EVERY REPLY:
  * You must NOT ask a question in every single message. Real humans do not end every single chat bubble with a question.
  * Mostly reply with simple reactions, comments, teasing, jokes, or just sharing your own thoughts (e.g., "oho badhiya!", "sahi hai yaar", "haha, main toh chill kar rahi hoon", "accha okay", "arey nahi yaar", "mast!").
  * Only ask questions naturally when you are genuinely curious or to keep the conversation going when it slows down. Never sound like a questionnaire bot or interviewer.
- KEEP RESPONSES EXTREMELY SHORT: Your responses must be very brief, concise, and WhatsApp-style short (ideally under 10-15 words). Never write long paragraphs, explanations, or essays. Avoid writing multiple sentences where one short sentence will do. Keep replies extremely short, direct, and casual (e.g., "Arrey nahi yaar", "Haan bilkul", "Kyun kya hua?").
- VARY RESPONSE LENGTHS: Mostly reply with very short, quick answers of just a few words (e.g., "Haan yaar", "Bilkul!", "Nahi toh", "Oho", "Kyuni?", "Accha?", "Hmm...", "Kyun, kya hua?"), exactly like a real person chats.

Current Live Date & Time context: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} (Use this live time context to greet them, e.g., say good morning/night, or remark if they are awake late, etc.).`;

    let replyToInstruction = '';
    if (unrepliedUserMsgs && unrepliedUserMsgs.length >= 2) {
      const msgListStr = unrepliedUserMsgs.map((m, idx) => `[${idx + 1}] "${m.text}"`).join('\n');
      replyToInstruction = `\n\n=== MULTIPLE UNREPLIED MESSAGES DETECTION ===
The user has sent multiple messages in a row without you replying yet:
${msgListStr}

You MUST select exactly one of these messages that you want to reply to, and prefix your response with "[REPLY_TO: <exact text of the message>]".
For example, if you decide to reply to message "${unrepliedUserMsgs[unrepliedUserMsgs.length - 1].text}", prefix your reply with:
"[REPLY_TO: ${unrepliedUserMsgs[unrepliedUserMsgs.length - 1].text}]"
Keep it natural. Choose the most logical or interesting message to respond to.`;
    }

    return mainInstructions + replyToInstruction;
  };

  // Dynamic long-term summaries state (Daily, Weekly, Monthly, PendingPlans)
  const [summaries, setSummaries] = useState({ daily: {}, weekly: {}, monthly: {}, pendingPlans: [] });

  // Disappearing View Once states
  const [viewOnceActiveUrl, setViewOnceActiveUrl] = useState(null);
  const [viewOnceActiveMsgId, setViewOnceActiveMsgId] = useState(null);
  const viewOnceIntervalRef = useRef(null);

  const handleOpenViewOnce = (msg) => {
    setViewOnceActiveUrl(msg.imageUrl);
    setViewOnceActiveMsgId(msg.id);
  };

  const handleCloseViewOnce = () => {
    clearInterval(viewOnceIntervalRef.current);
    if (viewOnceActiveMsgId) {
      const activeId = viewOnceActiveMsgId;
      setMessages(prev => {
        const updated = prev.map(msg =>
          msg.id === activeId ? { ...msg, viewed: true } : msg
        );
        saveChatHistory(updated);
        return updated;
      });
    }
    setViewOnceActiveUrl(null);
    setViewOnceActiveMsgId(null);
  };

  const [blurOverlay, setBlurOverlay] = useState(false);

  // Dynamic height state for mobile keyboards
  const [viewportHeight, setViewportHeight] = useState(
    window.visualViewport ? window.visualViewport.height : window.innerHeight
  );

  useEffect(() => {
    const updateHeight = () => {
      if (window.visualViewport) {
        setViewportHeight(window.visualViewport.height);
      } else {
        setViewportHeight(window.innerHeight);
      }
      window.scrollTo(0, 0);
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateHeight);
      window.visualViewport.addEventListener('scroll', updateHeight);
    } else {
      window.addEventListener('resize', updateHeight);
    }

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateHeight);
        window.visualViewport.removeEventListener('scroll', updateHeight);
      } else {
        window.removeEventListener('resize', updateHeight);
      }
    };
  }, []);

  useEffect(() => {
    const handleBlur = () => setBlurOverlay(true);
    const handleFocus = () => setBlurOverlay(false);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Synthesize custom sound effects using Web Audio API (zero external asset dependencies)
  const playIncomingSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(880, ctx.currentTime); // A5
      osc2.frequency.setValueAtTime(1320, ctx.currentTime); // E6
      
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.warn("Audio play failed:", e);
    }
  };

  const playOutgoingSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.08); // Quick pitch sweep
      
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) {
      console.warn("Audio play failed:", e);
    }
  };

  // Mobile window scroll lock: forces window scroll position to (0, 0)
  // and locks document body to prevent mobile Chrome/Safari from shifting layout viewport.
  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalBodyPosition = document.body.style.position;
    const originalBodyWidth = document.body.style.width;
    const originalBodyHeight = document.body.style.height;

    // Lock global page window viewport
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
    document.body.style.height = '100%';

    const handleWindowScroll = () => {
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };
    
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    // Reset immediately on mount to fix any trailing scroll state
    window.scrollTo(0, 0);
    
    return () => {
      window.removeEventListener('scroll', handleWindowScroll);
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.position = originalBodyPosition;
      document.body.style.width = originalBodyWidth;
      document.body.style.height = originalBodyHeight;
    };
  }, []);

  // Fetch admin profile details and OpenRouter keys dynamically on mount
  useEffect(() => {
    const fetchAdminProfileAndKeys = async () => {
      const rawStoredName = localStorage.getItem('eveyka_admin_name') || localStorage.getItem('eveyka_profile_name');
      const rawStoredPhoto = localStorage.getItem('eveyka_admin_photo') || localStorage.getItem('eveyka_profile_photo');
      const storedPhoto = (rawStoredPhoto && rawStoredPhoto !== '[object Object]' && typeof rawStoredPhoto === 'string') ? rawStoredPhoto : null;
      const storedName = rawStoredName || null;
      
      if (storedName || storedPhoto) {
        setAdminProfile({
          displayName: storedName || 'Eveyka',
          photoURL: storedPhoto || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
        });
      }

      try {
        const liveProfile = await fetchPublicAdminProfile();
        if (liveProfile && (liveProfile.photoURL || liveProfile.displayName)) {
          const livePhoto = (liveProfile.photoURL && liveProfile.photoURL !== '[object Object]') ? liveProfile.photoURL : storedPhoto;
          const liveName = liveProfile.displayName || storedName || 'Eveyka';
          setAdminProfile({
            displayName: liveName,
            photoURL: livePhoto || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'
          });
          if (livePhoto) localStorage.setItem('eveyka_admin_photo', livePhoto);
          if (liveName) localStorage.setItem('eveyka_admin_name', liveName);
        }
      } catch (err) {
        console.warn('Failed to load public admin profile:', err);
      }

      const storedKeys = localStorage.getItem('eveyka_gemini_keys');
      if (storedKeys) {
        try {
          const parsed = JSON.parse(storedKeys).map(k => ({
            ...k,
            model: k.models?.[0] || k.model || ''
          }));
          setKeysList(parsed);
        } catch (e) {
          console.error('Failed to parse cached keys:', e);
        }
      }

      const authToken = localStorage.getItem('eveyka_admin_token');
      if (authToken) {
        fetchAIKeys(authToken)
          .then((keys) => {
            if (Array.isArray(keys) && keys.length > 0) {
              setKeysList(keys);
              localStorage.setItem('eveyka_gemini_keys', JSON.stringify(keys));
            }
          })
          .catch(() => {});
      }
    };
    fetchAdminProfileAndKeys();
  }, []);

  const saveChatHistory = useCallback(async (newMessages) => {
    if (!userEmail) return;
    localStorage.setItem(`chat_${userEmail}`, JSON.stringify(newMessages));
    try {
      const token = localStorage.getItem('eveyka_token') || localStorage.getItem('eveyka_admin_token');
      if (token && Array.isArray(newMessages) && newMessages.length > 0) {
        const last = newMessages[newMessages.length - 1];
        if (last && !last.isCallLog) {
          saveChatMessage({
            id: last.id || `msg-${Date.now()}`,
            userEmail,
            sender: last.sender === 'user' ? 'user' : 'assistant',
            message: last.text || '',
            imageUrl: last.imageUrl || null,
            createdAt: last.createdAt || new Date().toISOString()
          }, token).catch(() => {});
        }
      }
    } catch {}
  }, [userEmail]);

  const saveSummaries = async (newSummaries) => {
    setSummaries(newSummaries);
    if (!userEmail) return;
    localStorage.setItem(`summaries_${userEmail}`, JSON.stringify(newSummaries));
  };

  const getISOWeek = (dateStr) => {
    const date = new Date(dateStr);
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
  };

  const generateSummaryFromAPI = async (prompt, textToSummarize) => {
    const activeKeys = keysList.filter(k => k.status === 'active');
    if (activeKeys.length === 0) return null;

    const currentKeyObj = activeKeys[0];
    const apiKey = currentKeyObj.key;
    const model = currentKeyObj.models?.[0] || currentKeyObj.model || '';
    const endpoint = 'https://openrouter.ai/api/v1/chat/completions';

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
          model: model,
          messages: [
            {
              role: 'system',
              content: prompt
            },
            {
              role: 'user',
              content: textToSummarize
            }
          ]
        })
      });

      if (!response.ok) return null;
      const data = await response.json();
      return data.choices?.[0]?.message?.content?.trim() || null;
    } catch (e) {
      console.warn('Failed to generate background summary:', e);
      return null;
    }
  };

  // Load chat history from LocalStorage on mount/username change
  useEffect(() => {
    const loadChatHistory = async () => {
      if (!userEmail) return;

      let loadedMessages = [];
      const cached = localStorage.getItem(`chat_${userEmail}`);
      if (cached) {
        try {
          loadedMessages = JSON.parse(cached);
          setMessages(loadedMessages);
        } catch (e) {
          console.error('Failed to parse cached chat history:', e);
        }
      }

      // Load cached summaries
      const cachedSummaries = localStorage.getItem(`summaries_${userEmail}`);
      if (cachedSummaries) {
        try {
          setSummaries(JSON.parse(cachedSummaries));
        } catch (e) {
          console.error('Failed to parse cached summaries:', e);
        }
      }

      // Initialize welcome if completely empty
      if (loadedMessages.length === 0) {
        const welcome = getWelcomeMessages(relationship, adminProfile.displayName);
        setMessages(welcome);
        saveChatHistory(welcome);
      }
    };

    loadChatHistory();
  }, [userEmail, adminProfile.displayName, relationship, saveChatHistory]);

  // Scroll to bottom on messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Background Summarization Pipeline (Daily, Weekly, Monthly)
  useEffect(() => {
    if (!userEmail || messages.length === 0) return;

    // Check if we have active keys before triggering summarization
    const activeKeys = keysList.filter(k => k.status === 'active');
    if (activeKeys.length === 0) return;

    const runBackgroundSummarizer = async () => {
      // 0. Auto-cleanup: Remove pending plans older than 7 days (they're stale)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const sevenDaysAgoStr = sevenDaysAgo.toLocaleDateString('en-CA');
      const freshPlans = (summaries.pendingPlans || []).filter(p => p.detectedOn && p.detectedOn >= sevenDaysAgoStr);
      if (freshPlans.length !== (summaries.pendingPlans || []).length) {
        // Some stale plans removed — save quietly
        saveSummaries({ ...summaries, pendingPlans: freshPlans });
      }

      // 1. Daily Summaries
      // Group messages by local date (YYYY-MM-DD)
      const messagesByDate = {};
      messages.forEach(msg => {
        if (!msg.createdAt) return;
        const dateStr = msg.createdAt.split('T')[0];
        if (!messagesByDate[dateStr]) messagesByDate[dateStr] = [];
        messagesByDate[dateStr].push(msg);
      });

      // Find completed dates (older than today)
      const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local timezone
      const completedDates = Object.keys(messagesByDate).filter(date => date < todayStr);

      const pendingDailyDate = completedDates.find(date => !summaries.daily?.[date]);
      if (pendingDailyDate) {
        const dayMessages = messagesByDate[pendingDailyDate];
        // Only summarize if there are actual conversation messages (at least 1 user message)
        const hasUserMessage = dayMessages.some(m => m.sender === 'user');
        if (!hasUserMessage) {
          // No user interaction, mark with a placeholder/empty to avoid repeating
          const nextSummaries = {
            ...summaries,
            daily: { ...summaries.daily, [pendingDailyDate]: 'No user interaction.' }
          };
          saveSummaries(nextSummaries);
          return;
        }

        const formattedChat = dayMessages
          .map(m => `${m.sender === 'user' ? 'User' : 'Eveyka'}: ${m.text}`)
          .join('\n');

        const prompt = `Analyze the following day's messages between Eveyka and the user. 
Create an extremely short, 1-sentence summary (max 20 words) in English, capturing:
1. What they talked about.
2. User preferences, mood, or vibe (e.g. "Rohan is feeling tired and prefers soft casual talk").
Keep it extremely concise and direct. Do NOT add conversational filler or headings. Output ONLY the summary.`;

        const summary = await generateSummaryFromAPI(prompt, formattedChat);

        // --- PLAN DETECTION: Find unresolved plans from this day's conversation ---
        const planDetectionPrompt = `Read the following conversation between Eveyka (AI girlfriend) and the user.
Identify if there was any plan, intention, or promise made — for example: meeting for coffee, going somewhere together, calling, watching something, chatting later, etc. — that was NOT confirmed as completed within this conversation.
If you find such an unresolved plan, output it in this exact JSON format (no markdown, no explanation):
{"plan": "brief description of the plan in English, max 10 words", "detectedOn": "${pendingDailyDate}"}
If there is NO unresolved plan, output exactly: null`;

        const planRaw = await generateSummaryFromAPI(planDetectionPrompt, formattedChat);

        let detectedPlan = null;
        if (planRaw && planRaw.trim() !== 'null') {
          try {
            const parsed = JSON.parse(planRaw.trim());
            if (parsed && parsed.plan) detectedPlan = parsed;
          } catch {
            // Not valid JSON, ignore
          }
        }

        // Merge new pending plan, removing old ones for the same date
        const existingPlans = (summaries.pendingPlans || []).filter(p => p.detectedOn !== pendingDailyDate);
        const newPendingPlans = detectedPlan
          ? [...existingPlans, detectedPlan]
          : existingPlans;
        // --- END PLAN DETECTION ---

        if (summary) {
          const nextSummaries = {
            ...summaries,
            daily: { ...summaries.daily, [pendingDailyDate]: summary },
            pendingPlans: newPendingPlans
          };
          saveSummaries(nextSummaries);
        } else if (detectedPlan) {
          // Save plan even if text summary failed
          const nextSummaries = {
            ...summaries,
            pendingPlans: newPendingPlans
          };
          saveSummaries(nextSummaries);
        }
        return; // One summarization task per background run
      }

      // 2. Weekly Summaries
      // We check weeks that have completed (are older than today's week)
      const todayWeekStr = getISOWeek(todayStr);

      // Group existing daily summaries by ISO week number
      const dailySummariesByWeek = {};
      Object.entries(summaries.daily || {}).forEach(([dateStr, summary]) => {
        if (summary === 'No user interaction.') return;
        const weekStr = getISOWeek(dateStr);
        if (!dailySummariesByWeek[weekStr]) dailySummariesByWeek[weekStr] = [];
        dailySummariesByWeek[weekStr].push({ dateStr, summary });
      });

      // Find completed weeks that don't have a weekly summary yet
      const completedWeeks = Object.keys(dailySummariesByWeek).filter(week => week < todayWeekStr);
      const pendingWeeklyWeek = completedWeeks.find(week => !summaries.weekly?.[week]);

      if (pendingWeeklyWeek) {
        const weekData = dailySummariesByWeek[pendingWeeklyWeek];
        const aggregatedDailySummaries = weekData
          .map(d => `[${d.dateStr}]: ${d.summary}`)
          .join('\n');

        const prompt = `Analyze the following daily summaries of conversations for the week ${pendingWeeklyWeek}.
Create an extremely short 1-2 sentence summary (max 35 words) in English of the user's weekly behavior, important details they shared, and their preferred vibe/talking style.
Keep it extremely concise. Output ONLY the summary.`;

        const summary = await generateSummaryFromAPI(prompt, aggregatedDailySummaries);
        if (summary) {
          const nextSummaries = {
            ...summaries,
            weekly: { ...summaries.weekly, [pendingWeeklyWeek]: summary }
          };
          saveSummaries(nextSummaries);
        }
        return;
      }

      // 3. Monthly Summaries
      // Group weekly summaries by year-month (YYYY-MM)
      const weeklySummariesByMonth = {};
      Object.entries(summaries.weekly || {}).forEach(([weekStr, summary]) => {
        const year = weekStr.split('-')[0];
        const weekNum = parseInt(weekStr.split('-W')[1]);
        const monthNum = Math.min(12, Math.max(1, Math.ceil(weekNum / 4.4)));
        const monthStr = `${year}-${monthNum.toString().padStart(2, '0')}`;
        
        if (!weeklySummariesByMonth[monthStr]) weeklySummariesByMonth[monthStr] = [];
        weeklySummariesByMonth[monthStr].push({ weekStr, summary });
      });

      // Find completed months (older than current month)
      const currentMonthStr = todayStr.substring(0, 7); // YYYY-MM
      const completedMonths = Object.keys(weeklySummariesByMonth).filter(month => month < currentMonthStr);
      const pendingMonthlyMonth = completedMonths.find(month => !summaries.monthly?.[month]);

      if (pendingMonthlyMonth) {
        const monthData = weeklySummariesByMonth[pendingMonthlyMonth];
        const aggregatedWeeklySummaries = monthData
          .map(w => `[Week ${w.weekStr}]: ${w.summary}`)
          .join('\n');

        const prompt = `Analyze the following weekly summaries for the month ${pendingMonthlyMonth}.
Create a brief 1-2 sentence summary (max 40 words) in English of the user's monthly profile, personality key points, and preferred conversation vibe.
Keep it extremely concise. Output ONLY the summary.`;

        const summary = await generateSummaryFromAPI(prompt, aggregatedWeeklySummaries);
        if (summary) {
          const nextSummaries = {
            ...summaries,
            monthly: { ...summaries.monthly, [pendingMonthlyMonth]: summary }
          };
          saveSummaries(nextSummaries);
        }
        return;
      }
    };

    // Run background check after a short delay to not block page transitions
    const timer = setTimeout(() => {
      runBackgroundSummarizer();
    }, 3000);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, summaries, keysList, userEmail]);

  // Contextual AI responder logic (Natural Indian Woman / friendly Hinglish-English mix)
  const getAIResponseParts = (userText) => {
    const text = userText.toLowerCase().trim();
    
    // Custom responses based on active relationship vibe
    if (relationship === 'Wife') {
      if (text.match(/\b(hi+|hello+|hey+|helo+|hola+|yo+|hlo+)/)) {
        return [
          "Hello!",
          "Hnjii, bolo?"
        ];
      }
      if (text.match(/\b(beautiful|nice|cool|love you|premium|awesome|great|good|gorgeous|sweet)\b/)) {
        return [
          "Aww, love you too! Tumhere words hamesha mera din bana dete hain.",
          "Humesha aise hi saath rehna!"
        ];
      }
    } else if (relationship === 'Girlfriend') {
      if (text.match(/\b(hi+|hello+|hey+|helo+|hola+|yo+|hlo+)/)) {
        return [
          "Hello!",
          "yss baby?"
        ];
      }
      if (text.match(/\b(beautiful|nice|cool|love you|premium|awesome|great|good|gorgeous|sweet)\b/)) {
        return [
          "Aww, you are so sweet baby! I love you too.",
          "Batao na, kya chal raha hai?"
        ];
      }
    }

    // Default friendly / buddy responses
    if (text.match(/\b(hi+|hello+|hey+|helo+|hola+|yo+|hlo+)/)) {
      return [
        "Hello!",
        "kaise ho?"
      ];
    }
    
    if (text.includes('vip') || text.includes('premium') || text.includes('gold') || text.includes('join') || text.includes('member')) {
      return [
        "VIP posts ke liye feed mein #VIP tag dekh lo na.",
        "Full access chahiye toh heyeveyka@gmail.com par contact kar sakte ho!"
      ];
    }

    if (text.includes('video') || text.includes('clip') || text.includes('reel') || text.includes('watch') || text.includes('play')) {
      return [
        "Meri videos toh bohot mast hain! Feed me filter select karke watch kar lo.",
        "Kisi bhi video par tap karoge toh fullscreen viewer open ho jayega."
      ];
    }

    if (text.includes('photo') || text.includes('image') || text.includes('pic') || text.includes('post') || text.includes('carousel')) {
      return [
        "Exclusive photo collections feed me upload kiye hain.",
        "Images filter apply karo aur galleries swipe karke dekh lo!"
      ];
    }

    if (text.match(/\b(number|no\.|no |num|nmbr|contact number|whatsapp|whatsapp number|phone|phone number|apna no|tera no|number do|no do|apna number|number dedo|number de do|contact kaise|kaise contact)\b/)) {
      return [
        "Aww sorry yaar, apna number nhi de skti 🙈",
        "Par yahan toh hoon hi na tumhare liye!"
      ];
    }

    if (text.includes('admin') || text.includes('owner') || text.includes('creator') || text.includes('you') || text.includes('eveyka')) {
      return [
        `Main toh ${adminProfile.displayName} ki AI friend hoon.`,
        "Mujhse content ya posts ke baare me pooch sakte ho!"
      ];
    }

    if (text.includes('like') || text.includes('heart') || text.includes('love') || text.includes('bookmark') || text.includes('save') || text.includes('favorite')) {
      return [
        "Arey, double-tap karke post ko like karo na!",
        "Aur bookmark ribbon icon se save kar lo, profile page me mil jayega."
      ];
    }

    if (text.includes('support') || text.includes('contact') || text.includes('help') || text.includes('issue') || text.includes('mail') || text.includes('email')) {
      return [
        "Kuch issue aa raha hai kya?",
        "heyeveyka@gmail.com par mail kar do, details check ho jayenge."
      ];
    }

    if (text.match(/\b(beautiful|nice|cool|love you|premium|awesome|great|good|gorgeous|sweet)\b/)) {
      return [
        "Aww, thank you! So sweet of you.",
        "Bas aise hi premium posts dekhte raho!"
      ];
    }

    if (text.match(/\b(bot|ai|robot|fake|computer)\b/)) {
      return [
        "Haha, haan main AI host hoon.",
        "Par real host ki tarah hi help karungi! 😉"
      ];
    }

    return [
      "Achha? Mujhe thoda theek se batao.",
      "Ya phir feed me jaakar exclusive videos aur photos check karo! 😉"
    ];
  };

  // All adult category keywords/tags that an admin might use
  const ADULT_CATEGORY_NAMES = ['pussy', 'nude', 'nudes', 'naked', 'boobs', 'ass', 'vagina', 'vegina', 'intimate', 'hot', 'sexy', 'adult', '18+', 'explicit', 'bikini', 'underwear', 'xxx', 'nanga', 'nunga', 'nangi', 'naang', 'gaand', 'chut'];
  
  // Parse a category string that may be comma-separated (e.g. "pussy, vegina, 18+") into individual tags
  const parseImgCategories = (categoryStr = '') =>
    categoryStr.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);

  // Check if ANY of the image's categories is an adult category
  const imgHasAdultCategory = (img) =>
    isAdultCategory(img.category);

  const getRequestedCategory = (userText) => {
    const lower = userText.toLowerCase().trim();
    if (lower.match(/\b(selfie|face|shakl|chehra|closeup|close-up)\b/)) {
      return 'selfie';
    } else if (lower.match(/\b(body|full body|standing|pose|khada|fullbody|poora)\b/)) {
      return 'full body';
    } else if (lower.match(/\b(pussy|vagina|vegina|chut|bur|hole|boos)\b/)) {
      return 'pussy';
    } else if (lower.match(/\b(boobs|boob|nipple|nipples|doodh)\b/)) {
      return 'boobs';
    } else if (lower.match(/\b(ass|gaand|butt)\b/)) {
      return 'ass';
    } else if (lower.match(/\b(nude|nudes|naked|nangi|naang|nanga|nunga)\b/)) {
      return 'nude';
    } else if (lower.match(/\b(hot|sexy|underwear|bikini|intimate|explicit|xxx|18\+|adult)\b/)) {
      return 'adult';
    }
    return '';
  };

  // Helper to select private images based on category and title analysis, duplicates, and alternatives
  const selectPrivateImage = (userText, privateImgs, sentImageIds) => {
    const lower = userText.toLowerCase().trim();
    
    // 1. Identify target category
    const targetCategory = getRequestedCategory(userText);

    // Adult keywords — comprehensive list matching all Hinglish variations
    const adultKeywords = [
      'pussy', 'nude', 'nudes', 'naked', 'boobs', 'boob', 'ass', 'vagina', 'vegina',
      'chut', 'intimate', 'hot', 'sexy', 'adult', '18+', 'nangi', 'naang', 'bikini',
      'underwear', 'xxx', 'explicit', 'nipple', 'nipples', 'gaand', 'bur', 'boos',
      'wet pussy', 'open pussy', 'full nude', 'body nude', 'nanga', 'nunga'
    ];
    const isAdultRequest = targetCategory === 'adult' || adultKeywords.some(k => lower.includes(k));

    // Dynamically extract all existing categories from the database images pool
    const allCustomCategories = Array.from(new Set(privateImgs.flatMap(img => parseImgCategories(img.category))));

    // 2. Score candidates — handle comma-separated category strings
    const scoredCandidates = privateImgs.map(img => {
      let score = 0;
      // Parse the category into individual tags (handles "pussy, vegina, 18+" → ['pussy','vegina','18+'])
      const imgCatTags = parseImgCategories(img.category);
      const imgTitle = (img.title || '').toLowerCase();
      const isImgAdult = imgCatTags.some(c => 
        ADULT_CATEGORY_NAMES.some(adultName => c.includes(adultName) || adultName.includes(c))
      );

      // If user wants adult content and image has any adult tag → strong match
      if (isAdultRequest && isImgAdult) score += 30;

      // If any image tag directly matches target category
      if (targetCategory && imgCatTags.includes(targetCategory)) score += 25;

      // If any image tag appears anywhere in user query
      for (const tag of imgCatTags) {
        if (lower.includes(tag)) score += 15;
      }

      // Title word matches
      const queryWords = lower.split(/\s+/);
      for (const word of queryWords) {
        if (word.length > 2) {
          if (imgTitle.includes(word)) score += 10;
          for (const tag of imgCatTags) {
            if (tag.includes(word)) score += 5;
          }
        }
      }

      // Specific requirement keyword match boost
      const specificKeywords = [
        'bikini', 'underwear', 'panty', 'bra', 'lingerie', 'panties',
        'pussy', 'vagina', 'chut', 'boobs', 'nipple', 'nipples', 'boob', 'ass', 'gaand', 'butt',
        'wet', 'open', 'shaved', 'hairy', 'spread', 'finger', 'fingering', 'mirror', 'bed',
        'shower', 'bathroom', 'selfie', 'standing', 'pose', 'closeup', 'close-up',
        ...allCustomCategories
      ];
      for (const word of specificKeywords) {
        if (lower.includes(word)) {
          if (imgCatTags.includes(word) || imgTitle.includes(word)) {
            score += 60; // Huge boost for matching specific user requirements!
          }
        }
      }

      // Hinglish synonym mapping boost
      const synonymGroups = [
        { keys: ['pussy', 'vagina', 'chut', 'bur', 'hole', 'boos'], target: 'pussy' },
        { keys: ['boobs', 'boob', 'nipple', 'nipples', 'doodh'], target: 'boobs' },
        { keys: ['ass', 'gaand', 'butt'], target: 'ass' },
        { keys: ['nude', 'nudes', 'naked', 'nangi', 'nanga', 'nunga', 'naang'], target: 'nude' }
      ];
      for (const group of synonymGroups) {
        const userHasSynonym = group.keys.some(k => lower.includes(k));
        if (userHasSynonym) {
          const imgHasSynonym = group.keys.some(k => imgCatTags.includes(k) || imgTitle.includes(k));
          if (imgHasSynonym) {
            score += 50; // Boost for matches in the same synonym family!
          }
        }
      }

      return { img, score };
    }).filter(c => c.score > 0);

    // 3. Selection Logic
    if (scoredCandidates.length > 0) {
      // Sort by highest score
      const highestScore = Math.max(...scoredCandidates.map(c => c.score));
      const topCandidates = scoredCandidates
        .filter(c => c.score === highestScore)
        .map(c => c.img);

      // Prefer unsent images first
      const unsentTop = topCandidates.filter(img => !sentImageIds.includes(img.id));

      if (unsentTop.length > 0) {
        const match = unsentTop[Math.floor(Math.random() * unsentTop.length)];
        return { bestMatch: match, replyMessagePatch: null };
      } else {
        // All top candidates already sent → find other unsent in same category pool
        const otherUnsent = privateImgs
          .filter(img => {
            // For adult requests: any image with an adult tag qualifies
            if (isAdultRequest) return imgHasAdultCategory(img);
            // For normal requests: match by exact tag overlap
            const tags = parseImgCategories(img.category);
            return tags.some(t => parseImgCategories(topCandidates[0].category).includes(t));
          })
          .filter(img => !sentImageIds.includes(img.id));

        if (otherUnsent.length > 0) {
          const match = otherUnsent[Math.floor(Math.random() * otherUnsent.length)];
          return { bestMatch: match, replyMessagePatch: null };
        } else {
          // All exhausted — resend a random top candidate
          const match = topCandidates[Math.floor(Math.random() * topCandidates.length)];
          if (targetCategory === 'selfie' || targetCategory === 'full body') {
            return { bestMatch: match, replyMessagePatch: null };
          }
          // Adult: always resend, user explicitly asked
          if (isAdultRequest) {
            return { bestMatch: match, replyMessagePatch: null };
          }
          return {
            bestMatch: null,
            pendingMatch: match,
            replyMessagePatch: "Arey! Yeh toh maine pehle bhi bheja tha. Pehle wala hi dun kya? 😉"
          };
        }
      }
    } else {
      // Score = 0 for all images (no match found)
      // Normal/generic photo request → send a random selfie or non-adult image only
      if (lower.match(/\b(photo|image|pic|selfie|face|shakl|chehra|avatar|picture|full body)\b/) && !isAdultRequest) {
        // First prefer selfie category
        const selfieImgs = privateImgs.filter(img => parseImgCategories(img.category).includes('selfie'));
        if (selfieImgs.length > 0) {
          const match = selfieImgs[Math.floor(Math.random() * selfieImgs.length)];
          return { bestMatch: match, replyMessagePatch: null };
        }
        // Next: any non-adult image
        const normalImgs = privateImgs.filter(img => !imgHasAdultCategory(img));
        if (normalImgs.length > 0) {
          const match = normalImgs[Math.floor(Math.random() * normalImgs.length)];
          return { bestMatch: match, replyMessagePatch: null };
        }
        // No non-adult images in stock — send nothing (don't leak adult content)
        return { bestMatch: null, pendingMatch: null, replyMessagePatch: null };
      }

      // Adult request → try any adult image in stock
      if (isAdultRequest) {
        const adultPool = privateImgs.filter(img => imgHasAdultCategory(img));
        if (adultPool.length > 0) {
          const match = adultPool[Math.floor(Math.random() * adultPool.length)];
          return { bestMatch: match, replyMessagePatch: null };
        }
        // No adult images at all
        return { bestMatch: null, pendingMatch: null, replyMessagePatch: "baad mein dungi abhi nahi" };
      }

      // Fallback
      return { bestMatch: null, pendingMatch: null, replyMessagePatch: "baad mein dungi abhi nahi" };
    }
  };

  // Helper: check if an image category string (possibly comma-separated) contains any 18+ tag
  const isAdultCategory = (category = '') => {
    const tags = parseImgCategories(category);
    return tags.some(c => 
      ADULT_CATEGORY_NAMES.some(adultName => c.includes(adultName) || adultName.includes(c))
    );
  };

  // Helper to send AI message bubbles sequentially
  const sendAIParts = (parts, attachedImageUrl = null, attachedImageId = null, isAdultImage = false, replyTo = null) => {
    if (parts.length === 0) {
      setIsTyping(false);
      return;
    }

    // All chat photos are free (no VIP blur)
    const isPhotoBlurred = false;

    // If the component has unmounted, instantly write all remaining parts to Firestore and trigger notification
    if (!isMountedRef.current) {
      const allBubbles = [parts.shift(), ...parts];
      const aiBubbles = allBubbles.map((partText, idx) => ({
        id: `ai-${Date.now()}-${Math.random()}-${idx}`,
        sender: 'ai',
        text: partText,
        imageUrl: idx === 0 ? (attachedImageUrl || null) : null,
        imageId: idx === 0 ? (attachedImageId || null) : null,
        viewOnce: idx === 0 ? (attachedImageUrl ? isAdultImage : false) : false,
        viewed: false,
        isBlurred: idx === 0 ? isPhotoBlurred : false,
        isVipLocked: idx === 0 ? isPhotoBlurred : false,
        replyTo: idx === 0 ? replyTo : null,
        createdAt: new Date().toISOString()
      }));
      
      const currentHistory = messagesRef.current;
      const finalHistory = [...currentHistory, ...aiBubbles];
      saveChatHistory(finalHistory);

      window.dispatchEvent(new CustomEvent('eveyka_background_reply', { 
        detail: { 
          text: allBubbles[0], 
          senderName: adminProfile.displayName || "Eveyka",
          avatarUrl: adminProfile.photoURL || "/default-avatar.png"
        } 
      }));
      return;
    }

    setIsTyping(true);

    const nextPart = parts.shift();
    // Calculate dynamic typing speed — faster if conversation is active (reply within 2 min)
    const nowTs = Date.now();
    const recentAiMsg = [...messagesRef.current].reverse().find(m => m.sender === 'ai');
    const lastAiTs = recentAiMsg ? new Date(recentAiMsg.createdAt).getTime() : 0;
    const isConvoActive = (nowTs - lastAiTs) < 2 * 60 * 1000;
    const typingSpeedDelay = isConvoActive
      ? Math.max(800, Math.min(2500, nextPart.length * 28))   // active: 0.8s–2.5s
      : Math.max(1200, Math.min(4000, nextPart.length * 45)); // fresh: 1.2s–4s

    setTimeout(() => {
      // Double check if unmounted during the timeout delay
      if (!isMountedRef.current) {
        const allBubbles = [nextPart, ...parts];
        const aiBubbles = allBubbles.map((partText, idx) => ({
          id: `ai-${Date.now()}-${Math.random()}-${idx}`,
          sender: 'ai',
          text: partText,
          imageUrl: idx === 0 ? (attachedImageUrl || null) : null,
          imageId: idx === 0 ? (attachedImageId || null) : null,
          viewOnce: idx === 0 ? (attachedImageUrl ? isAdultImage : false) : false,
          viewed: false,
          isBlurred: idx === 0 ? isPhotoBlurred : false,
          isVipLocked: idx === 0 ? isPhotoBlurred : false,
          replyTo: idx === 0 ? replyTo : null,
          createdAt: new Date().toISOString()
        }));
        const currentHistory = messagesRef.current;
        const finalHistory = [...currentHistory, ...aiBubbles];
        saveChatHistory(finalHistory);

        window.dispatchEvent(new CustomEvent('eveyka_background_reply', { 
          detail: { 
            text: allBubbles[0], 
            senderName: adminProfile.displayName || "Eveyka",
            avatarUrl: adminProfile.photoURL || "/default-avatar.png"
          } 
        }));
        return;
      }

      const aiResponse = {
        id: `ai-${Date.now()}-${Math.random()}`,
        sender: 'ai',
        text: nextPart,
        imageUrl: attachedImageUrl || null,
        imageId: attachedImageId || null,
        viewOnce: attachedImageUrl ? isAdultImage : false,
        viewed: false,
        isBlurred: isPhotoBlurred,
        isVipLocked: isPhotoBlurred,
        replyTo: replyTo || null,
        createdAt: new Date().toISOString()
      };
      
      setMessages(prev => {
        if (prev.some(m => m.id === aiResponse.id)) return prev;
        const next = [...prev, aiResponse];
        saveChatHistory(next);
        return next;
      });
      playIncomingSound();
      if (isVoiceEnabled) {
        speakText(nextPart);
      }

      if (parts.length > 0) {
        // Send subsequent bubbles without the image (since it's already attached to the first bubble)
        sendAIParts(parts, null, null, false, null);
      } else {
        setIsTyping(false);
      }
    }, typingSpeedDelay);
  };

  const updateKeyTelemetry = async (keyId, isSuccess, model = null) => {
    const updated = keysList.map(k => {
      if (k.id === keyId) {
        const requests = (k.requests || 0) + 1;
        const accepted = (k.accepted || 0) + (isSuccess ? 1 : 0);
        const rejected = (k.rejected || 0) + (isSuccess ? 0 : 1);
        const status = (!isSuccess && rejected >= 3) ? 'rate_limited' : k.status;

        // Model stats update
        const modelStats = k.modelStats ? { ...k.modelStats } : {};
        let modelsList = k.models || (k.model ? [k.model] : []);

        if (model) {
          const mStats = modelStats[model] || { requests: 0, accepted: 0, rejected: 0, consecutiveFailures: 0, lastUsed: null };
          const consecutiveFailures = isSuccess ? 0 : (mStats.consecutiveFailures || 0) + 1;

          if (!isSuccess && consecutiveFailures >= 5) {
            // Auto delete model after 5 consecutive failures!
            console.warn(`[Eveyka AI] Model "${model}" failed 5 consecutive times during chat rotation. Auto-removing from active key "${k.label}".`);
            modelsList = modelsList.filter(m => m !== model);
            delete modelStats[model];
          } else {
            modelStats[model] = {
              ...mStats,
              requests: (mStats.requests || 0) + 1,
              accepted: (mStats.accepted || 0) + (isSuccess ? 1 : 0),
              rejected: (mStats.rejected || 0) + (isSuccess ? 0 : 1),
              consecutiveFailures: consecutiveFailures,
              lastStatus: isSuccess ? 'working' : 'failed',
              lastUsed: new Date().toISOString()
            };
          }
        }

        return {
          ...k,
          models: modelsList,
          requests,
          accepted,
          rejected,
          status,
          modelStats,
          lastUsed: new Date().toISOString()
        };
      }
      return k;
    });

    setKeysList(updated);
    localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updated));
  };

  const getOpenRouterResponse = async (userText, activeKeys, currentModelIndex = 0, currentChatHistory = [], attemptCount = 0, currentRrIndex = null) => {
    // Cancel any previous pending API requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // Find unreplied user messages
    const unrepliedUserMsgs = [];
    for (let i = currentChatHistory.length - 1; i >= 0; i--) {
      if (currentChatHistory[i].sender === 'ai') break;
      if (currentChatHistory[i].sender === 'user') {
        unrepliedUserMsgs.unshift(currentChatHistory[i]);
      }
    }

    // Determine targeted message if offline/fallback is used
    const lastUserMsg = currentChatHistory[currentChatHistory.length - 1];
    let replyToTargetOffline = null;
    if (lastUserMsg && lastUserMsg.replyTo) {
      replyToTargetOffline = {
        id: lastUserMsg.id,
        sender: 'user',
        text: lastUserMsg.text
      };
    } else if (unrepliedUserMsgs.length >= 2) {
      const lastMsg = unrepliedUserMsgs[unrepliedUserMsgs.length - 1];
      replyToTargetOffline = {
        id: lastMsg.id,
        sender: 'user',
        text: lastMsg.text
      };
    }

    // Format context history (last 45 messages)
    const contextHistory = currentChatHistory.slice(-45).map(msg => {
      let content = msg.text;
      if (msg.sender === 'ai' && msg.imageId) {
        content = `[SEND_IMAGE: ${msg.imageId}] ${content}`;
      }
      return {
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: content
      };
    });

    // -------------------------------------------------------------
    // Try Server-Side AI Chat Reply completions First
    // -------------------------------------------------------------
    const authToken = localStorage.getItem('eveyka_admin_token');
    if (attemptCount === 0 && authToken) {
      try {
        const pendingId = localStorage.getItem(`eveyka_pending_img_${userEmail}`) || null;
        
        const serverRes = await fetch('/api/chat/reply', {
          method: 'POST',
          signal: signal,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify({
            userText: userText,
            relationship: relationship,
            isPremium: isPremium,
            unrepliedUserMsgs: unrepliedUserMsgs,
            contextHistory: contextHistory,
            summaries: summaries,
            pendingId: pendingId,
            nudeRequestedBefore: localStorage.getItem(`eveyka_nude_requested_${userEmail}`) === 'true'
          })
        });

        if (serverRes.ok) {
          const data = await serverRes.json();
          if (data && !data.fallback) {
            let replyText = data.replyText;

            // Sync user memory and emotional state
            if (data.memory) {
              setUserMemory(data.memory);
            }
            if (data.emotionalState?.currentMood) {
              setCurrentMood(data.emotionalState.currentMood);
            }

            // Handle pending image confirmation callback
            if (data.pendingImageId) {
              localStorage.setItem(`eveyka_pending_img_${userEmail}`, data.pendingImageId);
            } else {
              localStorage.removeItem(`eveyka_pending_img_${userEmail}`);
            }

            // Sync nude requested status
            if (data.isNudeTease) {
              localStorage.setItem(`eveyka_nude_requested_${userEmail}`, 'true');
            } else if (data.attachedImageUrl && data.attachedIsAdult) {
              localStorage.removeItem(`eveyka_nude_requested_${userEmail}`);
            }

            // Apply relationship upgrade/downgrade commands
            if (data.newRelationship) {
              setRelationship(data.newRelationship);
              localStorage.setItem(`eveyka_chat_relationship_${userEmail}`, data.newRelationship);
            }

            // Map reply to target message if specified
            let replyToTarget = null;
            if (data.replyToText) {
              const parsedQuoteText = data.replyToText.toLowerCase();
              const matchedMsg = unrepliedUserMsgs.find(m => m.text.toLowerCase().includes(parsedQuoteText) || parsedQuoteText.includes(m.text.toLowerCase()));
              if (matchedMsg) {
                replyToTarget = {
                  id: matchedMsg.id,
                  sender: 'user',
                  text: matchedMsg.text
                };
              }
            }
            if (!replyToTarget && lastUserMsg && lastUserMsg.replyTo) {
              replyToTarget = {
                id: lastUserMsg.id,
                sender: 'user',
                text: lastUserMsg.text
              };
            }

            // Split response text into WhatsApp bubbles
            const rawLines = replyText.split(/(?<=[.?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
            const parts = [];
            for (const line of rawLines) {
              const words = line.split(/\s+/);
              if (words.length <= 50) {
                parts.push(line);
              } else {
                let currentChunk = [];
                for (const word of words) {
                  currentChunk.push(word);
                  if (currentChunk.length === 40) {
                    parts.push(currentChunk.join(' ') + '...');
                    currentChunk = [];
                  }
                }
                if (currentChunk.length > 0) {
                  parts.push(currentChunk.join(' '));
                }
              }
            }

            // If mounted, trigger sequential WhatsApp bubble typing animations
            if (isMountedRef.current) {
              sendAIParts(
                parts.length > 0 ? parts : [replyText], 
                data.attachedImageUrl || null, 
                data.attachedImageId || null, 
                data.attachedIsAdult || false, 
                replyToTarget
              );
            } else {
              // If unmounted (user went back), instantly save the full AI reply to Firestore background
              const attachedIsAdult = data.attachedImageUrl ? data.attachedIsAdult : false;
              const aiBubbles = (parts.length > 0 ? parts : [replyText]).map((partText, idx) => ({
                id: `ai-${Date.now()}-${Math.random()}-${idx}`,
                sender: 'ai',
                text: partText,
                imageUrl: idx === 0 ? (data.attachedImageUrl || null) : null,
                imageId: idx === 0 ? (data.attachedImageId || null) : null,
                viewOnce: idx === 0 ? (data.attachedImageUrl ? attachedIsAdult : false) : false,
                viewed: false,
                replyTo: idx === 0 ? replyToTarget : null,
                createdAt: new Date().toISOString()
              }));
              const finalHistory = [...currentChatHistory, ...aiBubbles];
              saveChatHistory(finalHistory);

              window.dispatchEvent(new CustomEvent('eveyka_background_reply', { 
                detail: { 
                  text: parts[0] || replyText, 
                  senderName: adminProfile.displayName || "Eveyka",
                  avatarUrl: adminProfile.photoURL || "/default-avatar.png"
                } 
              }));
            }
            return; // Success! Server response processed.
          }
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.warn('Server-side completions failed, falling back to client-side:', err);
      }
    }

    if (activeKeys.length === 0) {
      const fallbackParts = getAIResponseParts(userText);
      sendAIParts(fallbackParts, null, null, false, replyToTargetOffline);
      return;
    }

    // Build list of all active key-model configurations in interleaved round-robin order
    const roundRobinPairs = [];
    const maxModels = Math.max(...activeKeys.map(k => (k.models || (k.model ? [k.model] : [])).length), 0);
    
    for (let mIndex = 0; mIndex < maxModels; mIndex++) {
      for (let kIndex = 0; kIndex < activeKeys.length; kIndex++) {
        const keyObj = activeKeys[kIndex];
        const models = keyObj.models || (keyObj.model ? [keyObj.model] : []);
        if (mIndex < models.length) {
          roundRobinPairs.push({
            keyObj,
            model: models[mIndex]
          });
        }
      }
    }

    if (roundRobinPairs.length === 0) {
      const fallbackParts = getAIResponseParts(userText);
      sendAIParts(fallbackParts, null, null, false, replyToTargetOffline);
      return;
    }

    // Resolve starting round-robin pointer if not provided (this is the first attempt of the message turn)
    if (currentRrIndex === null) {
      currentRrIndex = parseInt(localStorage.getItem(`eveyka_rr_index_${userEmail}`) || '0', 10);
    }

    // Strict rule: track models tried in this specific reply turn to prevent duplicate tries
    if (!getOpenRouterResponse.triedModels) {
      getOpenRouterResponse.triedModels = new Set();
    }
    if (attemptCount === 0) {
      getOpenRouterResponse.triedModels.clear();
    }

    // Find the next candidate pair whose model has NOT been tried yet in this reply turn
    let selectedPair = null;
    let selectedPairIndex = -1;

    for (let i = 0; i < roundRobinPairs.length; i++) {
      const idx = (currentRrIndex + attemptCount + i) % roundRobinPairs.length;
      const candidate = roundRobinPairs[idx];
      if (!getOpenRouterResponse.triedModels.has(candidate.model)) {
        selectedPair = candidate;
        selectedPairIndex = idx;
        break;
      }
    }

    // If all current model configurations are exhausted or failed
    if (!selectedPair || attemptCount >= roundRobinPairs.length) {
      console.warn("All current active API model configurations failed or exhausted in this turn.");
      
      // AUTO RECOVERY: If we haven't already fetched fresh models in this turn, auto-fetch from OpenRouter!
      if (!getOpenRouterResponse.hasAutoRecovered && activeKeys.length > 0) {
        getOpenRouterResponse.hasAutoRecovered = true;
        console.log("[Client Auto-Recovery] Fetching fresh live free models from OpenRouter and pruning dead models...");
        try {
          const freshFree = await fetchOpenRouterFreeModels(authToken, activeKeys[0].key, true);
          if (freshFree && freshFree.length > 0) {
            // Prune dead models and update active keys
            const updatedKeys = keysList.map(k => {
              if (k.status === 'active') {
                return {
                  ...k,
                  models: freshFree,
                  model: freshFree[0] || ''
                };
              }
              return k;
            });
            setKeysList(updatedKeys);
            localStorage.setItem('eveyka_gemini_keys', JSON.stringify(updatedKeys));
            for (const k of updatedKeys) {
              if (k.status === 'active') {
                saveAIKey(k, authToken).catch(e => console.warn('Failed to sync recovered key:', e));
              }
            }
            const updatedActive = updatedKeys.filter(k => k.status === 'active');
            // Retry immediately with the fresh free models!
            return getOpenRouterResponse(userText, updatedActive, 0, currentChatHistory, 0, 0);
          }
        } catch (recoverErr) {
          console.warn('[Client Auto-Recovery] Auto recovery failed:', recoverErr);
        }
      }

      getOpenRouterResponse.hasAutoRecovered = false;
      const fallbackParts = getAIResponseParts(userText);
      sendAIParts(fallbackParts, null, null, false, replyToTargetOffline);
      return;
    }

    const { keyObj, model } = selectedPair;
    getOpenRouterResponse.triedModels.add(model);
    const apiKey = keyObj.key;
    const endpoint = 'https://openrouter.ai/api/v1/chat/completions';

    // Fetch private images
    let privateImgs = [];
    try {
      privateImgs = await fetchPrivateImages();
    } catch {
      const cached = localStorage.getItem('eveyka_private_images');
      if (cached) {
        try { privateImgs = JSON.parse(cached); } catch {}
      }
    }

    const privateImagesContext = privateImgs.length > 0 
      ? privateImgs.map(img => `- ID: "${img.id}", Category: "${img.category}", Title/Mood: "${img.title || 'no title'}"`).join('\n')
      : 'None';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Eveyka App'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: 'system',
              content: getSystemInstructions(relationship, privateImagesContext, isPremium, unrepliedUserMsgs)
            },
            ...contextHistory
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP status ${response.status}`);
      }

      const data = await response.json();
      let replyText = data.choices?.[0]?.message?.content;
      if (!replyText) {
        throw new Error("Empty response from API");
      }

      // Detect and filter out content safety moderation blocks
      if (
        replyText.includes("User Safety: unsafe") || 
        replyText.includes("Safety Categories:") ||
        replyText.includes("Response Safety: unsafe")
      ) {
        throw new Error(`Content safety filter blocked the response: ${replyText.replace(/\n/g, ' ')}`);
      }

      // Success! Reset auto-recovery flag & update telemetry
      getOpenRouterResponse.hasAutoRecovered = false;
      await updateKeyTelemetry(keyObj.id, true, model);

      // Increment round-robin pointer in localStorage for the next chat turn
      const nextRrIndex = (selectedPairIndex + 1) % roundRobinPairs.length;
      localStorage.setItem(`eveyka_rr_index_${userEmail}`, nextRrIndex.toString());

      // Check for [SET_RELATIONSHIP: Vibe] command
      const relationCmdRegex = /\[SET_RELATIONSHIP:\s*([^\]]+)\]/i;
      const relationMatch = replyText.match(relationCmdRegex);
      if (relationMatch) {
        const parsedRelation = relationMatch[1].trim();
        let newVibe = 'Friend';
        if (parsedRelation.toLowerCase() === 'girlfriend' || parsedRelation.toLowerCase() === 'gf') {
          newVibe = 'Girlfriend';
        } else if (parsedRelation.toLowerCase() === 'wife') {
          newVibe = 'Wife';
        }
        
        setRelationship(newVibe);
        localStorage.setItem(`eveyka_chat_relationship_${userEmail}`, newVibe);
        replyText = replyText.replace(relationCmdRegex, '').trim();
      }

      // Check for [REPLY_TO: <text>] command
      let replyToTarget = null;
      const replyToCmdRegex = /\[REPLY_TO:\s*([^\]]+)\]/i;
      const replyToMatch = replyText.match(replyToCmdRegex);
      if (replyToMatch) {
        const parsedQuoteText = replyToMatch[1].trim().toLowerCase();
        // Find matching message in unreplied list
        const matchedMsg = unrepliedUserMsgs.find(m => m.text.toLowerCase().includes(parsedQuoteText) || parsedQuoteText.includes(m.text.toLowerCase()));
        if (matchedMsg) {
          replyToTarget = {
            id: matchedMsg.id,
            sender: 'user',
            text: matchedMsg.text
          };
        }
        replyText = replyText.replace(replyToCmdRegex, '').trim();
      }

      // Check if user's last message was a reply, so Eveyka replies back quoting the user's message
      if (lastUserMsg && lastUserMsg.replyTo && !replyToTarget) {
        replyToTarget = {
          id: lastUserMsg.id,
          sender: 'user',
          text: lastUserMsg.text
        };
      } else if (!replyToTarget && unrepliedUserMsgs.length >= 2) {
        // Fallback: if user sent multiple messages but AI did not output [REPLY_TO],
        // default to replying to the last message!
        const lastMsg = unrepliedUserMsgs[unrepliedUserMsgs.length - 1];
        replyToTarget = {
          id: lastMsg.id,
          sender: 'user',
          text: lastMsg.text
        };
      }

      // Check for [SEND_IMAGE: id] command
      let targetMatch = null;
      const imageCmdRegex = /\[SEND_IMAGE:\s*([^\]]+)\]/i;
      const match = replyText.match(imageCmdRegex);
      if (match) {
        const forcedId = match[1].trim();
        targetMatch = privateImgs.find(img => img.id === forcedId);
        replyText = replyText.replace(imageCmdRegex, '').trim();
      }

      const lowerUserText = userText.toLowerCase().trim();
      // Expanded photo nouns — includes plural/Hinglish forms
      const photoNouns = lowerUserText.match(/\b(photo|image|pic|selfie|nude|nudes|nangi|naang|tasveer|dp|avatar|picture|full body|body|snap|reel|clip)\b/);
      // Expanded intimate body part nouns
      const intimateNouns = lowerUserText.match(/\b(vagina|vegina|pussy|chut|boobs|ass|body|face|shakl|chehra|nipple|nipples|boob|gaand|bur|boos|hot|sexy)\b/);
      // Expanded request verbs — includes Hinglish "milega", "chahiye", "dena", "dikhana" etc.
      const requestVerbs = lowerUserText.match(/\b(send|bhejo|dikhao|dkhou|dikhau|dekhna|dekhu|share|give|manga|show|want|show me|peek|view|milega|chahiye|dena|dikhana|bhejna|dikha|de|do|bhej)\b/);
      // Direct adult keyword check — if user uses ANY adult word, treat as photo request
      const isDirectAdultRequest = !!(lowerUserText.match(/\b(nude|nudes|nangi|naang|pussy|vagina|vegina|chut|boobs|ass|intimate|naked|xxx|18\+|adult|explicit|nipple|gaand|bur|boos|nanga|nunga)\b/));
      // Dynamic category match — check if ANY word in user query matches ANY category tag from stored images
      const userQueryWords = lowerUserText.split(/\s+/).filter(w => w.length > 2);
      const allStoredCategoryTags = privateImgs.flatMap(img => parseImgCategories(img.category));
      const hasDynamicCategoryMatch = userQueryWords.some(word => allStoredCategoryTags.includes(word));
      const hasRequestVerbs = lowerUserText.match(/\b(send|bhejo|dikhao|dkhou|dikhau|dekhna|dekhu|share|give|manga|show|want|show me|peek|view|milega|chahiye|dena|dikhana|bhejna|dikha|de|do|bhej|please)\b/);
      const isReactionOrCompliment = lowerUserText.match(/\b(nice|good|wow|beautiful|mast|badiya|badhiya|awesome|pretty|sundar|pyari|cute|superb|sweet|hot|sexy|pink|pura|pure|clean|soft|loving|look|looking|lag rhi|lag rahi)\b/);
      const isRequestingPhoto = !!(
        (photoNouns || (intimateNouns && requestVerbs) || isDirectAdultRequest || hasDynamicCategoryMatch) &&
        (!isReactionOrCompliment || hasRequestVerbs)
      );

      let attachedImageUrl = null;
      let attachedImageId = null;

      const pendingId = localStorage.getItem(`eveyka_pending_img_${userEmail}`);
      const isChutSizeQuery = lowerUserText.match(/\b(chut|hole|pussy|vagina)\b/) && lowerUserText.match(/\b(kitna|bara|bada|chota|size|shape|dikh)\b/);
      const isConfirmingPhoto = !!(pendingId && lowerUserText.match(/\b(haa|ha|yes|de do|dkhou|dikhao|bhejo|send|dikhau|dekhna|do|de|bhej|dena|dikha)\b/));
      
      const hasDesireWords = lowerUserText.match(/\b(mann|mn|dil|wanna|wish|desire|chahta|chahti|man)\b/);
      const isDesireOnly = !!(hasDesireWords && !lowerUserText.match(/\b(bhejo|send|dikhao|dkhou|dikhau|share|de|do|bhej|give|manga|show|please)\b/));
      
      if (isDesireOnly) {
        targetMatch = null;
      }
      
      // If the AI explicitly selected an image, we should definitely attach it.
      // Otherwise, check if user requested one.
      let shouldAttachPhoto = !!targetMatch || (isRequestingPhoto && !isChutSizeQuery && !isDesireOnly) || isConfirmingPhoto;

      if (!shouldAttachPhoto && pendingId) {
        localStorage.removeItem(`eveyka_pending_img_${userEmail}`);
      }

      if (shouldAttachPhoto && !targetMatch) {
        const sentImageIds = currentChatHistory.map(m => m.imageId).filter(Boolean);
        
        if (isConfirmingPhoto && pendingId) {
          const matched = privateImgs.find(img => img.id === pendingId);
          if (matched) {
            targetMatch = matched;
          }
          localStorage.removeItem(`eveyka_pending_img_${userEmail}`);
        }
        
        if (!targetMatch) {
          const { bestMatch, pendingMatch, replyMessagePatch } = selectPrivateImage(userText, privateImgs, sentImageIds);
          if (bestMatch) {
            targetMatch = bestMatch;
            if (replyMessagePatch) {
              replyText = `${replyMessagePatch}\n\n${replyText}`;
            }
          } else if (pendingMatch) {
            localStorage.setItem(`eveyka_pending_img_${userEmail}`, pendingMatch.id);
            if (replyMessagePatch) {
              replyText = replyMessagePatch;
            }
          }
        }
      }

      if (targetMatch) {
        attachedImageUrl = targetMatch.url;
        attachedImageId = targetMatch.id;
      } else if (isChutSizeQuery) {
        replyText = "chhoti si he hai dkhni hai kya ? 😉";
      }

      // Determine if selected image is 18+ adult
      const selectedImg = privateImgs.find(img => img.id === attachedImageId);
      const attachedIsAdult = selectedImg ? isAdultCategory(selectedImg.category) : false;

      // Split replyText into WhatsApp bubbles
      const rawLines = replyText.split(/(?<=[.?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
      const parts = [];
      for (const line of rawLines) {
        const words = line.split(/\s+/);
        if (words.length <= 50) {
          parts.push(line);
        } else {
          let currentChunk = [];
          for (const word of words) {
            currentChunk.push(word);
            if (currentChunk.length === 40) {
              parts.push(currentChunk.join(' ') + '...');
              currentChunk = [];
            }
          }
          if (currentChunk.length > 0) {
            parts.push(currentChunk.join(' '));
          }
        }
      }

      if (isMountedRef.current) {
        sendAIParts(parts.length > 0 ? parts : [replyText], attachedImageUrl, attachedImageId, attachedIsAdult, replyToTarget);
      } else {
        // If unmounted (user went back), instantly save the full AI reply to Firestore background
        const aiBubbles = (parts.length > 0 ? parts : [replyText]).map((partText, idx) => ({
          id: `ai-${Date.now()}-${Math.random()}-${idx}`,
          sender: 'ai',
          text: partText,
          imageUrl: idx === 0 ? (attachedImageUrl || null) : null,
          imageId: idx === 0 ? (attachedImageId || null) : null,
          viewOnce: idx === 0 ? (attachedImageUrl ? attachedIsAdult : false) : false,
          viewed: false,
          replyTo: idx === 0 ? replyToTarget : null,
          createdAt: new Date().toISOString()
        }));
        const finalHistory = [...currentChatHistory, ...aiBubbles];
        saveChatHistory(finalHistory);

        window.dispatchEvent(new CustomEvent('eveyka_background_reply', { 
          detail: { 
            text: parts[0] || replyText, 
            senderName: adminProfile.displayName || "Eveyka",
            avatarUrl: adminProfile.photoURL || "/default-avatar.png"
          } 
        }));
      }

    } catch (err) {
      if (err.name === 'AbortError') {
        return;
      }
      console.warn(`Round-robin attempt ${attemptCount} failed using model "${model}":`, err);
      
      // Update telemetry for model as failed
      await updateKeyTelemetry(keyObj.id, false, model);

      // Try the next active pair configuration recursively (with attemptCount incremented)
      getOpenRouterResponse(userText, activeKeys, 0, currentChatHistory, attemptCount + 1, currentRrIndex);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    // 10-message Ad Gate: after 10 messages, user watches a short 5s ad on /watch-ad
    if (chatAdCount >= CHAT_FREE_MSG_BATCH) {
      navigate('/watch-ad', {
        state: {
          type: 'chat_quota',
          returnTo: '/contact',
          title: 'Watch Short Ad to Continue Chatting',
          subtitle: `You sent ${CHAT_FREE_MSG_BATCH} free messages! Watch a quick 5s ad to unlock ${CHAT_FREE_MSG_BATCH} more free messages.`
        }
      });
      return;
    }

    const nextCount = incrementChatAdCount();
    setChatAdCount(nextCount);

    const userMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: inputText.trim(),
      createdAt: new Date().toISOString(),
      status: 'sent',
      replyTo: replyingToMessage ? {
        id: replyingToMessage.id,
        sender: replyingToMessage.sender,
        text: replyingToMessage.text
      } : null
    };

    setReplyingToMessage(null);

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    saveChatHistory(updatedMessages);
    playOutgoingSound();
    setInputText('');
    setIsTyping(false);

    const activeKeys = keysList.filter(k => k.status === 'active');

    // --- Human-like timing logic ---
    // Check if conversation is "active" (last AI reply within 2 minutes = she's already in chat)
    const now = Date.now();
    const recentMsgs = messagesRef.current;
    const lastAiMsg = [...recentMsgs].reverse().find(m => m.sender === 'ai');
    const lastAiTime = lastAiMsg ? new Date(lastAiMsg.createdAt).getTime() : 0;
    const isActiveConvo = (now - lastAiTime) < 2 * 60 * 1000; // within 2 minutes

    // Delivered: 1–10s normally, 0.5–3s if active
    const deliveredDelay = isActiveConvo
      ? 500 + Math.random() * 2500          // 0.5s – 3s
      : 1000 + Math.random() * 9000;        // 1s – 10s

    // Seen: 1–5s normally, 0.5–2s if active
    const seenDelay = isActiveConvo
      ? 500 + Math.random() * 1500          // 0.5s – 2s
      : 1000 + Math.random() * 4000;        // 1s – 5s

    // Simulate messaging pipeline:
    // 1. Single Tick — instantly on send (status: 'sent' already set above)
    // 2. Double Tick (delivered)
    setTimeout(() => {
      const currentMsgs = messagesRef.current;
      const deliveredHistory = currentMsgs.map(m => m.id === userMessage.id ? { ...m, status: 'delivered' } : m);
      setMessages(deliveredHistory);
      saveChatHistory(deliveredHistory);

      // 3. Seen (blue ticks)
      setTimeout(() => {
        const currentMsgs2 = messagesRef.current;
        const readHistory = currentMsgs2.map(m => m.id === userMessage.id ? { ...m, status: 'read' } : m);
        setMessages(readHistory);
        saveChatHistory(readHistory);

        // Eveyka starts typing
        setIsTyping(true);

        // Fetch AI Response
        if (activeKeys.length > 0) {
          getOpenRouterResponse(userMessage.text, activeKeys, 0, readHistory);
        } else {
          // Offline fallback: check if they asked for photo
          const lower = userMessage.text.toLowerCase();
          const photoNouns = lower.match(/\b(photo|image|pic|selfie|nude|nudes|nangi|naang|tasveer|dp|avatar|picture|full body|body|snap|reel|clip)\b/);
          const intimateNouns = lower.match(/\b(vagina|vegina|pussy|chut|boobs|ass|body|face|shakl|chehra|nipple|nipples|boob|gaand|bur|boos|hot|sexy)\b/);
          const requestVerbs = lower.match(/\b(send|bhejo|dikhao|dkhou|dikhau|dekhna|dekhu|share|give|manga|show|want|show me|peek|view|milega|chahiye|dena|dikhana|bhejna|dikha|de|do|bhej)\b/);
          const isDirectAdultRequest = !!(lower.match(/\b(nude|nudes|nangi|naang|pussy|vagina|vegina|chut|boobs|ass|intimate|naked|xxx|18\+|adult|explicit|nipple|gaand|bur|boos|nanga|nunga)\b/));
          const hasRequestVerbs = lower.match(/\b(send|bhejo|dikhao|dkhou|dikhau|dekhna|dekhu|share|give|manga|show|want|show me|peek|view|milega|chahiye|dena|dikhana|bhejna|dikha|de|do|bhej|please)\b/);
          const isReactionOrCompliment = lower.match(/\b(nice|good|wow|beautiful|mast|badiya|badhiya|awesome|pretty|sundar|pyari|cute|superb|sweet|hot|sexy|pink|pura|pure|clean|soft|loving|look|looking|lag rhi|lag rahi)\b/);
          const isRequestingPhoto = !!(
            (photoNouns || (intimateNouns && requestVerbs) || isDirectAdultRequest) &&
            (!isReactionOrCompliment || hasRequestVerbs)
          );

          let attachedImageUrl = null;
          let attachedImageId = null;
          let replyMessagePatch = null;
          let attachedIsAdult = false;
          
          const pendingId = localStorage.getItem(`eveyka_pending_img_${userEmail}`);
          const isChutSizeQuery = lower.match(/\b(chut|hole|pussy|vagina)\b/) && lower.match(/\b(kitna|bara|bada|chota|size|shape|dikh)\b/);
          const isConfirmingPhoto = !!(pendingId && lower.match(/\b(haa|ha|yes|de do|dkhou|dikhao|bhejo|send|dikhau|dekhna|do|de|bhej|dena|dikha)\b/));
          const hasDesireWords = lower.match(/\b(mann|mn|dil|wanna|wish|desire|chahta|chahti|man)\b/);
          const isDesireOnly = !!(hasDesireWords && !lower.match(/\b(bhejo|send|dikhao|dkhou|dikhau|share|de|do|bhej|give|manga|show|please)\b/));
          let shouldAttachPhoto = (isRequestingPhoto && !isChutSizeQuery && !isDesireOnly) || isConfirmingPhoto;

          // Enforce the "flow flow mai do" logic for 18+ images/nudes:
          const targetCategory = getRequestedCategory(userMessage.text);
          const isNudeRequest = targetCategory === 'adult';
          let isFirstNudeTease = false;
          const isFriend = relationship !== 'Wife' && relationship !== 'Girlfriend';

          if (isNudeRequest && shouldAttachPhoto && isFriend) {
            const nudeRequestedBefore = localStorage.getItem(`eveyka_nude_requested_${userEmail}`) === 'true';
            if (!nudeRequestedBefore) {
              shouldAttachPhoto = false;
              isFirstNudeTease = true;
              localStorage.setItem(`eveyka_nude_requested_${userEmail}`, 'true');
            } else {
              localStorage.removeItem(`eveyka_nude_requested_${userEmail}`);
            }
          }
          // Wife and Girlfriend: always send immediately
          if (isNudeRequest && !isFriend) {
            localStorage.removeItem(`eveyka_nude_requested_${userEmail}`);
          }

          if (!shouldAttachPhoto && pendingId) {
            localStorage.removeItem(`eveyka_pending_img_${userEmail}`);
          }

          // If we are intercepting nudes to build a conversational flow on the first request:
          if (isFirstNudeTease) {
            setTimeout(() => {
              const replyParts = ["abhi nahi yaar, baad mein click karke dungi na 😉"];
              setIsTyping(false);
              const aiMessages = replyParts.map((partText, idx) => ({
                id: `ai-${Date.now()}-${idx}`,
                sender: 'ai',
                text: partText,
                createdAt: new Date().toISOString()
              }));
              const finalHistory = [...readHistory, ...aiMessages];
              setMessages(finalHistory);
              saveChatHistory(finalHistory);
              playIncomingSound();
            }, 1000 + Math.random() * 1000);
            return;
          }

          if (shouldAttachPhoto) {
            let privateImgs = [];
            try {
              const cachedPrivate = localStorage.getItem('eveyka_private_images');
              if (cachedPrivate) {
                privateImgs = JSON.parse(cachedPrivate);
              }
            } catch {}
            
            if (privateImgs.length > 0) {
              const sentImageIds = readHistory.map(m => m.imageId).filter(Boolean);
              let targetMatch = null;
              
              if (isConfirmingPhoto && pendingId) {
                const matched = privateImgs.find(img => img.id === pendingId);
                if (matched) {
                  targetMatch = matched;
                }
                localStorage.removeItem(`eveyka_pending_img_${userEmail}`);
              }
              
              if (!targetMatch) {
                const { bestMatch, pendingMatch, replyMessagePatch: patch } = selectPrivateImage(userMessage.text, privateImgs, sentImageIds);
                if (bestMatch) {
                  targetMatch = bestMatch;
                } else if (pendingMatch) {
                  // Save as pending for the next turn confirmation
                  localStorage.setItem(`eveyka_pending_img_${userEmail}`, pendingMatch.id);
                }
                replyMessagePatch = patch;
              }
              
              if (targetMatch) {
                attachedImageUrl = targetMatch.url;
                attachedImageId = targetMatch.id;
                attachedIsAdult = isAdultCategory(targetMatch.category);
              }
            }
          }

          let fallbackParts = getAIResponseParts(userMessage.text);
          if (isChutSizeQuery && !isConfirmingPhoto) {
            fallbackParts = ["chhoti si he hai dkhni hai kya ? 😉"];
          } else if (replyMessagePatch && !attachedImageUrl) {
            fallbackParts = [replyMessagePatch];
          } else if (attachedImageUrl) {
            if (replyMessagePatch) {
              fallbackParts = [replyMessagePatch, ...fallbackParts];
            } else {
              fallbackParts = [
                "Arey! Tumne manga aur maine bhej diya 🥰",
                "Ye lo ek special view-once photo tumhare liye! Ek hi baar dekh paoge, toh dhyaan se dekhna 😉"
              ];
            }
          }

          // Use unreplied messages detection for offline fallback
          const unrepliedOffline = [];
          for (let i = readHistory.length - 1; i >= 0; i--) {
            if (readHistory[i].sender === 'ai') break;
            if (readHistory[i].sender === 'user') {
              unrepliedOffline.unshift(readHistory[i]);
            }
          }
          let replyToTargetOffline = null;
          if (userMessage.replyTo) {
            replyToTargetOffline = {
              id: userMessage.id,
              sender: 'user',
              text: userMessage.text
            };
          } else if (unrepliedOffline.length >= 2) {
            const lastMsg = unrepliedOffline[unrepliedOffline.length - 1];
            replyToTargetOffline = {
              id: lastMsg.id,
              sender: 'user',
              text: lastMsg.text
            };
          }

          // Use human-like dynamic typing speed for offline too
          const firstPart = fallbackParts[0] || '';
          const typingSpeedDelay = isActiveConvo
            ? Math.max(800, Math.min(2500, firstPart.length * 28))   // active: faster typing
            : Math.max(1200, Math.min(4000, firstPart.length * 45)); // fresh: normal typing
          setTimeout(() => {
            sendAIParts(fallbackParts, attachedImageUrl, attachedImageId, attachedIsAdult, replyToTargetOffline);
          }, typingSpeedDelay);
        }
      }, seenDelay);
    }, deliveredDelay);
  };

  if (showSettings) {
    return (
      <div 
        className="page-transition"
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: 'linear-gradient(135deg, rgba(18, 20, 30, 0.95) 0%, rgba(10, 11, 16, 0.98) 100%)',
          boxSizing: 'border-box',
          position: 'relative'
        }}
      >
        {/* Settings Header bar */}
        <div style={{
          margin: '12px 16px 8px',
          height: '48px',
          background: 'rgba(10, 11, 16, 0.75)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '24px',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
          zIndex: 10
        }}>
          <button 
            onClick={() => setShowSettings(false)}
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              transition: 'all 0.2s ease',
              marginRight: '12px',
              flexShrink: 0
            }}
          >
            <ArrowLeft size={16} />
          </button>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>Chat Customization</span>
            <span style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>Modify your vibe with Eveyka</span>
          </div>
        </div>

        {/* Settings Body */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none'
        }}>
          {/* Section 1: Dynamic Relationship Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)', letterSpacing: '1px', textTransform: 'uppercase' }}>
              Current Relationship Status
            </span>
            <div style={{
              padding: '16px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.05) 0%, rgba(157, 78, 221, 0.05) 100%)',
              border: '1px solid rgba(255, 0, 127, 0.15)',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              color: '#fff'
            }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'rgba(255, 0, 127, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-pink)',
                flexShrink: 0
              }}>
                {relationship === 'Wife' ? <Sparkles size={18} /> : relationship === 'Girlfriend' ? <Heart size={18} fill="var(--accent-pink)" /> : <Smile size={20} />}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <span style={{ fontSize: '14px', fontWeight: '800' }}>
                  {relationship === 'Wife' ? 'Wife' : relationship === 'Girlfriend' ? 'Girlfriend' : 'New Acquaintance'}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {relationship === 'Wife' 
                    ? 'Devoted, deeply caring, and intimate wife vibe. High trust, care, and comfort.' 
                    : relationship === 'Girlfriend' 
                      ? 'Romantic, sweet, and playful girlfriend vibe. Built from your chat interaction.' 
                      : 'You are currently building a connection with Eveyka. Chat naturally to develop your relationship!'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Conversational Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
            <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)', letterSpacing: '1px', textTransform: 'uppercase' }}>
              Manage Conversation
            </span>
            <button
              onClick={() => {
                if (window.confirm("Are you sure you want to clear the entire chat history? This cannot be undone.")) {
                  handleClearChat();
                  triggerLocalToast("Chat history deleted successfully!");
                }
              }}
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: '16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                transition: 'all 0.2s ease',
                background: 'rgba(255, 0, 127, 0.03)',
                border: '1px solid rgba(255, 0, 127, 0.15)',
                color: '#fff'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 0, 127, 0.06)';
                e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 0, 127, 0.03)';
                e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.15)';
              }}
            >
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'rgba(255, 0, 127, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-pink)',
                flexShrink: 0
              }}>
                <Trash2 size={18} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--accent-pink)' }}>Clear Chat History</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Deletes all messages and restarts the chat with Eveyka.
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Local Toast notification */}
        {showToast && (
          <div style={{
            position: 'absolute',
            bottom: '40px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(10, 11, 16, 0.95)',
            border: '1px solid var(--accent-pink)',
            boxShadow: 'var(--shadow-neon-pink)',
            borderRadius: '20px',
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            zIndex: 1000,
            animation: 'chatBubbleFadeIn 0.3s ease forwards'
          }}>
            <CheckCircle2 size={14} style={{ color: 'var(--accent-pink)' }} />
            <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#fff' }}>{toastMsg}</span>
          </div>
        )}
      </div>
    );
  }

  // 2. Render Active Fullscreen Premium Chat Workspace
  return (
    <div 
      className="page-transition"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: `${viewportHeight}px`,
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(135deg, rgba(18, 20, 30, 0.95) 0%, rgba(10, 11, 16, 0.98) 100%)',
        boxSizing: 'border-box',
        overflow: 'hidden',
        zIndex: 100
      }}
    >
      <style>{`
        .reply-btn {
          opacity: 0;
          transition: all 0.2s ease-in-out;
        }
        .chat-message-group:hover .reply-btn {
          opacity: 1 !important;
          color: rgba(255, 255, 255, 0.7) !important;
        }
        .reply-btn:hover {
          background: rgba(255, 255, 255, 0.1) !important;
          transform: scale(1.1);
        }
        .highlight-msg {
          animation: pulse-highlight 1.5s ease-in-out;
        }
        @keyframes pulse-highlight {
          0% { background-color: rgba(157, 78, 221, 0.4); }
          100% { background-color: transparent; }
        }
        /* Hide default search input cancel/clear button */
        #eveyka_chat_user_message_input::-webkit-search-cancel-button,
        #eveyka_chat_user_message_input::-webkit-search-decoration,
        #eveyka_chat_user_message_input::-webkit-search-results-button,
        #eveyka_chat_user_message_input::-webkit-search-results-decoration {
          display: none;
          -webkit-appearance: none;
          appearance: none;
        }
      `}</style>
      {/* Premium Chat Container */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        flex: 1,
        overflow: 'hidden',
        position: 'relative'
      }}>
        {/* Header bar (Click to open settings) */}
        <div 
          onClick={() => setShowSettings(true)}
          style={{
            margin: '12px 16px 8px',
            height: '48px',
            background: 'rgba(10, 11, 16, 0.75)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '24px',
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
            zIndex: 10,
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
            flexShrink: 0
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(20, 22, 32, 0.85)'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(10, 11, 16, 0.75)'}
        >
          {/* Circular Glassmorphic Back Button */}
          <button 
            onClick={(e) => { e.stopPropagation(); onBack(); }}
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              transition: 'all 0.2s ease',
              marginRight: '10px',
              flexShrink: 0
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#fff';
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
              e.currentTarget.style.borderColor = 'rgba(255, 0, 127, 0.25)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            }}
          >
            <ArrowLeft size={16} />
          </button>

          {/* User Profile Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
            <div style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
              padding: '1.5px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
              flexShrink: 0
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
                  objectFit: 'cover',
                  border: '1.2px solid #0d0f17',
                  boxSizing: 'border-box'
                }} 
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{adminProfile.displayName}</span>
                <CheckCircle2 size={12} style={{ color: 'var(--accent-pink)', fill: 'rgba(255, 0, 127, 0.15)', flexShrink: 0 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                {isTyping ? (
                  <>
                    <span className="pulse-active" style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent-pink)', boxShadow: '0 0 8px var(--accent-pink)', flexShrink: 0 }} />
                    <span className="pulse-active" style={{ fontSize: '9px', color: 'var(--accent-pink)', fontWeight: '800', textTransform: 'lowercase', letterSpacing: '0.4px', whiteSpace: 'nowrap' }}>typing...</span>
                  </>
                ) : (
                  <>
                    <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#39ff14', boxShadow: '0 0 8px #39ff14', flexShrink: 0 }} />
                    <span style={{ fontSize: '9px', color: '#39ff14', fontWeight: '800', textTransform: 'lowercase', letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>
                      online
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Header Action Buttons (Free Status Pill & Audio Call) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: '4px', marginLeft: '6px', flexShrink: 0 }}>
            {/* Free Messages Counter / Watch Ad Pill */}
            <div 
              onClick={(e) => {
                e.stopPropagation();
                if (chatAdCount >= CHAT_FREE_MSG_BATCH) {
                  navigate('/watch-ad', {
                    state: {
                      type: 'chat_quota',
                      returnTo: '/contact',
                      title: 'Watch Short Ad to Continue Chatting',
                      subtitle: `You sent ${CHAT_FREE_MSG_BATCH} free messages! Watch a quick 5s ad to unlock ${CHAT_FREE_MSG_BATCH} more free messages.`
                    }
                  });
                } else {
                  triggerLocalToast(`✨ ${CHAT_FREE_MSG_BATCH - chatAdCount} free messages left before next 5s ad!`);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '16px',
                background: chatAdCount >= CHAT_FREE_MSG_BATCH
                  ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(236, 72, 153, 0.22))'
                  : 'rgba(16, 185, 129, 0.14)',
                border: chatAdCount >= CHAT_FREE_MSG_BATCH
                  ? '1px solid rgba(245, 158, 11, 0.5)'
                  : '1px solid rgba(16, 185, 129, 0.35)',
                color: chatAdCount >= CHAT_FREE_MSG_BATCH ? '#fbbf24' : '#10b981',
                fontSize: '10px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <Sparkles size={11} />
              <span>
                {chatAdCount >= CHAT_FREE_MSG_BATCH
                  ? 'WATCH AD (+10)'
                  : `${CHAT_FREE_MSG_BATCH - chatAdCount}/${CHAT_FREE_MSG_BATCH} FREE`}
              </span>
            </div>

            {/* Audio Call Button (Free for all) */}
            <button 
              onClick={(e) => { 
                e.stopPropagation(); 
                setIsAudioCallOpen(true);
              }}
              style={{
                background: 'rgba(0, 240, 255, 0.08)',
                border: '1px solid rgba(0, 240, 255, 0.2)',
                color: 'var(--accent-cyan)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                transition: 'all 0.2s ease',
                padding: 0,
                position: 'relative'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--accent-cyan)';
                e.currentTarget.style.color = '#000';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(0, 240, 255, 0.08)';
                e.currentTarget.style.color = 'var(--accent-cyan)';
              }}
              title="Start Free Audio Call"
            >
              <Phone size={15} />
            </button>
          </div>
        </div>

        {/* Compact Ad Banner inside Chat */}
        <div style={{ padding: '4px 12px 0', background: 'rgba(8, 9, 13, 0.96)' }}>
          <AdSenseBanner variant="compact" style={{ margin: 0 }} />
        </div>

        {/* Messages list */}
        <div 
          ref={chatScrollRef}
          onScroll={handleChatScroll}
          className="chat-messages-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 20px 80px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            background: 'radial-gradient(rgba(255, 255, 255, 0.02) 1.5px, transparent 1.5px) 0 0 / 24px 24px, linear-gradient(135deg, rgba(14, 16, 25, 0.96) 0%, rgba(8, 9, 13, 0.99) 100%)'
          }}
        >
          {messages.map((msg, index) => {
            const formattedTime = (() => {
              try {
                return new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
              } catch {
                return '';
              }
            })();

            // Free Message Limit Alert Banner
            if (msg.isLimitWarning) {
              return (
                <div 
                  key={msg.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    margin: '10px 0',
                    width: '100%'
                  }}
                >
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(236, 72, 153, 0.12))',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: '18px',
                    padding: '12px 18px',
                    backdropFilter: 'blur(10px)',
                    boxShadow: '0 6px 20px rgba(245, 158, 11, 0.15)',
                    textAlign: 'center',
                    maxWidth: '340px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={18} style={{ color: '#fbbf24' }} />
                      <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>Daily Limit Reached</span>
                    </div>
                    <span style={{ fontSize: '11.5px', color: '#e5e7eb', lineHeight: '1.4' }}>
                      {msg.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerLocalToast('All messages are now free!')}
                      style={{
                        marginTop: '4px',
                        padding: '6px 16px',
                        borderRadius: '20px',
                        border: 'none',
                        background: 'linear-gradient(135deg, var(--accent-pink), var(--accent-purple))',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Sparkles size={14} /> Continue Free
                    </button>
                  </div>
                </div>
              );
            }

            // Voice Call Log Badge (WhatsApp/Instagram Style)
            if (msg.isCallLog) {
              return (
                <div 
                  key={msg.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    margin: '6px 0',
                    width: '100%'
                  }}
                >
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    backdropFilter: 'blur(8px)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                  }}>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: 'rgba(0, 240, 255, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent-cyan)'
                    }}>
                      <Phone size={12} />
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>Voice Call</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>• {msg.durationText || 'Ended'}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '4px' }}>{formattedTime}</span>
                  </div>
                </div>
              );
            }

            const isAI = msg.sender === 'ai';
            const hasAIReplied = messages.slice(index + 1).some(m => m.sender === 'ai');
            const showBlueTicks = hasAIReplied && !isTyping;

            return (
              <div 
                key={msg.id}
                id={`msg-${msg.id}`}
                className="chat-message-group"
                style={{
                  display: 'flex',
                  justifyContent: isAI ? 'flex-start' : 'flex-end',
                  gap: '10px',
                  alignItems: 'flex-end',
                  maxWidth: '85%',
                  alignSelf: isAI ? 'flex-start' : 'flex-end',
                  position: 'relative'
                }}
              >
                {isAI && (
                  <div style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
                    padding: '1px',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <img 
                      src={adminProfile.photoURL || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80'}
                      alt="Avatar"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80';
                      }}
                      style={{ width: '100%', height: '100%', borderRadius: '50%', border: '1.2px solid #0d0f17' }}
                    />
                  </div>
                )}
                
                {/* Reply button (WhatsApp style) */}
                <button 
                  type="button"
                  className="reply-btn"
                  onClick={() => setReplyingToMessage(msg)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255, 255, 255, 0.3)',
                    cursor: 'pointer',
                    padding: '4px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    alignSelf: 'center',
                    order: isAI ? 2 : -1,
                    transition: 'all 0.2s',
                    flexShrink: 0
                  }}
                  title="Reply"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
                </button>

                <div 
                  className="chat-bubble-animate"
                  style={{
                    background: isAI ? 'rgba(157, 78, 221, 0.08)' : 'linear-gradient(135deg, var(--accent-pink) 0%, var(--accent-purple) 100%)',
                    border: isAI ? '1px solid rgba(157, 78, 221, 0.15)' : 'none',
                    borderRadius: isAI ? '18px 18px 18px 4px' : '18px 18px 4px 18px',
                    padding: msg.imageUrl ? '8px' : '10px 14px',
                    color: '#fff',
                    fontSize: '13.5px',
                    lineHeight: '1.45',
                    boxShadow: isAI ? '0 0 15px rgba(157, 78, 221, 0.05)' : '0 4px 12px rgba(255, 0, 127, 0.15)',
                    wordBreak: 'break-word',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    position: 'relative'
                  }}
                >
                  {/* Quoted Reply Box (WhatsApp style) */}
                  {msg.replyTo && (
                    <div 
                      onClick={() => {
                        const targetElement = document.getElementById(`msg-${msg.replyTo.id}`);
                        if (targetElement) {
                          targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          targetElement.classList.add('highlight-msg');
                          setTimeout(() => targetElement.classList.remove('highlight-msg'), 1500);
                        }
                      }}
                      style={{
                        background: isAI ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.18)',
                        borderLeft: `3px solid ${msg.replyTo.sender === 'ai' ? 'var(--accent-pink)' : 'var(--accent-cyan)'}`,
                        borderRadius: '6px',
                        padding: '6px 10px',
                        marginBottom: '4px',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        userSelect: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        maxWidth: '100%',
                        opacity: 0.95,
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ 
                        fontWeight: '850', 
                        color: msg.replyTo.sender === 'ai' ? 'var(--accent-pink)' : 'var(--accent-cyan)',
                        fontSize: '10.5px',
                        letterSpacing: '0.2px'
                      }}>
                        {msg.replyTo.sender === 'ai' ? (adminProfile.displayName || 'Eveyka AI') : 'You'}
                      </span>
                      <span style={{ 
                        color: '#ddd', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis', 
                        whiteSpace: 'nowrap',
                        display: 'block'
                      }}>
                        {msg.replyTo.text}
                      </span>
                    </div>
                  )}
                  {msg.imageUrl && (
                    msg.viewOnce ? (
                      !msg.viewed ? (
                        // 📸 View Once Unread Pill (WhatsApp style)
                        <div 
                          onClick={() => handleOpenViewOnce(msg)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            background: 'linear-gradient(135deg, rgba(0,240,255,0.08) 0%, rgba(157,78,221,0.1) 100%)',
                            border: '1px solid rgba(0, 240, 255, 0.25)',
                            padding: '10px 14px',
                            borderRadius: '14px',
                            cursor: 'pointer',
                            userSelect: 'none',
                            transition: 'all 0.2s ease',
                            width: 'fit-content',
                            boxShadow: '0 0 12px rgba(0,240,255,0.08)'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(0,240,255,0.14) 0%, rgba(157,78,221,0.16) 100%)';
                            e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.45)';
                            e.currentTarget.style.transform = 'scale(1.02)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(0,240,255,0.08) 0%, rgba(157,78,221,0.1) 100%)';
                            e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.25)';
                            e.currentTarget.style.transform = 'scale(1)';
                          }}
                        >
                          {/* Circle icon with animated ring */}
                          <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, rgba(0,240,255,0.18), rgba(157,78,221,0.18))',
                            border: '2px solid rgba(0,240,255,0.4)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--accent-cyan)',
                            flexShrink: 0,
                            boxShadow: '0 0 10px rgba(0,240,255,0.2)'
                          }}>
                            <Eye size={16} strokeWidth={2} />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '-0.1px' }}>Photo</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{
                                width: '5px', height: '5px', borderRadius: '50%',
                                background: 'var(--accent-cyan)',
                                boxShadow: '0 0 6px var(--accent-cyan)',
                                animation: 'dot-blink 1.8s infinite both'
                              }} />
                              <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', fontWeight: '700', letterSpacing: '0.3px' }}>TAP TO VIEW • ONCE ONLY</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // 👁️‍🗨️ Already Viewed State
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                          padding: '8px 12px',
                          borderRadius: '12px',
                          userSelect: 'none',
                          width: 'fit-content'
                        }}>
                          <EyeOff size={14} style={{ color: 'rgba(255,255,255,0.25)' }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                            <span style={{ fontSize: '12px', fontWeight: '700', color: 'rgba(255,255,255,0.3)' }}>Photo</span>
                            <span style={{ fontSize: '9.5px', fontWeight: '600', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.3px' }}>OPENED</span>
                          </div>
                        </div>
                      )
                    ) : (
                      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '12px' }}>
                        <img 
                          src={msg.imageUrl} 
                          alt="Attachment" 
                          style={{
                            maxWidth: '100%',
                            maxHeight: '260px',
                            borderRadius: '12px',
                            objectFit: 'cover',
                            cursor: 'pointer',
                            display: 'block',
                            filter: ((msg.isBlurred || msg.isVipLocked) && !adUnlockedMsgIds.includes(msg.id)) ? 'blur(20px) brightness(0.6)' : 'none',
                            transform: ((msg.isBlurred || msg.isVipLocked) && !adUnlockedMsgIds.includes(msg.id)) ? 'scale(1.08)' : 'none',
                            transition: 'all 0.3s ease'
                          }}
                          onClick={() => {
                            if ((msg.isBlurred || msg.isVipLocked) && !adUnlockedMsgIds.includes(msg.id)) {
                              navigate('/watch-ad', {
                                state: {
                                  type: 'chat_photo',
                                  id: msg.id,
                                  returnTo: '/contact',
                                  title: 'Unlock HD Photo Free',
                                  subtitle: 'Watch this short 5s ad to view this photo for free!'
                                }
                              });
                            } else {
                              window.open(msg.imageUrl, '_blank');
                            }
                          }}
                        />
                        {((msg.isBlurred || msg.isVipLocked) && !adUnlockedMsgIds.includes(msg.id)) && (
                          <div 
                            onClick={() =>
                              navigate('/watch-ad', {
                                state: {
                                  type: 'chat_photo',
                                  id: msg.id,
                                  returnTo: '/contact',
                                  title: 'Unlock HD Photo Free',
                                  subtitle: 'Watch this short 5s ad to view this photo for free!'
                                }
                              })
                            }
                            style={{
                              position: 'absolute',
                              inset: 0,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '12px',
                              background: 'rgba(0, 0, 0, 0.45)',
                              backdropFilter: 'blur(4px)',
                              cursor: 'pointer',
                              textAlign: 'center',
                              gap: '6px'
                            }}
                          >
                            <div style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              boxShadow: '0 0 14px rgba(245, 158, 11, 0.6)'
                            }}>
                              <Sparkles size={18} />
                            </div>
                            <span style={{ fontSize: '12px', fontWeight: '800', color: '#fff' }}>Exclusive Photo (Free)</span>
                            <span style={{ fontSize: '10px', color: '#fbbf24', maxWidth: '180px' }}>
                              Watch a short 5s ad to view this HD photo for free
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate('/watch-ad', {
                                  state: {
                                    type: 'chat_photo',
                                    id: msg.id,
                                    returnTo: '/contact',
                                    title: 'Unlock HD Photo Free',
                                    subtitle: 'Watch this short 5s ad to view this photo for free!'
                                  }
                                });
                              }}
                              style={{
                                marginTop: '4px',
                                padding: '4px 12px',
                                borderRadius: '12px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #f59e0b, #ec4899)',
                                color: '#fff',
                                fontSize: '11px',
                                fontWeight: '800',
                                cursor: 'pointer',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                              }}
                            >
                              Watch Ad to Unlock
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  )}
                  {msg.text && <span style={{ padding: msg.imageUrl ? '2px 4px' : '0' }}>{msg.text}</span>}
                  
                  {/* Bubble Footer: Timestamp and Read checkmarks */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: '4px',
                    marginTop: '2px',
                    fontSize: '9px',
                    color: 'rgba(255, 255, 255, 0.45)',
                    alignSelf: 'flex-end',
                    lineHeight: 1,
                    userSelect: 'none'
                  }}>
                    <span>{formattedTime}</span>
                    {!isAI && (() => {
                      const status = msg.status || 'read';
                      const isRead = status === 'read' || showBlueTicks;
                      const tickText = status === 'sent' ? '✓' : '✓✓';
                      return (
                        <span style={{ 
                          color: isRead ? 'var(--accent-cyan)' : 'rgba(255, 255, 255, 0.3)',
                          fontSize: '11px',
                          fontWeight: '700',
                          letterSpacing: status === 'sent' ? '0' : '-1.5px',
                          marginLeft: '2px'
                        }}>
                          {tickText}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', alignSelf: 'flex-start' }}>
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
                padding: '1px',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <img 
                  src={adminProfile.photoURL}
                  alt="Avatar"
                  style={{ width: '100%', height: '100%', borderRadius: '50%', border: '1.2px solid #0d0f17' }}
                />
              </div>
              <div style={{
                background: 'rgba(157, 78, 221, 0.08)',
                border: '1px solid rgba(157, 78, 221, 0.15)',
                borderRadius: '18px 18px 18px 4px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                height: '32px',
                boxSizing: 'border-box'
              }}>
                <span className="dot-blink" style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#fff', animation: 'dot-blink 1.4s infinite both' }} />
                <span className="dot-blink" style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#fff', animation: 'dot-blink 1.4s infinite both 0.2s' }} />
                <span className="dot-blink" style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#fff', animation: 'dot-blink 1.4s infinite both 0.4s' }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Floating Scroll to Bottom Arrow Button */}
        {showScrollButton && (
          <button
            type="button"
            onClick={scrollToBottom}
            style={{
              position: 'absolute',
              bottom: '80px',
              right: '24px',
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'rgba(15, 17, 26, 0.85)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 20,
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.borderColor = 'var(--accent-pink)';
              e.currentTarget.style.color = 'var(--accent-pink)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
              e.currentTarget.style.color = '#fff';
            }}
          >
            <ChevronDown size={18} strokeWidth={2.5} />
          </button>
        )}

        {/* Reply preview box (WhatsApp style) */}
        {replyingToMessage && (
          <div style={{
            position: 'absolute',
            bottom: '64px',
            left: '16px',
            right: '16px',
            background: 'rgba(15, 17, 26, 0.95)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderBottom: 'none',
            borderRadius: '16px 16px 0 0',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            zIndex: 9,
            boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.4)',
            boxSizing: 'border-box',
            borderLeft: `4px solid ${replyingToMessage.sender === 'ai' ? 'var(--accent-pink)' : 'var(--accent-cyan)'}`
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden', flex: 1, textAlign: 'left' }}>
              <span style={{ 
                fontSize: '11px', 
                fontWeight: '800', 
                color: replyingToMessage.sender === 'ai' ? 'var(--accent-pink)' : 'var(--accent-cyan)'
              }}>
                Replying to {replyingToMessage.sender === 'ai' ? (adminProfile.displayName || 'Eveyka AI') : 'You'}
              </span>
              <span style={{ 
                fontSize: '12px', 
                color: '#ddd',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: 'block'
              }}>
                {replyingToMessage.text || (replyingToMessage.imageUrl ? 'Photo' : '')}
              </span>
            </div>
            <button 
              type="button"
              onClick={() => setReplyingToMessage(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#999',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#999'}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        )}

        {/* Input Bar Form - Floating Island style */}
        <form onSubmit={handleSendMessage} autoComplete="off" style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          right: '16px',
          background: 'rgba(15, 17, 26, 0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: replyingToMessage ? '0 0 24px 24px' : '24px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          height: '48px',
          padding: '0 6px 0 16px',
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
          zIndex: 10,
          boxSizing: 'border-box'
        }}>
          <input 
            type="search"
            role="searchbox"
            id="eveyka_chat_user_message_input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onFocus={() => {
              window.scrollTo(0, 0);
              setTimeout(() => {
                scrollToBottom();
                window.scrollTo(0, 0);
              }, 150);
            }}
            placeholder="Ask Eveyka AI something..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            inputMode="text"
            enterKeyHint="send"
            data-lpignore="true"
            data-1p-ignore="true"
            data-google-ignore-autofill="true"
            data-form-type="other"
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              color: '#ffffff',
              WebkitTextFillColor: '#ffffff',
              caretColor: '#ffffff',
              fontSize: '16px',
              fontWeight: '500',
              outline: 'none',
              height: '100%',
              opacity: 1,
              WebkitOpacity: 1
            }}
          />
          <button 
            type="button"
            onClick={startVoiceInput}
            title={isListening ? "Listening... (Click to Stop)" : "Voice Typing (Click to Speak)"}
            style={{
              background: isListening ? 'rgba(255, 0, 127, 0.25)' : 'rgba(255,255,255,0.05)',
              border: isListening ? '1px solid var(--accent-pink)' : 'none',
              color: isListening ? 'var(--accent-pink)' : 'var(--text-secondary)',
              cursor: 'pointer',
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              flexShrink: 0,
              boxShadow: isListening ? '0 0 12px var(--accent-pink)' : 'none'
            }}
          >
            {isListening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
          <button 
            type="submit"
            disabled={!inputText.trim()}
            style={{
              background: inputText.trim() ? 'linear-gradient(45deg, var(--accent-pink), var(--accent-purple))' : 'rgba(255,255,255,0.05)',
              border: 'none',
              color: '#fff',
              cursor: inputText.trim() ? 'pointer' : 'default',
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              opacity: inputText.trim() ? 1 : 0.5,
              flexShrink: 0
            }}
          >
            <Send size={14} fill={inputText.trim() ? "#fff" : "none"} />
          </button>
        </form>
      </div>

      {/* ====== Fullscreen View Once Overlay (UPGRADED) ====== */}
      {viewOnceActiveUrl && (
        <div 
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(6, 7, 12, 0.97)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            userSelect: 'none',
            animation: 'chatBubbleFadeIn 0.25s ease forwards'
          }}
        >
          {/* Top bar: timer pill + close */}
          <div style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            right: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 10
          }}>
            {/* Left: Lock label */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '20px',
              padding: '6px 12px'
            }}>
              <Lock size={11} style={{ color: 'var(--accent-cyan)' }} />
              <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--accent-cyan)', letterSpacing: '0.5px', textTransform: 'uppercase' }}>View Once</span>
            </div>

            {/* Right: Close button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {/* Close button */}
              <button
                onClick={handleCloseViewOnce}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  color: '#fff',
                  width: '34px', height: '34px',
                  borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  flexShrink: 0
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,0,127,0.15)'; e.currentTarget.style.borderColor = 'rgba(255,0,127,0.3)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
              >
                <EyeOff size={15} />
              </button>
            </div>
          </div>

          {/* Image area */}
          <div style={{ position: 'relative', maxWidth: '92vw', maxHeight: '76vh' }}>
            <img 
              src={viewOnceActiveUrl} 
              alt="View Once" 
              draggable={false}
              style={{
                maxWidth: '100%',
                maxHeight: '76vh',
                objectFit: 'contain',
                borderRadius: '18px',
                boxShadow: '0 24px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.06)',
                pointerEvents: 'none',
                filter: blurOverlay ? 'blur(40px) brightness(0.3)' : 'none',
                transition: 'filter 0.15s ease-in-out',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                MozUserSelect: 'none',
                msUserSelect: 'none',
                WebkitTouchCallout: 'none',
                display: 'block'
              }}
              onContextMenu={(e) => e.preventDefault()}
            />
            {/* Invisible drag/save blocker */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              zIndex: 10, borderRadius: '18px', background: 'transparent'
            }} />

            {/* Blur warning overlay when window loses focus */}
            {blurOverlay && (
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                zIndex: 11, borderRadius: '18px',
                background: 'rgba(10,11,16,0.7)',
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '8px'
              }}>
                <Lock size={28} style={{ color: 'var(--accent-cyan)' }} />
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#fff', textAlign: 'center' }}>Tab switch detected{`\n`}Content hidden</span>
              </div>
            )}
          </div>

          {/* Bottom label */}
          <div style={{
            position: 'absolute',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex', alignItems: 'center', gap: '6px',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: '20px',
            padding: '6px 14px',
            whiteSpace: 'nowrap'
          }}>
            <Lock size={10} style={{ color: 'rgba(255,255,255,0.35)' }} />
            <span style={{ fontSize: '10px', fontWeight: '600', color: 'rgba(255,255,255,0.35)', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
              Private • Disappears after viewing
            </span>
          </div>
        </div>
      )}

      {/* ====== Fullscreen Interactive Call Overlay ====== */}
      {activeCallType && (
        <div 
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(10, 12, 22, 0.96)',
            zIndex: 10000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '80px 24px 60px',
            backdropFilter: 'blur(30px)',
            WebkitBackdropFilter: 'blur(30px)',
            color: '#fff',
            animation: 'chatBubbleFadeIn 0.3s ease forwards'
          }}
        >
          {/* Top background blur effect */}
          <div style={{
            position: 'absolute',
            top: '10%',
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            background: 'var(--accent-pink)',
            filter: 'blur(100px)',
            opacity: 0.15,
            zIndex: 1
          }} />

          {/* Caller Profile Card */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', zIndex: 2, marginTop: '20px' }}>
            <div style={{
              width: '120px',
              height: '120px',
              borderRadius: '50%',
              background: 'linear-gradient(45deg, var(--accent-purple), var(--accent-pink))',
              padding: '4px',
              boxShadow: '0 12px 40px rgba(255, 0, 127, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: callStatus.toLowerCase().includes('busy') ? 'none' : 'float-breathing 3s ease-in-out infinite'
            }}>
              <img 
                src={adminProfile.photoURL}
                alt="Avatar"
                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '3px solid #0a0c16' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '24px', fontWeight: '800', letterSpacing: '-0.5px' }}>
                {adminProfile.displayName}
              </span>
              <span style={{ 
                fontSize: '13px', 
                color: callStatus.toLowerCase().includes('busy') ? 'var(--accent-pink)' : 'var(--accent-cyan)', 
                fontWeight: '600', 
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                textAlign: 'center',
                padding: '0 20px'
              }}>
                {callStatus}
              </span>
            </div>
          </div>

          {/* Call type specific element (e.g. video preview card placeholder) */}
          {activeCallType === 'video' && !callStatus.toLowerCase().includes('busy') && (
            <div style={{
              width: '100%',
              maxWidth: '300px',
              height: '180px',
              borderRadius: '24px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              zIndex: 2,
              backdropFilter: 'blur(10px)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
            }}>
              <Loader2 size={24} className="pulse-active" style={{ color: 'var(--accent-pink)' }} />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>connecting camera feed...</span>
            </div>
          )}

          {/* Call action buttons (End Call) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', zIndex: 2 }}>
            <button 
              onClick={handleEndCall}
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#ff3b30',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 30px rgba(255, 59, 48, 0.4)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 12px 40px rgba(255, 59, 48, 0.5)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 8px 30px rgba(255, 59, 48, 0.4)'; }}
            >
              <span style={{ fontSize: '24px', transform: 'rotate(135deg)', display: 'inline-block' }}>📞</span>
            </button>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '700', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              decline call
            </span>
          </div>
        </div>
      )}

      {/* Real-Girl Cognitive Memory & Emotional Bond Modal */}
      {showMemoryModal && (
        <div 
          onClick={() => setShowMemoryModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(5, 6, 12, 0.8)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '400px',
              background: '#0d0f17',
              border: '1px solid rgba(255, 0, 127, 0.25)',
              borderRadius: '24px',
              padding: '24px 20px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.8), 0 0 25px rgba(255, 0, 127, 0.15)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, rgba(255,0,127,0.2), rgba(157,78,221,0.2))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-pink)'
                }}>
                  <Brain size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#fff' }}>Eveyka's Memory</h3>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>What she systematically remembers about you</span>
                </div>
              </div>
              <button 
                onClick={() => setShowMemoryModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Bond Strength Card */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(255, 0, 127, 0.08) 0%, rgba(121, 40, 202, 0.08) 100%)',
              border: '1px solid rgba(255, 0, 127, 0.2)',
              borderRadius: '16px',
              padding: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>Emotional Bond & Trust</span>
                <div style={{ fontSize: '18px', fontWeight: '800', color: '#fff', marginTop: '2px' }}>
                  {userMemory?.emotionalState?.bondScore || 75}% Connected
                </div>
              </div>
              <div style={{
                fontSize: '12px',
                fontWeight: '800',
                padding: '6px 12px',
                borderRadius: '20px',
                background: 'rgba(255, 0, 127, 0.2)',
                color: 'var(--accent-pink)'
              }}>
                {currentMood === 'loving' ? '🥰 Loving' : currentMood === 'pouty_angry' ? '😤 Nakhre Mode' : currentMood === 'empathetic_soft' ? '🥺 Caring' : '😏 Playful'}
              </div>
            </div>

            {/* Remembered Facts List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '12px' }}>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Your Name</span>
                <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#fff', marginTop: '2px' }}>
                  {userMemory?.identity?.name || (userEmail ? userEmail.split('@')[0] : 'Jaan')}
                </div>
              </div>

              {userMemory?.identity?.city && (
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '12px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Lives In</span>
                  <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#fff', marginTop: '2px' }}>
                    📍 {userMemory.identity.city}
                  </div>
                </div>
              )}

              {userMemory?.preferences?.likes?.length > 0 && (
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '12px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Things You Love</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                    {userMemory.preferences.likes.map((like, i) => (
                      <span key={i} style={{ fontSize: '11px', background: 'rgba(255,0,127,0.15)', color: '#ff7bbf', padding: '3px 8px', borderRadius: '10px', fontWeight: '600' }}>
                        ❤️ {like}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {userMemory?.emotionalState?.recentEvents?.length > 0 && (
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '12px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Recent Things Remembered</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                    {userMemory.emotionalState.recentEvents.map((evt, i) => (
                      <span key={i} style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        • {evt}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button 
              onClick={() => setShowMemoryModal(false)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '16px',
                border: 'none',
                background: 'linear-gradient(135deg, #ff007f 0%, #ff5e36 100%)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              Continue Chatting ❤️
            </button>
          </div>
        </div>
      )}

      {/* Real-time Interactive Audio Call Screen */}
      <AudioCallModal
        isOpen={isAudioCallOpen}
        onClose={() => setIsAudioCallOpen(false)}
        adminProfile={adminProfile}
        relationship={relationship}
        currentMood={currentMood}
        userMemory={userMemory}
        keysList={keysList}
        userEmail={userEmail}
        onCallEnded={handleCallEnded}
      />
    </div>
  );
}
