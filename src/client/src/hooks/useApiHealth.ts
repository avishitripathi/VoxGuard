import { useEffect, useState } from "react";
import { apiGet } from "../services/api";

export type HealthState = "checking" | "online" | "offline";

export function useApiHealth(): HealthState {
  const [state, setState] = useState<HealthState>("checking");

  useEffect(() => {
    let cancelled = false;
    const check = () =>
      apiGet("/health")
        .then(() => !cancelled && setState("online"))
        .catch(() => !cancelled && setState("offline"));

    check();
    const id = setInterval(check, 15000); // re-check every 15s
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return state;
}