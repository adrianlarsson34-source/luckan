import { fromExams, total } from "virtual:front";
import { dueWords, finishedToday, type Deck } from "../core/memory.ts";
import { lapName } from "../core/queue.ts";
import { decimal, estimate } from "../core/scale.ts";
import type { WordResults } from "../core/words.ts";
import { dailyDone } from "./Daily.tsx";
import { PaceSelect, usePace } from "./ExamDay.tsx";
import { number } from "./format.tsx";
import { Hub } from "./Hub.tsx";
import { EXAMS } from "./mekQuestions.ts";
import { AGAIN, unfinishedExam, useMekExam } from "./Mek.tsx";
import { firstReadingTries, READING_RESULTS_KEY } from "./run.ts";
import { ENOUGH, firstTries, firstWordTries, isDeck, MEMORY_KEY, useStored, WORD_RESULTS_KEY, type Progress, type Tries } from "./store.ts";
import { CAN_CREATE } from "./views.ts";
import { Why } from "./Why.tsx";

export const levelOf = (tries: Tries) => (tries.total >= ENOUGH ? decimal(estimate(tries.right, tries.total).score) : null);

/** Shown in every section, since a whole test has all of them. */
const WHOLE = { href: "#helprov", title: "Gör ett helt provpass", text: "Ord, läsförståelse, MEK och engelska. 40 uppgifter på 55 minuter." };
const GUIDE = { href: "#uppgifter", title: "Tips", text: "Så löser du uppgifterna, delar upp tiden och pluggar till provet." };

/** The start of the section for words. */
export function WordHub() {
  const [deck] = useStored<Deck>(MEMORY_KEY, {}, isDeck);
  const [results] = useStored<WordResults>(WORD_RESULTS_KEY, {});
  const due = dueWords(deck, Date.now()).length;
  const { pace } = usePace(total, deck);
  const finished = finishedToday(deck, Date.now()).length;
  return (
    <Hub
      title="Ord"
      lead={`${number(total)} svåra ord. Hur vill du öva?`}
      goal={(
        <div className="word-goal">
          <span><b>{Math.min(finished, pace)} av {pace}</b> ord klara i dag</span>
          <label>Mål per dag <PaceSelect available={total} deck={deck} /></label>
        </div>
      )}
      level={levelOf(firstWordTries(results))}
      main={[
        {
          href: "#ordkort",
          title: "Repetera ord",
          text: "Vänd kort i din egen takt. Varje ord kommer tillbaka strax innan du riskerar att glömma det. Börja här om du vill lära dig.",
          action: due ? lapName(due) : "Börja repetera",
          art: <><i /><i className="fill">nitisk</i><i /></>,
        },
        {
          href: "#ordtest",
          title: "Gör ett ordtest",
          text: "Tio ord med fem svarsförslag, som på riktiga provet. Efteråt ser du vad det motsvarar i normerad poäng.",
          action: "Starta testet",
          art: "A–E",
        },
      ]}
      why={<Why title="Varför just de här orden?" part="orden">{number(fromExams)} av dem har kommit på riktiga högskoleprov, och dem får du först. De flesta av de andra är valda för att likna dem: ovanliga, men inte alltför ovanliga.</Why>}
      more={[
        WHOLE,
        { href: "#ordled", title: "Ordled", text: "Lär dig delarna som svåra ord är byggda av, så kan du lista ut fler." },
        { href: "#ordpar", title: "Ordpar", text: "Ord som är lätta att blanda ihop. Vilket passar i meningen?" },
        { href: "#ordlista", title: "Ordlista", text: "Slå upp och läs igenom alla ord." },
        { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
      ]}
    />
  );
}

/** The start of the section for reading. */
export function ReadingHub() {
  const [results] = useStored<WordResults>(READING_RESULTS_KEY, {});
  const swedish = firstReadingTries(results, "las");
  const english = firstReadingTries(results, "elf");
  return (
    <Hub
      title="Läsförståelse"
      lead="Läs en text och svara på frågor om den. Vilket språk vill du öva?"
      level={levelOf({ right: swedish.right + english.right, total: swedish.total + english.total })}
      main={[
        { href: "#las", title: "Svenska texter", text: "Delprovet Läs. Korta och långa texter om samhälle, kultur och vetenskap, med två eller fyra frågor.", action: "Välj en text", art: "Läs" },
        { href: "#elf", title: "Engelska texter", text: "Delprovet ELF. Långa texter, korta texter och texter med luckor.", action: "Välj en text", art: "ELF" },
      ]}
      why={<Why title="Varför visar vi stället i texten?" part="forklaringar">På provet ska svaret ha stöd i texten. Därför ser du efter varje fråga var stödet finns, och varför de andra svaren faller.</Why>}
      more={[{ href: "#engelska", title: "Engelska ord", text: "Ord som ofta avgör om man hänger med i texterna i ELF. Tio åt gången." }, WHOLE, GUIDE]}
    />
  );
}

/** The start of the section for MEK. */
export function MekHub({ progress, missed }: { progress: Progress; /** How many questions were wrong last time. */ missed: number }) {
  const [exam] = useMekExam();
  return (
    <Hub
      title="MEK"
      lead="Fyll luckorna i korta texter. Hur vill du öva?"
      level={levelOf(firstTries(progress))}
      main={[
        {
          href: "#trana",
          title: "Öva i lugn och ro",
          text: "En uppgift i taget. Du får svaret och förklaringen direkt. Börja här om du vill lära dig.",
          action: "Välj uppgifter",
          art: <><i /><i className="fill">MEK</i><i /></>,
        },
        {
          href: "#prov",
          title: "Gör ett MEK-pass",
          text: `På tid, som på riktiga provet. Du får svaren när du har lämnat in. ${EXAMS.length} färdiga pass, eller sätt ihop ett eget.`,
          action: unfinishedExam(exam)?.text ?? "Välj MEK-pass",
          art: "8:00",
        },
      ]}
      why={<Why title="Varför är flera förslag nästan rätt?" part="forklaringar">Så är det på provet. Därför får du veta varför varje förslag passar eller inte, och svåra ord från uppgifter du missar läggs bland dina repetitioner.</Why>}
      more={[
        ...(missed ? [{ href: AGAIN, title: "Gör om det du missade", text: missed === 1 ? "En uppgift som blev fel senast." : `${missed} uppgifter som blev fel senast.` }] : []),
        WHOLE,
        GUIDE,
        { href: "#dagens", title: "Dagens lucka", text: dailyDone() ? "Klar för i dag. En ny kommer vid midnatt." : "En uppgift om dagen, samma för alla." },
        { href: "#tavla", title: "Tävla mot en kompis", text: "Tio ord och tio MEK, samma frågor för er båda." },
        ...(CAN_CREATE ? [{ href: "#skapa", title: "Skapa egna uppgifter", text: "Välj ett ämne, så skriver AI nya uppgifter åt dig." }] : []),
      ]}
    />
  );
}
