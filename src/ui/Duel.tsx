import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  answersOf, cleanName, join, LONGEST_NAME, newKey, PART_SECONDS, points, QUESTIONS, questionsOf, ranking, readChallenge, same, WORDS, writeChallenge,
  type Challenge, type Player,
} from "../core/challenge.ts";
import { Rating, review, type Deck } from "../core/memory.ts";
import { GAP, type MekItem } from "../core/types.ts";
import { WORD_LETTERS, type Word, type WordResults } from "../core/words.ts";
import { Confirm } from "./Confirm.tsx";
import { Leave } from "./Leave.tsx";
import { isPlayed, isRun, PLAYED_KEY, RUN_KEY, type Played, type Run } from "./duels.ts";
import { slotOf, useStep } from "./motion.ts";
import { Question } from "./Question.tsx";
import { clock } from "./session.ts";
import { ADDRESS, share } from "./share.ts";
import { play } from "./sound.ts";
import { Countdown } from "./Timer.tsx";
import { countAnswers } from "./days.ts";
import { isDeck, load, MEMORY_KEY, useStored, WORD_RESULTS_KEY } from "./store.ts";

const MOST_KEPT = 30;
/** Time to see the word land in the gap before the next question. */
const ONWARD = 750;

/** The challenge that is being played in this browser, if any. */
export const runningDuel = () => load<Run | null>(RUN_KEY, null, isRun);
/** The part of the address after the page name: the challenge itself. */
export const duelCode = () => location.hash.split("/")[1] ?? "";

