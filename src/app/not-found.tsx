import { LegalFooter } from "@/components/legal/legal-footer";
import { RedLineSwooshLogo } from "@/components/logo";
import { getLocale } from "@/i18n";

export const instant = false;

export default async function NotFound() {
  const locale = await getLocale();
  return (
    <div className="rl-not-found grid min-h-screen place-items-center bg-[#05070d] px-6 text-center text-[#f4f7fb]">
      <div className="flex flex-col items-center">
        <RedLineSwooshLogo href="/" className="text-[1.45rem]" />
        <h1 className="mt-8 text-4xl">404</h1>
        <p className="mt-2 text-[#c5cddd]">Pagina nu există. / This page does not exist.</p>
        <div className="mt-8">
          <LegalFooter locale={locale} compact />
        </div>
      </div>
    </div>
  );
}
