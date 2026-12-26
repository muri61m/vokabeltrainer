// Übungsmodi automatisch durchspielen.
// Jeder Modus wird gestartet. Wo die Lösung bekannt ist, wird eine richtige und eine falsche Antwort
// gegeben und die Bewertung geprüft. Danach folgen Zufallsklicks und Eingaben (mit festem Startwert,
// damit ein Fehler genau so wieder auftritt). Gezählt werden Skriptfehler, die rote Fehlerleiste,
// Einträge im Fehlerprotokoll der App und seitliches Wischen.

const WORTE = ["the", "went", "colour", "qqq", "I am", "Haus", "42", "o'clock", "to be", "Straße"];

function zufall(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export async function modiTest(page, { check, note, errors, schritte = 14, seed = 7, nurModi = null }) {
  const rnd = zufall(seed);
  const warte = (ms) => page.waitForTimeout(ms);
  const fehlerStand = () => page.evaluate(() => {
    const b = document.getElementById("runtime-error-banner");
    let log = 0; try { log = JSON.parse(localStorage.getItem("vt_errlog_v1") || "[]").length; } catch (_) {}
    return { banner: b && !b.classList.contains("hidden") ? document.getElementById("runtime-error-text").textContent : "", log };
  });
  const letzteLogs = (n) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem("vt_errlog_v1") || "[]").slice(-k).map((e) => e.kind + ": " + e.msg).join(" | "); } catch (_) { return ""; } }, n);
  const breiteOk = () => page.evaluate(() => document.scrollingElement.scrollWidth <= document.documentElement.clientWidth + 2);

  // zurück zu „Üben“ mit allen Modi
  async function zurueck() {
    await page.evaluate(() => { if (document.body.classList.contains("paare-voll")) document.querySelector(".pw-kopf button").click(); });
    await page.evaluate(() => {
      try { if (typeof closeModal === "function") closeModal(); } catch (_) {}
      try { if (typeof halt === "function") halt(); } catch (_) {}
      const nav = [...document.querySelectorAll("#app-nav button")].find((x) => x.innerText.trim() === "Üben");
      if (nav) nav.click();
    });
    await warte(350);
    await page.evaluate(() => { const b = [...document.querySelectorAll("button.mode-cat")].find((x) => x.innerText.trim() === "Alle"); if (b) b.click(); });
    await warte(200);
  }

  const aktuell = () => page.evaluate(() => {
    try {
      const p = current(); if (!p || typeof p.en !== "string") return null;
      const s = sides(p);
      return { de: p.de, en: p.en, clean: cleanSpeakableText(p.en), t: s.t, a: s.a, aClean: cleanSpeakableText(s.a), idx: S.idx, ok: S.ok || 0, tries: S.tries || 0 };
    } catch (_) { return null; }
  });
  const warteNaechste = (idx) => page.waitForFunction((n) => S.idx > n && !S.locked, idx, { timeout: 5000 }).catch(() => {});
  const klickeText = (sel, text) => page.evaluate(([s, t]) => { const b = [...document.querySelectorAll(s)].find((x) => x.textContent === t && !x.disabled); if (b) b.click(); return !!b; }, [sel, text]);
  const weiter = async () => { await page.evaluate(() => { const b = [...document.querySelectorAll("#stage button")].find((x) => /^Weiter/.test(x.textContent.trim())); if (b) b.click(); }); await warte(250); };

  // ---------- gezielte Prüfungen: richtige und falsche Antwort ----------
  async function auswahl(name, schluessel) {
    const c = await aktuell(); if (!c) return note("INFO", `${name}: keine Aufgabe`);
    const soll = schluessel === "t" ? (c.t === "de" ? c.de : c.en) : c[schluessel];
    const i = await page.evaluate((w) => [...document.querySelectorAll("#opts button")].findIndex((b) => b.textContent === w), soll);
    check(i >= 0, `${name}: richtige Lösung steht unter den Antworten`, soll);
    if (i < 0) return;
    await page.locator("#opts button").nth(i).click();
    check(await page.evaluate((k) => document.querySelectorAll("#opts button")[k].classList.contains("state-correct"), i), `${name}: richtige Antwort wird als richtig bewertet`, soll);
    await warteNaechste(c.idx); await warte(150);
    const c2 = await aktuell(); if (!c2) return;
    const soll2 = schluessel === "t" ? (c2.t === "de" ? c2.de : c2.en) : c2[schluessel];
    const j = await page.evaluate((w) => [...document.querySelectorAll("#opts button")].findIndex((b) => b.textContent !== w), soll2);
    if (j < 0) return;
    await page.locator("#opts button").nth(j).click();
    const r = await page.evaluate(([k, w]) => { const bs = [...document.querySelectorAll("#opts button")]; return { falsch: bs[k].classList.contains("state-wrong"), zeigt: bs.some((b) => b.textContent === w && b.classList.contains("state-correct")) }; }, [j, soll2]);
    check(r.falsch && r.zeigt, `${name}: falsche Antwort wird als falsch bewertet und die Lösung gezeigt`, soll2);
  }

  async function eintippen(name, feld, wert) {
    await page.fill(feld, wert);
    await page.press(feld, "Enter");
    await warte(200);
  }

  async function schreiben() {
    const c = await aktuell(); if (!c) return;
    await eintippen("Schreiben", "#answer", c.aClean);
    check(await page.evaluate(() => !!document.querySelector("#fb .ok")), "Schreiben: richtige Eingabe wird als richtig bewertet", c.aClean);
    await weiter();
    const c2 = await aktuell(); if (!c2) return;
    await eintippen("Schreiben", "#answer", "qqqq");
    check(await page.evaluate(() => !!document.querySelector("#fb .bad")), "Schreiben: falsche Eingabe wird als falsch bewertet", c2.aClean);
    // Abtippen nach einem Fehler
    if (await page.evaluate(() => !!document.getElementById("vt-fix-in"))) {
      const loesung = c2.t === "de" ? c2.aClean : c2.clean;
      await eintippen("Abtippen", "#vt-fix-in", "qqqq");
      check(await page.evaluate(() => !/Gut/.test(document.getElementById("vt-fix-fb").textContent)), "Abtippen: falsch Abgetipptes wird nicht angenommen");
      await eintippen("Abtippen", "#vt-fix-in", loesung);
      check(await page.evaluate(() => /Gut/.test(document.getElementById("vt-fix-fb").textContent) && [...document.querySelectorAll("#stage button")].some((b) => /^Weiter/.test(b.textContent.trim()))), "Abtippen: richtig Abgetipptes wird angenommen und es geht weiter", loesung);
    }
  }

  async function buchstaben() {
    const c = await aktuell(); if (!c) return;
    const ok = await page.evaluate(() => {
      const target = cleanSpeakableText(current().en), words = target.split(" ");
      const parts = words.length > 2 ? words : target.split("");
      for (const part of parts) {
        const lab = part === " " ? "␣" : part;
        const b = [...document.querySelectorAll("#tiles button")].find((x) => x.textContent === lab && !x.disabled);
        if (!b) return false;
        b.click();
      }
      return true;
    });
    await warte(200);
    check(ok && await page.evaluate(() => !!document.querySelector("#fb .ok")), "Buchstaben: richtig zusammengesetzt wird als richtig bewertet", c.clean);
    await weiter();
    if (await aktuell()) {
      await klickeText("#acts button", "Auflösen"); await warte(200);
      check(await page.evaluate(() => !!document.querySelector("#fb .bad")), "Buchstaben: „Auflösen“ zählt als nicht gewusst");
    }
  }

  async function diktat() {
    const c = await aktuell(); if (!c) return;
    await eintippen("Diktat", "#d-in", c.clean);
    check(await page.evaluate(() => !!document.querySelector("#fb .ok")), "Diktat: richtig Geschriebenes wird als richtig bewertet", c.clean);
    await warteNaechste(c.idx); await warte(150);
    if (await aktuell()) {
      await eintippen("Diktat", "#d-in", "qqqq");
      check(await page.evaluate(() => !!document.querySelector("#fb .bad")), "Diktat: falsch Geschriebenes wird als falsch bewertet");
    }
  }

  async function test() {
    const c = await aktuell(); if (!c) return;
    const soll = c.t === "de" ? c.de : c.en;
    await klickeText("#opts button", soll); await warteNaechste(c.idx); await warte(100);
    const c2 = await aktuell(); if (!c2) return;
    check(c2.ok === c.ok + 1 && c2.tries === c.tries + 1, "Test: richtige Antwort wird gezählt", soll);
    const soll2 = c2.t === "de" ? c2.de : c2.en;
    await page.evaluate((w) => { const b = [...document.querySelectorAll("#opts button")].find((x) => x.textContent !== w); if (b) b.click(); }, soll2);
    await warteNaechste(c2.idx); await warte(100);
    const c3 = await aktuell(); if (!c3) return;
    check(c3.ok === c2.ok && c3.tries === c2.tries + 1, "Test: falsche Antwort wird nicht als richtig gezählt", soll2);
    if (await page.evaluate(() => !!document.getElementById("answer"))) {
      await eintippen("Test", "#answer", c3.aClean); await warteNaechste(c3.idx); await warte(100);
      const c4 = await aktuell();
      check(!c4 || c4.ok === c3.ok + 1, "Test: richtig eingetippte Antwort wird gezählt", c3.aClean);
    }
  }

  async function paare() {
    const r = await page.evaluate(() => {
      const wave = S.waves[S.wave] || [];
      const L = [...document.querySelectorAll("#col-l button")], R = [...document.querySelectorAll("#col-r button")];
      if (L.length < 2) return null;
      const item = wave.find((x) => x.de === L[0].textContent);
      const rr = item && R.find((b) => b.textContent === item.en);
      if (!rr) return null;
      L[0].click(); rr.click();
      const richtig = [L[0], rr].every((b) => /state-(correct|matched)/.test(b.className));
      const item2 = wave.find((x) => x.de === L[1].textContent);
      const falschR = R.find((b) => b !== rr && item2 && b.textContent !== item2.en && !/state-/.test(b.className));
      if (!falschR) return { richtig, falsch: null };
      L[1].click(); falschR.click();
      return { richtig, falsch: [L[1], falschR].every((b) => /state-wrong/.test(b.className)) };
    });
    if (!r) return note("INFO", "Paare: keine Runde gefunden");
    check(r.richtig, "Paare: richtiges Paar wird als richtig bewertet");
    if (r.falsch !== null) check(r.falsch, "Paare: falsches Paar wird als falsch bewertet");
    await warte(600);
  }

  const GEZIELT = { quiz: () => auswahl("Quiz", "t"), listen: () => auswahl("Hören", "de"), sentence: () => auswahl("Satz", "en"), write: schreiben, puzzle: buchstaben, dictate: diktat, exam: test, match: paare };

  // ---------- Zufallsklicks ----------
  async function zufallsklicks(name) {
    const spur = [];
    for (let k = 0; k < schritte; k++) {
      const wahl = await page.evaluate((r) => {
        const st = document.getElementById("stage");
        if (!st || !st.offsetParent) return null;
        const sichtbar = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
        const els = [...st.querySelectorAll("button, input, textarea, select")].filter((e) => !e.disabled && !e.readOnly && sichtbar(e) && !/^(checkbox|radio|file|range|color)$/.test(e.type || "") && !/Export|Drucken|Herunterladen|Sicherung|Datei/i.test(e.innerText || ""));
        if (!els.length) return null;
        const e = els[Math.floor(r * els.length)];
        document.querySelectorAll("[data-mk]").forEach((x) => x.removeAttribute("data-mk"));
        e.setAttribute("data-mk", "1");
        return { tag: e.tagName, text: (e.innerText || e.id || e.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 24) };
      }, rnd());
      if (!wahl) break;
      spur.push(wahl.tag === "BUTTON" ? wahl.text : wahl.tag.toLowerCase());
      try {
        if (wahl.tag === "INPUT" || wahl.tag === "TEXTAREA") {
          let wert = WORTE[Math.floor(rnd() * WORTE.length)];
          if (rnd() < 0.5) { const c = await aktuell(); if (c) wert = c.aClean; }
          await page.fill("[data-mk]", wert, { timeout: 1500 });
          if (wahl.tag === "INPUT") await page.press("[data-mk]", "Enter", { timeout: 1500 });
        } else if (wahl.tag === "SELECT") {
          const n = await page.evaluate(() => document.querySelector("[data-mk]").options.length);
          if (n) await page.selectOption("[data-mk]", { index: Math.floor(rnd() * n) }, { timeout: 1500 });
        } else {
          await page.click("[data-mk]", { timeout: 1500 });
        }
      } catch (_) {
        await page.evaluate(() => { const e = document.querySelector("[data-mk]"); if (e && e.click) e.click(); }).catch(() => {});
      }
      await warte(130);
      if (errors.length) break;
    }
    return spur;
  }

  // ---------- Ablauf ----------
  await zurueck();
  const pills = await page.locator("button.mode-pill").count();
  check(pills >= 30, "Alle Übungsmodi sind auswählbar", pills + " Modi");
  const erledigt = [];
  for (let i = 0; i < pills; i++) {
    await zurueck();
    const pill = page.locator("button.mode-pill").nth(i);
    const label = (await pill.innerText()).trim().replace(/\s+/g, " ");
    await pill.click();
    await warte(700);
    const modus = await page.evaluate(() => S.mode);
    if (nurModi && !nurModi.includes(modus)) continue;
    const vorher = await fehlerStand();
    const e0 = errors.length;
    const inhalt = await page.evaluate(() => { const st = document.getElementById("stage"); return st ? st.innerText.trim().length : 0; });
    const breite = await breiteOk();
    if (GEZIELT[modus]) { try { await GEZIELT[modus](); } catch (e) { note("FEHL", `${label}: gezielte Prüfung abgebrochen`, String(e.message || e).split("\n")[0].slice(0, 160)); } }
    const spur = await zufallsklicks(label);
    const nachher = await fehlerStand();
    const neu = errors.slice(e0);
    const logNeu = nachher.log - vorher.log;
    const detail = [neu.length ? "Skriptfehler: " + neu.join(" | ").slice(0, 200) : "", nachher.banner ? "Fehlerleiste: " + nachher.banner.slice(0, 120) : "", logNeu > 0 ? "Fehlerprotokoll: " + (await letzteLogs(logNeu)).slice(0, 200) : "", !breite ? "seitliches Wischen nötig" : "", inhalt < 5 ? "Übung bleibt leer" : ""].filter(Boolean).join(" · ");
    check(!detail, `Modus ${label}`, detail ? detail + " · Klickfolge: " + spur.join(" › ").slice(0, 300) : `${spur.length} Aktionen ohne Fehler`);
    erledigt.push(modus);
    if (neu.length || nachher.banner || logNeu > 0) {
      // sauber weitermachen: Fehlerleiste schließen, Protokollstand übernehmen
      errors.length = e0;
      await page.evaluate(() => { const b = document.getElementById("runtime-error-banner"); if (b) b.classList.add("hidden"); });
    }
  }
  await zurueck();
  check(await page.evaluate(() => document.querySelectorAll("button.mode-pill").length >= 30), "App ist nach allen Modi weiter bedienbar");
  return erledigt;
}
