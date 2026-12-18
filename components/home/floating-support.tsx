"use client";

import { useState } from "react";
import {
  HelpCircle,
  X,
  MessageCircle,
  Phone,
  Mail,
  Instagram,
  Facebook,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import * as Dialog from "@radix-ui/react-dialog";

const CONTACT_OPTIONS = [
  {
    icon: MessageCircle,
    label: "WhatsApp",
    description: "Chat with us instantly",
    href: "https://wa.me/254758500943",
    external: true,
  },
  {
    icon: Phone,
    label: "Call Us",
    description: "+254 758 500943",
    href: "tel:+254758500943",
    external: false,
  },
  {
    icon: Mail,
    label: "Email",
    description: "cosmaragroup@gmail.com",
    href: "mailto:cosmaragroup@gmail.com",
    external: false,
  },
] as const;

/* Social profiles shown in the support panel. Set `href` to the full profile URL once the
 * account is confirmed. A platform with no href is hidden, so placeholder links never ship. */
const SOCIAL_MEDIA: {
  label: string;
  href: string | null;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { label: "Instagram", href: null, color: "text-pink-600 hover:bg-pink-600/10", icon: Instagram },
  { label: "Facebook", href: null, color: "text-blue-600 hover:bg-blue-600/10", icon: Facebook },
  { label: "TikTok", href: null, color: "text-foreground hover:bg-foreground/10", icon: TikTokIcon },
  { label: "X", href: null, color: "text-foreground hover:bg-foreground/10", icon: XIcon },
];

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.3v12.6a2.6 2.6 0 1 1-1.8-2.5V9.7a5.9 5.9 0 1 0 5.1 5.9V8.9a7.4 7.4 0 0 0 4.3 1.4V7a4.3 4.3 0 0 1-3.2-1.2Z" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.2 21H2.1l7.2-8.3L1.7 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
    </svg>
  );
}

export function FloatingSupport() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {/* Trigger */}
      <Dialog.Trigger asChild>
        <Button
          className="fixed bottom-5 right-4 h-14 w-14 bg-accent hover:bg-accent/90 text-accent-foreground rounded-full shadow-2xl hover:scale-110 transition-all z-50 border border-transparent ring-4 ring-accent/20 sm:bottom-6 sm:right-6"
          size="icon"
          aria-label="Open support"
        >
          <HelpCircle className="h-6 w-6" />
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

        <Dialog.Content className="fixed bottom-[5.25rem] left-4 right-4 z-50 max-h-[75vh] w-auto overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-bottom-2 data-[state=open]:slide-in-from-bottom-2 sm:left-auto sm:right-6 sm:w-80 sm:bottom-24">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-border">
            <div>
              <Dialog.Title className="font-semibold text-foreground">
                Need help?
              </Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground mt-0.5">
                We&apos;re available 24/7
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Dialog.Close>
          </div>

          {/* Contact options */}
          <div className="p-3 space-y-1.5">
            {CONTACT_OPTIONS.map(
              ({ icon: Icon, label, description, href, external }) => {
                const isWhatsApp = label === "WhatsApp";

                return (
                  <a
                    key={label}
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-4 p-3 rounded-xl transition-colors group ${
                      isWhatsApp
                        ? "bg-[#25D366] hover:bg-[#128C7E]"
                        : "hover:bg-accent/10"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isWhatsApp
                          ? "bg-white/20 group-hover:bg-white/30"
                          : "bg-accent/10 group-hover:bg-accent/20"
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          isWhatsApp ? "text-white" : "text-accent"
                        }`}
                      />
                    </div>
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          isWhatsApp ? "text-white" : "text-foreground"
                        }`}
                      >
                        {label}
                      </p>
                      <p
                        className={`text-xs ${
                          isWhatsApp ? "text-white/90" : "text-muted-foreground"
                        }`}
                      >
                        {description}
                      </p>
                    </div>
                  </a>
                );
              },
            )}
          </div>

          {/* Social Media Icons: only confirmed profiles are shown */}
          {SOCIAL_MEDIA.some((item) => item.href) && (
            <div className="px-5 py-3 border-t border-border">
              <div className="flex justify-center gap-3">
                {SOCIAL_MEDIA.filter((item) => item.href).map(({ icon: Icon, label, href, color }) => (
                  <a
                    key={label}
                    href={href ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Cosmara on ${label}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-110 ${color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Footer note */}
          <div className="px-5 pb-4">
            <p className="text-xs text-muted-foreground text-center">
              Average response time: under 5 minutes
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
