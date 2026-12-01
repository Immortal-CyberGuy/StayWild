import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import API from "./api";
import { stays } from "./data";
import { getToken } from "./utils/auth";
const Context = createContext();
export function readLocal(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(fallback) && !Array.isArray(value)) return fallback;
    return value ?? fallback;
  } catch {
    return fallback;
  }
}
function currentUser() {
  return getToken() ? readLocal("user", null) : null;
}
export function StoreProvider({ children }) {
  const [catalog, setCatalog] = useState({
    properties: [],
    demo: false,
    hasLive: false,
    loading: true,
    offline: false,
  });
  const version = useRef(0);
  const [user, setUser] = useState(currentUser);
  const [saved, setSaved] = useState(() => readLocal("staywild:saved", []));
  const [localTrips, setLocalTrips] = useState(() =>
    readLocal("staywild:trips", []),
  );
  const [notice, notify] = useState("");
  const refresh = useCallback(async () => {
    const attempt = ++version.current;
    setCatalog((previous) => ({ ...previous, loading: true }));
    try {
      const { data } = await API.get("/properties", { timeout: 5000 });
      if (!Array.isArray(data)) throw new Error("Invalid catalogue");
      if (attempt === version.current)
        setCatalog({
          properties: data,
          hasLive: true,
          demo: false,
          loading: false,
          offline: false,
        });
    } catch {
      if (attempt === version.current)
        setCatalog((previous) => ({
          properties: previous.hasLive ? previous.properties : stays,
          hasLive: previous.hasLive,
          demo: !previous.hasLive,
          loading: false,
          offline: true,
        }));
    }
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener("online", refresh);
    return () => {
      version.current++;
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    const sync = () => setUser(currentUser());
    window.addEventListener("staywild-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("staywild-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("staywild:saved", JSON.stringify(saved));
    } catch {
      notify("Your browser can only keep saved stays until this page closes.");
    }
  }, [saved]);
  useEffect(() => {
    try {
      localStorage.setItem("staywild:trips", JSON.stringify(localTrips));
    } catch {
      notify("Your browser can only keep demo trips until this page closes.");
    }
  }, [localTrips]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  function published(property) {
    version.current++;
    setCatalog((old) => ({
      loading: false,
      hasLive: true,
      demo: false,
      offline: false,
      properties: [
        property,
        ...(old.demo
          ? []
          : old.properties.filter((p) => p._id !== property._id)),
      ],
    }));
    refresh();
  }
  function removed(id) {
    version.current++;
    setCatalog((old) => ({
      ...old,
      loading: false,
      properties: old.properties.filter((p) => p._id !== id),
    }));
    setSaved((ids) => ids.filter((value) => value !== id));
  }
  function toggleSave(id) {
    setSaved((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
  }
  return (
    <Context.Provider
      value={{
        ...catalog,
        refresh,
        published,
        removed,
        user,
        saved,
        toggleSave,
        localTrips,
        setLocalTrips,
        notify,
      }}
    >
      {children}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </Context.Provider>
  );
}
export const useStore = () => useContext(Context);
