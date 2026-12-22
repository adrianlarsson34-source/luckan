import type { ReactNode } from "react";

/** Start of the MEK section: what each way to practise is for. */
export function Mek({ level, dailyDone, ongoing, canCreate, exams }: {
  level: string | null;
  dailyDone: boolean;
  /** Number of a practice test that has been started but not handed in. */
  ongoing: number | null;
  canCreate: boolean;
  exams: number;
}) {
  const choice = (href: string, kind: string, title: string, when: string, art: ReactNode, action: string) => (
    <a className={`choice-card ${kind}`} href={href}>
      <span className="art" aria-hidden="true">{art}</span>
      <h2>{title}</h2>
      <p>{when}</p>
      <b>{action}</b>
    </a>
  );
  return (
    <section className="page mek">
      <div className="heading">
        <h1 className="big">MEK</h1>
        {level && <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>}
      </div>
      <p className="lead">Fyll luckorna i korta texter. Hur vill du öva?</p>
      <div className="choices">
        {choice("#trana", "calm", "Öva i lugn och ro", "En uppgift i taget. Du får svaret och förklaringen direkt. Börja här om du vill lära dig.", <><i /><i className="fill">ord</i><i /></>, "Börja öva")}
        {choice("#prov", "race-card", "Gör ett provpass", `Tio uppgifter på åtta minuter, som på riktiga provet. Du får svaren när du har lämnat in. ${exams} pass att välja på.`, "8:00", ongoing ? `Fortsätt provpass ${ongoing}` : "Välj provpass")}
      </div>
      <ul className="more">
        <li>
          <a href="#dagens"><strong>Dagens lucka</strong><span>{dailyDone ? "Klar för i dag. En ny kommer vid midnatt." : "En uppgift om dagen, samma för alla."}</span></a>
        </li>
        {canCreate && (
          <li>
            <a href="#skapa"><strong>Skapa egna uppgifter</strong><span>Välj ett ämne, så skriver AI nya uppgifter åt dig.</span></a>
          </li>
        )}
      </ul>
    </section>
  );
}
