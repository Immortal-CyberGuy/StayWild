import { useCallback, useEffect, useState } from "react";
import API from "../api";
export function errorText(err) {
  return (
    err.response?.data?.message ||
    "The service could not be reached. Please try again."
  );
}
export function useResource(path, scope = "") {
  const key = scope + " " + path;
  const [state, setState] = useState(null),
    [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    API.get(path, { signal: controller.signal })
      .then(({ data }) => setState({ key, data }))
      .catch((err) => {
        if (!controller.signal.aborted)
          setState({ key, error: errorText(err) });
      });
    return () => controller.abort();
  }, [key, path, version]);
  return { ...(state?.key === key && path ? state : {}), reload };
}
