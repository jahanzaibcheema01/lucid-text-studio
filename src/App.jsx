import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import Logo from './components/Logo.jsx';
import ScoreRing from './components/ScoreRing.jsx';
import Insights from './components/Insights.jsx';
import DiffView from './components/DiffView.jsx';
import { humanize, analyze, MODES } from './engine/humanize.js';
import './App.css';

const SAMPLE = `In today's fast-paced world, it is important to note that organizations must leverage cutting-edge solutions in order to remain competitive. Furthermore, businesses should utilize a wide range of robust methodologies to navigate the complexities of the modern marketplace. Moreover, it is worth noting that stakeholders play a crucial role in the ever-evolving landscape of the industry.

Additionally, companies that delve into data-driven decision making are able to unlock the potential of their operations. In conclusion, the utilization of these best practices is absolutely paramount for any organization that seeks to facilitate meaningful growth.`;

const STORAGE_KEY = 'lucid-draft-v1';
const THEME_KEY = 'lucid-theme-v1';

export default function App() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState('natural');
  const [changes, setChanges] = useState([]);
  const [tab, setTab] = useState('insights');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState('dark');
  const fileRef = useRef(null);

  // Restore draft + theme
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setInput(saved);
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme) setTheme(savedTheme);
    } catch {
      /* storage unavailable — carry on */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, input);
      } catch {
        /* ignore */
      }
    }, 400);
    return () => clearTimeout(id);
  }, [input]);

  const inputAnalysis = useMemo(() => analyze(input), [input]);
  const outputAnalysis = useMemo(() => analyze(output), [output]);
  const active = output ? outputAnalysis : inputAnalysis;

  const run = useCallback(() => {
    if (!input.trim()) return;
    setBusy(true);
    // setTimeout, not requestAnimationFrame: rAF is paused in background
    // tabs, which would leave the button stuck on "Working".
    setTimeout(() => {
      const result = humanize(input, mode);
      setOutput(result.output);
      setChanges(result.changes);
      setBusy(false);
    }, 0);
  }, [input, mode]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run]);

  const copy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = output;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const download = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lucid-rewrite.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setInput(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const clearAll = () => {
    setInput('');
    setOutput('');
    setChanges([]);
  };

  const useOutputAsInput = () => {
    if (!output) return;
    setInput(output);
    setOutput('');
    setChanges([]);
  };

  const wordDelta = output ? outputAnalysis.words - inputAnalysis.words : 0;
  const scoreDelta = output ? inputAnalysis.robotic.score - outputAnalysis.robotic.score : 0;

  return (
    <div className="app">
      <div className="aurora" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <header className="topbar">
        <div className="brand">
          <Logo size={42} />
          <div>
            <h1>
              Lucid <span>Text Studio</span>
            </h1>
            <p>Make AI drafts read like a person wrote them</p>
          </div>
        </div>
        <div className="topbar-actions">
          <a
            className="ghost-btn"
            href="https://github.com/jahanzaibcheema01/lucid-text-studio"
            target="_blank"
            rel="noreferrer"
          >
            ★ GitHub
          </a>
          <button
            className="ghost-btn"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle colour theme"
          >
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </header>

      <section className="hero">
        <h2>
          Clichés out. <em>Clarity in.</em>
        </h2>
        <p>
          Paste a draft and Lucid rewrites the phrasing that makes writing sound machine-generated — then shows you
          every single edit and why it made it. Runs entirely in your browser; your text never leaves this device.
        </p>
      </section>

      <section className="modes" role="group" aria-label="Rewrite style">
        {Object.entries(MODES).map(([key, m]) => (
          <button
            key={key}
            className={`mode-chip ${mode === key ? 'active' : ''}`}
            onClick={() => setMode(key)}
            title={m.blurb}
          >
            <span aria-hidden="true">{m.icon}</span>
            {m.label}
          </button>
        ))}
      </section>
      <p className="mode-blurb">{MODES[mode].blurb}</p>

      <main className="workspace">
        <div className="pane">
          <div className="pane-head">
            <h3>Your draft</h3>
            <span className="pane-count">{inputAnalysis.words} words</span>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste your text here…"
            spellCheck="true"
          />
          <div className="pane-foot">
            <button className="link-btn" onClick={() => setInput(SAMPLE)}>
              Try a sample
            </button>
            <button className="link-btn" onClick={() => fileRef.current?.click()}>
              Upload .txt
            </button>
            <input ref={fileRef} type="file" accept=".txt,.md,text/plain" onChange={onFile} hidden />
            <button className="link-btn" onClick={clearAll} disabled={!input}>
              Clear
            </button>
          </div>
        </div>

        <div className="pane-mid">
          <button className="run-btn" onClick={run} disabled={!input.trim() || busy}>
            <span className="run-icon">{busy ? '…' : '✨'}</span>
            <span>{busy ? 'Working' : 'Rewrite'}</span>
            <kbd>Ctrl↵</kbd>
          </button>
        </div>

        <div className="pane">
          <div className="pane-head">
            <h3>Rewritten</h3>
            <span className="pane-count">
              {outputAnalysis.words} words
              {output && wordDelta !== 0 && (
                <em className={wordDelta < 0 ? 'delta-good' : 'delta-neutral'}>
                  {wordDelta > 0 ? '+' : ''}
                  {wordDelta}
                </em>
              )}
            </span>
          </div>
          <textarea
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            placeholder="Your rewritten text appears here — edit it freely."
            spellCheck="true"
          />
          <div className="pane-foot">
            <button className="link-btn" onClick={copy} disabled={!output}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
            <button className="link-btn" onClick={download} disabled={!output}>
              Download
            </button>
            <button className="link-btn" onClick={useOutputAsInput} disabled={!output}>
              Run again ↻
            </button>
          </div>
        </div>
      </main>

      <section className="report">
        <div className="report-scores">
          <ScoreRing
            value={active.robotic.score}
            label="machine-like"
            invert
            sublabel={
              output && scoreDelta > 0
                ? `▼ ${scoreDelta} points better than your draft`
                : 'Lower is more human-sounding'
            }
          />
          <ScoreRing
            value={active.readability.flesch}
            label="reading ease"
            sublabel="Higher is easier to read"
          />
        </div>

        <div className="report-panel">
          <div className="tabs" role="tablist">
            <button
              className={tab === 'insights' ? 'active' : ''}
              onClick={() => setTab('insights')}
              role="tab"
              aria-selected={tab === 'insights'}
            >
              Insights
            </button>
            <button
              className={tab === 'changes' ? 'active' : ''}
              onClick={() => setTab('changes')}
              role="tab"
              aria-selected={tab === 'changes'}
            >
              Changes <span className="tab-count">{changes.length}</span>
            </button>
            <button
              className={tab === 'diff' ? 'active' : ''}
              onClick={() => setTab('diff')}
              role="tab"
              aria-selected={tab === 'diff'}
            >
              Diff
            </button>
          </div>

          <div className="tab-body">
            {tab === 'insights' && <Insights analysis={active} />}

            {tab === 'changes' &&
              (changes.length === 0 ? (
                <p className="empty-note">
                  No edits yet. Hit <strong>Rewrite</strong> and every change will be listed here with the reason
                  behind it.
                </p>
              ) : (
                <ul className="change-list">
                  {changes.map((c, i) => (
                    <li key={i}>
                      <div className="change-pair">
                        <span className="was">{c.from}</span>
                        <span className="arrow">→</span>
                        <span className="now">{c.to || <em>deleted</em>}</span>
                      </div>
                      <span className={`change-reason cat-${c.category}`}>{c.reason}</span>
                    </li>
                  ))}
                </ul>
              ))}

            {tab === 'diff' && <DiffView before={input} after={output} />}
          </div>
        </div>
      </section>

      <section className="explainer">
        <h3>What this tool does — and what it deliberately doesn't</h3>
        <div className="explainer-grid">
          <div className="ex-card good">
            <h4>✅ What it does</h4>
            <ul>
              <li>Strips the clichés and stock connectors that make prose sound generated</li>
              <li>Cuts filler, hedging and corporate jargon so your point lands</li>
              <li>Breaks up monotonous, overlong sentences</li>
              <li>Scores readability and sentence rhythm as you edit</li>
              <li>Shows every edit with a plain-English reason, so you stay the author</li>
              <li>Runs 100% offline in your browser — nothing is uploaded or stored on a server</li>
            </ul>
          </div>
          <div className="ex-card warn">
            <h4>🚫 What it isn't</h4>
            <ul>
              <li>
                <strong>Not an AI-detector bypass.</strong> It makes no claim about what Turnitin, GPTZero or any
                detector will say, and it isn't built to fool them.
              </li>
              <li>
                <strong>Not a way to pass off AI work as your own.</strong> Submitting generated work as original is
                academic dishonesty at essentially every institution.
              </li>
              <li>
                <strong>Not a substitute for your judgement.</strong> Every suggestion is a suggestion — read it
                before you accept it.
              </li>
            </ul>
            <p className="ex-note">
              Use it the honest way: on writing that's already yours, to make it clearer and less stiff.
            </p>
          </div>
        </div>
      </section>

      <footer className="footer">
        <Logo size={22} />
        <span>Lucid Text Studio — free, open source, and entirely local.</span>
      </footer>
    </div>
  );
}
