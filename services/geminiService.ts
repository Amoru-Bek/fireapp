import { GoogleGenAI, Type, Modality, LiveServerMessage } from "@google/genai";
import { CEFRLevel, VocabItem, ChatMessage, TestPhase1, TestPhase2, TestResult, LiveSessionFeedback } from "../types";
import { createBlob, decode, decodeAudioData } from "../utils/audioUtils";

// Lazy initialization to prevent crashes if API key is missing on module load
let aiInstance: GoogleGenAI | null = null;

export const hasApiKey = (): boolean => {
  // Check process.env (Node/Vite) and window.process (polyfill)
  const key = (typeof process !== 'undefined' && process.env?.API_KEY) || 
              (typeof window !== 'undefined' && (window as any).process?.env?.API_KEY);
  return !!key && key.length > 0;
};

const getAi = (): GoogleGenAI => {
  if (aiInstance) return aiInstance;
  
  const apiKey = (typeof process !== 'undefined' && process.env?.API_KEY) || 
                 (typeof window !== 'undefined' && (window as any).process?.env?.API_KEY) || 
                 '';
                 
  if (!apiKey) {
    console.warn("Gemini API Key is missing. Please add it to index.html or your environment.");
  }
  
  aiInstance = new GoogleGenAI({ apiKey });
  return aiInstance;
};

/**
 * HELPERS
 */

function cleanAndParseJSON(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    const match = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try { return JSON.parse(match[0]); } catch (e2) {}
    }
    const clean = text.replace(/```json/g, '').replace(/```/g, '').trim();
    try { return JSON.parse(clean); } catch (e3) { return null; }
  }
}

async function callWithRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let retries = 0;
  while (true) {
    try {
      return await operation();
    } catch (error: any) {
      // Retry on 429 (Too Many Requests), 503 (Service Unavailable), and 500 (Internal Error)
      if (retries >= maxRetries || (error.status !== 429 && error.status !== 503 && error.status !== 500)) throw error;
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, retries++)));
    }
  }
}

/**
 * LIVE TUTOR SESSION
 */
export class LiveTutorSession {
  private sessionPromise: Promise<any> | null = null;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private sources: Set<AudioBufferSourceNode> = new Set();
  private stream: MediaStream | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  
  private transcript: { role: 'user' | 'model', text: string }[] = [];
  private currentInputTranscription = '';
  private currentOutputTranscription = '';
  private startTime = 0;

  constructor(
    private onStatusChange: (status: 'connected' | 'disconnected' | 'error') => void,
    private onVolumeChange: (volume: number) => void,
    private onError: (message: string) => void
  ) {}

