import { useCallback, useEffect, useState } from "react";

export default function useApiResource(loader) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(loader));
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((current) => current + 1), []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return undefined;
        if (!loader) {
          setData(null);
          setError("");
          setLoading(false);
          return undefined;
        }
        setLoading(true);
        setError("");
        return loader();
      })
      .then((result) => {
        if (active && loader) setData(result?.data ?? result);
      })
      .catch((requestError) => {
        if (active) {
          setData(null);
          setError(requestError.message || "Unable to load this data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [loader, reloadKey]);

  return { data, loading, error, reload };
}
