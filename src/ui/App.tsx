import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { openSwap, useSwap } from "../arcade";
import type { Game, Snapshot } from "../game/game";
import { Coin, Horn, Lamp, Pause, SoundOff, SoundOn, Stall, Task } from "./icons";

type Props = { game: Game; s: Snapshot };
const number = (n: number) => n.toLocaleString("en-US");

export function App({ game }: { game: Game }) {
  const s = useSyncExternalStore(game.subscribe, game.snapshot);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => game.attach(canvas.current!), [game]);
  const menu = s.screen === "menu" || s.screen === "loading";
  const dialog = s.screen === "paused" || s.screen === "over";
  return (
    <>
      <canvas ref={canvas} className="sea" tabIndex={-1} role="img" aria-label="The sea around the lighthouse. Turn the beam with the left and right arrow keys." />
      <main className="stage">
        {menu ? <Menu game={game} s={s} /> : <Hud game={game} s={s} hidden={dialog} />}
        {s.screen === "paused" && <Paused game={game} s={s} />}
        {s.screen === "over" && <Over game={game} s={s} />}
      </main>
      <p className="unseen" role="status">{s.notice?.text ?? ""}</p>
    </>
  );
}

function MuteButton({ game, s }: Props) {
  return (
    <button type="button" className="round" onClick={game.toggleMute} aria-label="Mute sound" aria-pressed={s.muted} title="Mute sound (M)">
      {s.muted ? <SoundOff /> : <SoundOn />}
    </button>
  );
}

/** The market stall by the lighthouse. Hidden while the arcade's swap object is missing. */
function SwapSpot({ onOpen, compact = false }: { onOpen: () => void; compact?: boolean }) {
  const swap = useSwap();
  if (!swap.here) return null;
  return (
    <button type="button" className={compact ? "stall stall-small" : "stall"} onClick={onOpen} title="Swap (E)">
      <Stall />
      <span><strong>Swap</strong><span className="pot">Prize pot {swap.pot || "…"}</span></span>
    </button>
  );
}

