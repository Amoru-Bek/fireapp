import { Modality } from "@google/genai";

export enum CEFRLevel {
  A1 = 'A1',
  A2 = 'A2',
  B1 = 'B1',
  B2 = 'B2',
  C1 = 'C1',
  C2 = 'C2'
}

export interface User {
  id: string;
  username: string;
  password: string; // Stored in plain text for this local-only demo
  name: string;
}

export interface VocabItem {
  word: string;
  definition: string;
  example: string;
  partOfSpeech: string;
  image?: string; // Base64 data URL
}

export interface SavedVocabItem extends VocabItem {
  id: string;
  nextReview: number; // Timestamp
  interval: number;   // Days
  repetition: number; // Count
  easinessFactor: number;
  easyCounter: number; // Track consecutive 'Easy' ratings
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  suggestions?: string[]; // Smart replies for the user
  correction?: string;    // Grammar correction for the *previous* user message
}

export enum AppView {
  LIVE_TUTOR = 'LIVE_TUTOR',
  VOCAB_BUILDER = 'VOCAB_BUILDER',
  PLACEMENT_TEST = 'PLACEMENT_TEST',
  CHAT_TUTOR = 'CHAT_TUTOR',
  PROFILE = 'PROFILE'
}

// Support multiple questions per section for better assessment
export interface TestPhase1 {
  reading: {
    passage: string;
    questions: {
      id: number;
      text: string;
      options: string[];
      correctIndex: number;
    }[];
  };
  listening: {
    script: string;
    questions: {
      id: number;
      text: string;
      options: string[];
      correctIndex: number;
    }[];
  };
}

export interface TestPhase2 {
  writingPrompt: string;
  speakingPrompt: string;
  levelEstimate: string; // "Beginner" | "Intermediate" | "Advanced"
}

export interface TestResult {
  level: CEFRLevel;
  score: number; // 0-100
  feedback: string;
}

export interface TestRecord {
  id: string;
  date: number;
  level: CEFRLevel;
  score: number;
  feedback: string;
}

export interface LiveSessionFeedback {
  date: string;
  duration: string;
  score: number; // 0-100
  summary: string;
  strengths: string[];
  improvements: string[];
  grammarCorrections: {
    original: string;
    corrected: string;
    explanation: string;
  }[];
}