import { Suspense, useMemo } from "react";
import type { Deck } from "../core/memory.ts";
import type { MekItem } from "../core/types.ts";
import type { WordResults } from "../core/words.ts";
import { About } from "./About.tsx";
import { Solving, Studying, Timing } from "./Advice.tsx";
import { Broken } from "./Broken.tsx";
import { Cards } from "./Cards.tsx";
import { Create } from "./Create.tsx";
import { Daily } from "./Daily.tsx";
import { countAnswers, useStudyTime } from "./days.ts";
import { Duel, runningDuel } from "./Duel.tsx";
import { GoalPage } from "./ExamDay.tsx";
import { Footer, Header } from "./Frame.tsx";
import { Fresh } from "./Fresh.tsx";
import { Guide } from "./Guide.tsx";
import { Home } from "./Home.tsx";
import { How } from "./How.tsx";
import { levelOf, MekHub, ReadingHub, WordHub } from "./Hubs.tsx";
import { Konto } from "./Konto.tsx";
import { later } from "./later.tsx";
import { Leaders } from "./Leaders.tsx";
import { Leave } from "./Leave.tsx";
import { Loading } from "./Loading.tsx";
import { Practice, PracticeSetup, Tests, unfinished, unfinishedExam, useMekExam, usePractice } from "./Mek.tsx";
import { BANK, EXAMS } from "./mekQuestions.ts";
import { Verbal } from "./Menu.tsx";
import { OrdTest } from "./OrdTest.tsx";
import { Pairs } from "./Pairs.tsx";
import { PartsPage } from "./Parts.tsx";
import { Privacy, Terms } from "./Privacy.tsx";
import { Quant } from "./Quant.tsx";
import { Remark } from "./Remark.tsx";
import { useRoute } from "./route.ts";
import { isRunning, isSavedRun, PASS_KEY, QUANT_PASS_KEY, type Run } from "./run.ts";
import type { Session } from "./session.ts";
import { Stats } from "./Stats.tsx";
import { emptyProgress, firstTries, isDeck, load, MEMORY_KEY, recordAnswer, useProgress, WORD_RESULTS_KEY } from "./store.ts";
import { Study } from "./Study.tsx";
import { SYNC } from "./sync.ts";
import { useTheme } from "./theme.ts";
import { PRACTISING } from "./views.ts";
import { WeekPage } from "./Week.tsx";
import { useHistory } from "./Weekly.tsx";
import { WordList } from "./WordList.tsx";
import { repeatWordsFrom, WithWords } from "./words.tsx";

const English = later(() => import("./English.tsx"));
const Reading = later(() => import("./Reading.tsx"));
const Provpass = later(() => import("./Provpass.tsx"));
const Misses = later(() => import("./Misses.tsx"));
const QuantRound = later(() => import("./QuantRound.tsx"));
const QuantPass = later(() => import("./QuantPass.tsx"));
const Quick = later(() => import("./Quick.tsx"));

/** A shortcut on the start page for someone who has been here before. */
function resume(exam: Session | null, practice: Session | null) {
  const whole = load<Run | null>(PASS_KEY, null, isSavedRun);
  if (isRunning(whole)) return { href: "#helprov", text: `Fortsätt helt provpass ${whole.name}` };
  const quant = load<Run | null>(QUANT_PASS_KEY, null, isSavedRun);
  if (isRunning(quant)) return { href: "#kvantpass", text: `Fortsätt kvantitativt provpass ${quant.name}` };
  return unfinishedExam(exam) ?? (runningDuel() ? { href: "#tavla", text: "Fortsätt tävlingen" } : unfinished(practice));
}

