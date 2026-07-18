import { cleanText } from '../utils/textSanitizer';

// Sage AI Service
// Personality: warm, empathetic, non-judgmental wellness companion
// Response structure: Validate -> Empathize -> Guide -> Feature -> Positive close

const INTENTS = {
 greeting: ['hi', 'hello', 'hey', 'greetings', 'good morning', 'good afternoon', 'good evening'],
 sadness: ['sad', 'lonely', 'alone', 'down', 'depress', 'crying', 'miserable', 'give up', 'hopeless', 'empty', 'unhappy'],
 anxiety: ['anxious', 'panic', 'overthinking', 'nervous', 'worried', 'scared', 'fear', 'dread', 'uneasy'],
 stress: ['stress', 'pressure', 'overwhelmed', 'burnout', 'exhausted', 'drained', 'too much'],
 anger: ['angry', 'mad', 'frustrated', 'furious', 'irritated', 'annoyed', 'rage'],
 motivation: ['lazy', 'no motivation', 'unmotivated', 'can\'t start', 'procrastinat', 'stuck'],
 school: ['exam', 'grades', 'school', 'fail', 'study', 'homework', 'thesis', 'deadline', 'project', 'research', 'professor'],
 sleep: ['can\'t sleep', 'insomnia', 'sleepless', 'awake all night', 'no sleep', 'tired but'],
 crisis: ['suicide', 'kill myself', 'hurt myself', 'want to die', 'end it all', 'self harm', 'no reason to live'],
 identity: ['who are you', 'what are you', 'what is this', 'what is mindmate', 'are you ai', 'are you human', 'what can you do'],
 joke: ['joke', 'funny', 'laugh', 'make me laugh', 'tell me something funny'],
 confused: ['i don\'t know', "don't know what's wrong", 'not feeling okay', 'not okay', 'something is off', 'feeling off', 'can\'t explain'],
 gratitude: ['thank you', 'thanks', 'thank you sage', 'you helped', 'feeling better'],
 journal: ['journal', 'write', 'diary', 'write down', 'express'],
 assessment: ['assessment', 'self assessment', 'check myself', 'evaluate', 'test myself'],
 counseling: ['counselor', 'therapist', 'book', 'appointment', 'talk to someone professional'],
};

// Suggestions 

const S_DEFAULT = [
 { id: 's1', icon: 'lightbulb-on', title: 'Daily Tips', action: 'daily_tips' },
 { id: 's2', icon: 'youtube', title: 'Self-Help Videos', action: 'videos' },
 { id: 's3', icon: 'link-variant', title: 'Resources', action: 'resources' },
 { id: 's4', icon: 'calendar-plus', title: 'Book Counselor', action: 'navigate:BookAppointment'},
];

const S_ASSESS = [
 { id: 'a1', icon: 'clipboard-check-outline', title: 'Self-Assessment', action: 'navigate:SelfAssessment'},
 { id: 'a2', icon: 'notebook-outline', title: 'Open Journal', action: 'navigate:Journal' },
 { id: 'a3', icon: 'calendar-plus', title: 'Book Counselor', action: 'navigate:BookAppointment'},
];

const S_JOURNAL = [
 { id: 'j1', icon: 'notebook-outline', title: 'Open Journal', action: 'navigate:Journal' },
 { id: 'j2', icon: 'lightbulb-on', title: 'Daily Tips', action: 'daily_tips' },
 { id: 'j3', icon: 'clipboard-check-outline', title: 'Self-Assessment', action: 'navigate:SelfAssessment'},
];

const S_CRISIS = [
 { id: 'c1', icon: 'calendar-plus', title: 'Book Counselor', action: 'navigate:BookAppointment'},
 { id: 'c2', icon: 'clipboard-check-outline', title: 'Self-Assessment', action: 'navigate:SelfAssessment' },
 { id: 'c3', icon: 'youtube', title: 'Self-Help Videos',action: 'videos' },
];

// Daily Tips 

