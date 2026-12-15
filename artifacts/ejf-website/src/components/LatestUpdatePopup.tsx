import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, CreditCard, ShieldCheck, X } from "lucide-react";
import { Link } from "wouter";
import { markPaymentUpdateSeen, PAYMENT_UPDATE_STORAGE_KEY } from "@/components/PaymentUpdateBadge";

const STORY_URL = "/updates";

function hasSeenUpdate() {
  try {
    return localStorage.getItem(PAYMENT_UPDATE_STORAGE_KEY) === "seen";
  } catch (error) {
    console.error("Could not read the payment update preference from local storage.", error);
    return false;
  }
}

export default function LatestUpdatePopup({ userId }: { userId: string | null }) {
  const [openForUser, setOpenForUser] = useState<string | null>(null);
  const isOpen = Boolean(userId && openForUser === userId);

  useEffect(() => {
    if (!userId) {
      setOpenForUser(null);
      return;
    }

    setOpenForUser(hasSeenUpdate() ? null : userId);
  }, [userId]);

  const markAsSeen = () => {
    markPaymentUpdateSeen();
    setOpenForUser(null);
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) markAsSeen();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-[#061128]/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[10001] max-h-[min(84vh,620px)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-white/60 bg-white shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:max-w-lg">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#0e1f3d] via-[#173664] to-[#0a1628] px-5 py-7 sm:px-8 sm:py-9">
            <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-[#d4a017]/20" />
            <div className="absolute -bottom-36 -left-24 h-80 w-80 rounded-full border border-white/10" />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close latest update"
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a017]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
            <div className="relative flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#d4a017] text-[#0e1f3d] shadow-xl shadow-black/20 sm:h-20 sm:w-20 sm:rounded-3xl">
                <ShieldCheck className="h-9 w-9 sm:h-11 sm:w-11" strokeWidth={1.7} aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[#f0c84b] sm:mt-6 sm:tracking-[0.28em]">Latest EJF update</p>
              <h2 className="mt-2 max-w-lg text-2xl font-black leading-tight text-white sm:mt-3 sm:text-3xl">Safer, simpler giving is here.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:mt-4 sm:leading-7 sm:text-base">We have improved the donation experience so you can support economic justice with clearer choices and a smoother payment journey.</p>
            </div>
          </div>

          <div className="px-5 py-5 sm:px-8 sm:py-7">
            <Dialog.Title className="sr-only">New secure payment implementation</Dialog.Title>
            <Dialog.Description className="sr-only">Learn about EJF’s latest payment and donation improvements.</Dialog.Description>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-gray-100 bg-[#f7f8fb] p-4"><CreditCard className="h-5 w-5 text-[#2a78b8]" aria-hidden="true" /><p className="mt-3 text-sm font-bold text-[#0e1f3d]">Clearer checkout</p><p className="mt-1 text-xs leading-relaxed text-gray-500">Secure global checkout is the normal payment option.</p></div>
              <div className="rounded-2xl border border-gray-100 bg-[#f7f8fb] p-4"><span className="text-lg text-[#2e9b72]">✓</span><p className="mt-3 text-sm font-bold text-[#0e1f3d]">Less friction</p><p className="mt-1 text-xs leading-relaxed text-gray-500">Email is optional when you donate.</p></div>
              <div className="rounded-2xl border border-gray-100 bg-[#f7f8fb] p-4"><ShieldCheck className="h-5 w-5 text-[#d4a017]" aria-hidden="true" /><p className="mt-3 text-sm font-bold text-[#0e1f3d]">Helpful fallback</p><p className="mt-1 text-xs leading-relaxed text-gray-500">Kenya-only M-Pesa appears when global checkout needs support.</p></div>
            </div>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href={STORY_URL}
                onClick={markAsSeen}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0e1f3d] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#1a3a6e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a017] focus-visible:ring-offset-2"
              >
                See what’s new in EJF
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-xl px-5 py-3 text-sm font-semibold text-[#08152F]/65 transition-colors hover:bg-[#08152F]/5 hover:text-[#08152F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a017]"
                >
                  Maybe later
                </button>
              </Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