/** Ends the address when the challenger sends the standings to those who have already answered. */
const STANDINGS = "stallning";
const linkOf = (key: string, players: Player[]) => `${ADDRESS}#tavla/${writeChallenge(key, players)}`;
const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} och ${names.at(-1)}`);

/** What each player is called on the page. The visitor is always "Du". */
function namesOf(players: readonly Player[], me?: Player): string[] {
  const friends = players.length - (me ? 1 : 0);
  return players.map((player, i) => {
    if (me && same(player, me)) return "Du";
    return player.name || (i === 0 ? "Utmanaren" : friends > 1 ? `Kompis ${i}` : "Kompisen");
  });
}

/** Twenty small gaps: ten words and ten MEK questions. */
function Gaps({ right }: { right: readonly boolean[] }) {
  return (
    <span className="duel-gaps" aria-hidden="true">
      {right.map((one, i) => <i key={i} className={one ? "full" : ""} style={{ animationDelay: `${i * 45}ms` }} />)}
    </span>
  );
}

const SHOWN = ["11011101101101110110", "10111011011011011011"].map((row) => [...row].map((one) => one === "1"));

/** The rules, and a name for those who want one. */
function Start({ title, lead, action, name: before, begin, children }: {
  title: string;
  lead: string;
  action: string;
  name: string;
  begin(name: string): void;
  children?: ReactNode;
}) {
  const [name, setName] = useState(before);
  return (
    <>
      <h1 className="big">{title}</h1>
      <p className="lead">{lead}</p>
      <div className="duel-start">
        <form className="paper" onSubmit={(event) => { event.preventDefault(); begin(cleanName(name)); }}>
          <ol className="duel-parts">
            <li><b>{clock(PART_SECONDS[0])}</b><span><strong>Först 10 ord</strong>Välj rätt betydelse.</span></li>
            <li><b>{clock(PART_SECONDS[1])}</b><span><strong>Sedan 10 MEK</strong>Fyll luckorna i korta texter.</span></li>
          </ol>
          <label>
            Smeknamn, om du vill
            <input id="duel-name" value={name} maxLength={LONGEST_NAME} autoComplete="nickname" enterKeyHint="go" onChange={(event) => setName(event.target.value)} />
          </label>
          <button type="submit" className="main">{action}</button>
          <p className="fine">Flest rätt vinner. Vid lika många rätt vinner den som var snabbast. Tiderna är de som rekommenderas på riktiga provet. Namnet och resultatet följer med i länken, så alla som får den kan se dem.</p>
        </form>
        <div className="duel-show" aria-hidden="true">
          <p>Du</p><Gaps right={SHOWN[0]!} />
          <p>Din kompis</p><Gaps right={SHOWN[1]!} />
        </div>
      </div>
      {children}
    </>
  );
}

function WordQuestion({ word, meanings, chosen, pick }: { word: Word; meanings: string[]; chosen: number | null; pick(i: number): void }) {
  return (
    <>
      <p className={word.word.length > 14 ? "asked long" : "asked"}>{word.word}</p>
      <ol className="options five">
        {meanings.map((meaning, i) => (
          <li key={meaning}>
            <button type="button" className={i === chosen ? "option chosen" : "option"} aria-pressed={i === chosen} onClick={() => pick(i)}>
              <b>{WORD_LETTERS[i]}</b><span>{meaning}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

/** One part of the game. The questions go by themselves, but the visitor can go back and change an answer. */
function Play({ run, challenge, answer, next, leave }: {
  run: Run;
  challenge: Omit<Challenge, "players">;
  answer(i: number, pick: number): void;
  /** Ends this part. */
  next(): void;
  leave(): void;
}) {
  const { meanings, orders } = useMemo(() => answersOf(challenge), [challenge]);
  const first = run.part === 0 ? 0 : WORDS;
  const picks = run.picks.slice(first, first + (run.part === 0 ? WORDS : QUESTIONS - WORDS));
  const [at, setAt] = useState(() => Math.max(0, picks.indexOf(null)));
  const [leaving, setLeaving] = useState(false);
  const page = useStep<HTMLElement>(at);
  const done = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const chosen = picks[at] ?? null;
  const all = picks.every((pick) => pick !== null);
  const left = picks.filter((pick) => pick === null).length;

  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (i: number) => {
    clearTimeout(timer.current);
    setAt(i);
  };
  const pick = (option: number) => {
    if (run.part === 0) play("flip");
    answer(first + at, option);
    clearTimeout(timer.current);
    // The next open question after this one, or the first one that was skipped.
    const open = picks.with(at, option).flatMap((value, i) => (value === null ? i : []));
    const to = open.find((i) => i > at) ?? open[0];
    timer.current = window.setTimeout(() => (to === undefined ? done.current?.focus({ preventScroll: true }) : setAt(to)), ONWARD);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const slot = slotOf(event);
      if (run.part === 0 && slot >= 0) pick(slot);
      else if (run.part === 1 && slot >= 0 && slot < 4) pick(orders[at]![slot]!);
      else if (event.key === "ArrowRight" && at < picks.length - 1) go(at + 1);
      else if (event.key === "ArrowLeft" && at > 0) go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="desk solo duel-play">
      <Leave><Confirm className="leave" label="Avsluta" sure="Avsluta utan resultat?" onConfirm={leave} /></Leave>
      <div className="duel-bar">
        <h1>{run.part === 0 ? "10 ord" : "10 MEK"}</h1>
        <Countdown until={run.started! + PART_SECONDS[run.part]! * 1000} low={30} onEnd={next} />
        <div className="track" role="group" aria-label="Uppgifter">
          {picks.map((value, i) => (
            <button key={i} type="button" className={value === null ? "" : "given"} aria-current={i === at ? "step" : undefined} aria-label={`Uppgift ${i + 1}, ${value === null ? "obesvarad" : "besvarad"}`} onClick={() => go(i)} />
          ))}
        </div>
      </div>
      <article className="paper" key={`${run.part} ${at}`} ref={page} tabIndex={-1} aria-label={`Uppgift ${at + 1}`}>
        {run.part === 0 ? (
          <WordQuestion word={challenge.words[at]!} meanings={meanings[at]!} chosen={chosen} pick={pick} />
        ) : (
          <Question item={challenge.items[at]!} order={orders[at]!} chosen={chosen} revealed={false} pick={pick} />
        )}
        <footer>
          <button type="button" className="quiet" disabled={at === 0} onClick={() => go(at - 1)}>Föregående</button>
          {all ? (
            <button type="button" className="main" ref={done} onClick={next}>{run.part === 0 ? "Klar med orden" : "Klar, visa resultatet"}</button>
          ) : (
            <button type="button" className="quiet" disabled={left === 1 && chosen === null} onClick={() => go(at < picks.length - 1 ? at + 1 : picks.indexOf(null))}>
              {chosen === null ? "Hoppa över" : "Nästa"}
            </button>
          )}
        </footer>
      </article>
      <p className="duel-leave">
        {leaving ? (
          <>Tävlingen försvinner. <button type="button" className="plain" onClick={() => setLeaving(false)}>Fortsätt spela</button> <button type="button" className="plain" onClick={leave}>Ja, avbryt</button></>
        ) : (
          <button type="button" className="plain" onClick={() => setLeaving(true)}>Avbryt tävlingen</button>
        )}
      </p>
    </div>
  );
}

const time = (seconds: number) => (seconds === 1 ? "1 sekund" : seconds < 100 ? `${seconds} sekunder` : clock(seconds));

/** The headline, and why. `me` is missing for someone who only looks. */
function verdict(players: Player[], names: string[], me?: Player) {
  const [best, second] = ranking(players) as [Player, Player];
  const name = names[players.indexOf(best)]!;
  if (points(best) === points(second) && best.seconds === second.seconds) return { title: "Oavgjort", text: "Lika många rätt på samma tid. Det kräver en ny omgång." };
  const won = me && same(best, me);
  const other = names[players.indexOf(second)]!;
  const place = me ? ranking(players).findIndex((player) => same(player, me)) : 0;
  return {
    title: won ? "Du vann!" : `${name} vann`,
    text: `${points(best) === points(second)
      ? `Lika många rätt, men ${won ? "du" : name} var ${time(second.seconds - best.seconds)} snabbare.`
      : `${name} fick ${points(best)} rätt och ${other === "Du" ? "du" : other} ${points(second)}.`}${place > 1 ? ` Du kom på plats ${place + 1} med ${points(me!)} rätt.` : ""}`,
  };
}

function Result({ challenge, players, me }: { challenge: Challenge; players: Player[]; me?: Player }) {
  const [told, setTold] = useState("");
  /** The address that was shared last. */
  const [copied, setCopied] = useState("");
  const names = namesOf(players, me);
  const alone = players.length === 1;
  const challenger = me !== undefined && same(players[0]!, me);
  const { title, text } = alone
    ? { title: `${points(players[0]!)} av ${QUESTIONS} rätt`, text: "Skicka utmaningen till en kompis. Ni får samma frågor, och kompisen ser inte ditt resultat förrän efteråt." }
    : verdict(players, names, me);
  const link = linkOf(challenge.key, players);
  /** The friend who answers has one thing left to do, and the challenger sees nothing until it is done. */
  const answering = me !== undefined && !alone && !challenger && !location.hash.endsWith(`/${STANDINGS}`);
  /** With three or more, only the challenger has everyone's answers. */
  const gathered = challenger && players.length > 2;
  const to = players[0]!.name || "din kompis";
  const pass = async (text: string, url: string) => {
    setCopied(url);
    setTold(await share(text, url));
  };
  const send = () =>
    pass(
      !answering ? `Jag utmanar dig! Först 10 ord och sedan 10 MEK, samma frågor för ${alone ? "oss båda" : "alla"}. Skicka tillbaka länken du får på slutet, så ser jag hur det gick.` : "Jag har svarat på utmaningen. Här ser du vem som vann:",
      link,
    );
  const tell = () =>
    pass(
      `Så gick det i tävlingen: ${ranking(players).map((player) => `${player.name || (me && same(player, me) ? "jag" : names[players.indexOf(player)])} ${points(player)}`).join(", ")}.`,
      `${link}/${STANDINGS}`,
    );
  const sent = (
    <>
      <p role="status">{told}</p>
      {told.endsWith(":") && <input readOnly aria-label="Länken" value={copied} onFocus={(event) => event.target.select()} />}
    </>
  );
  const fell = me ? me.right.slice(0, WORDS).filter((right) => !right).length : 0;
  const again = (
    <>
      <a className="quiet" href="#tavla">Ny utmaning</a>
      {fell > 0 && <a className="quiet" href="#ordkort">{fell === 1 ? "Öva ordet du missade" : `Öva de ${fell} ord du missade`}</a>}
      {!me && <a className="quiet" href="#start">Öva själv</a>}
    </>
  );
  return (
    <>
      <section className="duel-result" aria-label="Resultat">
        <h1 role="status">{title}</h1>
        <p>{text}</p>
        {answering && (
          <div className="duel-back">
            <h2>Ett steg kvar</h2>
            <p>{players[0]!.name || "Din kompis"} får inte veta hur det gick förrän du skickar tillbaka resultatet.</p>
            <button type="button" className="main" onClick={send}>Skicka resultatet till {to}</button>
            {sent}
          </div>
        )}
        <ol className="duel-board">
          {ranking(players).map((player) => {
            const i = players.indexOf(player);
            const words = player.right.slice(0, WORDS).filter(Boolean).length;
            return (
              <li key={i}>
                <b>{names[i]}</b>
                <strong>{points(player)}</strong>
                <Gaps right={player.right} />
                <span>{words} av {WORDS} ord, {points(player) - words} av {QUESTIONS - WORDS} MEK på {clock(player.seconds)}</span>
              </li>
            );
          })}
        </ol>
        {me && !answering ? (
          <>
            <div className="go">
              {gathered && <button type="button" className="main sun" onClick={tell}>Skicka ställningen till alla</button>}
              <button type="button" className={gathered ? "quiet" : "main sun"} onClick={send}>{alone ? "Skicka utmaningen" : "Utmana en till"}</button>
              {again}
            </div>
            {alone && <p>När kompisen har spelat får du en länk tillbaka. Öppna den, så ser du vem som vann. Får du ingen, be om den.</p>}
            {sent}
          </>
        ) : (
          <div className="go">{again}</div>
        )}
      </section>
      <Answers challenge={challenge} players={players} names={names} missed={me !== undefined} />
    </>
  );
}

/** Every question with its answer, and who got it right. */
function Answers({ challenge, players, names, missed }: { challenge: Challenge; players: Player[]; names: string[]; missed: boolean }) {
  const who = (i: number) => (
    <span className="duel-who">
      {players.map((player, n) => (
        <i key={n} className={player.right[i] ? "right" : "wrong"}>{names[n]}<span className="sr">{player.right[i] ? " hade rätt" : " hade fel"}</span></i>
      ))}
    </span>
  );
  return (
    <>
      <h2>Orden</h2>
      {missed && <p className="lead">Orden du missade ligger nu bland dina <a href="#ordkort">repetitioner</a>.</p>}
      <ul className="duel-list">
        {challenge.words.map(({ word, meaning }, i) => <li key={word}><p><b>{word}</b> {meaning}</p>{who(i)}</li>)}
      </ul>
      <h2>MEK</h2>
      <ul className="duel-list">
        {challenge.items.map((item, i) => {
          const right = item.options[item.answer]!;
          return (
            <li key={item.id}>
              <p>
                {item.text.split(GAP).map((part, gap) => (
                  <Fragment key={gap}>{gap > 0 && <span className="gap filled">{right.words[gap - 1]}</span>}{part}</Fragment>
                ))}
              </p>
              {who(WORDS + i)}
              <p className="why">{right.why}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The challenges played in this browser, so that a friend's answer finds its way back. */
function History({ played, words, bank }: { played: Played[]; words: Word[]; bank: MekItem[] }) {
  const shown = played.filter(({ key }) => questionsOf(key, words, bank));
  if (!shown.length) return null;
  return (
    <>
      <h2>Dina utmaningar</h2>
      <ul className="duel-history">
        {shown.map(({ key, me, players, at }) => {
          const others = players.filter((player) => !same(player, me));
          const names = namesOf(players, me).filter((name) => name !== "Du");
          return (
            <li key={key}>
              <a href={linkOf(key, players).slice(ADDRESS.length)}>
                <strong>{others.length ? verdict(players, namesOf(players, me), me).title : "Väntar på kompisens länk"}</strong>
                <span>
                  {others.length ? `Du ${points(me)}, ${names.map((name, i) => `${name} ${points(others[i]!)}`).join(", ")}` : `Du fick ${points(me)} av ${QUESTIONS}`}
                  {" · "}{new Date(at).toLocaleDateString("sv-SE", { day: "numeric", month: "long" })}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Compete with a friend through a link: the same twenty questions for both. */
export function Duel({ code, words, bank, seen, onAnswers }: {
  code: string;
  words: Word[];
  bank: MekItem[];
  /** Whether a question or word has been seen before. */
  seen(id: string): boolean;
  onAnswers(answers: { item: MekItem; right: boolean }[]): void;
}) {
  const [run, setRun] = useStored<Run | null>(RUN_KEY, null, isRun);
  const [played, setPlayed] = useStored<Played[]>(PLAYED_KEY, [], isPlayed);
  const [name, setName] = useStored("luckan.name", "");
  const [, setResults] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const [, setDeck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [looking, setLooking] = useState(false);

  const linked = useMemo(() => (code ? readChallenge(code, words, bank) : null), [code, words, bank]);
  const mine = linked && played.find(({ key }) => key === linked.key);
  const running = useMemo(() => (run ? questionsOf(run.key, words, bank) : null), [run?.key, words, bank]);
  const players = linked ? join(mine?.players ?? [], linked.players) : [];

  // A friend's answer that came with the link is kept.
  const news = mine && players.length > mine.players.length;
  useEffect(() => {
    if (news) setPlayed((before) => before.map((one) => (one.key === mine.key ? { ...one, players: join(one.players, linked!.players) } : one)));
  });

  const begin = (key: string, from: Player[], given: string) => {
    setName(given);
    setRun({ key, name: given, from, picks: Array<null>(QUESTIONS).fill(null), part: 0, started: Date.now(), used: 0 });
    scrollTo({ top: 0, behavior: "instant" });
  };

  /** Ends the part that is being played. Reads what is saved, since another tab may have ended it already. */
  const next = () => {
    const now = runningDuel();
    if (!now || now.started === null) return;
    const used = now.used + Math.min(PART_SECONDS[now.part]!, Math.max(1, Math.round((Date.now() - now.started) / 1000)));
    scrollTo({ top: 0, behavior: "instant" });
    if (now.part === 0) return setRun({ ...now, part: 1, started: null, used });

    const questions = questionsOf(now.key, words, bank)!;
    const { meanings } = answersOf(questions);
    const right = now.picks.map((pick, i) => {
      if (pick === null) return false;
      return i < WORDS ? meanings[i]![pick] === questions.words[i]!.meaning : pick === questions.items[i - WORDS]!.answer;
    });
    const me: Player = { name: now.name, right, seconds: used };
    const all = join(now.from, [me]);
    setPlayed((before) => [{ key: now.key, me, players: all, at: Date.now() }, ...before.filter(({ key }) => key !== now.key)].slice(0, MOST_KEPT));
    setRun(null);

    const asked = questions.words.map((word, i) => ({ word: word.word, retired: word.retired, right: right[i]!, answered: now.picks[i] !== null }));
    setResults((before) => asked.reduce((results, one) => (one.answered ? { ...results, [one.word]: { first: results[one.word]?.first ?? one.right, last: one.right } } : results), before));
    countAnswers(asked.filter(({ answered }) => answered).length);
    // A missed word goes straight into the repetition, unless it has been taken out of practice since the link was made.
    setDeck((before) => asked.reduce((deck, one) => (one.right || one.retired ? deck : review(deck, one.word, Rating.Again, Date.now())), before));
    onAnswers(questions.items.flatMap((item, i) => (now.picks[WORDS + i] === null ? [] : [{ item, right: right[WORDS + i]! }])));
    location.hash = linkOf(now.key, all).split("#")[1]!;
  };

  if (run && running && (!code || linked?.key === run.key)) {
    if (run.started === null) {
      return (
        <section className="page duel-pause">
          <h1 className="big">Nu kommer MEK</h1>
          <p className="lead">Tio korta texter med luckor på åtta minuter. Klockan startar när du trycker.</p>
          <button type="button" className="main" autoFocus onClick={() => { setRun({ ...run, started: Date.now() }); scrollTo({ top: 0, behavior: "instant" }); }}>Starta MEK</button>
        </section>
      );
    }
    return (
      <section className="page">
        <Play
          key={run.part}
          run={run}
          challenge={running}
          answer={(i, pick) => setRun((before) => before && { ...before, picks: before.picks.with(i, pick) })}
          next={next}
          leave={() => { setRun(null); scrollTo({ top: 0, behavior: "instant" }); }}
        />
      </section>
    );
  }

  if (linked && (mine || looking)) {
    return <section className="page"><Result challenge={linked} players={players} me={mine?.me} /></section>;
  }

  if (linked?.players.length) {
    const from = linked.players.map((player) => player.name).filter(Boolean);
    const many = linked.players.length > 1;
    const who = from.length === linked.players.length ? listed(from) : many ? "Några kompisar" : "En kompis";
    return (
      <section className="page">
        <Start
          title={`${who} utmanar dig`}
          lead={`Du får samma 20 frågor som ${many ? "de andra" : from[0] ?? "din kompis"} fick. Vem som vann ser du när du är klar.`}
          action="Anta utmaningen"
          name={name}
          begin={(given) => begin(linked.key, linked.players, given)}
        >
          {many && <p>Har du redan spelat, i en annan webbläsare? <button type="button" className="plain" onClick={() => setLooking(true)}>Se resultatet</button></p>}
        </Start>
      </section>
    );
  }

  return (
    <section className="page">
      <Start
        title={code ? "Länken fungerar inte" : "Tävla mot en kompis"}
        lead={code
          ? "Den är inte hel, eller så finns frågorna inte längre. Be din kompis skicka den igen, eller starta en egen utmaning."
          : "Spela själv och skicka sedan länken. Kompisen får samma 20 frågor. Ingen behöver logga in."}
        action="Starta"
        name={name}
        begin={(given) => begin(newKey(words, bank, seen), [], given)}
      />
      <History played={played} words={words} bank={bank} />
    </section>
  );
}