const DAILY_TIPS = [
 'Take a short walk and breathe fresh air.',
 'Drink water and stretch your body.',
 'Write your thoughts in your MindMate Journal.',
 'Celebrate your small wins for the day.',
 'Take a break from social media to reset your focus.',
 'Try a 5-minute deep breathing exercise to clear your mind.',
 'Listen to your favorite calming song.',
 'Reach out to a friend or someone you trust today.',
 'Step outside for 10 minutes. Sunlight can help reset your mood.',
 'Remind yourself: you are doing the best you can.',
];

async function getDailyTip() {
 try {
 const { getActiveDailyTips } = await import('./videoService');
 const tips = await getActiveDailyTips();
 const chosen = tips?.length ? tips[Math.floor(Math.random() * tips.length)] : null;
 if (chosen?.text) return cleanText(chosen.text);
 } catch (_) {}
 return DAILY_TIPS[Math.floor(Math.random() * DAILY_TIPS.length)];
}

// Videos 

const VIDEOS = {
 stress: [{ title: 'Tips para bawasan ang stress', id: 'PFvwCW1vAWs' }, { title: 'Tips para maka iwas sa stress', id: 'NF7mqY7HFsg' }, { title: 'Laging nahihilo? ito ang dahilan', id: 'XllW8mfl35o' }, { title: 'Health effects ng social media', id: 'dRH4IAJJSls' }],
 anxious: [{ title: 'Tips para maka iwas sa anxiety', id: 'NF7mqY7HFsg' }, { title: 'Laging nahihilo? ito ang dahilan', id: 'XllW8mfl35o' }, { title: 'Health effects ng social media', id: 'dRH4IAJJSls' }, { title: 'Sign of mental health problem', id: 'mucYg_b4Ak8' }],
 sad: [{ title: 'Sign of mental health problem', id: 'mucYg_b4Ak8' }],
 unmotivated: [{ title: 'Tips para bawasan ang stress', id: 'PFvwCW1vAWs' }, { title: 'Hindi napayat kahit onti ang kinakain?', id: 'buxSBhFhe88' }],
 angry: [{ title: 'Tips para maka iwas sa stress', id: 'NF7mqY7HFsg' }],
 sleep: [{ title: 'Tips para mabilis makatulog', id: '8q44A6DLH_0' }, { title: 'Para kang nahulog habang tulog?', id: '8s8zGsGICSI' }, { title: 'Health effects ng social media', id: 'dRH4IAJJSls' }],
 general: [{ title: 'Sign of mental health problem', id: 'mucYg_b4Ak8' }, { title: 'Laging nahihilo? ito ang dahilan', id: 'XllW8mfl35o' }, { title: 'Tips para bawasan ang stress', id: 'PFvwCW1vAWs' }, { title: 'Tips para maka iwas sa stress at anxiety', id: 'NF7mqY7HFsg' }, { title: 'Health effects ng social media', id: 'dRH4IAJJSls' }, { title: 'Tips para mabilis makatulog', id: '8q44A6DLH_0' }],
};

function extractYouTubeId(urlOrId) {
 if (!urlOrId) return null;
 const str = String(urlOrId).trim();
 const m = str.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/)
 || str.match(/^([a-zA-Z0-9_-]{11})$/);
 return m ? m[1] : null;
}

async function getVideosByMood() {
 try {
 const { getActiveVideos } = await import('./videoService');
 const firestoreVideos = await getActiveVideos();
 const mapped = (firestoreVideos || [])
 .map(v => ({ title: v.title, id: v.videoId || extractYouTubeId(v.youtubeLink) }))
 .filter(v => v.id);
 if (mapped.length > 0) return mapped;
 } catch (_) {}
 const mood = global.userState?.mood;
 return VIDEOS[mood] || VIDEOS.general;
}

