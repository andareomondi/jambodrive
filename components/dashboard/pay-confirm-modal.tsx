"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Banknote, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKsh } from "@/components/dashboard/dashboard-config";

interface PayConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  amount: number;
  defaultPhone: string;
  actionLabel: string;
  onConfirm: (phone: string) => void;
}

/**
 * Asks the customer to confirm the M-Pesa number before a prompt is sent.
 * Opens with the number already filled in, so the common case is one tap.
 */
export function PayConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  amount,
  defaultPhone,
  actionLabel,
  onConfirm,
}: PayConfirmModalProps) {
  const [phone, setPhone] = useState(defaultPhone);
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (open) {
      setPhone(defaultPhone);
      setError(null);
    }
  }, [open, defaultPhone]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9) {
      setError("Enter the M-Pesa number that should receive the prompt.");
      return;
    }
    onConfirm(phone.trim());
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.2 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.div
                className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border bg-card p-6 shadow-2xl sm:p-7"
                initial={reduce ? false : { opacity: 0, scale: 0.96, y: "-46%" }}
                animate={{ opacity: 1, scale: 1, y: "-50%" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: "-46%" }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Dialog.Title className="text-xl font-bold text-foreground">{title}</Dialog.Title>
                    <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                      {description}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close
                    className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>

                <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
                  <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-4 py-3">
                    <span className="text-sm text-muted-foreground">Amount due</span>
                    <span className="text-lg font-bold text-foreground">{formatKsh(amount)}</span>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="pay-phone" className="text-sm font-medium text-foreground">
                      M-Pesa number
                    </label>
                    <Input
                      id="pay-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        setError(null);
                      }}
                      placeholder="07XX XXX XXX"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "pay-phone-error" : undefined}
                    />
                    {error && (
                      <p id="pay-phone-error" role="alert" className="text-xs text-destructive">
                        {error}
                      </p>
                    )}
                  </div>
                  <Button type="submit" className="h-11 w-full rounded-xl">
                    <Banknote className="mr-2 h-4 w-4" />
                    {actionLabel}
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    <Loader2 className="mr-1 inline h-3 w-3 align-[-2px]" aria-hidden />
                    A prompt is sent to this number. Enter your M-Pesa PIN to approve it.
                  </p>
                </form>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
