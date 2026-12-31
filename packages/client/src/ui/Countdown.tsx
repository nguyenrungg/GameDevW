import { useEffect, useState } from "react";

/** Time left until `endsAt` (`performance.now()` clock), as m:ss. */
export function Countdown({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</>;
}
