import { create } from 'zustand';
import { User } from '../types/index.ts';
import { api } from '../api/client.ts';

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  loginModalOpen: boolean;
  registerModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;
  setRegisterModalOpen: (open: boolean) => void;
  fetchMe: () => Promise<void>;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,
  loginModalOpen: false,
  registerModalOpen: false,
  setLoginModalOpen: (open) => set({ loginModalOpen: open }),
  setRegisterModalOpen: (open) => set({ registerModalOpen: open }),

  fetchMe: async () => {
    try {
      set({ loading: true });
      const res = await api.get('/auth/me');
      if (res.data?.data?.user) {
        set({ user: res.data.data.user, initialized: true, loading: false });
      } else {
        set({ user: null, initialized: true, loading: false });
      }
    } catch {
      set({ user: null, initialized: true, loading: false });
    }
  },

  login: async (email: string, pass: string) => {
    set({ loading: true });
    try {
      const res = await api.post('/auth/login', { email, password: pass });
      const user = res.data.data.user;
      set({ user, loginModalOpen: false, loading: false });
    } finally {
      set({ loading: false });
    }
  },

  register: async (email: string, pass: string, name: string) => {
    set({ loading: true });
    try {
      const res = await api.post('/auth/register', { email, password: pass, name });
      const user = res.data.data.user;
      set({ user, registerModalOpen: false, loading: false });
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      set({ user: null });
    }
  },
}));
