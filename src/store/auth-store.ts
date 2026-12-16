import { create } from "zustand";

export type AuthUser = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  role: string;
  accountStatus: string;
  mustChangePassword: boolean;
};

type AuthState = {
  accessToken: string | null;
  user: AuthUser | null;
  isInitialized: boolean;

  setAuth: (accessToken: string, user: AuthUser) => void;
  clearAuth: () => void;
  updateUser: (user: Partial<AuthUser>) => void;
  setInitialized: (initialized: boolean) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isInitialized: false,

  setAuth: (accessToken, user) => {
    set({
      accessToken,
      user,
      isInitialized: true,
    });
  },

  clearAuth: () => {
    set({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
  },

  updateUser: (updatedUser) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...updatedUser } : null,
    }));
  },

  setInitialized: (initialized) => {
    set({ isInitialized: initialized });
  },
}));
