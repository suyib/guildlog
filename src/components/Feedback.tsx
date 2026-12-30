// "What to work on" and "What worked well", side by side.
import { buildStrengths } from '../../server/analysis';
import type { AnalysisResult, Finding, Strength } from '../../server/types';
import Glyph from './Glyph';
import { SeverityDot } from './icons';

export default function Feedback({ result }: { result: AnalysisResult }) {
  const { findings, notes } = result;
  // Analyses saved before "What worked well" existed get it worked out from the saved numbers.
  const strengths = result.strengths ?? buildStrengths(result.player, result.comparisons, result.dashboard?.gear);
  return <FeedbackPanels work={findings} good={strengths} notes={notes} />;
}

/** One point to work on: what, why, and roughly how much damage per second it's worth. */
function FindingItem({ f }: { f: Finding }) {
  return (
    <li className={`sev-${f.severity}`}>
      <SeverityDot severity={f.severity} />
      <div>
        <strong>{f.title}</strong>{f.dps ? <span className="dps-at-stake" title="Roughly how much damage per second this is worth">~{f.dps.toLocaleString('en-US')} DPS</span> : null}
        <p>{f.detail}</p>
      </div>
    </li>
  );
}

/** The two panels, for damage (above) or healing (the Healing done tab). */
export function FeedbackPanels({ work, good, notes = [] }: { work: Finding[]; good: Strength[]; notes?: string[] }) {
  const yours = work.filter((f) => !f.raid);
  const raid = work.filter((f) => f.raid);
  // Against a comparison: the biggest few, in a line, before the details
  const biggest = yours.filter((f) => f.dps).slice(0, 3);
  return (
    <div className="grid-2 feedback">
      <section className="panel">
        <h2 className="panel-title">What to work on</h2>
        {biggest.length >= 2 && (
          <p className="small gap-headline">Most of the gap comes from {biggest.map((f) => (f.title.startsWith('AoE: ') ? `AoE (${f.title.slice(5)})` : f.title.replace(/^More from /, 'more from '))).join(', ')}. Biggest first:</p>
        )}
        {yours.length === 0 ? (
          <p className="muted">Nothing stood out. Nice work.</p>
        ) : (
          <ul className="findings">
            {yours.map((f, i) => <FindingItem key={i} f={f} />)}
          </ul>
        )}
        {raid.length > 0 && (
          <>
            <h3 className="findings-sub">Not down to you</h3>
            <ul className="findings">{raid.map((f, i) => <FindingItem key={i} f={f} />)}</ul>
          </>
        )}
        {yours.length > 0 && (
          <p className="muted small legend">
            <SeverityDot severity="high" /> biggest gain <SeverityDot severity="medium" /> worth fixing <SeverityDot severity="low" /> minor
            {yours.some((f) => f.dps) && <> · DPS figures are rough: what they got from it, minus what you did</>}
          </p>
        )}
        {notes.length > 0 && <p className="muted small">Notes: {notes.join(' · ')}</p>}
      </section>

      <section className="panel">
        <h2 className="panel-title">What worked well</h2>
        {good.length === 0 ? (
          <p className="muted">Nothing to single out on this pull yet. Keep logging and this fills in as your numbers improve.</p>
        ) : (
          <ul className="findings wins">
            {good.map((s, i) => (
              <li key={i}>
                <span className="win-mark"><Glyph name="check" size={14} label="Went well" /></span>
                <div>
                  <strong>{s.title}</strong>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
