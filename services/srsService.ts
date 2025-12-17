import { SavedVocabItem, VocabItem } from "../types";
import { getCurrentUserId } from "./authService";

const getStorageKey = () => {
  const userId = getCurrentUserId();
  return userId ? `fluentflow_vocab_deck_${userId}` : 'fluentflow_vocab_deck_guest';
};

/**
 * Custom Spaced Repetition Logic per user request.
 */

// Quality ratings:
// 5 - Easy (Mastery check)
// 4 - Good (4 days)
// 3 - Hard (2 days)
// 1 - Again (Immediate retry)

export const processReview = (item: SavedVocabItem, quality: number): SavedVocabItem => {
  let { interval, repetition, easinessFactor, easyCounter } = item;
  
  // Default easyCounter if it doesn't exist (migration)
  if (easyCounter === undefined) easyCounter = 0;

  if (quality === 1) {
    // === AGAIN: Repractice Immediately ===
    interval = 0; 
    repetition = 0;
    easyCounter = 0; // Reset mastery progress on fail
  } 
  else if (quality === 5) {
    // === EASY: Check for Mastery ===
    easyCounter += 1;
    repetition += 1;

    if (easyCounter >= 2) {
      // MASTERED: Never show again (set to 100 years)
      interval = 36500; 
    } else {
      // First time easy: 7 days
      interval = 7;
    }
  } 
  else {
    // === HARD (3) or GOOD (4) ===
    easyCounter = 0; // Reset consecutive easy count
    repetition += 1;

    if (quality === 3) {
      interval = 2; // Hard: 2 days
    } else if (quality === 4) {
      interval = 4; // Good: 4 days
    }
  }

  // Adjust Easiness Factor (Standard SM-2 math, kept for background weighting)
  if (quality >= 3) {
    easinessFactor = easinessFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (easinessFactor < 1.3) easinessFactor = 1.3;
  }

  // Calculate Next Review Date
  const nextReviewDate = new Date();
  
  if (interval === 0) {
    // Due immediately (keep current time or slightly past to ensure it shows up)
    nextReviewDate.setTime(Date.now()); 
  } else {
    // Add days
    nextReviewDate.setDate(nextReviewDate.getDate() + interval);
  }

  return {
    ...item,
    interval,
    repetition,
    easinessFactor,
    easyCounter,
    nextReview: nextReviewDate.getTime(),
  };
};

// Storage Helpers

export const getDeck = (): SavedVocabItem[] => {
  try {
    const data = localStorage.getItem(getStorageKey());
    const parsed = data ? JSON.parse(data) : [];
    // Safety check to ensure it's actually an array to prevent .map crashes
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("Failed to load deck", e);
    return [];
  }
};

export const saveToDeck = (vocab: VocabItem): SavedVocabItem => {
  const deck = getDeck();
  
  // Check for duplicates
  const existing = deck.find(i => i.word.toLowerCase() === vocab.word.toLowerCase());
  if (existing) return existing;

  const newItem: SavedVocabItem = {
    ...vocab,
    id: Date.now().toString(),
    interval: 0,
    repetition: 0,
    easinessFactor: 2.5,
    easyCounter: 0,
    nextReview: Date.now(), // Due immediately
  };

  deck.push(newItem);
  localStorage.setItem(getStorageKey(), JSON.stringify(deck));
  return newItem;
};

export const updateCard = (updatedItem: SavedVocabItem) => {
  const deck = getDeck();
  const index = deck.findIndex(i => i.id === updatedItem.id);
  if (index !== -1) {
    deck[index] = updatedItem;
    localStorage.setItem(getStorageKey(), JSON.stringify(deck));
  }
};

export const getDueCards = (): SavedVocabItem[] => {
  const deck = getDeck();
  const now = Date.now();
  // Return items where review time is passed OR items marked as "Again" (interval 0)
  return deck.filter(item => item.nextReview <= now && item.interval < 20000); 
  // Exclude mastered items (interval > 20000) just in case date math puts them in range
};

export const deleteCard = (id: string) => {
  const deck = getDeck();
  const newDeck = deck.filter(item => item.id !== id);
  localStorage.setItem(getStorageKey(), JSON.stringify(newDeck));
};