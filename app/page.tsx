"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Step = "welcome" | "learn" | "talk" | "play" | "check" | "done";

const colors = [
  { he: "אָדֹם", plain: "אדום", en: "red", value: "#ef5d63" },
  { he: "כָּחֹל", plain: "כחול", en: "blue", value: "#4e8ef7" },
  { he: "יָרֹק", plain: "ירוק", en: "green", value: "#2fa56f" },
  { he: "צָהֹב", plain: "צהוב", en: "yellow", value: "#f3c64b" },
  { he: "כָּתֹם", plain: "כתום", en: "orange", value: "#f38b3b" },
  { he: "סָגֹל", plain: "סגול", en: "purple", value: "#8062d6" },
  { he: "וָרֹד", plain: "ורוד", en: "pink", value: "#ed79ac" },
  { he: "שָׁחֹר", plain: "שחור", en: "black", value: "#27364c" },
];

const stepLabels: Record<Step, string> = {
  welcome: "מתחילים",
  learn: "מכירים צבעים",
  talk: "מדברים",
  play: "משחקים",
  check: "בודקים",
  done: "סיימנו!",
};

const wordGrid = [
  ["כ", "ח", "ו", "ל", "ב", "צ", "ר", "ת"],
  ["מ", "ס", "ד", "ג", "י", "ה", "ק", "א"],
  ["ו", "ג", "א", "ל", "ר", "ו", "פ", "ד"],
  ["ר", "ו", "נ", "ש", "ו", "ב", "כ", "מ"],
  ["ו", "ל", "צ", "ה", "ק", "נ", "ת", "י"],
  ["ד", "כ", "ת", "ו", "מ", "ס", "ח", "ב"],
  ["ל", "א", "י", "ר", "ו", "ק", "ש", "צ"],
  ["פ", "מ", "ב", "ד", "ס", "ג", "ל", "ו"],
];

const hiddenCells: Record<string, string> = {
  "0-0": "כחול", "0-1": "כחול", "0-2": "כחול", "0-3": "כחול",
  "0-5": "צהוב", "1-5": "צהוב", "2-5": "צהוב", "3-5": "צהוב",
  "5-1": "כתום", "5-2": "כתום", "5-3": "כתום", "5-4": "כתום",
  "6-2": "ירוק", "6-3": "ירוק", "6-4": "ירוק", "6-5": "ירוק",
};

const withoutNikud = (text: string) => text.normalize("NFD").replace(/[\u0591-\u05C7]/g, "");

function SpeakerButton({ text, label = "השמיעו" }: { text: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "speaking" | "missing">("idle");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  function chooseHebrewVoice(voices: SpeechSynthesisVoice[]) {
    // Hebrew voices are usually tagged "he"/"he-IL", but some platforms
    // (notably Android/Chrome TTS engines) still ship the legacy ISO 639-1
    // code "iw" for Hebrew, so both must be checked or those voices are
    // silently skipped and the browser falls back to a non-Hebrew voice.
    const hebrewVoices = voices.filter((voice) => {
      const lang = voice.lang.toLowerCase();
      return lang.startsWith("he") || lang.startsWith("iw");
    });
    return hebrewVoices.find((voice) => /natural|premium|enhanced|google/i.test(voice.name)) ?? hebrewVoices[0];
  }

  function playWithVoice(hebrewVoice?: SpeechSynthesisVoice) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "he-IL";
    if (hebrewVoice) utterance.voice = hebrewVoice;
    utterance.rate = 0.84;
    utterance.pitch = 1.02;
    utterance.volume = 1;
    utterance.onstart = () => setStatus("speaking");
    utterance.onend = () => {
      utteranceRef.current = null;
      setStatus("idle");
    };
    utterance.onerror = () => {
      utteranceRef.current = null;
      setStatus("missing");
    };
    utteranceRef.current = utterance;
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
  }

  function speak() {
    if (!("speechSynthesis" in window)) {
      setStatus("missing");
      return;
    }
    if (status === "speaking") {
      window.speechSynthesis.cancel();
      utteranceRef.current = null;
      setStatus("idle");
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const hebrewVoice = chooseHebrewVoice(voices);
    if (hebrewVoice || voices.length > 0) {
      playWithVoice(hebrewVoice);
      return;
    }

    setStatus("loading");
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
      const loadedVoices = window.speechSynthesis.getVoices();
      playWithVoice(chooseHebrewVoice(loadedVoices));
    };
    const onVoicesChanged = () => finish();
    window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged, { once: true });
    window.setTimeout(finish, 1200);
  }

  return (
    <div className="speaker-wrap">
      <button className={`sound-button ${status}`} onClick={speak} type="button" aria-label={`${label}: ${text}`} aria-live="polite">
        <span aria-hidden="true">{status === "speaking" ? "◖))" : status === "loading" ? "…" : "▶"}</span>
        {status === "speaking" ? "מקשיבים…" : status === "loading" ? "טוענים קול…" : status === "missing" ? "נסו שוב" : label}
      </button>
      {status === "missing" && <span className="voice-note" role="status">ההשמעה נחסמה. בדקו שעוצמת הקול פעילה ולחצו שוב.</span>}
    </div>
  );
}

