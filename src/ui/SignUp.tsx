import { useState } from "react";
import { midnight, signUp } from "../core/exams.ts";
import { calendarFile } from "../core/reminder.ts";
import { saveCalendar } from "./calendar.ts";
import { SIGN_UP_KEY, useStored } from "./store.ts";

const PAGE = "https://www.studera.nu/hogskoleprov/anmalan/forbered/";
const written = (day: string) => new Date(midnight(day)).toLocaleDateString("sv-SE", { day: "numeric", month: "long" });
/** "7–14 januari" */
const span = (from: string, to: string) => `${new Date(midnight(from)).getDate()}–${written(to)}`;

/** Tells when it is time to sign up for the exam. A visitor who misses that week has practised in vain. */
export function SignUp() {
  const [hidden, setHidden] = useStored<string>(SIGN_UP_KEY, "");
  const [told, setTold] = useState(false);
  const now = Date.now();
  const exam = signUp(now);
  // Hidden before it opened means "not now", so it comes back once when it opens.
  const mark = exam && `${exam.day} ${exam.open ? "open" : "soon"}`;
  if (!exam || hidden === mark) return null;
  const remind = () => {
    const from = new Date(midnight(exam.opens));
    from.setHours(9);
    saveCalendar(calendarFile({ from, until: null, address: PAGE, title: "Anmäl dig till högskoleprovet", text: `Sista dagen är den ${written(exam.closes)}.` }, now), "anmalan.ics");
    setTold(true);
  };
  return (
    <aside className="sign-up" aria-labelledby="sign-up">
      <div>
        <h2 id="sign-up">{exam.last ? "Sista dagen att anmäla sig" : exam.open ? "Anmälan är öppen" : `Anmäl dig ${span(exam.opens, exam.closes)}`}</h2>
        <p>
          {exam.last
            ? `I dag stänger anmälan till högskoleprovet den ${written(exam.day)}.`
            : exam.open
              ? `Anmäl dig senast den ${written(exam.closes)} för att skriva högskoleprovet den ${written(exam.day)}.`
              : `Då är anmälan till högskoleprovet den ${written(exam.day)} öppen. Du måste anmäla dig för att få skriva.`}
        </p>
      </div>
      <div className="go">
        {!exam.open && <button type="button" className="main" onClick={remind}>Påminn mig den {written(exam.opens)}</button>}
        <a className={exam.open ? "main" : "quiet"} href={PAGE} target="_blank" rel="noopener">{exam.open ? "Till anmälan på studera.nu" : "Läs mer på studera.nu"}</a>
        <button type="button" className="plain" onClick={() => setHidden(mark!)}>{exam.open ? "Jag är anmäld" : "Dölj"}</button>
      </div>
      <p role="status">{told && "Öppna filen anmalan.ics som laddades ner, så läggs påminnelsen in i din kalender."}</p>
    </aside>
  );
}
