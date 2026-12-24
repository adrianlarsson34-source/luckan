import { useEffect, useMemo, useState, type ReactNode } from "react";
import { answersOf, cleanName, join, LONGEST_NAME, newKey, PART_SECONDS, points, QUESTIONS, questionsOf, readChallenge, same, WORDS, type Player } from "../core/challenge.ts";
import { Rating, review, type Deck } from "../core/memory.ts";
import { type MekItem } from "../core/types.ts";
import { withResult, type Word, type WordResults } from "../core/words.ts";
import { isPlayed, isRun, PLAYED_KEY, RUN_KEY, type Played, type Run } from "./duels.ts";
import { toTop } from "./motion.ts";
import { clock } from "./session.ts";
import { ADDRESS } from "./share.ts";
import { countAnswers } from "./days.ts";
import { isDeck, load, MEMORY_KEY, useStored, WORD_RESULTS_KEY } from "./store.ts";
import { Play } from "./DuelPlay.tsx";
import { Gaps, linkOf, namesOf, Result, verdict } from "./DuelResult.tsx";

const MOST_KEPT = 30;

/** The challenge that is being played in this browser, if any. */
export const runningDuel = () => load<Run | null>(RUN_KEY, null, isRun);

const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} och ${names.at(-1)}`);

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
    toTop();
  };

  /** Ends the part that is being played. Reads what is saved, since another tab may have ended it already. */
  const next = () => {
    const now = runningDuel();
    if (!now || now.started === null) return;
    const used = now.used + Math.min(PART_SECONDS[now.part]!, Math.max(1, Math.round((Date.now() - now.started) / 1000)));
    toTop();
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
    setResults((before) => asked.reduce((results, one) => (one.answered ? withResult(results, one.word, one.right) : results), before));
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
          <button type="button" className="main" autoFocus onClick={() => { setRun({ ...run, started: Date.now() }); toTop(); }}>Starta MEK</button>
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
          leave={() => { setRun(null); toTop(); }}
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
