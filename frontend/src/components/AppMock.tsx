import Cover from "./Cover";
import Icon from "./Icon";
import IconChip from "./IconChip";

/** A faithful, static picture of the Findwise app for the landing page. */
export default function AppMock() {
  return (
    <div className="mock" aria-hidden="true">
      <div className="mock-bar">
        <span />
        <span />
        <span />
        <p>findwise.app/desk</p>
      </div>
      <div className="mock-app">
        <div className="mock-rail">
          <p className="mock-brand">Findwise</p>
          <p className="mock-search">
            <Icon name="search" size={11} /> Search or ask…
          </p>
          {[
            ["desk", "Desk", "peach", true],
            ["library", "Library", "lavender", false],
            ["sparkle", "Search & Ask", "blush", false],
            ["graph", "Connections", "sage", false],
            ["chart", "Insights", "peach", false],
          ].map(([icon, label, tone, on]) => (
            <p key={label as string} className={`mock-link ${on ? "on" : ""}`}>
              <span className={`mock-chip chip-${tone}`}>
                <Icon name={icon as string} size={10} />
              </span>
              {label}
            </p>
          ))}
        </div>
        <div className="mock-main">
          <div className="mock-hero">
            <p className="mock-hello">Good evening, Mahak</p>
            <p className="mock-ask">
              <Icon name="sparkle" size={12} /> How much notice do I need to end the lease?
              <span>Ask</span>
            </p>
            <div className="mock-answer">
              You can end the lease after twelve months by giving three months' written notice <b>1</b>, sent by post or email to the
              addresses in the schedule <b>1</b>.
              <p className="mock-src">
                <Cover id="mock-lease" width={40} fixedRatio={1.3} /> Lease agreement, Studio 4 <span>Page 1</span>
              </p>
            </div>
          </div>
          <div className="mock-kpis">
            {[
              ["doc", "Documents", "24", "lavender"],
              ["pages", "Pages", "418", "peach"],
              ["words", "Words", "96,120", "sage"],
            ].map(([icon, l, v, tone]) => (
              <div key={l} className="mock-kpi">
                <IconChip icon={icon} tone={tone as "lavender"} size={22} />
                <span>{l}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="mock-docs">
            {["mock-a", "mock-b", "mock-c", "mock-d"].map((k) => (
              <div key={k} className="mock-doc">
                <Cover id={k} width={120} fixedRatio={1.3} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
