import React, { createContext, useContext, useState } from 'react';
import { User } from '../types';

interface AuthCtx {
  user: User | null;
  login: (user: User) => void;
  logout: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthCtx>({ user: null, login: () => {}, logout: () => {}, updateUser: () => {} });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    try {
      if (!saved) return null;
      const u = JSON.parse(saved) as User;
      const isIDUser = u.employeeId?.startsWith('ID-') || 
        ['nihar', 'lijeesh', 'ankit', 'namita', 'pallavi', 'meenakshi', 'divya', 'giselle'].includes(u.id);
      if (isIDUser && u.role !== 'ID') {
        u.role = 'ID';
        localStorage.setItem('user', JSON.stringify(u));
      }
      return u;
    } catch {
      return null;
    }
  });

  const login = (newUser: User) => {
    setUser(newUser);
    localStorage.setItem('user', JSON.stringify(newUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