export default function Home() {
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState("");
  const [favorite, setFavorite] = useState(colors[1]);
  const [message, setMessage] = useState("");
  const [turn, setTurn] = useState(0);
  const [recognitionIndex, setRecognitionIndex] = useState(2);
  const [recognitionAnswer, setRecognitionAnswer] = useState<string | null>(null);
  const [selectedCells, setSelectedCells] = useState<Set<string>>(new Set());
  const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});

  const order: Step[] = ["welcome", "learn", "talk", "play", "check", "done"];
  const progress = Math.max(6, ((order.indexOf(step) + 1) / order.length) * 100);
  const score = useMemo(() => {
    const correct = [quizAnswers[0] === "יָרֹק", quizAnswers[1] === "אָדֹם", quizAnswers[2] === favorite.he];
    return correct.filter(Boolean).length;
  }, [quizAnswers, favorite]);
  const personalQuizOptions = useMemo(
    () => [favorite.he, ...colors.filter((color) => color.he !== favorite.he).map((color) => color.he)].slice(0, 3),
    [favorite],
  );

  useEffect(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  }, []);

  function begin() {
    if (!name.trim()) return;
    setName(name.trim());
    setStep("learn");
  }

  function sendMessage() {
    const clean = message.trim();
    if (!clean) return;
    if (turn === 0) {
      setName(clean.replace(/^השם שלי\s*/u, "").trim() || name);
      setTurn(1);
    } else {
      const plainAnswer = withoutNikud(clean);
      const match = colors.find((color) => plainAnswer.includes(color.plain) || plainAnswer.includes(withoutNikud(color.he)) || clean.toLowerCase().includes(color.en));
      if (match) setFavorite(match);
      setTurn(2);
    }
    setMessage("");
  }

  function answerRecognition(color: (typeof colors)[number]) {
    setRecognitionAnswer(color.he);
    if (color.he === colors[recognitionIndex].he) setFavorite(color);
  }

  function nextRecognition() {
    setRecognitionIndex((current) => (current + 3) % colors.length);
    setRecognitionAnswer(null);
  }

  function toggleCell(key: string) {
    const next = new Set(selectedCells);
    if (next.has(key)) next.delete(key); else next.add(key);
    setSelectedCells(next);
    const word = hiddenCells[key];
    if (word) {
      const allForWord = Object.entries(hiddenCells).filter(([, value]) => value === word).map(([cell]) => cell);
      if (allForWord.every((cell) => next.has(cell))) setFoundWords((old) => new Set(old).add(word));
    }
  }

  return (
    <main dir="rtl">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">ע</span><span>עברית בכיף</span></div>
        <div className="level-pill">כיתות ד׳–ה׳ · Novice Low</div>
      </header>

      <div className="progress-shell" aria-label={`התקדמות: ${Math.round(progress)} אחוז`}>
        <div className="progress-label"><span>{stepLabels[step]}</span><span>{Math.round(progress)}%</span></div>
        <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
      </div>

      {step === "welcome" && (
        <section className="hero page-shell">
          <div className="hero-copy">
            <span className="eyebrow">פרק 3 · הצבעים</span>
            <h1>בואו נדבר<br /><em>עברית בצבעים!</em></h1>
            <p>נקשיב, נדבר, נשחק ונענה. לא חייבים לדעת לקרוא הכול—אפשר ללחוץ על כפתור השמע.</p>
            <div className="name-card">
              <label htmlFor="student-name">איך קוראים לך?</label>
              <span className="english-help" dir="ltr">What is your name?</span>
              <div className="input-row">
                <input id="student-name" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => event.key === "Enter" && begin()} placeholder="הקלידו שם…" />
                <button onClick={begin} disabled={!name.trim()}>מתחילים <span aria-hidden="true">←</span></button>
              </div>
            </div>
          </div>
          <div className="hero-art" aria-label="נועה ואדם מדברים על צבעים">
            <div className="speech-cloud">אֵיזֶה צֶבַע אַתָּה אוֹהֵב?</div>
            <div className="avatars">
              <div className="avatar noa"><span>נ</span><b>נועה</b></div>
              <div className="rainbow-orbit"><i /><i /><i /><i /></div>
              <div className="avatar adam"><span>א</span><b>אדם</b></div>
            </div>
            <SpeakerButton text="איזה צבע אתה אוהב? איזה צבע את אוהבת?" label="שומעים את השיחה" />
          </div>
        </section>
      )}

      {step === "learn" && (
        <section className="page-shell lesson-page">
          <div className="section-heading"><span className="section-number">1</span><div><span className="eyebrow">מכירים מילים</span><h2>הצבעים שלנו</h2><p>לחצו על צבע כדי לשמוע אותו.</p></div></div>
          <div className="color-grid">
            {colors.map((color) => (
              <article className="color-card" key={color.he} style={{ "--swatch": color.value } as React.CSSProperties}>
                <button onClick={() => setFavorite(color)} aria-label={`בחרו ${color.he}`}><span className="swatch" /><strong>{color.he}</strong><small dir="ltr">{color.en}</small></button>
                <SpeakerButton text={color.he} label="שמע" />
              </article>
            ))}
          </div>
          <section className="recognition-chat" aria-labelledby="recognition-title">
            <div className="recognition-demo">
              <span className="recognition-kicker">קודם מקשיבים לשיחה</span>
              <h3 id="recognition-title">נועה ואדם מזהים צבע</h3>
              <div className="dialogue-line noa-line compact-line">
                <span className="mini-avatar">נ</span>
                <div><b>נועה</b><p>אָדָם, אֵיזֶה צֶבַע זֶה?</p><SpeakerButton text="אדם, איזה צבע זה?" label="שומעים את נועה" /></div>
              </div>
              <div className="dialogue-line student-line compact-line">
                <div><b>אדם</b><p>זֶה כָּחֹל.</p><SpeakerButton text="זה כחול" label="שומעים את אדם" /></div>
                <span className="mini-avatar adam-mini">א</span>
              </div>
            </div>

            <div className="recognition-turn">
              <span className="recognition-kicker">עכשיו תורכם</span>
              <div className="recognition-question">
                <div className="question-swatch" style={{ background: colors[recognitionIndex].value }} aria-label={`צבע לזיהוי: ${colors[recognitionIndex].he}`} />
                <div><h3>אֵיזֶה צֶבַע זֶה?</h3><SpeakerButton text="איזה צבע זה?" label="שומעים את השאלה" /></div>
              </div>
              <div className="recognition-options" aria-label="אפשרויות תשובה">
                {[colors[recognitionIndex], colors[(recognitionIndex + 2) % colors.length], colors[(recognitionIndex + 5) % colors.length]].map((color) => {
                  const answered = recognitionAnswer !== null;
                  const isCorrect = color.he === colors[recognitionIndex].he;
                  const isChosen = recognitionAnswer === color.he;
                  return <button className={answered && isCorrect ? "correct" : isChosen ? "incorrect" : ""} disabled={answered} key={color.he} onClick={() => answerRecognition(color)}>{color.he}</button>;
                })}
              </div>
              {recognitionAnswer && (
                <div className={recognitionAnswer === colors[recognitionIndex].he ? "recognition-feedback correct" : "recognition-feedback try-again"} role="status">
                  <strong>{recognitionAnswer === colors[recognitionIndex].he ? `נכון! זה ${colors[recognitionIndex].he}.` : `כמעט. זה ${colors[recognitionIndex].he}.`}</strong>
                  <SpeakerButton text={`זה ${colors[recognitionIndex].plain}`} label="שומעים את התשובה" />
                  <button type="button" onClick={nextRecognition}>צבע נוסף</button>
                </div>
              )}
            </div>
          </section>
          <div className="teacher-tip"><span>💡</span><div><strong>רגע של דיבור</strong><p>מצאו בכיתה חפץ בצבע שבחרתם ואמרו: <b>זֶה {favorite.he}.</b></p></div></div>
          <button className="next-button" onClick={() => setStep("talk")}>ממשיכים לשיחה אישית <span>←</span></button>
        </section>
      )}

      {step === "talk" && (
        <section className="page-shell talk-page">
          <div className="section-heading"><span className="section-number orange">2</span><div><span className="eyebrow">מדברים</span><h2>שיחה עם נועה</h2><p>הקלידו או אמרו תשובה קצרה. נועה תמשיך לפי התשובה.</p></div></div>
          <div className="chat-stage">
            <aside className="talk-coach"><div className="avatar noa large"><span>נ</span><b>נועה</b></div><p>אפשר לענות במילה אחת. אחר כך נוסיף עוד.</p></aside>
            <div className="chat-card">
              <div className="dialogue-line noa-line"><span className="mini-avatar">נ</span><div><b>נועה</b><p>{turn === 0 ? "מָה הַשֵּׁם שֶׁלְּךָ? / שֶׁלָּךְ?" : turn === 1 ? `נָעִים מְאֹד, ${name}! אֵיזֶה צֶבַע אַתָּה אוֹהֵב? / אַתְּ אוֹהֶבֶת?` : `יֹפִי! גַּם אֲנִי אוֹהֶבֶת ${favorite.he}.`}</p><SpeakerButton text={turn === 0 ? "מה השם שלך?" : turn === 1 ? `נעים מאוד ${name}. איזה צבע אתה אוהב? איזה צבע את אוהבת?` : `יופי. גם אני אוהבת ${favorite.he}.`} label="השמיעו" /></div></div>
              {turn > 0 && <div className="dialogue-line student-line"><div><b>{name}</b><p>{turn === 1 ? `הַשֵּׁם שֶׁלִּי ${name}.` : `אֲנִי אוֹהֵב / אוֹהֶבֶת ${favorite.he}.`}</p></div><span className="mini-avatar student">★</span></div>}
              {turn < 2 ? <div className="write-workbench"><label htmlFor="reply">התשובה שלי</label><div className="input-row"><input id="reply" value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => event.key === "Enter" && sendMessage()} placeholder={turn === 0 ? "השם שלי…" : "אני אוהב/אוהבת…"} /><button onClick={sendMessage}>שליחה</button></div><div className="answer-chips">{turn === 1 && colors.slice(0, 5).map((color) => <button key={color.he} onClick={() => setMessage(`אני אוהב/אוהבת ${color.he}`)}>{color.he}</button>)}</div></div> : <div className="success-banner">מצוין! ניהלתם שיחה שלמה בעברית. <span>✦</span></div>}
            </div>
          </div>
          <button className="next-button" onClick={() => setStep("play")}>עוברים למשחק <span>←</span></button>
        </section>
      )}

      {step === "play" && (
        <section className="page-shell play-page">
          <div className="section-heading"><span className="section-number purple">3</span><div><span className="eyebrow">משחקים</span><h2>תפזורת הצבעים</h2><p>מצאו ארבע מילים. המילים נמצאות מימין לשמאל או מלמעלה למטה—בלי אלכסונים.</p></div></div>
          <div className="wordsearch-layout">
            <div className="word-grid" role="grid" aria-label="תפזורת צבעים">
              {wordGrid.flatMap((row, rowIndex) => row.map((letter, colIndex) => { const key = `${rowIndex}-${colIndex}`; return <button role="gridcell" className={selectedCells.has(key) ? "selected" : ""} key={key} onClick={() => toggleCell(key)}>{letter}</button>; }))}
            </div>
            <aside className="word-list"><h3>מחפשים</h3>{["כחול", "צהוב", "כתום", "ירוק"].map((word) => <div className={foundWords.has(word) ? "found" : ""} key={word}><span>{foundWords.has(word) ? "✓" : "○"}</span>{word}</div>)}<p>{foundWords.size}/4 נמצאו</p></aside>
          </div>
          {foundWords.size === 4 && <div className="success-banner centered">כל הכבוד! מצאתם את כל הצבעים. 🎉</div>}
          <button className="next-button" onClick={() => setStep("check")}>עוברים לבדיקה <span>←</span></button>
        </section>
      )}

      {step === "check" && (
        <section className="page-shell check-page">
          <div className="section-heading"><span className="section-number green">4</span><div><span className="eyebrow">כמו בבחינה</span><h2>מה הבנתם?</h2><p>קראו את המצב, הקשיבו או הסתכלו, ובחרו תשובה.</p></div></div>
          <div className="quiz-list">
            {[
              { situation: "אדם מצביע על עץ.", prompt: "איזה צבע אדם רואה?", options: ["יָרֹק", "כָּחֹל", "וָרֹד"], visual: "🌳" },
              { situation: "נועה אוכלת תות.", prompt: "איזה צבע התות?", options: ["שָׁחֹר", "אָדֹם", "סָגֹל"], visual: "🍓" },
              { situation: `${name} מספר/ת על הצבע האהוב.`, prompt: "איזה צבע בחרת בתחילת השיעור?", options: personalQuizOptions, visual: "💬" },
            ].map((item, index) => (
              <article className="quiz-card" key={item.prompt}>
                <div className="quiz-visual">{item.visual}</div><div className="quiz-content"><span className="situation">מצב: {item.situation}</span><h3>{index + 1}. {item.prompt}</h3><SpeakerButton text={`${item.situation} ${item.prompt}`} label="השמיעו" /><div className="answers">{item.options.map((option) => <button className={quizAnswers[index] === option ? "chosen" : ""} key={option} onClick={() => setQuizAnswers((old) => ({ ...old, [index]: option }))}>{option}</button>)}</div></div>
              </article>
            ))}
          </div>
          <button className="next-button" disabled={Object.keys(quizAnswers).length < 3} onClick={() => setStep("done")}>בודקים תוצאה <span>←</span></button>
        </section>
      )}

      {step === "done" && (
        <section className="page-shell results-page">
          <div className="confetti" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <span className="finish-star">★</span><span className="eyebrow">סיימתם את פרק הצבעים</span><h2>כל הכבוד, {name}!</h2><p className="result-score">ענית נכון על <strong>{score}</strong> מתוך 3 שאלות.</p>
          <div className="can-do-card"><h3>עכשיו אני יכול/ה…</h3><ul><li>לזהות צבעים בעברית <span>✓</span></li><li>לשאול איזה צבע מישהו אוהב <span>✓</span></li><li>לומר איזה צבע אני אוהב/אוהבת <span>✓</span></li></ul></div>
          <button className="next-button" onClick={() => { setStep("welcome"); setTurn(0); setQuizAnswers({}); setSelectedCells(new Set()); setFoundWords(new Set()); }}>מתחילים שוב</button>
        </section>
      )}

      <footer><span>עברית בכיף · פרק 3</span><span>הדיבור הדיגיטלי תלוי בזמינות קול עברי איכותי במכשיר.</span></footer>
    </main>
  );
}
