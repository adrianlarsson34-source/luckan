import { useState } from "react";

const PARTS = ["Med rätt ord faller allt på ", "."];
const OPTIONS = [
  { word: "plats", right: true, why: "Falla på plats betyder att allt till slut stämmer." },
  { word: "måfå", right: false, why: "På måfå betyder utan plan, men man faller inte på måfå." },
  { word: "kant", right: false, why: "Hamna på kant betyder att bli osams." },
  { word: "spel", right: false, why: "Stå på spel betyder att riskera att gå förlorad." },
];

export function Home({ bankSize, exams }: { bankSize: number; exams: number }) {
  const [pick, setPick] = useState<number | null>(null);
  const chosen = pick === null ? null : OPTIONS[pick]!;
  return (
    <>
      <section className="hero">
        <div>
          <h1>
            {PARTS[0]}
            <span className="nowrap">
              <span key={pick} className={chosen ? (chosen.right ? "slot full" : "slot full miss") : "slot"}>
                {chosen ? chosen.word : <span className="sr">lucka</span>}
              </span>
              {PARTS[1]}
            </span>
          </h1>
          <div className="tiles" role="group" aria-label="Välj ordet som passar">
            {OPTIONS.map((option, i) => (
              <button key={option.word} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>
                {option.word}
              </button>
            ))}
          </div>
          <p className="answer" role="status">
            {chosen ? <><b>{chosen.right ? "Rätt." : "Inte riktigt."}</b> {chosen.why}</> : "Välj ordet som passar i luckan."}
          </p>
          <div className="go">
            <a className="main sun" href="#trana">Börja träna gratis</a>
            <a className="quiet" href="#prov">Gör ett provpass</a>
          </div>
        </div>
      </section>

      <section className="page intro">
        <h2 className="big">Träna meningskomplettering till högskoleprovet</h2>
        <ul className="features">
          <li>
            <div className="demo why-demo" aria-hidden="true">
              <p className="yes">tvetydigt</p>
              <p className="no">entydigt</p>
            </div>
            <h3>Förstå varje svar</h3>
            <p>Du får veta varför rätt ord är rätt och varför de tre andra faller bort.</p>
          </li>
          <li>
            <div className="demo clock-demo" aria-hidden="true">8:00</div>
            <h3>Öva mot klockan</h3>
            <p>{exams} provpass med tio uppgifter på åtta minuter, upplagda som i det riktiga provet.</p>
          </li>
          <li>
            <div className="demo word-demo" aria-hidden="true">
              <span>tradera</span><span>godtycklig</span><span>avhängig</span><span>vederlägga</span>
            </div>
            <h3>Lär dig orden du missar</h3>
            <p>Svåra ord från dina fel samlas i en egen lista, och uppgifterna går att göra om.</p>
          </li>
        </ul>
        <div className="end">
          <p><strong>{bankSize} uppgifter</strong> med en till tre luckor. Inget konto behövs.</p>
          <a className="main" href="#trana">Starta en omgång</a>
        </div>
      </section>
    </>
  );
}