async function getResources() {
 try {
 const { getActiveResources } = await import('./videoService');
 const resources = await getActiveResources();
 if (resources?.length) return resources;
 } catch (_) {}
 return [
 { title: 'Guidance Office', description: 'Reach out to your school guidance office for support.', phone: '', url: '' },
 { title: 'National Crisis Hotline', description: 'Immediate crisis support in the Philippines.', phone: '1553', url: '' },
 ];
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Main Handler 

export const sendMessageToAI = async (conversationHistory, specificAction = null) => {
 await new Promise(resolve => setTimeout(resolve, 1400));

 if (!global.userState) {
 global.userState = { mood: null, lastTopic: null, userName: null, assessmentSuggested: false };
 }
 const state = global.userState;
 const cfg = global.mindMateConfig || {};

 // System flags 

 if (cfg.maintenanceMode) {
 return { type: 'text', text: 'MindMate is temporarily under maintenance. Please check back soon.', intent: 'system', suggestions: S_DEFAULT };
 }
 if (cfg.chatbot?.aiChatEnabled === false) {
 return { type: 'text', text: 'The AI chat is currently unavailable. Please reach out to your counselor directly for support.', intent: 'system', suggestions: S_DEFAULT };
 }

 // Quick actions 

 if (specificAction === 'daily_tips') {
 if (cfg.chatbot?.dailyTips === false) {
 return { type: 'text', text: 'Daily tips are currently turned off. Check back later!', intent: 'tips', suggestions: S_DEFAULT };
 }
 const tip = await getDailyTip();
 return {
 type: 'daily_tips',
 text: cleanText(`Sage's Tip for Today:

${tip}

Small habits make a big difference over time. You've got this!`),
 intent: 'tips',
 suggestions: S_DEFAULT,
 };
 }

 if (specificAction === 'resources') {
 const resources = await getResources();
 const list = resources.slice(0, 5).map((item) => {
 const phoneText = item.phone ? ` (${item.phone})` : '';
 const detailText = item.description || item.url || '';
 return ` ${item.title}${phoneText}${detailText ? `\n ${detailText}` : ''}`;
 }).join('\n\n');
 return {
 type: 'resources',
 text: cleanText(`Here are support resources you can use:\n\n${list}`),
 data: resources,
 intent: 'resources',
 suggestions: S_DEFAULT,
 };
 }
 if (specificAction === 'videos') {
 if (cfg.chatbot?.videoSuggestions === false) {
 return { type: 'text', text: 'Video suggestions are currently disabled.', intent: 'videos', suggestions: S_DEFAULT };
 }
 const videoData = await getVideosByMood();
 return {
 type: 'videos',
 text: cleanText("Here are some helpful wellness videos I selected based on how you've been feeling \n\nTake your time there's no rush."),
 data: videoData,
 intent: 'videos',
 suggestions: S_DEFAULT,
 };
 }

 // Parse message 

 const userMessages = conversationHistory.filter(m => m.role === 'user');
 const raw = userMessages.length > 0 ? userMessages[userMessages.length - 1].content : '';
 const msg = raw.toLowerCase();
 const has = (words) => words.some(w => msg.includes(w));

 let text = '';
 let suggestions = S_DEFAULT;
 let intent = 'chat';

 // Name memory 

 if (!state.userName && msg.includes('my name is')) {
 const name = msg.split('my name is')[1].trim().split(' ')[0];
 state.userName = name.charAt(0).toUpperCase() + name.slice(1);
 text = `It's wonderful to meet you, ${state.userName}! I'll remember that. How are you feeling today?`;
 }

 // Crisis (highest priority) 

 else if (has(INTENTS.crisis)) {
 intent = 'crisis';
 suggestions = S_CRISIS;
 try {
 const { createMoodAlertFromChat } = await import('./moodAlertService');
 createMoodAlertFromChat(msg, state.userName || 'Student', global.currentUserId || null).catch(() => {});
 } catch (_) {}
 text = `I hear you, and I'm so glad you reached out right now. \n\nWhat you're feeling matters deeply, and you don't have to face this alone.\n\nPlease consider talking to a counselor or someone you trust as soon as possible they are here to support you, not judge you.\n\nIf you are in immediate danger, please contact emergency services or call a crisis hotline (1553).\n\nI'm staying right here with you. `;
 }

 // Gratitude 

 else if (has(INTENTS.gratitude)) {
 const name = state.userName ? `, ${state.userName}` : '';
 text = pick([
 `You're so welcome${name}! That truly means a lot to hear. Remember, I'm always here whenever you need to talk.`,
 `It makes me so happy to know I could help${name} Take care of yourself, and don't hesitate to come back anytime.`,
 `Always here for you${name} Keep going you're doing better than you think!`,
 ]);
 }

 // Sadness 

 else if (has(INTENTS.sadness)) {
 state.mood = 'sad';
 intent = 'emotion';
 suggestions = S_ASSESS;
 try {
 const { createMoodAlertFromChat } = await import('./moodAlertService');
 createMoodAlertFromChat(msg, state.userName || 'Student', global.currentUserId || null).catch(() => {});
 } catch (_) {}
 text = pick([
 `I'm really sorry you're feeling this way right now. It takes courage to acknowledge that you're struggling, and I want you to know you're not alone in this.\n\nWhen sadness feels heavy, it can help to gently name what you're feeling and give yourself permission to just sit with it for a moment, without judgment.\n\nWould you feel comfortable sharing what's been weighing on you?\n\nAlso, a quick Self-Assessment can help us better understand what you're experiencing so I can support you more personally.\n\n Take Self-Assessment`,
 `That sounds really heavy, and I'm truly sorry you're going through this. Thank you for trusting me with how you feel.\n\nYou deserve to be heard and supported. Sometimes writing your thoughts down in your Journal can bring a little relief even just a few lines.\n\nI'm right here with you. What's been going on lately?\n\n Take Self-Assessment`,
 ]);
 }

 // Anxiety 

 else if (has(INTENTS.anxiety)) {
 state.mood = 'anxious';
 intent = 'emotion';
 suggestions = S_ASSESS;
 try {
 const { createMoodAlertFromChat } = await import('./moodAlertService');
 createMoodAlertFromChat(msg, state.userName || 'Student', global.currentUserId || null).catch(() => {});
 } catch (_) {}
 text = pick([
 `I hear you anxiety can feel so overwhelming, like everything is happening all at once. \n\nLet's slow things down together. Try this: breathe in for 4 counts, hold for 4, breathe out for 6. Repeat a few times. You are safe right now.\n\nTaking a Self-Assessment could also help us understand what's triggering these feelings and give you more personalized support.\n\n Take Self-Assessment`,
 `What you're feeling is completely valid, and I'm glad you shared it with me. \n\nAnxiety often comes from our mind trying to protect us but it can feel like too much. One thing that helps is grounding yourself: name 5 things you can see, 4 you can touch, 3 you can hear.\n\nI'd love to understand more about what's been causing this. Would you like to talk about it?\n\n Take Self-Assessment`,
 ]);
 }

 // Stress / Burnout 

 else if (has(INTENTS.stress)) {
 state.mood = 'stress';
 intent = 'emotion';
 suggestions = S_ASSESS;
 try {
 const { createMoodAlertFromChat } = await import('./moodAlertService');
 createMoodAlertFromChat(msg, state.userName || 'Student', global.currentUserId || null).catch(() => {});
 } catch (_) {}
 text = pick([
 `It sounds like you've been carrying a lot lately. Feeling stressed is your mind and body's way of saying "I need a break."\n\nOne thing that helps is breaking what feels overwhelming into smaller, manageable steps just focus on what's right in front of you.\n\nSince you've mentioned feeling stressed, a Self-Assessment may help identify patterns in how you've been feeling and guide our conversations better.\n\n Take Self-Assessment`,
 `I can completely understand why that would feel overwhelming. Stress can pile up so quickly, especially when there's a lot happening at once.\n\nTake a slow, deep breath. You don't have to solve everything today. Start with one small thing that's more than enough.\n\nWould you like to try a quick Self-Assessment so I can support you more personally?\n\n Take Self-Assessment`,
 ]);
 }

 // Anger / Frustration 

 else if (has(INTENTS.anger)) {
 state.mood = 'angry';
 intent = 'emotion';
 text = pick([
 `It's completely okay to feel angry your feelings are valid. Anger is often a signal that something important to you has been hurt or ignored.\n\nBefore reacting, try stepping away for a moment: take a short walk, splash some cold water on your face, or take a few slow breaths. This can help create some space before you respond.\n\nWould you like to talk about what happened? I'm listening without any judgment. `,
 `I hear your frustration, and I want you to know it's okay to feel this way. \n\nFeelings of anger are normal what matters is how we process them. If you feel ready, venting here or writing in your Journal can be a really healthy release.\n\nWhat's been going on? `,
 ]);
 }

 // Motivation 

 else if (has(INTENTS.motivation)) {
 state.mood = 'unmotivated';
 intent = 'emotion';
 text = pick([
 `I understand how hard it can be when motivation just isn't there. It happens to everyone and it doesn't mean anything is wrong with you.\n\nHere's a gentle nudge: you don't need to feel motivated to start. Start small even the tiniest action creates momentum.\n\nWhat's one very small thing you could do in the next 5 minutes? I believe in you! `,
 `Feeling stuck is more common than you think, and I'm glad you're talking about it. \n\nSometimes our body and mind are asking us to slow down before we can move forward. Rest isn't the same as giving up it's part of the journey.\n\nTry writing about how you're feeling in your Journal sometimes putting thoughts on paper helps unlock something new. `,
 ]);
 suggestions = S_JOURNAL;
 }

 // School / Academic Stress 

 else if (has(INTENTS.school)) {
 intent = 'school';
 suggestions = S_ASSESS;
 text = pick([
 `Academic pressure is so real, and it sounds like you've been feeling it. Please remember your grades do not define your worth as a person.\n\nA helpful approach is the Pomodoro method: study for 25 focused minutes, then take a 5-minute break. It keeps your mind fresh and prevents burnout.\n\nAlso, breaking big tasks into smaller goals can make everything feel much more manageable. What specific challenge are you facing right now? Let's work through it together.`,
 `You're doing your best, and that truly matters. Academic challenges are one of the biggest sources of stress for students, and it's okay to feel overwhelmed.\n\nHere are a few things that may help:\n Break your workload into smaller daily goals\n Schedule short study breaks every 30 minutes\n Prioritize sleep a rested mind performs better\n\nIf this has been affecting you emotionally for a while, a Self-Assessment could help us understand what kind of support you need most.\n\n Take Self-Assessment`,
 ]);
 }

 // Sleep 

 else if (has(INTENTS.sleep)) {
 state.mood = 'sleep';
 intent = 'wellness';
 text = pick([
 `Not being able to sleep can be exhausting in every sense of the word. Your body and mind both need rest to function well.\n\nA few things that can help: avoid screens 30 minutes before bed, keep your room cool and dark, and try slow deep breathing as you lie down. Even a simple 4-7-8 breathing pattern can calm your nervous system.\n\nHow long has sleep been difficult for you? `,
 `I'm sorry to hear rest has been hard to come by. Sleep is so foundational to our emotional wellbeing when we don't get enough, everything feels harder.\n\nHere's a small tip: try the "body scan" starting from your toes, slowly relax each part of your body. It quiets the mind and eases you toward sleep.\n\nYou deserve rest. I hope tonight is gentler for you. `,
 ]);
 }

 // Confused / "I don't know" 

 else if (has(INTENTS.confused)) {
 intent = 'emotion';
 suggestions = S_ASSESS;
 text = `It's okay not to have the words for it right now. Sometimes emotions are hard to name, and that's completely normal.\n\nThe MindMate Self-Assessment is a great place to start it helps us identify patterns in how you've been feeling and gives me a clearer picture of how to support you.\n\nWould you like to give it a try? There are no right or wrong answers.\n\n Take Self-Assessment`;
 }

 // Journal Intent 

 else if (has(INTENTS.journal)) {
 intent = 'journal';
 suggestions = S_JOURNAL;
 text = `Journaling is one of the most powerful tools for emotional wellness. Writing your thoughts down can help you process feelings, release stress, and gain clarity.\n\nYour MindMate Journal is right here whenever you're ready. You can write freely no rules, no judgment. Even a few sentences can make a difference.\n\nWould you like to open your Journal now? `;
 }

 // Assessment Intent 

 else if (has(INTENTS.assessment)) {
 intent = 'assessment';
 suggestions = S_ASSESS;
 text = `That's a great step toward self-awareness! The MindMate Self-Assessment helps you understand your emotional wellbeing and allows me to provide more personalized support.\n\nIt only takes a few minutes and there are no wrong answers just honest ones.\n\n Take Self-Assessment\n\nI'll be right here when you're done and we can talk through your results together.`;
 }

 // Counseling Intent 

 else if (has(INTENTS.counseling)) {
 intent = 'booking';
 suggestions = S_ASSESS;
 text = `Reaching out to a counselor is a really brave and healthy decision. Our MindMate counselors are trained, caring professionals who are here to support you not judge you.\n\nYou can book an appointment directly through MindMate. It's simple and confidential.\n\nWould you like me to take you to the booking page? `;
 }

 // Identity 

 else if (has(INTENTS.identity)) {
 text = `I'm Sage MindMate's AI wellness companion! \n\nI'm here to:\n Listen to how you're feeling\n Offer emotional support and coping strategies\n Guide you toward journaling and self-reflection\n Recommend helpful videos and tips\n Connect you to MindMate's counselors when needed\n\nI'm not a therapist, but I genuinely care about your wellbeing. Think of me as a supportive friend who's always available. \n\nWhat's on your mind today?`;
 }

 // Humor 

 else if (has(INTENTS.joke)) {
 text = pick([
 `Haha, okay why did the student eat his homework? Because the teacher told him it was a piece of cake! \n\nI hope that brought a little smile. Laughter really is good medicine. How are you doing today? `,
 `Why do programmers prefer dark mode? Because light attracts bugs! \n\nAlways happy to add a little lightness to your day. How are you feeling right now? `,
 `Why did the math book look so sad? Because it had too many problems! \n\nHope that helped! But seriously how are you really doing today? `,
 ]);
 }

 // Greeting 

 else if (has(INTENTS.greeting)) {
 const name = state.userName ? `, ${state.userName}` : '';
 text = pick([
 `Hey there${name}! I'm so glad you stopped by. I'm Sage, your MindMate wellness companion.\n\nHow are you feeling today? There's no right or wrong answer just be honest with yourself. `,
 `Hello${name}! It's wonderful to hear from you. I'm here, I'm listening, and I have all the time in the world for you.\n\nWhat's on your mind today?`,
 `Hi${name}! Welcome back. Remember this is a safe, judgment-free space.\n\nHow have you been feeling lately? `,
 ]);
 }

 // Smart follow-up questions 

 else if (msg.includes('why') || msg.includes('how come')) {
 text = `That's a thoughtful question, and I want to give you a meaningful answer. \n\nCould you share a little more about the situation? The more context you give me, the better I can support you. `;
 }

 else if (msg.includes('i feel') || msg.includes('i am feeling')) {
 state.lastTopic = 'emotion';
 suggestions = S_JOURNAL;
 text = `Thank you for sharing that with me it means a lot that you feel comfortable opening up here. \n\nTelling me more about what you're experiencing will help me understand and support you better. I'm listening fully take your time.\n\nAnd whenever you're ready, your MindMate Journal is also a great space to explore these feelings more deeply. `;
 }

 // General / Fallback 

 else {
 const name = state.userName ? `, ${state.userName}` : '';
 text = pick([
 `I'm here for you${name}, and I want to make sure I understand what you're going through. \n\nCould you tell me a bit more? I'm listening without any judgment.`,
 `Thank you for sharing that${name}. I want to understand exactly what you mean so I can support you in the best way possible.\n\nFeel free to take your time there's no rush here.`,
 `It sounds like there's a lot going on. You don't have to figure it all out at once.\n\nCan you tell me more about what you're experiencing right now? I'm fully here with you.`,
 ]);
 }

 return { type: 'text', text: cleanText(text), intent, suggestions };
};


