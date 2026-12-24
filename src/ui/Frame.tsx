import { DayWordMenu } from "./DailyWord.tsx";
import { Moon, Speaker, Sun } from "./Icons.tsx";
import { LEAVE_PLACE } from "./Leave.tsx";
import { Drop, QUANT_PARTS, VERBAL_PARTS } from "./Menu.tsx";
import { Name } from "./Name.tsx";
import { CONTACT } from "./share.ts";
import { useSound } from "./sound.ts";
import { SYNC, useAccount } from "./sync.ts";
import type { Theme } from "./theme.ts";
import { isOpen, PRACTISING, SECTIONS, VIEWS, type View } from "./views.ts";

/** The menu at the top of every page, and the tabs of the section the page belongs to. */
export function Header({ view, theme, toggleTheme }: { view: View; theme: Theme; toggleTheme(): void }) {
  /** A round belongs to the page where it was started. */
  const tab = view === "omgang" ? "trana" : view === "felomgang" ? "fel" : view;
  const section = SECTIONS.find(({ first, pages }) => first === view || pages.includes(tab));
  const [sound, toggleSound] = useSound();
  const account = useAccount();
  return (
    <>
      <header className="top">
        <a className="brand" href="#start" aria-label="Axiom, till startsidan"><Name /></a>
        <nav className="dock" aria-label="Huvudmeny">
          <a href="#start" aria-current={view === "start" ? "page" : undefined}><i className="bead" aria-hidden="true" />Start</a>
          <Drop href="#verbal" name="Verbalt" short="Verbalt" current={view === "verbal" ? "page" : section?.part || view === "helprov" || view === "fem" ? "true" : undefined} groups={VERBAL_PARTS} />
          <Drop href="#kvant" name="Kvantitativt" short="Kvant" current={view === "kvant" ? "page" : undefined} groups={[{ title: "Fyra delprov", href: "#kvant", entries: QUANT_PARTS }]} />
          <a href="#provpass" aria-current={view === "provpass" ? "page" : undefined}><span className="long">Provpass</span><span className="short">Prov</span></a>
          {SECTIONS.filter(({ part }) => !part).map((entry) => (
            <a key={entry.first} href={`#${entry.first}`} aria-current={view === entry.first ? "page" : entry === section ? "true" : undefined}>{entry.name}</a>
          ))}
        </nav>
        {!PRACTISING.includes(view) && <DayWordMenu />}
        <div className="corner">
          <span id={LEAVE_PLACE} />
          <button type="button" className="sound" onClick={toggleTheme} aria-label={theme === "dark" ? "Byt till ljus bakgrund" : "Byt till mörk bakgrund"} title={theme === "dark" ? "Ljust" : "Mörkt"}>{theme === "dark" ? <Sun /> : <Moon />}</button>
          <button type="button" className="sound noise" aria-label="Ljud" title={sound ? "Ljudet är på" : "Ljudet är av"} aria-pressed={sound} onClick={toggleSound}><Speaker on={sound} /></button>
          {SYNC && <a className={account ? "sound" : "sound join"} href="#konto" aria-current={view === "konto" ? "page" : undefined}>{account ? "Konto" : "Skapa konto"}</a>}
        </div>
      </header>
      {section?.pages.includes(tab) && (
        <nav className="tabs" aria-label={section.name}>
          {section.pages.filter(isOpen).map((id) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : tab === id ? "true" : undefined}>{VIEWS[id]}</a>
          ))}
        </nav>
      )}
    </>
  );
}

export const Footer = () => (
  <footer className="foot">
    <div>
      <nav aria-label="Sidfot">
        <a href="#verbal">Verbala delen</a>
        <a href="#kvant">Kvantitativa delen</a>
        <a href="#mek">Öva MEK</a>
        <a href="#ord">Öva ord</a>
        <a href="#lasa">Öva läsning</a>
        <a href="#helprov">Helt provpass</a>
        <a href="#tavla">Tävla mot en kompis</a>
        <a href="#uppgifter">Tips</a>
        <a href="fragor.html">Vanliga frågor</a>
        <a href="#sa-funkar">Så funkar Axiom</a>
        <a href="#om">Om Axiom</a>
        {SYNC && <a href="#integritet">Integritetspolicy</a>}
        {SYNC && <a href="#villkor">Användarvillkor</a>}
        <a href={`mailto:${CONTACT}`}>Kontakt</a>
        <a href="https://www.studera.nu/hogskoleprov/">Högskoleprovet på studera.nu</a>
      </nav>
    </div>
  </footer>
);
