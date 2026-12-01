(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var SAMPLE_AI = "The Electoral College remains one of the most debated features of the American political system. Supporters argue that it protects the interests of smaller states and encourages candidates to build broad coalitions across different regions. Furthermore, it provides a clear and decisive outcome in most elections, which helps maintain political stability. However, critics point out that it can result in a candidate winning the presidency without securing the most popular votes nationwide. Additionally, because campaigns focus on a handful of swing states, many voters feel that their voices carry less weight. In conclusion, while the Electoral College offers certain advantages, it is important to carefully consider whether it truly reflects the principle of equal representation in a modern democracy.";
  var SAMPLE_HUMAN = "Dear, Mr. Principal\nI say that students should not be required to perform community service but make it like a extra credit thing to earn extra credits.\nAlso I think that community service is a good thing for our community and everyone who lives in our community, but we should not be required, because a lot of people would probably drop out of school if we were required to do community service.\nBut you could make a volunteer community clean up club for our school.\nIt can help senior citizens and young children and people with disabilities.\nIt also could clean up some community parks or playgrounds.\nBut mostly I would just stick on making a club for volunteers.\nThat's some of my reasons for not making community service a required activity to pass school.\nAlso there are a lot of students already in extra activities like band, or sports or both or even other, so that could be very bad for those students.\nBut sometimes it's good for them and our community, well its always good for our community.\nSincerely, your students";

  var MIN_WORDS = 100;
  var CIRCUMFERENCE = 2 * Math.PI * 76;
  var text = $("text");
  var go = $("go");
  var msg = $("msg");
  var last = null;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var COPY = {
    ai: [
      "Likely AI-generated",
      "The model estimates high stylistic similarity to AI-generated essays in the DAIGT V2 training corpus."
    ],
    human: [
      "Likely human-written",
      "The model estimates strong stylistic similarity to human-written essays in the DAIGT V2 training corpus."
    ],
    inconclusive: [
      "Inconclusive",
      "The estimated probability sits in the uncertain middle band (36%\u201364%). Treat this output as unreliable."
    ]
  };

  var PILL = {
    ai: { text: "Likely AI", cls: "verdict-pill pill-ai" },
    human: { text: "Likely human", cls: "verdict-pill pill-human" },
    inconclusive: { text: "Inconclusive", cls: "verdict-pill pill-mid" }
  };

  var COLOR = {
    ai: "var(--ai-color)",
    human: "var(--human-color)",
    inconclusive: "var(--mid-color)"
  };

  /* Theme toggle & persistence */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = $("theme");
    btn.setAttribute("aria-pressed", String(t === "dark"));
    btn.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }

  applyTheme(document.documentElement.getAttribute("data-theme") || "light");

  $("theme").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  /* Tab navigation */
  var tabs = [
    ["tab-detect", "view-detect"],
    ["tab-perf", "view-perf"]
  ];

  function activateTab(tabId) {
    tabs.forEach(function (pair) {
      var on = pair[0] === tabId;
      $(pair[0]).setAttribute("aria-selected", String(on));
      $(pair[1]).hidden = !on;
    });
    window.scrollTo(0, 0);
  }

  tabs.forEach(function (pair, idx) {
    var el = $(pair[0]);
    el.addEventListener("click", function () {
      activateTab(pair[0]);
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        var nextId = tabs[nextIdx][0];
        activateTab(nextId);
        $(nextId).focus();
      }
    });
  });

  /* Word & character counter */
  function count() {
    var val = text.value;
    var trimmed = val.trim();
    var words = trimmed ? trimmed.split(/\s+/).length : 0;
    var chars = val.length;
    $("count").textContent = words + (words === 1 ? " word" : " words");
    $("char-count").textContent = chars + (chars === 1 ? " char" : " chars");
    return words;
  }

  function updateCountState() {
    var words = count();
    if (last !== null && words < MIN_WORDS) {
      resetResult();
    } else if (!$("state-short").hidden) {
      if (words >= MIN_WORDS) {
        resetResult();
      } else {
        updateShortProgress(words);
      }
    }
  }

  text.addEventListener("input", updateCountState);

  function showError(message) {
    msg.className = "status-msg err";
    msg.textContent = message;
  }

  function clearError() {
    msg.className = "status-msg";
    msg.textContent = "";
  }

  function updateShortProgress(words) {
    var need = MIN_WORDS - words;
    $("short-progress").textContent =
      words + (words === 1 ? " word" : " words") + " entered \u00b7 " + need + " more needed";
  }

  function resetResult() {
    last = null;
    $("state-result").hidden = true;
    $("state-short").hidden = true;
    $("state-idle").hidden = false;
    $("marked-card").hidden = true;

    $("gauge-wrap").classList.remove("is-neutral");
    $("scale-block").classList.remove("is-neutral");
    $("gauge-cap").textContent = "Model AI score";

    var arc = $("arc");
    arc.style.strokeDashoffset = CIRCUMFERENCE;
    arc.style.stroke = "var(--muted)";

    $("num").textContent = "\u2013";
    $("gauge").setAttribute("aria-label", "AI probability gauge");

    var pill = $("verdict-pill");
    pill.textContent = "Ready";
    pill.className = "verdict-pill pill-idle";

    var marker = $("scale-marker");
    marker.hidden = true;
  }

  function showShortState(words) {
    resetResult();
    $("state-idle").hidden = true;
    $("state-short").hidden = false;
    $("gauge-wrap").classList.add("is-neutral");
    $("scale-block").classList.add("is-neutral");
    $("gauge-cap").textContent = "Minimum 100 words";
    $("gauge").setAttribute("aria-label", "AI probability gauge neutralized: minimum 100 words required");

    var pill = $("verdict-pill");
    pill.textContent = "Too short";
    pill.className = "verdict-pill pill-idle";

    updateShortProgress(words);

    if (window.matchMedia("(max-width: 960px)").matches) {
      $("state-short").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
  }

  function setText(v) {
    text.value = v;
    count();
    resetResult();
    clearError();
    text.focus();
  }

  $("s-ai").addEventListener("click", function () { setText(SAMPLE_AI); });
  $("s-human").addEventListener("click", function () { setText(SAMPLE_HUMAN); });
  $("clear").addEventListener("click", function () { setText(""); });
  $("upload").addEventListener("click", function () { $("file").click(); });

  $("file").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (!f) return;
    if (f.size > 200000) {
      showError("The file is too large. Use a text file under 200 KB.");
      e.target.value = "";
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      setText(String(reader.result));
    };
    reader.onerror = function () {
      showError("Could not read the selected file.");
    };
    reader.readAsText(f);
    e.target.value = "";
  });

  text.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      analyze();
    }
  });

  go.addEventListener("click", analyze);

  /* Token highlighting */
  function renderMarked(src, ai, hu) {
    var box = $("marked");
    box.textContent = "";
    var aiSet = new Set(ai || []);
    var huSet = new Set(hu || []);

    src.split(/([A-Za-z]+(?:'[A-Za-z]+)*)/).forEach(function (part) {
      if (!part) return;
      var key = part.toLowerCase().replace(/[^a-z]/g, "");
      var cls = aiSet.has(key) ? "ai" : (huSet.has(key) ? "hu" : "");
      if (cls) {
        var span = document.createElement("span");
        span.className = cls;
        span.textContent = part;
        box.appendChild(span);
      } else {
        box.appendChild(document.createTextNode(part));
      }
    });
  }

  function addTermGroup(dl, label, arr, kind) {
    if (!arr || !arr.length) return;
    var wrap = document.createElement("div");
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");

    arr.forEach(function (term) {
      var chip = document.createElement("span");
      chip.className = "term-chip " + (kind === "ai" ? "term-chip-ai" : "term-chip-human");
      chip.textContent = term;
      dd.appendChild(chip);
    });

    wrap.appendChild(dt);
    wrap.appendChild(dd);
    dl.appendChild(wrap);
  }

  function countUp(target) {
    var el = $("num");
    if (reduce) {
      el.textContent = target + "%";
      return;
    }
    var t0 = null;
    var dur = 760;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased) + "%";
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* Prediction request */
  function analyze() {
    var v = text.value;
    clearError();

    if (!v.trim()) {
      resetResult();
      showError("Paste some text to analyze.");
      text.focus();
      return;
    }

    var words = count();
    if (words < MIN_WORDS) {
      showShortState(words);
      return;
    }

    go.disabled = true;
    go.classList.add("busy");

    fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: v })
    })
      .then(function (r) {
        return r.json()
          .catch(function () {
            return { error: "bad", message: "Unexpected response from the server." };
          })
          .then(function (j) {
            return { ok: r.ok, j: j };
          });
      })
      .then(function (o) {
        if (!o.ok || o.j.error) {
          resetResult();
          showError(o.j.message || "Could not analyze the text.");
          return;
        }

        var j = o.j;
        var pct = Math.round(j.probability * 100);
        var copyInfo = COPY[j.verdict] || COPY.inconclusive;
        var pillInfo = PILL[j.verdict] || PILL.inconclusive;

        last = {
          verdict: copyInfo[0],
          pct: pct,
          ai: j.ai_terms,
          human: j.human_terms
        };

        $("verdict").textContent = copyInfo[0];
        $("meaning").textContent = copyInfo[1];

        var pill = $("verdict-pill");
        pill.textContent = pillInfo.text;
        pill.className = pillInfo.cls;

        $("state-idle").hidden = true;
        $("state-result").hidden = false;

        var arc = $("arc");
        arc.style.stroke = COLOR[j.verdict] || "var(--accent)";
        arc.style.transition = "none";
        arc.style.strokeDashoffset = CIRCUMFERENCE;
        void arc.getBoundingClientRect();
        arc.style.transition = "";
        arc.style.strokeDashoffset = CIRCUMFERENCE * (1 - pct / 100);

        var marker = $("scale-marker");
        marker.hidden = false;
        marker.style.left = pct + "%";
        marker.style.borderColor = COLOR[j.verdict] || "var(--ink)";

        countUp(pct);
        $("gauge").setAttribute("aria-label", "AI probability " + pct + " percent");

        renderMarked(v, j.mark_ai, j.mark_human);
        $("marked-card").hidden = false;

        var dl = $("terms");
        dl.textContent = "";
        addTermGroup(dl, "Words pointing to AI", j.ai_terms, "ai");
        addTermGroup(dl, "Words pointing to human", j.human_terms, "human");

        $("copy-label").textContent = "Copy result";

        if (window.matchMedia("(max-width: 960px)").matches) {
          $("state-result").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
        }
      })
      .catch(function () {
        resetResult();
        showError("Could not reach the server. Check your connection and try again.");
      })
      .then(function () {
        go.disabled = false;
        go.classList.remove("busy");
      });
  }

  /* Copy summary */
  function copyText(s) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(s);
    }
    return new Promise(function (res, rej) {
      var t = document.createElement("textarea");
      t.value = s;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy") ? res() : rej();
      } catch (e) {
        rej();
      }
      document.body.removeChild(t);
    });
  }

  $("copy").addEventListener("click", function () {
    if (!last) return;
    var s = "AI Text Detector result: " + last.verdict + " (estimated AI probability " + last.pct + "%).";
    if (last.ai && last.ai.length) {
      s += "\nWords pointing to AI: " + last.ai.join(", ") + ".";
    }
    if (last.human && last.human.length) {
      s += "\nWords pointing to human: " + last.human.join(", ") + ".";
    }
    s += "\nModel: TF-IDF with a linear SVM, F1 0.993 on held-out DAIGT V2 essays. This is an estimate, not proof of authorship.";

    var label = $("copy-label");
    copyText(s)
      .then(function () { label.textContent = "Copied"; })
      .catch(function () { label.textContent = "Copy failed"; })
      .then(function () {
        setTimeout(function () { label.textContent = "Copy result"; }, 1600);
      });
  });

  count();
})();
