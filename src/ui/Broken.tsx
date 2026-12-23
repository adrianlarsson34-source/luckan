import { Component, type ReactNode } from "react";
import { backup } from "./store.ts";

/** Gives the visitor a file with everything they have saved. */
export const copy = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" }));
  link.download = "luckan.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

/** Without this a fault in one part would leave the visitor with an empty window. Around a single page the menu still works. */
export class Broken extends Component<{ children: ReactNode; whole?: boolean }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    if (!this.state.failed) return this.props.children;
    const { whole } = this.props;
    return (
      <section className="page" role="alert">
        <h1>Här gick något fel</h1>
        <p className="lead">Felet är vårt. Det du har övat är sparat i webbläsaren. {whole ? "Ladda om sidan eller gå till startsidan." : "Ladda om sidan eller fortsätt med något annat i menyn."}</p>
        <div className="go">
          <button type="button" className="main" onClick={() => location.reload()}>Ladda om</button>
          {whole && <button type="button" className="quiet" onClick={() => location.assign(location.pathname)}>Till startsidan</button>}
          <button type="button" className="quiet" onClick={copy}>Spara en kopia av dina framsteg</button>
        </div>
      </section>
    );
  }
}
