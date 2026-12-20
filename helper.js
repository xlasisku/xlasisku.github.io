const id = (x) => document.getElementById(x);

function createHTMLElement(tag, props, children = []) {
  const element = document.createElement(tag);
  if (props) Object.assign(element, props);
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}

function jvoptionsUrl() {
  return config.jvops != "A1g" ? "&lujvo=" + config.jvops : "";
}

function searchUrl(query) {
  const params = new URLSearchParams();
  params.set("q", query);
  return "?" + params.toString() + jvoptionsUrl();
}

function jvops2str(jvops) {
  let str = "";
  if (jvops.generateCmevla) str += "c";
  if (jvops.yHyphens == YHyphenSetting.FORCE_Y) str += "F";
  else if (jvops.yHyphens == YHyphenSetting.ALLOW_Y) str += "A";
  if (jvops.consonants == ConsonantSetting.ONE_CONSONANT) str += "1";
  else if (jvops.consonants == ConsonantSetting.TWO_CONSONANTS) str += "2";
  if (jvops.expRafsiShapes) str += "r";
  if (jvops.glides) str += "g";
  if (jvops.allowMZ) str += "z";
  return str;
}

function str2jvops(str) {
  let jvops = {};
  const procd = procjvopstr(str);
  if (procd.includes("c")) jvops.generateCmevla = true;
  if (procd.includes("r")) jvops.expRafsiShapes = true;
  if (procd.includes("g")) jvops.glides = true;
  if (procd.includes("z")) jvops.allowMZ = true;
  jvops.consonants = procd.includes("1")
    ? ConsonantSetting.ONE_CONSONANT
    : procd.includes("2")
      ? ConsonantSetting.TWO_CONSONANTS
      : ConsonantSetting.CLUSTER;
  jvops.yHyphens = procd.includes("A")
    ? YHyphenSetting.ALLOW_Y
    : procd.includes("F")
      ? YHyphenSetting.FORCE_Y
      : YHyphenSetting.STANDARD;
  return jvops;
}

function procjvopstr(str) {
  // kıjı hóı míru Lucı <5
  let set = new Set();
  for (const c of str) {
    if ("crgzAF12".includes(c)) {
      set = set.symmetricDifference(new Set([c]));
    }
    switch (c) {
      case "A":
        set.delete("F");
        break;
      case "F":
        set.delete("A");
        break;
      case "1":
        set.delete("2");
        break;
      case "2":
        set.delete("1");
        break;
      case "S":
        set.delete("A");
        set.delete("F");
        break;
      case "C":
        set.delete("1");
        set.delete("2");
        break;
    }
  }
  return Array.from(set).join("");
}

function isLujvo(s) {
  try {
    return analyseBrivla(s, str2jvops(config.jvops))[1].length > 1;
  } catch {
    return false;
  }
}

function convertJSONToHTMLElement(json) {
  const word = json.word;
  const rafsi = RAFSI_LIST.get(word) ?? [];
  const jvops = str2jvops(config.jvops);

  const wordLink = createHTMLElement(
    "a",
    {
      className: "entry-word",
      href: searchUrl(word),
    },
    [word],
  );
  const title = createHTMLElement("h2", { className: "entry-title" }, [wordLink]);

  let rafsiElement = null;
  if (rafsi.length) {
    rafsiElement = createHTMLElement("i", { className: "entry-rafsi" }, [
      rafsi.join(" "),
    ]);
  } else if (isLujvo(word)) {
    const veljvo = getVeljvo(word, jvops).join(" ");
    rafsiElement = createHTMLElement("i", { className: "entry-rafsi" }, [
      "→ ",
      createHTMLElement("a", { href: searchUrl(veljvo) }, [veljvo]),
    ]);
  }

  const metadata = [];
  if (json.selmaho) {
    metadata.push(
      createHTMLElement(
        "a",
        {
          className: "entry-selmaho",
          href: searchUrl(json.selmaho),
        },
        [
          createHTMLElement("span", { className: "entry-badge" }, [
            json.selmaho,
          ]),
        ],
      ),
    );
  }

  const score =
    json.score >= 1000
      ? '"official"'
      : json.score < 0
        ? String(json.score)
        : "+" + json.score;
  metadata.push(
    createHTMLElement(
      "a",
      {
        className: "entry-source",
        href:
          "https://lensisku.lojban.org/en/valsi/" +
          encodeURIComponent(word.replace(/ /g, "_")),
        target: "_blank",
        rel: "noopener noreferrer",
        title: "view on lensisku",
        "aria-label": "view on lensisku; score " + score,
      },
      [score],
    ),
  );

  if (json.lang) {
    metadata.push(
      createHTMLElement("span", { className: "entry-badge" }, [json.lang]),
    );
  }

  const definition = replaceLinks(json.definition);
  const entryChildren = [
    createHTMLElement("header", { className: "entry-header" }, [
      title,
      rafsiElement,
      metadata.length
        ? createHTMLElement(
            "div",
            {
              className: "entry-meta",
              role: "group",
              "aria-label": "entry metadata",
            },
            metadata,
          )
        : null,
    ]),
    createHTMLElement("p", { className: "entry-definition" }, definition.els),
  ];

  if (json.notes) {
    const notes = replaceLinks(json.notes);
    const relatedLink = notes.text
      ? createHTMLElement("p", { className: "entry-note-links" }, [
          createHTMLElement("a", { href: searchUrl(notes.text) }, [
            "open linked words",
          ]),
        ])
      : null;

    entryChildren.push(
      createHTMLElement("details", { className: "entry-notes" }, [
        createHTMLElement("summary", null, ["more info"]),
        createHTMLElement("div", { className: "entry-notes-content" }, [
          createHTMLElement("p", null, notes.els),
          relatedLink,
        ]),
      ]),
    );
  }

  return createHTMLElement("article", { className: "entry" }, entryChildren);
}

// bitch ass chat gpt removed my beautiful link converting algorithm smh (iykyk)
function replaceLinks(str) {
  const elements = [];
  const linkedWords = [];
  let inMath = false;
  let text = "";

  function flushText() {
    if (text) elements.push(text);
    text = "";
  }

  for (const part of str.split(/(\$)/)) {
    if (part === "$") {
      text += part;
      inMath = !inMath;
      continue;
    }

    if (inMath) {
      text += part;
      continue;
    }

    const pattern = /\{([a-g'i-pr-vx-z., ]+)\}/gi;
    let lastIndex = 0;

    for (const match of part.matchAll(pattern)) {
      const index = match.index;
      const query = match[1];
      text += part.slice(lastIndex, index);
      flushText();
      elements.push(
        createHTMLElement(
          "a",
          {
            className: "inline-word-link",
            href: searchUrl(query),
          },
          [query],
        ),
      );
      linkedWords.push(query);
      lastIndex = index + match[0].length;
    }

    text += part.slice(lastIndex);
  }

  flushText();
  return { els: elements, text: linkedWords.join(" ") };
}

function load(res, page) {
  const start = page * 100;
  const end = (page + 1) * 100;
  const nodes = [];

  for (let i = start; i < end; i++) {
    if (res[i]) nodes.push(convertJSONToHTMLElement(res[i][0]));
  }

  id("results").append(...nodes);

  // Render math only in the newly added entries, not the entire document.
  if (window.temml?.renderMathInElement) {
    const options = {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
    };
    for (const node of nodes) temml.renderMathInElement(node, options);
  }
}
