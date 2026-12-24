import { Gamepad2 } from "lucide-react";
import { Link } from "react-router-dom";

/** Opens the waiting games from any "your order is being made" screen. */
const PlayWhileWaiting = ({ className = "", onClick }: { className?: string; onClick?: () => void }) => (
  <Link
    to="/games"
    onClick={onClick}
    className={`flex w-full items-center justify-center gap-2 rounded-xl border-2 border-primary bg-transparent py-3 font-bold text-foreground transition-colors hover:bg-primary/10 ${className}`}
  >
    <Gamepad2 size={20} className="text-primary" aria-hidden />
    לשחק בינתיים
  </Link>
);

export default PlayWhileWaiting;
