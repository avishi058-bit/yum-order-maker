/** A green message icon, like the one a text message arrives with. */
const SmsIcon = ({ className = "h-9 w-9 rounded-[9px]" }: { className?: string }) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center bg-gradient-to-b from-[#67e86f] to-[#0bbd2c] ${className}`}>
    <svg viewBox="0 0 24 24" className="h-[70%] w-[70%]" fill="#fff"><path d="M12 3.4c-5.3 0-9.5 3.5-9.5 7.8 0 2.7 1.7 5.1 4.3 6.5-.2 1.1-.8 2.1-1.7 2.9 1.7-.1 3.3-.8 4.5-1.8.8.1 1.6.2 2.4.2 5.3 0 9.5-3.5 9.5-7.8S17.3 3.4 12 3.4z" /></svg>
  </span>
);

export default SmsIcon;
