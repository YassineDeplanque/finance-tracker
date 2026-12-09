import { createContext, useCallback, useContext, useMemo, useState } from "react";

const AuthContext = createContext();

const USER_KEY = "user";
const TOKEN_KEY = "token";

const tokenIsValid = (token) => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return !payload.exp || payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

// Restore the session after a page reload, as long as the JWT has not expired.
const readStoredUser = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || !tokenIsValid(token)) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return null;
  }
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || { email: "" };
  } catch {
    return { email: "" };
  }
};

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(readStoredUser);

  const login = useCallback((token, loggedUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(loggedUser));
    setUserState(loggedUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUserState(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
