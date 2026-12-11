import { ArrowLeft } from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="app-grid absolute inset-0 opacity-80" />
        <div className="absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600/[0.1] blur-[130px]" />
      </div>

      <div className="relative max-w-md text-center">
        <div className="flex justify-center">
          <BrandLockup className="h-[56px] w-[244px]" />
        </div>
        <p className="mt-6 text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
          Marketing command center
        </p>
        <p className="mt-4 bg-brand-gradient bg-clip-text text-[86px] font-semibold leading-none tracking-[-0.06em] text-transparent">
          404
        </p>
        <h1 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-white">
          This page is not in the workspace
        </h1>
        <p className="mt-3 text-[13px] leading-6 text-white/45">
          The link may be outdated, or the section has not been built yet.
          The office is the best place to continue.
        </p>
        <div className="mt-7 flex justify-center">
          <ButtonLink href="/office" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the office
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
