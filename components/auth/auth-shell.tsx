import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";

export function BrandLogo({ size = 40 }: { size?: number }) {
  return (
    <AppImage
      src="/favicon.ico"
      alt="Cosmara logo"
      width={size}
      height={size}
      priority
      className="mx-auto rounded-full border border-transparent ring-1 ring-border shadow-xs"
    />
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-svh w-full items-center justify-center overflow-hidden bg-neutral-950 px-4 py-12 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <AppImage
          src="/hero/car1.webp"
          alt="Cosmara fleet vehicle background"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/65 to-black/85" />
      </div>

      <div className="w-full max-w-sm">
        <BackToHome tone="onDark" className="mb-6" />
        {children}
      </div>
    </div>
  );
}
