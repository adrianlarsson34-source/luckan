import { Fragment, useState } from "react";
import { points, QUESTIONS, ranking, same, WORDS, writeChallenge, type Challenge, type Player } from "../core/challenge.ts";
import { GAP } from "../core/types.ts";
import { clock } from "./session.ts";
import { ADDRESS, share } from "./share.ts";

/** Ends the address when the challenger sends the standings to those who have already answered. */
const STANDINGS = "stallning";
export const linkOf = (key: string, players: Player[]) => `${ADDRESS}#tavla/${writeChallenge(key, players)}`;

/** What each player is called on the page. The visitor is always "Du". */
export function namesOf(players: readonly Player[], me?: Player): string[] {
  const friends = players.length - (me ? 1 : 0);
  return players.map((player, i) => {
    if (me && same(player, me)) return "Du";
    return player.name || (i === 0 ? "Utmanaren" : friends > 1 ? `Kompis ${i}` : "Kompisen");
  });
}

/** Twenty small gaps: ten words and ten MEK questions. */
export function Gaps({ right }: { right: readonly boolean[] }) {
  return (
    <span className="duel-gaps" aria-hidden="true">
      {right.map((one, i) => <i key={i} className={one ? "full" : ""} style={{ animationDelay: `${i * 45}ms` }} />)}
    </span>
  );
}

const time = (seconds: number) => (seconds === 1 ? "1 sekund" : seconds < 100 ? `${seconds} sekunder` : clock(seconds));

/** The headline, and why. `me` is missing for someone who only looks. */
export function verdict(players: Player[], names: string[], me?: Player) {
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

export function Result({ challenge, players, me }: { challenge: Challenge; players: Player[]; me?: Player }) {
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
