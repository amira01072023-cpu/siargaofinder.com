import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Search } from "lucide-react";
import PublicSiteHeader from "@/components/PublicSiteHeader";

export const metadata: Metadata = {
  title: "Welcome to Siargao Finder",
  description: "Choose how you would like to use Siargao Finder.",
  robots: { index: false, follow: true },
};

export default function WelcomePage() {
  return (
    <main className="page-shell">
      <PublicSiteHeader />
      <section className="page-section page-hero form-shell max-w-3xl">
        <p className="page-kicker">Account confirmed</p>
        <h1 className="page-title">Welcome to Siargao Finder</h1>
        <p className="page-subtitle">
          Do you want to add a business to the directory, or explore what is already here?
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <article className="page-card p-6 md:p-8">
            <Building2 className="h-7 w-7 text-teal-800" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-slate-900">List your business</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Submit your business details for review. It is free and takes just a few minutes.
            </p>
            <Link href="/list-your-business" className="ui-btn ui-btn--dark mt-6">
              Start business submission <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </article>

          <article className="page-card p-6 md:p-8">
            <Search className="h-7 w-7 text-teal-800" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-slate-900">Explore the directory</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Browse local businesses, services, places, and practical contacts across Siargao.
            </p>
            <Link href="/" className="ui-btn ui-btn--soft mt-6">
              Browse Siargao Finder <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>
    </main>
  );
}
