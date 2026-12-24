import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { accepts, booklet, byPart, count, dayText, ENGLISH_MINUTES, MINUTES, NAMES, NONE, normed, partsFor, rightIn, type OldExam, type Pass } from "../core/provpass.ts";
import { addAnswers, dayKey, type Days } from "../core/days.ts";
import { decimal } from "../core/scale.ts";
import raw from "../data/provpass.json";
import { Calculator } from "./Calculator.tsx";
import { Choose } from "./Choose.tsx";
import { Confirm } from "./Confirm.tsx";
import { countAnswers } from "./days.ts";
import { Leave } from "./Leave.tsx";
import { TimeChoice, useTime } from "./Pace.tsx";
import { isOldResults, isOldRun, OLD_RESULTS_KEY, OLD_RUN_KEY, type OldResults, type OldRun } from "./oldRun.ts";
import { clock } from "./session.ts";
import { play } from "./sound.ts";
import { isDays, load, save, TIME_KEY, useStored } from "./store.ts";
import { Countdown } from "./Timer.tsx";

/** What the questions were and why the answers are right. Only needed after marking. */
const Review = lazy(() => import("./Review.tsx").catch(() => ({ default: () => <p>Genomgången kunde inte hämtas. Ladda om sidan och försök igen.</p> })));

const EXAMS = raw as OldExam[];
const FIRST = 8;
const idOf = (day: string, n: number) => `${day}/${n}`;
const all = new Map(EXAMS.flatMap((exam) => exam.passes.map((pass) => [idOf(exam.day, pass.n), { exam, pass }] as const)));
const opened = () => all.get(location.hash.split("/").slice(1).join("/"));
const nameOf = ({ day }: OldExam, { n, kind }: Pass) => `${dayText(day).term}, provpass ${n}, ${NAMES[kind].toLowerCase()} del`;
/** For a short while on 24 December 2026 the verbal tests had ten questions of our own. Those answers are left out. */
const fitted = <Saved extends { picks: string; english?: boolean }>(id: string, saved: Saved): Saved => ({ ...saved, picks: saved.picks.slice(0, count(all.get(id)?.pass.kind ?? "kvant", saved.english)) });
function useOldResults() {
  const [saved, setResults] = useStored<OldResults>(OLD_RESULTS_KEY, {}, isOldResults);
  const results = useMemo<OldResults>(() => Object.fromEntries(Object.entries(saved).map(([id, result]) => [id, fitted(id, result)])), [saved]);
  return [results, setResults] as const;
}
const today = () => load<Days>(TIME_KEY, {}, isDays)[dayKey(Date.now())] ?? 0;

/** A small window that stays on top of the others. Only Chrome and Edge on a computer have it. */
interface Floating { requestWindow(size: { width: number; height: number }): Promise<Window> }
const floating = () => (window as { documentPictureInPicture?: Floating }).documentPictureInPicture;

