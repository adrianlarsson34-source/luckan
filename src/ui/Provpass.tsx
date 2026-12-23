import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { booklet, count, dayText, MINUTES, NAMES, NONE, normed, PARTS, rightIn, type OldExam, type Pass } from "../core/provpass.ts";
import { addAnswers, dayKey, type Days } from "../core/days.ts";
import { decimal } from "../core/scale.ts";
import raw from "../data/provpass.json";
import { Confirm } from "./Confirm.tsx";
import { countAnswers } from "./days.ts";
import { Leave } from "./Leave.tsx";
import { TimeChoice, useTime } from "./Pace.tsx";
import { isOldResults, isOldRun, OLD_RESULTS_KEY, OLD_RUN_KEY, type OldResults, type OldRun } from "./oldRun.ts";
import { clock } from "./session.ts";
import { play } from "./sound.ts";
import { isDays, load, save, TIME_KEY, useStored } from "./store.ts";
import { Countdown } from "./Timer.tsx";

const EXAMS = raw as OldExam[];
const FIRST = 8;
const idOf = (day: string, n: number) => `${day}/${n}`;
const all = new Map(EXAMS.flatMap((exam) => exam.passes.map((pass) => [idOf(exam.day, pass.n), { exam, pass }] as const)));
const opened = () => all.get(location.hash.split("/").slice(1).join("/"));
const nameOf = ({ day }: OldExam, { n, kind }: Pass) => `${dayText(day).term}, provpass ${n}, ${NAMES[kind].toLowerCase()} del`;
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
  const asked = done.length * count(kind);
  return { score: normed(exam[kind], right, asked), right, asked, exact: asked === 80, whole: done.length === 2 };
}