  async connect(enableGrammar: boolean) {
    try {
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.startTime = Date.now();
      this.transcript = [];

      this.sessionPromise = getAi().live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            this.onStatusChange('connected');
            this.startAudioInput();
          },
          onmessage: (msg) => this.handleMessage(msg),
          onerror: (e) => {
            console.error(e);
            this.onError("Connection lost.");
            this.onStatusChange('error');
          },
          onclose: () => this.onStatusChange('disconnected')
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: enableGrammar 
            ? "You are a helpful English tutor. Correct grammar mistakes gently." 
            : "You are a friendly English conversation partner. Focus on content.",
          inputAudioTranscription: {}, 
          outputAudioTranscription: {},
        }
      });
      
      await this.sessionPromise;
    } catch (err) {
      console.error(err);
      this.onError("Failed to connect. Check API Key?");
      this.onStatusChange('error');
    }
  }

  private startAudioInput() {
    if (!this.inputAudioContext || !this.stream) return;
    const source = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
    
    this.scriptProcessor.onaudioprocess = (e) => {
      const pcmBlob = createBlob(e.inputBuffer.getChannelData(0));
      this.sessionPromise?.then(session => session.sendRealtimeInput({ media: pcmBlob }));
    };
    
    source.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage) {
    if (message.serverContent?.outputTranscription) {
      this.currentOutputTranscription += message.serverContent.outputTranscription.text;
    }
    if (message.serverContent?.inputTranscription) {
      this.currentInputTranscription += message.serverContent.inputTranscription.text;
    }
    if (message.serverContent?.turnComplete) {
      if (this.currentInputTranscription.trim()) {
        this.transcript.push({ role: 'user', text: this.currentInputTranscription });
        this.currentInputTranscription = '';
      }
      if (this.currentOutputTranscription.trim()) {
        this.transcript.push({ role: 'model', text: this.currentOutputTranscription });
        this.currentOutputTranscription = '';
      }
    }

    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio && this.outputAudioContext) {
      const audioData = decode(base64Audio);
      let sum = 0;
      for (let i = 0; i < audioData.length; i += 10) sum += Math.abs(audioData[i]);
      this.onVolumeChange(Math.min(100, sum / (audioData.length / 10)));

      this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
      const buffer = await decodeAudioData(audioData, this.outputAudioContext, 24000, 1);
      
      const source = this.outputAudioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.outputAudioContext.destination);
      source.onended = () => {
        this.sources.delete(source);
        this.onVolumeChange(0);
      };
      
      source.start(this.nextStartTime);
      this.nextStartTime += buffer.duration;
      this.sources.add(source);
    }
  }

  disconnect() {
    this.scriptProcessor?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    
    if (this.inputAudioContext && this.inputAudioContext.state !== 'closed') {
      this.inputAudioContext.close();
    }
    if (this.outputAudioContext && this.outputAudioContext.state !== 'closed') {
      this.outputAudioContext.close();
    }
    
    this.sources.forEach(s => s.stop());
    this.sources.clear();
    this.onStatusChange('disconnected');
  }

  async generateFeedback(): Promise<LiveSessionFeedback | null> {
    if (this.transcript.length === 0) return null;
    
    const text = this.transcript.map(t => `${t.role}: ${t.text}`).join('\n');
    return callWithRetry(async () => {
      const response = await getAi().models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Analyze conversation:\n${text}\nReturn JSON: score(0-100), summary, strengths(string[]), improvements(string[]), grammarCorrections({original, corrected, explanation}[])`,
        config: { responseMimeType: 'application/json' }
      });
      const data = cleanAndParseJSON(response.text!);
      return data ? {
        date: new Date().toLocaleDateString(),
        duration: `${Math.round((Date.now() - this.startTime)/60000)} min`,
        score: data.score || 0,
        summary: data.summary || "",
        strengths: data.strengths || [],
        improvements: data.improvements || [],
        grammarCorrections: data.grammarCorrections || []
      } : null;
    });
  }
}

/**
 * ADAPTIVE PLACEMENT TEST
 */

// Phase 1: Adaptive Question Generation (One by one)
export async function generateAdaptiveQuestion(
  skill: 'reading' | 'listening', 
  level: string
): Promise<any> {
  return callWithRetry(async () => {
    let prompt = "";
    if (skill === 'reading') {
      prompt = `Generate ONE English Reading multiple-choice question for CEFR Level ${level}.
      Format JSON: { "passage": "Short text (1-3 sentences for A1-A2, paragraph for B1+)", "questions": [{ "id": 1, "text": "Question?", "options": ["A", "B", "C", "D"], "correctIndex": 0 }] }`;
    } else {
      prompt = `Generate ONE English Listening script and question for CEFR Level ${level}.
      Format JSON: { "script": "Dialogue/Monologue text", "questions": [{ "id": 1, "text": "Question?", "options": ["A", "B", "C", "D"], "correctIndex": 0 }] }`;
    }

    const response = await getAi().models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json' }
    });
    
    const data = cleanAndParseJSON(response.text!);
    if (!data.questions || !data.questions.length) throw new Error("Invalid format");
    return data;
  });
}

// Phase 2: Production Skills (Based on Phase 1 Result)
export async function generateTestPhase2(level: string): Promise<TestPhase2> {
  return callWithRetry(async () => {
    const response = await getAi().models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Generate 1 Writing Prompt and 1 Speaking Prompt for an English learner at ${level} level.
      JSON Format: { "writingPrompt": "...", "speakingPrompt": "..." }`,
      config: { responseMimeType: 'application/json' }
    });
    const data = cleanAndParseJSON(response.text!);
    return { ...data, levelEstimate: level } as TestPhase2;
  });
}

