const FIGURES = {
  equal: { title: "Från olika till lika", text: "Alla har inte råd med en kurs. Därför kostar Axiom 0 kr, för alla.", what: "Tecknet för ”inte lika med”, som tappar sitt streck och blir ”lika med”." },
  curve: { title: "En kurva för alla", text: "Resultaten på provet brukar likna en normalfördelning. Var i kurvan du hamnar ska bero på vad du kan, inte på vad du har råd med.", what: "Två skilda kullar av kulor, som flyter ihop till en enda normalfördelning." },
  loop: { title: "Öva hur mycket du vill", text: "Antal uppgifter gånger 0 kr blir alltid 0 kr. Det gäller hur många du än gör.", what: "Tecknet för oändlighet, som rör sig hela tiden." },
} as const;
type Figure = keyof typeof FIGURES;

/** Which figure to show. The others can be seen with ?bild=equal, curve or loop in the address until one has been chosen. */
const asked = new URLSearchParams(location.search).get("bild") as Figure | null;
const SHOWN: Figure = asked && asked in FIGURES ? asked : "curve";

/** The idea of the site as a moving figure from maths, so that nobody thinks that the site is only about words. */
export function Idea() {
  const { title, text, what } = FIGURES[SHOWN];
  return (
    <section className="tall wrap idea" id="iden">
      <div className="two">
        <div role="img" aria-label={what}>
          <div className="figure" data-beads={SHOWN} />
          {SHOWN === "curve" && <p className="scale-line" aria-hidden="true">{["0,0", "0,5", "1,0", "1,5", "2,0"].map((score) => <span key={score}>{score}</span>)}</p>}
        </div>
        <header>
          <h2>{title}</h2>
          <p className="lead">{text}</p>
          <a className="main" href="#kvant">Till mattedelen</a>
        </header>
      </div>
    </section>
  );
}