function Menu({ game, s }: Props) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Moves only the list. scrollIntoView would also move the place where Tab starts.
    const box = list.current, chosen = box?.querySelector("input:checked")?.parentElement;
    if (!box || !chosen) return;
    const a = box.getBoundingClientRect(), b = chosen.getBoundingClientRect();
    box.scrollLeft += Math.min(0, b.left - a.left - 16) + Math.max(0, b.right - a.right + 16);
    box.scrollTop += Math.min(0, b.top - a.top - 8) + Math.max(0, b.bottom - a.bottom + 8);
  }, [s.selected]);
  return (
    <div className="menu">
      <div className="menu-top"><MuteButton game={game} s={s} /></div>
      <div className="intro">
        <h1>Ghost Ships</h1>
        <p>Hold the lighthouse beam on each ghost ship to sink it before it reaches the rocks.</p>
      </div>
      {/* Not a form: a frame may forbid forms, and Start must work there too. */}
      <div className="panel">
        {s.entries.length > 0 && (
          <fieldset>
            <legend>Choose a level</legend>
            <div className="levels" ref={list}>
              {s.entries.map((entry, i) => (
                <label key={entry.id} className="level">
                  <input type="radio" name="level" value={entry.id} checked={entry.id === s.selected} onChange={() => game.select(entry.id)} onKeyDown={(e) => { if (e.key === "Enter") void game.start(entry.id); }} />
                  <span className="level-name">{i + 1}. {entry.name}</span>
                  <span className="level-note">{entry.note}</span>
                  {s.best[entry.id] ? <span className="level-best">Best {number(s.best[entry.id])}</span> : null}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {s.problem && <p className="problem" role="alert">{s.problem}</p>}
        <div className="go">
          {s.problem && !s.entries.length
            ? <button type="button" className="button primary" onClick={() => void game.readLevels()}>Try again</button>
            : <button type="button" className="button primary" disabled={!s.entries.length} onClick={() => void game.start(s.selected)}>Start</button>}
          <SwapSpot onOpen={openSwap} />
        </div>
        <p className="keys">Point, drag or use the arrow keys to aim.</p>
      </div>
    </div>
  );
}

function Hud({ game, s, hidden }: Props & { hidden: boolean }) {
  const best = Math.max(s.best[s.level?.id ?? ""] ?? 0, s.score);
  // A clicked button must not keep the space bar, which sounds the horn.
  const release = (e: React.MouseEvent) => { if (e.detail) (document.activeElement as HTMLElement | null)?.blur(); };
  const ready = s.horn >= 1;
  return (
    <div className="hud" inert={hidden} onClick={release}>
      <h1 className="unseen">Ghost Ships: {s.level?.name}</h1>
      <div className="hud-top">
        <div className="tally">
          <p className="score"><span className="unseen">Score </span>{number(s.score)}</p>
          <p className="best">Best {number(best)}</p>
        </div>
        <div className="counts">
          <p className="chip lamps"><span className="unseen">{s.lamps} of {s.level?.lamps} lamps lit</span>{Array.from({ length: s.level?.lamps ?? 0 }, (_, i) => <Lamp key={i} lit={i < s.lamps} />)}</p>
          <p className="chip"><Coin /><span className="unseen">Coins </span>{s.coins}</p>
          <p className="chip"><Task /><span className="unseen">Tasks </span>{s.tasks}</p>
          <p className="chip">Wave {s.wave}/{s.level?.waves.length}</p>
        </div>
        <div className="tools">
          <MuteButton game={game} s={s} />
          <button type="button" className="round" onClick={game.pause} aria-label="Pause" title="Pause (P)"><Pause /></button>
        </div>
      </div>
      {s.notice && !hidden && <p key={s.notice.id} className={`notice ${s.notice.tone}`} aria-hidden="true">{s.notice.text}</p>}
      <div className="hud-foot">
        <div><SwapSpot onOpen={game.swap} compact /></div>
        <button type="button" className={ready ? "horn ready" : "horn"} style={{ "--charge": s.horn } as React.CSSProperties} aria-disabled={!ready} onClick={game.horn} title="Blow every ghost ship back (Space)">
          <Horn /><span>{ready ? "Horn" : `${Math.floor(s.horn * 100)}%`}</span><span className="unseen">{ready ? "ready" : "charging"}</span>
        </button>
      </div>
    </div>
  );
}

function Dialog({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLButtonElement>(".primary")?.focus({ preventScroll: true }); }, []);
  const keep = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
  };
  return (
    <div className="shade">
      <div className="panel dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" ref={box} onKeyDown={keep}>
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function Totals({ s }: { s: Snapshot }) {
  const best = Math.max(s.best[s.level?.id ?? ""] ?? 0, s.score);
  return (
    <dl className="totals">
      <div className="wide"><dt>Score</dt><dd>{number(s.score)}</dd></div>
      <div><dt>{s.newBest ? "New best" : "Best"}</dt><dd>{number(best)}</dd></div>
      <div><dt><Coin />Coins</dt><dd>{s.coins}</dd></div>
      <div><dt><Task />Tasks</dt><dd>{s.tasks}</dd></div>
    </dl>
  );
}

function Paused({ game, s }: Props) {
  return (
    <Dialog title="Paused">
      <Totals s={s} />
      <div className="actions">
        <button type="button" className="button primary" onClick={game.resume}>Resume</button>
        <button type="button" className="button" onClick={game.restart}>Restart</button>
        <button type="button" className="button" onClick={game.toMenu}>Choose level</button>
      </div>
      <SwapSpot onOpen={openSwap} />
    </Dialog>
  );
}

function Over({ game, s }: Props) {
  const next = s.won && game.nextId();
  return (
    <Dialog title={s.won ? `${s.level?.name} is safe` : "The lamps went out"}>
      <p className="told">{s.won ? "Every wave is beaten and the light still burns." : `The ghost ships broke through in wave ${s.wave} of ${s.level?.waves.length}.`}</p>
      <Totals s={s} />
      <div className="actions">
        {next && <button type="button" className="button primary" onClick={game.next}>Play next level</button>}
        <button type="button" className={next ? "button" : "button primary"} onClick={game.restart}>Play again</button>
        <button type="button" className="button" onClick={game.toMenu}>Choose level</button>
      </div>
      <SwapSpot onOpen={openSwap} />
    </Dialog>
  );
}
