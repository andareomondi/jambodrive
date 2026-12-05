/** Opens Paystack's checkout as a popup over the page. Client-side only. */

const PAYSTACK_INLINE_SRC = "https://js.paystack.co/v2/inline.js";

interface PaystackPopup {
  resumeTransaction(
    accessCode: string,
    callbacks: {
      onSuccess?: (transaction: unknown) => void;
      onCancel?: () => void;
      onError?: (error?: { message?: string }) => void;
    },
  ): void;
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopup;
  }
}

export interface PaystackCheckoutHandlers {
  /** The customer paid. Confirmation still comes from the server. */
  onSuccess: () => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

let scriptPromise: Promise<new () => PaystackPopup> | null = null;

function loadPaystackScript(): Promise<new () => PaystackPopup> {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop);

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = PAYSTACK_INLINE_SRC;
      script.async = true;
      script.onload = () => {
        const loaded = window.PaystackPop;
        if (loaded) {
          resolve(loaded);
          return;
        }
        scriptPromise = null;
        reject(new Error("Paystack checkout did not load. Please try again."));
      };
      script.onerror = () => {
        script.remove();
        scriptPromise = null;
        reject(new Error("Could not load Paystack checkout. Check your connection and try again."));
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

/** Paystack checkout links look like https://checkout.paystack.com/<access_code>. */
export function accessCodeFromCheckoutUrl(url: string): string | null {
  const match = /^https:\/\/checkout\.paystack\.com\/([^/?#\s]+)\/?(?:[?#]\S*)?$/.exec(url.trim());
  return match ? match[1] : null;
}

/** Rejects only if the popup cannot start. Once it is open, the outcome arrives through `handlers`. */
export async function openPaystackCheckout(authorizationUrl: string, handlers: PaystackCheckoutHandlers) {
  const accessCode = accessCodeFromCheckoutUrl(authorizationUrl);
  if (!accessCode) throw new Error("The Paystack checkout link is not valid.");

  const PaystackPop = await loadPaystackScript();
  new PaystackPop().resumeTransaction(accessCode, {
    onSuccess: () => handlers.onSuccess(),
    onCancel: () => handlers.onCancel(),
    onError: (error) => handlers.onError(error?.message || "Paystack could not complete the payment."),
  });
}
