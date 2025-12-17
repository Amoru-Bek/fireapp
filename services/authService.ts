import { User } from "../types";

const USERS_KEY = 'fluentflow_users';
const CURRENT_USER_KEY = 'fluentflow_current_user_id';

// SECURITY: Use Web Crypto API for secure hashing
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await window.crypto.subtle.digest('SHA-256', data);
  // Convert buffer to hex string
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export const getUsers = (): User[] => {
  try {
    const data = localStorage.getItem(USERS_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const saveUser = (user: User) => {
  const users = getUsers();
  users.push(user);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
};

export const getCurrentUserId = (): string | null => {
  return localStorage.getItem(CURRENT_USER_KEY);
};

export const getCurrentUser = (): User | null => {
  const id = getCurrentUserId();
  if (!id) return null;
  const users = getUsers();
  return users.find(u => u.id === id) || null;
};

// Converted to async to support hashing
export const login = async (username: string, password: string): Promise<boolean> => {
  const users = getUsers();
  const hashedPassword = await hashPassword(password);
  
  // Secure comparison
  const user = users.find(u => u.username === username && u.password === hashedPassword);
  
  if (user) {
    localStorage.setItem(CURRENT_USER_KEY, user.id);
    return true;
  }
  return false;
};

export const register = async (username: string, password: string): Promise<{ success: boolean; message?: string }> => {
  const users = getUsers();
  // Case-insensitive username check
  if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
    return { success: false, message: 'Username already exists' };
  }

  const hashedPassword = await hashPassword(password);

  const newUser: User = {
    id: Date.now().toString(),
    username,
    password: hashedPassword, // Store hash, not plain text
    name: username.charAt(0).toUpperCase() + username.slice(1)
  };

  saveUser(newUser);
  // Auto login
  localStorage.setItem(CURRENT_USER_KEY, newUser.id);
  return { success: true };
};

export const logout = () => {
  localStorage.removeItem(CURRENT_USER_KEY);
};