import { useEffect, useState } from "react";

export const PAYMENT_UPDATE_STORAGE_KEY = "ejf:payment-security-update:v1:seen";
const PAYMENT_UPDATE_SEEN_EVENT = "ejf:payment-security-update:seen";

export function markPaymentUpdateSeen() {
  try {
    localStorage.setItem(PAYMENT_UPDATE_STORAGE_KEY, "seen");
    window.dispatchEvent(new Event(PAYMENT_UPDATE_SEEN_EVENT));
  } catch (error) {
    console.error("Could not save the payment update preference.", error);
  }
}

function hasSeenPaymentUpdate() {
  try {
    return localStorage.getItem(PAYMENT_UPDATE_STORAGE_KEY) === "seen";
  } catch (error) {
    console.error("Could not read the payment update preference.", error);
    return false;
  }
}

export default function PaymentUpdateBadge({ className = "" }: { className?: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!hasSeenPaymentUpdate());
    const handleSeen = () => setVisible(false);
    window.addEventListener(PAYMENT_UPDATE_SEEN_EVENT, handleSeen);
    return () => window.removeEventListener(PAYMENT_UPDATE_SEEN_EVENT, handleSeen);
  }, []);

  if (!visible) return null;

  const dismiss = (event: React.MouseEvent | React.KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if ("key" in event && event.key !== "Enter" && event.key !== " ") return;
    markPaymentUpdateSeen();
  };

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="Dismiss new payment security update"
      title="Click to dismiss"
      onClick={dismiss}
      onKeyDown={dismiss}
      className={`inline-flex items-center rounded-full bg-[#d4a017] px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.12em] text-[#0e1f3d] shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a017] focus-visible:ring-offset-2 ${className}`}
    >
      New
    </span>
  );
}