// Final Grading
export async function gradeFullTest(
  phase1Results: {correct: number, total: number}, 
  writing: string, 
  audioBase64: string,
  phase2Level: string
): Promise<TestResult> {
  
  const parts: any[] = [
    { text: `Grade English Test. 
      Phase 1 (Adaptive) Stats: ${phase1Results.correct}/${phase1Results.total} correct. Final Difficulty Reached: ${phase2Level}.
      Writing Answer: "${writing}".
      Determine Final CEFR Level (A1-C2) based on the combined difficulty and accuracy.
      Return JSON: { "level": "B2", "score": 0-100, "feedback": "Detailed feedback..." }` 
    }
  ];
  
  if (audioBase64) {
    parts.push({ inlineData: { mimeType: 'audio/webm', data: audioBase64 } });
  } else {
    parts[0].text += " (No audio provided for speaking section).";
  }

  return callWithRetry(async () => {
    const response = await getAi().models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts },
      config: { responseMimeType: 'application/json' }
    });
    const res = cleanAndParseJSON(response.text!);
    return {
      level: res.level || 'B1',
      score: res.score || 70,
      feedback: res.feedback || "Assessment completed."
    };
  });
}

/**
 * ENHANCED CHAT
 */
export async function sendChatMessage(
  history: ChatMessage[], 
  message: string, 
  topic: string = "General Chat",
  enableCorrections: boolean = true
): Promise<{ text: string, suggestions: string[], correction?: string }> {
  
  const systemInstruction = `You are an English Tutor. 
  Current Topic: ${topic}. 
  Be helpful and encouraging. 
  ${enableCorrections ? "If the user makes a grammar mistake in their *latest* message, provide a correction in the JSON output." : ""}
  
  Format your response strictly as JSON:
  {
    "response": "Your conversational reply here (can use markdown).",
    "correction": "Optional correction of the user's last input (or null if perfect).",
    "suggestions": ["Reply Option 1", "Reply Option 2", "Reply Option 3"]
  }`;

  const chat = getAi().chats.create({
    model: 'gemini-2.5-flash', // Using flash for lower latency on chat
    history: history.filter(h => h.role !== 'user' || h.text).map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    config: { 
      systemInstruction,
      responseMimeType: 'application/json' 
    }
  });

  const res = await chat.sendMessage({ message });
  const data = cleanAndParseJSON(res.text!);
  
  return {
    text: data?.response || "I didn't catch that, could you say it again?",
    suggestions: data?.suggestions || ["Tell me more", "I understand", "Let's change topic"],
    correction: data?.correction || undefined
  };
}

export async function generateVocabList(level: CEFRLevel): Promise<VocabItem[]> {
  return callWithRetry(async () => {
    const response = await getAi().models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Generate 5 English vocabulary words for ${level} level. JSON Array: [{word, definition, example, partOfSpeech}]`,
      config: { responseMimeType: 'application/json' }
    });
    const data = cleanAndParseJSON(response.text!);
    let list = Array.isArray(data) ? data : (data?.items || []);
    return list.filter((item: any) => item && typeof item.word === 'string');
  });
}

export async function playTextToSpeech(text: string) {
  // Strip markdown and limit length to prevent TTS errors
  const cleanText = text.replace(/[*_~`#]/g, '').trim().substring(0, 4000);
  if (!cleanText) return;

  try {
    // Retry logic wrapper to handle 500 errors which can be transient for TTS
    await callWithRetry(async () => {
      const response = await getAi().models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: cleanText }] }],
        config: { 
          responseModalities: [Modality.AUDIO], 
          speechConfig: { 
            voiceConfig: { 
              prebuiltVoiceConfig: { voiceName: 'Kore' } // 'Kore' is often stable for this model
            } 
          } 
        }
      });
      const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64) {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const buffer = await decodeAudioData(decode(base64), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => { if (ctx.state !== 'closed') ctx.close(); };
        source.start();
      }
    });
  } catch (e) { 
    console.error("TTS failed", e); 
  }
}

export async function analyzeImageForEnglish(base64Data: string, mimeType: string): Promise<string> {
  const response = await getAi().models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts: [{ inlineData: { mimeType, data: base64Data } }, { text: "Identify objects and teach English words." }] }
  });
  return response.text || "Analysis failed";
}

export async function generateVocabImage(word: string, definition: string): Promise<string | undefined> {
  return undefined; 
}