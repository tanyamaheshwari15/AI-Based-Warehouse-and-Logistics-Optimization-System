import { useCallback, useEffect, useMemo, useState } from "react";
import SessionContext from "./session.js";
import { api, AUTH_TOKEN_KEY, AUTH_USER_KEY } from "./services/api.js";

function saveSession({ user, token }) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      return undefined;
    }

    let active = true;
    api.auth.me()
      .then(({ user: currentUser }) => {
        if (!active) return;
        setUser(currentUser);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentUser));
      })
      .catch((error) => {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        if (active) {
          setUser(null);
          setSessionError(`Your saved session could not be validated: ${error.message}`);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const result = await api.auth.login({ email, password });
    saveSession(result);
    setUser(result.user);
    setSessionError("");
    return result.user;
  }, []);

  const signUp = useCallback(async (name, email, password, role) => {
    const result = await api.auth.register({ name, email, password, role });
    saveSession(result);
    setUser(result.user);
    setSessionError("");
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setUser(null);
    setSessionError("");
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, sessionError, signIn, signUp, signOut }),
    [user, isLoading, sessionError, signIn, signUp, signOut]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