/** The sheet where the answers are filled in, as on the exam. After marking it shows the key. */
function Answers({ pass, picks, pick }: { pass: Pass; picks: string; /** Left out when the test is marked. */ pick?(i: number, letter: string): void }) {
  return (
    <div className="answers">
      {PARTS[pass.kind].map(({ name, from, to, options }) => (
        <fieldset key={name}>
          <legend>{name}{!pick && <small>{rightIn(pass, picks, from, to)} av {to - from + 1} rätt</small>}</legend>
          {Array.from({ length: to - from + 1 }, (_, at) => from - 1 + at).map((i) => (
            <div key={i} className="answer" role="group" aria-label={`Uppgift ${i + 1}`}>
              <b>{i + 1}</b>
              {[..."ABCDE"].slice(0, options).map((letter) => {
                const chosen = picks[i] === letter;
                const state = [chosen && "chosen", !pick && pass.key[i] === letter && "right", !pick && chosen && pass.key[i] !== letter && "wrong"];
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
        <Booklet pass={pass} className="quiet">Öppna häftet igen</Booklet>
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

function Result({ exam, pass, results, again }: { exam: OldExam; pass: Pass; results: OldResults; again(): void }) {
  const { picks, seconds } = results[idOf(exam.day, pass.n)]!;
  const right = rightIn(pass, picks);
  const half = halfOf(exam, pass.kind, results)!;
  const other = exam.passes.find((one) => one.kind === pass.kind && one !== pass)!;
  const part = pass.kind === "verbal" ? "verbala" : "kvantitativa";
  return (
    <>
      <div className="old-result" role="status">
        <p><b className="big">{right} av {picks.length} rätt</b>{seconds > 0 && ` på ${clock(seconds)}`}</p>
        <p>
          {half.exact
            ? <>Med båda provpassen har du {half.right} av 80 rätt. Det är <b>{decimal(half.score)}</b> i normerad poäng på den kvantitativa delen, enligt det här provets egen tabell.</>
            : <>{half.whole ? "Med båda provpassen motsvarar det" : "Det motsvarar"} ungefär <b>{decimal(half.score)}</b> i normerad poäng på den {part} delen, enligt det här provets egen tabell.{pass.kind === "verbal" && " Ungefär, eftersom de engelska uppgifterna saknas."}</>}
          {!half.whole && <> Gör <a href={`#provpass/${idOf(exam.day, other.n)}`}>provpass {other.n}</a> också, så blir det säkrare.</>}
        </p>
        <div className="go">
          <Booklet pass={pass} className="main">Öppna häftet och jämför</Booklet>
          <Confirm className="quiet" label="Gör om provpasset" sure="Ja, börja om" onConfirm={again} />
          <a className="quiet" href="#provpass">Alla prov</a>
        </div>
      </div>
      <Answers pass={pass} picks={picks} />
    </>
  );
}

function OnePass({ exam, pass }: { exam: OldExam; pass: Pass }) {
  const id = idOf(exam.day, pass.n);
  const [run, setRun] = useStored<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
  const [results, setResults] = useStored<OldResults>(OLD_RESULTS_KEY, {}, isOldResults);
  const [again, setAgain] = useState(false);
  const [off, setOff] = useState(false);
  const { times } = useTime();
  const float = useFloating();
  const minutes = Math.round(MINUTES[pass.kind] * times);
  const start = () => {
    setRun({ id, startedAt: Date.now(), seconds: off ? 0 : minutes * 60, picks: NONE.repeat(count(pass.kind)), before: today() });
    // The window can only be asked for in the click that also opens the booklet.
    if (floating() && innerWidth > 760) void float.open();
    scrollTo(0, 0);
  };
  const finish = useCallback(() => {
    const now = load<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
    if (!now || now.id !== id) return;
    float.close();
    setRun(null);
    setAgain(false);
    scrollTo(0, 0);
    const answered = [...now.picks].filter((pick) => pick !== NONE).length;
    // A test that was opened and left says nothing about the visitor.
    if (!answered) return;
    const passed = Math.round((Date.now() - now.startedAt) / 1000);
    const seconds = now.seconds ? Math.min(now.seconds, passed) : passed;
    setResults((before) => ({ ...before, [id]: { picks: now.picks, seconds: now.seconds ? seconds : 0, at: Date.now() } }));
    countAnswers(answered);
    // The time spent in the booklet is not seen from here, so it is added for the questions that were answered.
    const fair = Math.min(seconds, MINUTES[pass.kind] * 60 * times) * (answered / now.picks.length);
    const missing = Math.round(fair - Math.max(0, today() - now.before));
    if (missing > 0) save(TIME_KEY, addAnswers(load<Days>(TIME_KEY, {}, isDays), Date.now(), missing));
  }, [id, times]);
  const { date } = dayText(exam.day);
  const mine = run?.id === id;
  return (
    <section className="page old-pass">
      <h1>{nameOf(exam, pass)}</h1>
      {mine ? <Running pass={pass} run={run} pick={(i, letter) => setRun((before) => before && { ...before, picks: before.picks.slice(0, i) + letter + before.picks.slice(i + 1) })} finish={finish} leave={() => { float.close(); setRun(null); }} float={float} />
        : results[id] && !again ? <Result exam={exam} pass={pass} results={results} again={() => { setAgain(true); scrollTo(0, 0); }} />
        : (
          <>
            <p className="lead">Det riktiga provet från {date}. Häftet öppnas från studera.nu i en egen flik, och du fyller i svaren här i vårt svarshäfte. Sedan rättar vi det åt dig.</p>
            <ul className="old-parts">{PARTS[pass.kind].map(({ name, from, to }) => <li key={name}><b>{name}</b> Uppgift {from} till {to}</li>)}</ul>
            <h2 className="ready">Tid</h2>
            <TimeChoice off={off} setOff={setOff} />
            <div className="go">
              <Booklet pass={pass} className="main" onClick={start}>{off ? "Öppna häftet" : `Öppna häftet och starta ${minutes} minuter`}</Booklet>
              <a className="quiet" href="#provpass">Alla prov</a>
            </div>
            {run && <p>Du har ett annat provpass i gång. Startar du det här avslutas <a href={`#provpass/${run.id}`}>det andra</a>.</p>}
            {floating() ? <p className="fine">På datorn lägger sig svarshäftet i ett litet fönster ovanpå häftet.</p> : <p className="fine">Tips: på datorn kan du lägga de två fönstren bredvid varandra. På mobilen är det enklast att skriva ut häftet eller ha det på en annan skärm.</p>}
            {pass.kind === "verbal" && <p className="fine">De engelska texterna får bara visas i en vecka efter provet, så uppgift 31 till 40 saknas i häftet. Därför är tiden kortare. Öva på <a href="#elf">engelska texter</a> hos oss i stället.</p>}
            {exam.day === "2020-10-25" && <p className="fine">På häftet står 4 april 2020. Det provet ställdes in och användes i oktober i stället.</p>}
          </>
        )}
    </section>
  );
}

function List() {
  const [results] = useStored<OldResults>(OLD_RESULTS_KEY, {}, isOldResults);
  const [run] = useStored<OldRun | null>(OLD_RUN_KEY, null, isOldRun);
  const [more, setMore] = useState(false);
  return (
    <section className="page">
      <h1>Gamla högskoleprov</h1>
      <p className="lead">Öva på riktiga prov, både verbala och kvantitativa. Häftet öppnas från studera.nu, du fyller i svaren här och får din normerade poäng direkt.</p>
      {run && all.has(run.id) && <div className="go"><a className="main" href={`#provpass/${run.id}`}>Fortsätt ditt provpass</a></div>}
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
                        <span>{result ? `${rightIn(pass, result.picks)} av ${count(pass.kind)} rätt` : `${count(pass.kind)} uppgifter`}</span>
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
      <p className="fine">Proven är gjorda av Göteborgs universitet och Umeå universitet för UHR, som publicerar dem gratis på <a href="https://www.studera.nu/hogskoleprov/om/forbereda/tidigare/" target="_blank" rel="noopener">studera.nu</a>. Vi har ingen koppling till UHR. Facit och poängtabeller kommer därifrån. Ett provpass per prov räknades aldrig, och det finns därför inte med.</p>
      <p className="fine">Vill du hellre öva med förklaringar? Prova våra egna <a href="#helprov">hela provpass</a>.</p>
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