export function App() {
  const { view, challenge, day } = useRoute();
  const [theme, toggleTheme] = useTheme();
  const [progress, setProgress] = useProgress();
  const [exam] = useMekExam();
  useStudyTime(PRACTISING.includes(view));
  useHistory(progress);

  const items = useMemo(() => [...BANK, ...progress.mine], [progress.mine]);
  /** Questions that were wrong the last time they were answered. */
  const missed = useMemo(() => items.filter(({ id }) => progress.answers[id]?.last === false), [items, progress.answers]);
  const answered = (item: MekItem, right: boolean) => {
    countAnswers();
    setProgress((before) => recordAnswer(before, item.id, right));
    if (!right) void repeatWordsFrom([item]);
  };
  const { practice, setPractice, pick, renew, practise } = usePractice({ progress, missed, shown: view === "omgang", onAnswer: answered });

  return (
    <>
      <Header view={view} theme={theme} toggleTheme={toggleTheme} />
      <main key={`${view} ${challenge} ${day}`} tabIndex={-1}><Broken><Suspense fallback={<Loading />}>
        {view === "start" && <Home bank={BANK} progress={progress} resume={resume(exam, practice)} theme={theme} />}
        {view === "verbal" && <Verbal progress={progress} />}
        {view === "kvant" && <Quant />}
        {view === "rakna" && <QuantRound />}
        {view === "kvantpass" && <QuantPass />}
        {view === "provpass" && <Provpass />}
        {(view === "las" || view === "elf" || view === "helprov") && <WithWords>{(words) => <Reading key={view} view={view} words={words} mekTests={EXAMS} />}</WithWords>}
        {view === "fem" && <WithWords>{(words) => <Quick words={words} items={items} answers={progress.answers} />}</WithWords>}

        {view === "mek" && <MekHub progress={progress} missed={missed.length} />}
        {view === "trana" && <PracticeSetup progress={progress} missed={missed.length} practice={practice} renew={renew} />}
        {view === "omgang" && practice && <Practice session={practice} set={setPractice} pick={pick} renew={renew} level={levelOf(firstTries(progress))} />}
        {view === "prov" && <Tests progress={progress} missed={missed.length} />}
        {view === "dagens" && <section className="page"><Leave to="#mek" /><Daily bank={BANK} onAnswer={answered} /></section>}
        {view === "skapa" && (
          <Create
            mine={progress.mine}
            add={(items) => setProgress((before) => ({ ...before, mine: [...items, ...before.mine] }))}
            remove={(id) => setProgress((before) => ({ ...before, mine: before.mine.filter((item) => item.id !== id) }))}
            practise={practise}
          />
        )}

        {view === "ord" && <WordHub />}
        {view === "ordkort" && <><Leave to="#ord" /><WithWords>{(words) => <Cards cards={words} items={items} answers={progress.answers} />}</WithWords></>}
        {view === "ordtest" && <><Leave to="#ord" /><WithWords>{(words) => <OrdTest words={words} />}</WithWords></>}
        {view === "ordlista" && <WithWords>{(words) => <WordList cards={words} />}</WithWords>}
        {view === "ordled" && <WithWords>{(words) => <PartsPage words={words} />}</WithWords>}
        {view === "ordpar" && <><Leave to="#ord" /><WithWords>{(words) => <Pairs words={words} />}</WithWords></>}

        {view === "lasa" && <ReadingHub />}
        {view === "engelska" && <><Leave to="#lasa" /><English /></>}

        {view === "tavla" && <WithWords all>{(words) => (
          <Duel
            code={challenge}
            words={words}
            bank={BANK}
            seen={(id) => id in progress.answers || id in load<WordResults>(WORD_RESULTS_KEY, {}) || id in load<Deck>(MEMORY_KEY, {}, isDeck)}
            onAnswers={(answers) => {
              countAnswers(answers.length);
              setProgress((before) => answers.reduce((all, { item, right }) => recordAnswer(all, item.id, right), before));
              void repeatWordsFrom(answers.filter(({ right }) => !right).map(({ item }) => item));
            }}
          />
        )}</WithWords>}
        {view === "topplista" && <Leaders />}

        {view === "framsteg" && <WithWords>{(words) => (
          <Stats
            progress={progress}
            items={items}
            words={words}
            practise={practise}
            reset={() => setProgress((before) => ({ ...emptyProgress, mine: before.mine }))}
          />
        )}</WithWords>}
        {view === "mal" && <WithWords>{(words) => <GoalPage words={words} />}</WithWords>}
        {view === "veckan" && <WeekPage progress={progress} />}
        {view === "studietid" && <Study progress={progress} />}
        {(view === "fel" || view === "felomgang") && <WithWords>{(words) => <Misses words={words} items={items} answers={progress.answers} playing={view === "felomgang"} />}</WithWords>}

        {view === "konto" && <Konto />}
        {view === "uppgifter" && <Solving />}
        {view === "tiden" && <Timing />}
        {view === "plugga" && <Studying />}
        {view === "provguide" && <Guide />}
        {view === "sa-funkar" && <How />}
        {view === "om" && <About items={BANK.length} />}
        {view === "integritet" && <Privacy />}
        {view === "villkor" && <Terms />}
      </Suspense>
        {SYNC && PRACTISING.includes(view) && <Remark />}
      </Broken></main>
      <Fresh />
      <Footer />
    </>
  );
}
