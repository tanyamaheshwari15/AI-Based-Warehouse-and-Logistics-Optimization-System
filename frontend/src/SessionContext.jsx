import { useCallback, useMemo, useState } from "react";
import SessionContext from "./session.js";

const SESSION_KEY = "supplychainiq-demo-user";

function getSavedUser() {
  const savedUser = localStorage.getItem(SESSION_KEY);
  if (!savedUser) return null;

  try {
    const parsed = JSON.parse(savedUser);
    if (!parsed || typeof parsed !== "object") return null;
    const role = ["Admin", "Warehouse Manager", "Customer"].includes(parsed.role)
      ? parsed.role
      : "Customer";
    return { ...parsed, role };
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(getSavedUser);

  const signIn = useCallback((email, role = "Customer") => {
    const signedInUser = {
      name: email.split("@")[0] || "Workspace User",
      email,
      role,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(signedInUser));
    setUser(signedInUser);
  }, []);

  const signUp = useCallback((name, email, role = "Customer") => {
    const signedUpUser = { name: name.trim(), email, role: role === "Admin" ? "Customer" : role };
    localStorage.setItem(SESSION_KEY, JSON.stringify(signedUpUser));
    setUser(signedUpUser);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, signIn, signUp, signOut }),
    [user, signIn, signUp, signOut]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
