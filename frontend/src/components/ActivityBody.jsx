import React, { useState } from "react";

// Lays out an activity's diary text for easy reading in the activity window.
// The text itself is unchanged: it is only split into paragraphs, a verse block,
// a moral box, answer options and a hidden answer, based on simple markers.

const MORAL = /^(moral|teachings|नैतिक|तात्पर्य|शिक्षा|शिकवण|सीख|बोध)\s*[:–-]/i;
const LESSONS = /^(life lessons|जीवन के सबक|जीवनाचे धडे)\s*[:–-]?\s*/i;
const BULLET = /^\s*[•·]\s*/;
const MEANING = /^(meaning|अर्थ)(\s*\(.*?\))?\s*[:–-]/i;
const ANSWER = /^(answer|उत्तर)\s*[:–-]?/i;
const METHOD = /^(method|विधि|कृती)\s*[–:-]\s*/i;
const PART = /^((part|भाग)\s*[\d.]+|section \d+)\s*:\s*/i;
const OPTIONS = /^\s*\((?:1|a|अ)\)\s.+\((?:2|b|ब)\)/i;
const NUMBERED = /^\s*\d+\)\s/;

// Break a long paragraph into chunks of about 3 sentences.
function chunk(text) {
  if (text.length < 420) return [text];
  const sentences = text.match(/[^.!?।]+[.!?।]+['’"”]?\s*|[^.!?।]+$/g) || [text];
  const out = [];
  let cur = "";
  for (const s of sentences) {
    cur += s;
    if (cur.length > 320) { out.push(cur.trim()); cur = ""; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function splitOptions(line) {
  return line.split(/\s*(?=\((?:\d|[a-dअबकड])\)\s)/i).map((s) => s.trim()).filter(Boolean);
}

export default function ActivityBody({ text, steps, kind, t }) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [ticked, setTicked] = useState({});
  const lines = (text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);

  const blocks = [];
  let answer = null;
  for (const line of lines) {
    if (answer) { answer.push(line); continue; }
    if (ANSWER.test(line) && (kind === "brain" || /\(\w\)|\d/.test(line))) {
      answer = [line.replace(ANSWER, "").trim()];
      continue;
    }
    const prev = blocks[blocks.length - 1];
    if (LESSONS.test(line)) { blocks.push({ type: "lessons", label: line.match(LESSONS)[1], items: [], text: line.replace(LESSONS, "").trim() }); continue; }
    if (BULLET.test(line) && prev?.type === "lessons") { prev.items.push(line.replace(BULLET, "")); continue; }
    if (MORAL.test(line)) blocks.push({ type: "moral", text: line.replace(MORAL, "").trim(), label: line.match(MORAL)[1] });
    else if (MEANING.test(line)) blocks.push({ type: "meaning", text: line.replace(MEANING, "").trim(), label: line.match(MEANING)[0].replace(/\s*[:–-]\s*$/, "") });
    else if (OPTIONS.test(line)) blocks.push({ type: "options", items: splitOptions(line) });
    else if ((kind === "shlok" || kind === "satsang") && (NUMBERED.test(line) || /[॥।]/.test(line))) {
      const last = blocks[blocks.length - 1];
      const verse = line.replace(NUMBERED, "");
      if (last?.type === "verse") last.items.push(verse); else blocks.push({ type: "verse", items: [verse] });
    } else if (METHOD.test(line)) blocks.push({ type: "method", text: line.replace(METHOD, "").trim() });
    else if (PART.test(line)) blocks.push({ type: "part", label: line.match(PART)[1], text: line.replace(PART, "").trim() });
    else blocks.push({ type: "p", text: line });
  }

  const recipe = kind === "food" && steps?.length > 0;

  return (
    <div className="mj-reader">
      {recipe && (
        <section className="mj-recipe-ingredients">
          <h3>{t("Ingredients")}</h3>
          <ul>
            {steps.map((item, i) => (
              <li key={i}>
                <button type="button" className={ticked[i] ? "ticked" : ""} aria-pressed={!!ticked[i]} onClick={() => setTicked((o) => ({ ...o, [i]: !o[i] }))}>
                  <span aria-hidden="true">{ticked[i] ? "✓" : ""}</span>{item}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {blocks.map((b, i) => {
        if (b.type === "moral") return <aside key={i} className="mj-moral"><b>✦ {b.label}</b><p>{b.text}</p></aside>;
        if (b.type === "meaning") return <aside key={i} className="mj-meaning"><b>{b.label}</b><p>{b.text}</p></aside>;
        if (b.type === "lessons") return <section key={i} className="mj-lessons"><h3>{b.label}</h3>{b.text && <p>{b.text}</p>}<ul>{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul></section>;
        if (b.type === "options") return <ul key={i} className="mj-options">{b.items.map((o, j) => <li key={j}>{o}</li>)}</ul>;
        if (b.type === "verse") return <blockquote key={i} className="mj-verse">{b.items.map((v, j) => <p key={j}>{v}</p>)}</blockquote>;
        if (b.type === "method") return <section key={i} className="mj-method"><h3>{t("Recipe method")}</h3>{chunk(b.text).map((c, j) => <p key={j}>{c}</p>)}</section>;
        if (b.type === "part") return <section key={i} className="mj-part"><h3>{b.label}</h3>{chunk(b.text).map((c, j) => <p key={j}>{c}</p>)}</section>;
        return chunk(b.text).map((c, j) => <p key={`${i}-${j}`}>{c}</p>);
      })}
      {answer && (
        <div className={`mj-answer${showAnswer ? " open" : ""}`}>
          {showAnswer ? (
            <>
              <b>{t("Answer")}</b>
              {answer.filter(Boolean).map((a, i) => <p key={i}>{a}</p>)}
            </>
          ) : (
            <button type="button" onClick={() => setShowAnswer(true)}>{t("Try it first, then show the answer")}</button>
          )}
        </div>
      )}
      {!recipe && steps?.length > 0 && <ol className="mj-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
    </div>
  );
}