function useFloating() {
  const [place, setPlace] = useState<Window | null>(null);
  const now = useRef<Window | null>(null);
  const close = useCallback(() => now.current?.close(), []);
  const open = async () => {
    if (now.current) return;
    try {
      const made = await floating()!.requestWindow({ width: 340, height: 720 });
      now.current = made;
      // The new window cannot fetch the style sheets, so it gets what they say. Typefaces are given their full address.
      for (const sheet of document.styleSheets) {
        const style = made.document.createElement("style");
        style.textContent = [...sheet.cssRules].map(({ cssText }) => cssText.replace(/url\("(?!data:)([^"]+)"\)/g, (_, file: string) => `url("${new URL(file, sheet.href ?? location.href).href}")`)).join("\n");
        made.document.head.append(style);
      }
      made.document.title = "Svarshäfte";
      made.document.documentElement.lang = "sv";
      made.document.documentElement.dataset.theme = document.documentElement.dataset.theme;
      made.addEventListener("pagehide", () => { now.current = null; setPlace(null); });
      setPlace(made);
    } catch {
      // The answer sheet is still on the page.
    }
  };
  useEffect(() => close, [close]);
  return { place, open, close };
}

/** The normed score of one half of an exam, as far as the visitor has got. */
function halfOf(exam: OldExam, kind: Pass["kind"], results: OldResults) {
  const done = exam.passes.filter((pass) => pass.kind === kind && results[idOf(exam.day, pass.n)]);
  if (!done.length) return null;
  const right = done.reduce((sum, pass) => sum + rightIn(pass, results[idOf(exam.day, pass.n)]!.picks), 0);
  const asked = done.reduce((sum, pass) => sum + results[idOf(exam.day, pass.n)]!.picks.length, 0);
  return { score: normed(exam[kind], right, asked), right, asked, exact: asked === 80, whole: done.length === 2, english: asked === done.length * count(kind, true) };
}

/** The sheet where the answers are filled in, as on the exam. After marking it shows the key. */
function Answers({ pass, picks, pick }: { pass: Pass; picks: string; /** Left out when the test is marked. */ pick?(i: number, letter: string): void }) {
  return (
    <div className="answers">
      {partsFor(pass.kind, picks.length).map(({ name, from, to, options }) => (
        <fieldset key={name}>
          <legend>{name}{!pick && <small>{rightIn(pass, picks, from, to)} av {to - from + 1} rätt</small>}</legend>
          {Array.from({ length: to - from + 1 }, (_, at) => from - 1 + at).map((i) => (
            <div key={i} className="answer" role="group" aria-label={`Uppgift ${i + 1}`}>
              <b>{i + 1}</b>
              {[..."ABCDE"].slice(0, options).map((letter) => {
                const chosen = picks[i] === letter;
                const state = [chosen && "chosen", !pick && accepts(pass, i, letter) && "right", !pick && chosen && !accepts(pass, i, letter) && "wrong"];
                return (
                  <button
                    key={letter} type="button" disabled={!pick} aria-pressed={chosen}
                    className={["bubble", ...state].filter(Boolean).join(" ")}
                    aria-label={`Uppgift ${i + 1}, ${letter}${state[1] ? ", rätt svar" : state[2] ? ", ditt svar, fel" : ""}`}
                    onClick={() => { play("bead", 0.6); pick!(i, chosen ? NONE : letter); }}
                  >{letter}</button>
                );
              })}
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

const Booklet = ({ pass, className, children, onClick }: { pass: Pass; className: string; children: ReactNode; onClick?(): void }) =>
  <a className={className} href={booklet(pass)} target="_blank" rel="noopener" onClick={onClick}>{children}</a>;

function Running({ pass, run, pick, finish, leave, float }: { pass: Pass; run: OldRun; pick(i: number, letter: string): void; finish(): void; leave(): void; float: ReturnType<typeof useFloating> }) {
  const open = [...run.picks].filter((pick) => pick === NONE).length;
  const sheet = (
    <div className="answer-sheet">
      <header>
        <b>Svarshäfte</b>
        {run.seconds > 0 && <Countdown until={run.startedAt + run.seconds * 1000} low={300} onEnd={finish} />}
      </header>
      <Answers pass={pass} picks={run.picks} pick={pick} />
      <footer>
        <p>{run.picks.length - open} av {run.picks.length} ifyllda</p>
        <Confirm className="main" label="Lämna in och rätta" sure="Lämna in ändå" needed={open > 0} question={`${open} ${open === 1 ? "uppgift" : "uppgifter"} saknar svar.`} onConfirm={finish} />
      </footer>
    </div>
  );
  return (
    <>
      <Leave><Confirm className="leave" label="Avsluta" sure="Avsluta utan resultat?" onConfirm={leave} /></Leave>
      <div className="go">
        <Booklet pass={pass} className="main">Öppna häftet igen</Booklet>
        {floating() && !float.place && <button type="button" className="quiet" onClick={float.open}>Lägg svarshäftet ovanpå häftet</button>}
      </div>
      {float.place ? (
        <>
          <p className="lead">Svarshäftet ligger i ett litet fönster ovanpå provet. Stänger du det kommer det tillbaka hit.</p>
          {createPortal(<div className="floating">{sheet}</div>, float.place.document.body)}
        </>
      ) : sheet}
    </>
  );
}

/** What each subtest measures, and what helps the most there. */
const HELP: Record<string, { about: string; tip: string; href: string; action: string }> = {
  ORD: { about: "Ordförståelse", tip: "Repetera ord en liten stund varje dag. De fastnar när de kommer tillbaka flera gånger.", href: "#ordkort", action: "Öva ord" },
  LÄS: { about: "Svensk läsförståelse", tip: "Läs frågan först och leta sedan upp stället i texten som svarar på den.", href: "#las", action: "Läs en text" },
  MEK: { about: "Meningskomplettering", tip: "Läs hela texten med ordet på plats. Stryk alternativ där ett enda av orden inte passar.", href: "#trana", action: "Öva MEK" },
  ELF: { about: "Engelsk läsförståelse", tip: "Läs meningen före och efter luckan. Det är oftast där det står vad som ska in.", href: "#elf", action: "Läs en engelsk text" },
  XYZ: { about: "Matematisk problemlösning", tip: "Sätt in svarsalternativen i uppgiften när du kör fast. Det går ofta fortare än att räkna från början.", href: "#kvant/xyz", action: "Prova en uppgift" },
  KVA: { about: "Kvantitativa jämförelser", tip: "Pröva med några olika tal innan du väljer, även noll, negativa tal och bråk.", href: "#kvant/kva", action: "Prova en uppgift" },
  NOG: { about: "Kvantitativa resonemang", tip: "Du behöver inte räkna ut svaret. Avgör bara om informationen räcker, först i (1) för sig och sedan i (2) för sig.", href: "#kvant/nog", action: "Prova en uppgift" },
  DTK: { about: "Diagram, tabeller och kartor", tip: "Läs rubriken, axlarna och enheterna innan du letar efter talen.", href: "#kvant/dtk", action: "Prova en uppgift" },
};
const GOOD = 0.8;

/** How each subtest went, and what to do before the next time. */
function Statistics({ pass, results, id }: { pass: Pass; results: OldResults; id: string }) {
  const others = Object.entries(results).flatMap(([other, { picks }]) => (other !== id && all.has(other) ? [{ pass: all.get(other)!.pass, picks }] : []));
  const parts = byPart(pass, results[id]!.picks, others);
  const empty = parts.flatMap((part) => part.empty).length;
  const weak = parts.filter(({ share }) => share < GOOD).sort((a, b) => a.share - b.share).slice(0, 2);
  return (
    <>
      <section className="by-part">
        <h2 className="ready">Så gick det i varje del</h2>
        <ul>
          {parts.map(({ name, right, asked, share, wrong, empty, usual }) => (
            <li key={name}>
              <p><b>{name}</b><small>{HELP[name]!.about}</small></p>
              <div>
                <i className="share-bar" aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></i>
                <small>{[wrong.length > 0 && `Fel på ${wrong.join(", ")}.`, empty.length > 0 && `Tomt på ${empty.join(", ")}.`, usual !== null && `Du brukar få ${decimal(usual)} rätt.`].filter(Boolean).join(" ") || "Allt rätt."}</small>
              </div>
              <strong>{right} av {asked}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section className="next-time">
        <h2 className="ready">Till nästa gång</h2>
        <ul>
          {weak.map(({ name }) => <li key={name}><h3>{name}</h3><p>{HELP[name]!.tip}</p><a href={HELP[name]!.href}>{HELP[name]!.action}</a></li>)}
          {!weak.length && <li><h3>Bra i alla delar</h3><p>Du har minst 80 procent rätt överallt. Gör ett prov till och se om det håller.</p><a href="#provpass">Välj nästa prov</a></li>}
          {empty > 0 && <li><h3>Lämna inget tomt</h3><p>Du får inget minus för fel svar på högskoleprovet. Gissa hellre på {empty === 1 ? "den sista" : `de ${empty} du hoppade över`}.</p><a href="#tiden">Så räcker tiden</a></li>}
          {pass.kind === "verbal" && !results[id]!.english && <li><h3>ELF</h3><p>De engelska uppgifterna var inte med den här gången. Gör en engelsk text hos oss, så har du övat på hela den verbala delen.</p><a href="#elf">Läs en engelsk text</a></li>}
        </ul>
      </section>
    </>
  );
}

function Result({ exam, pass, results, again, setWhy }: { exam: OldExam; pass: Pass; results: OldResults; again(): void; setWhy(why: string): void }) {
  const { picks, seconds, why } = results[idOf(exam.day, pass.n)]!;
  const right = rightIn(pass, picks);
  const half = halfOf(exam, pass.kind, results)!;
  const other = exam.passes.find((one) => one.kind === pass.kind && one !== pass)!;
  const part = pass.kind === "verbal" ? "verbala" : "kvantitativa";
  return (
    <>
      <div className="old-result" role="status">
        <div>
          <p><b className="big">{right} av {picks.length} rätt</b></p>
          {seconds > 0 && <p>Tid: {clock(seconds)}</p>}
        </div>
        <p className="old-score"><b className="big">{decimal(half.score)}</b> {half.exact ? "i normerad poäng" : "ungefär i normerad poäng"}</p>
        <p>
          {half.exact
            ? <>Med båda provpassen har du {half.right} av 80 rätt. Det är <b>{decimal(half.score)}</b> i normerad poäng på den {part} delen, enligt det här provets egen tabell.</>
            : <>{half.whole ? "Med båda provpassen motsvarar det" : "Det motsvarar"} ungefär <b>{decimal(half.score)}</b> i normerad poäng på den {part} delen, enligt det här provets egen tabell.{!half.english && " Ungefär, eftersom de engelska uppgifterna saknas."}</>}
          {!half.whole && <> Gör <a href={`#provpass/${idOf(exam.day, other.n)}`}>provpass {other.n}</a> också, så blir det säkrare.</>}
        </p>
        <div className="go">
          <Booklet pass={pass} className="main">Öppna häftet och jämför</Booklet>
          <Confirm className="quiet" label="Gör om provpasset" sure="Ja, börja om" onConfirm={again} />
          <a className="quiet" href="#provpass">Alla prov</a>
        </div>
      </div>
      <Statistics pass={pass} results={results} id={idOf(exam.day, pass.n)} />
      <Suspense fallback={<p>Hämtar genomgången</p>}><Review id={idOf(exam.day, pass.n)} pass={pass} picks={picks} why={why?.length === picks.length ? why : NONE.repeat(picks.length)} setWhy={setWhy} /></Suspense>
    </>
  );
}

function OnePass({ exam, pass }: { exam: OldExam; pass: Pass }) {
  const id = idOf(exam.day, pass.n);
  const [run, setRun] = useStored<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
  const [results, setResults] = useOldResults();
  const [again, setAgain] = useState(false);
  const [off, setOff] = useState(false);
  const [english, setEnglish] = useState(false);
  const { times } = useTime();
  const float = useFloating();
  const minutes = Math.round(MINUTES * times);
  /** The small window is open, but not the booklet. Browsers only let one click open one of them. */
  const [ready, setReady] = useState(false);
  const prepare = async () => {
    await float.open();
    setReady(true);
    scrollTo(0, 0);
  };
  const start = () => {
    setReady(false);
    setRun({ id, startedAt: Date.now(), seconds: off ? 0 : minutes * 60, picks: NONE.repeat(count(pass.kind, english)), before: today(), ...(english && { english }) });
    scrollTo(0, 0);
  };
  const finish = useCallback(() => {
    const saved = load<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
    if (!saved || saved.id !== id) return;
    const now = fitted(id, saved);
    float.close();
    setRun(null);
    setAgain(false);
    scrollTo(0, 0);
    const answered = [...now.picks].filter((pick) => pick !== NONE).length;
    // A test that was opened and left says nothing about the visitor.
    if (!answered) return;
    const passed = Math.round((Date.now() - now.startedAt) / 1000);
    const seconds = now.seconds ? Math.min(now.seconds, passed) : passed;
    setResults((before) => ({ ...before, [id]: { picks: now.picks, seconds: now.seconds ? seconds : 0, at: Date.now(), ...(now.english && { english: true }) } }));
    countAnswers(answered);
    // The time spent in the booklet is not seen from here, so it is added for the questions that were answered.
    const fair = Math.min(seconds, MINUTES * 60 * times) * (answered / now.picks.length);
    const missing = Math.round(fair - Math.max(0, today() - now.before));
    if (missing > 0) save(TIME_KEY, addAnswers(load<Days>(TIME_KEY, {}, isDays), Date.now(), missing));
  }, [id, times]);
  const { date } = dayText(exam.day);
  const mine = run?.id === id;
  return (
    <section className="page old-pass">
      <h1>{nameOf(exam, pass)}</h1>
      {mine ? <Running pass={pass} run={fitted(id, run)} pick={(i, letter) => setRun((before) => before && { ...before, picks: before.picks.slice(0, i) + letter + before.picks.slice(i + 1) })} finish={finish} leave={() => { float.close(); setRun(null); }} float={float} />
        : ready ? (
          <div className="ready-to-go">
            <h2>Allt är klart</h2>
            <p>Häftet öppnas i en egen flik. {!off && "Klockan startar när du trycker."}</p>
            <Booklet pass={pass} className="main" onClick={start}>Öppna häftet{!off && " och starta"}</Booklet>
            {float.place && createPortal(
              <div className="floating"><div className="answer-sheet waiting">
                <b>Svarshäfte</b>
                <p>Det här fönstret ligger kvar ovanpå häftet. {!off && "Klockan startar när du trycker."}</p>
                <Booklet pass={pass} className="main" onClick={start}>Öppna häftet{!off && " och starta"}</Booklet>
              </div></div>, float.place.document.body)}
          </div>
        ) : results[id] && !again ? <Result exam={exam} pass={pass} results={results} again={() => { setAgain(true); scrollTo(0, 0); }} setWhy={(why) => setResults((before) => ({ ...before, [id]: { ...before[id]!, why } }))} />
        : (
          <>
            <p className="lead">Det riktiga provet från {date}. Häftet öppnas från studera.nu i en egen flik, och du fyller i svaren här i vårt svarshäfte. Sedan rättar vi det åt dig.</p>
            <ul className="old-parts">{partsFor(pass.kind, count(pass.kind, english)).map(({ name, from, to }) => <li key={name}><b>{name}</b> Uppgift {from} till {to}</li>)}</ul>
            {pass.kind === "verbal" && (
              <>
                <h2 className="ready">Engelska, ELF</h2>
                <Choose label="Engelska" options={[{ id: "utan", name: "Gör provet utan ELF" }, { id: "med", name: "Jag har ELF-texterna" }]} chosen={english ? "med" : "utan"} onChoose={(chosen) => setEnglish(chosen === "med")} />
                <p className="hint">{english
                  ? "Ta fram dina egna texter innan du börjar. Du får svarsrutor för uppgift 31 till 40, och vi rättar dem efter det officiella facit."
                  : <>De engelska texterna får bara visas i en vecka efter provet, så de saknas i häftet. På provet går ungefär {ENGLISH_MINUTES} av de 55 minuterna till dem. Använd dem till en <a href="#elf">engelsk text</a> hos oss, eller sikta på att bli klar tidigare.</>}</p>
              </>
            )}
            <h2 className="ready">Tid</h2>
            <TimeChoice off={off} setOff={setOff} />
            <div className="go">
              {floating() && innerWidth > 760
                ? <button type="button" className="main" onClick={prepare}>{off ? "Börja" : `Börja, ${minutes} minuter`}</button>
                : <Booklet pass={pass} className="main" onClick={start}>{off ? "Öppna häftet" : `Öppna häftet och starta ${minutes} minuter`}</Booklet>}
              <a className="quiet" href="#provpass">Alla prov</a>
            </div>
            {run && <p>Du har ett annat provpass i gång. Startar du det här avslutas <a href={`#provpass/${run.id}`}>det andra</a>.</p>}
            {floating() ? <p className="fine">På datorn lägger sig svarshäftet i ett litet fönster ovanpå häftet.</p> : <p className="fine">Tips: på datorn kan du lägga de två fönstren bredvid varandra. På mobilen är det enklast att skriva ut häftet eller ha det på en annan skärm.</p>}
            {exam.day === "2020-10-25" && <p className="fine">På häftet står 4 april 2020. Det provet ställdes in och användes i oktober i stället.</p>}
          </>
        )}
    </section>
  );
}

function List() {
  const [results] = useOldResults();
  const [run] = useStored<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
  const [more, setMore] = useState(false);
  return (
    <section className="page">
      <h1>Gamla högskoleprov</h1>
      <p className="lead">Öva på riktiga prov, både verbala och kvantitativa. Själva häftena ligger hos studera.nu. Vi har svarshäftet, klockan och rättningen.</p>
      {run && all.has(run.id) && <div className="go"><a className="main" href={`#provpass/${run.id}`}>Fortsätt ditt provpass</a></div>}
      <ol className="old-steps">
        <li><b>Välj ett provpass</b> Häftet öppnas i en egen flik.</li>
        <li><b>Fyll i svaren här</b> Du har 55 minuter, precis som på provet.</li>
        <li><b>Gå igenom dina fel</b> Du får din poäng och ser rätt svar. I ORD och MEK ser du alla svarsförslag.</li>
      </ol>
      <ul className="old-exams">
        {EXAMS.slice(0, more ? undefined : FIRST).map((exam) => {
          const { term, date } = dayText(exam.day);
          const halves = [halfOf(exam, "verbal", results), halfOf(exam, "kvant", results)];
          return (
            <li key={exam.day}>
              <header>
                <h2>{term}</h2>
                <p>{date}</p>
                {halves[0] && halves[1] && <p>Ungefär <b>{((halves[0].score + halves[1].score) / 2).toFixed(2).replace(".", ",")}</b> på hela provet</p>}
              </header>
              <ul>
                {exam.passes.map((pass) => {
                  const result = results[idOf(exam.day, pass.n)];
                  return (
                    <li key={pass.n}>
                      <a href={`#provpass/${idOf(exam.day, pass.n)}`} className={result && "done"}>
                        <small>Provpass {pass.n}</small><b>{NAMES[pass.kind]}</b>
                        <span>{result ? `${rightIn(pass, result.picks)} av ${result.picks.length} rätt` : `${count(pass.kind)} uppgifter`}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      {!more && <button type="button" className="quiet" onClick={() => setMore(true)}>Visa alla {EXAMS.length} prov</button>}
      <Calculator exams={EXAMS} />
      <section className="old-sources">
        <h2 className="ready">Här finns proven</h2>
        <p>Vi visar inte häftena själva, utan länkar till dem som får göra det.</p>
        <ul>
          <li><a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/" target="_blank" rel="noopener">Alla gamla prov på studera.nu</a> Häften, facit och poängtabeller som du kan ladda ner och skriva ut.</li>
          <li><a href="https://www.studera.nu/hogskoleprov/fpn/elf-exempelprov/" target="_blank" rel="noopener">Exempel på ELF på studera.nu</a> De engelska texterna får bara visas i en vecka efter provet. Därför finns de inte i häftena, men här är ett officiellt exempel.</li>
        </ul>
      </section>
      <p className="fine">Proven är gjorda av Göteborgs universitet och Umeå universitet för UHR. Vi har ingen koppling till UHR. Facit och poängtabeller kommer därifrån, och förklaringarna är våra egna. Ett provpass per prov räknades aldrig, och det finns därför inte med.</p>
      <p className="fine">Vill du öva utan att öppna ett häfte? Prova våra egna <a href="#helprov">hela provpass</a>.</p>
    </section>
  );
}

/** Real exams from studera.nu, with an answer sheet of our own. */
export default function Provpass() {
  const [now, setNow] = useState(opened);
  useEffect(() => {
    const follow = () => { setNow(opened()); scrollTo(0, 0); };
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  return now ? <OnePass key={idOf(now.exam.day, now.pass.n)} {...now} /> : <List />;
}
