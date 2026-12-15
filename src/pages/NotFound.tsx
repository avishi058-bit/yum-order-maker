import { useLocation, useNavigate } from "react-router-dom";
import { EVENT_DEPOSIT_KEY } from "@/lib/eventDeposit";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // The payment page sends a cancelled payment to /checkout. After an event
  // deposit, go back to the booking so it can be paid again.
  useEffect(() => {
    if (!location.pathname.startsWith("/checkout")) return;
    try {
      const ev = JSON.parse(sessionStorage.getItem(EVENT_DEPOSIT_KEY) ?? "{}");
      if (ev.bookingId) navigate(`/events?booking=${encodeURIComponent(ev.bookingId)}&cancelled=1`, { replace: true });
    } catch { /* nothing saved */ }
  }, [location.pathname, navigate]);

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
