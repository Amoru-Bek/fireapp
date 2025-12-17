import { TestRecord, TestResult } from '../types';
import { getCurrentUserId, getCurrentUser } from './authService';

const getHistoryKey = () => {
  const userId = getCurrentUserId();
  return userId ? `fluentflow_test_history_${userId}` : 'fluentflow_test_history_guest';
};

const getProfileKey = () => {
  const userId = getCurrentUserId();
  return userId ? `fluentflow_user_profile_${userId}` : 'fluentflow_user_profile_guest';
};

export interface UserProfileData {
  name: string;
  joinDate: number;
}

export const getUserProfile = (): UserProfileData => {
  try {
    const data = localStorage.getItem(getProfileKey());
    if (data) return JSON.parse(data);

    // If no specific profile data exists, init from Auth user or default
    const authUser = getCurrentUser();
    const initial: UserProfileData = { 
      name: authUser?.name || 'Student', 
      joinDate: Date.now() 
    };
    
    // Save this initial state so future updates persist
    localStorage.setItem(getProfileKey(), JSON.stringify(initial));
    return initial;
  } catch {
    return { name: 'Student', joinDate: Date.now() };
  }
};

export const updateUserProfile = (data: Partial<UserProfileData>) => {
  const current = getUserProfile();
  const updated = { ...current, ...data };
  localStorage.setItem(getProfileKey(), JSON.stringify(updated));
  return updated;
};

export const getTestHistory = (): TestRecord[] => {
  try {
    const data = localStorage.getItem(getHistoryKey());
    const parsed = data ? JSON.parse(data) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveTestResult = (result: TestResult): TestRecord => {
  // Requirement: Remove old certificates, keep only the latest.
  // Instead of fetching existing history and appending, we create a new array with just this result.
  const newRecord: TestRecord = {
    id: Date.now().toString(),
    date: Date.now(),
    level: result.level,
    score: result.score,
    feedback: result.feedback
  };
  
  // Overwrite previous history with the new record only
  const history = [newRecord];
  localStorage.setItem(getHistoryKey(), JSON.stringify(history));
  return newRecord;
};