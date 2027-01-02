import { AuthShell } from "@/components/auth-shell";
import type { Locale } from "@/i18n";
import { legalUi, type LegalDocument } from "@/i18n/legal-copy";
import {
  COOKIE_INVENTORY,
  LEGAL_SUBPROCESSORS,
  LOCAL_STORAGE_INVENTORY,
} from "@/lib/legal";

export function LegalDocumentPage({
  locale,
  localeLabel,
  document,
  showSubprocessors = false,
  showCookieTables = false,
}: {
  locale: Locale;
  localeLabel: string;
  document: LegalDocument;
  showSubprocessors?: boolean;
  showCookieTables?: boolean;
}) {
  const copy = legalUi(locale);
  return (
    <AuthShell locale={locale} localeLabel={localeLabel} wide>
      <article className="rl-legal-page">
        <p className="rl-legal-lawyer-note">{copy.lawyerNote}</p>
        <h1>{document.title}</h1>
        <p className="rl-legal-updated">{document.updated}</p>
        <p>{document.intro}</p>
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
        {showCookieTables ? (
          <>
            <section>
              <h2>{copy.cookiesTableHeading}</h2>
              <div className="rl-legal-table-wrap">
                <table className="rl-legal-table">
                  <thead>
                    <tr>
                      <th>{copy.colName}</th>
                      <th>{copy.colType}</th>
                      <th>{copy.colDuration}</th>
                      <th>{copy.colPurpose}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COOKIE_INVENTORY.map((row) => (
                      <tr key={row.name}>
                        <td>{row.name}</td>
                        <td>{copy.essential}</td>
                        <td>{locale === "en" ? row.durationEn : row.durationRo}</td>
                        <td>{locale === "en" ? row.purposeEn : row.purposeRo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>{copy.storageTableHeading}</h2>
              <div className="rl-legal-table-wrap">
                <table className="rl-legal-table">
                  <thead>
                    <tr>
                      <th>{copy.colName}</th>
                      <th>{copy.colPurpose}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LOCAL_STORAGE_INVENTORY.map((row) => (
                      <tr key={row.name}>
                        <td>{row.name}</td>
                        <td>{locale === "en" ? row.purposeEn : row.purposeRo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : null}
        {showSubprocessors ? (
          <section>
            <h2>{copy.subprocessorsHeading}</h2>
            <div className="rl-legal-table-wrap">
              <table className="rl-legal-table">
                <thead>
                  <tr>
                    <th>{copy.colName}</th>
                    <th>{copy.colPurpose}</th>
                  </tr>
                </thead>
                <tbody>
                  {LEGAL_SUBPROCESSORS.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>{locale === "en" ? row.purposeEn : row.purposeRo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </article>
    </AuthShell>
  );
}
