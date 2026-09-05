export function normalizeMarkdown(text: string): string {
  let s = text;

  // ---### / ---## / ---# on same line as text or standalone
  s = s.replace(/(---)\s*(###)/g, "$1\n\n$2");
  s = s.replace(/(---)\s*(##)/g, "$1\n\n$2");
  s = s.replace(/(---)\s*(#)/g, "$1\n\n$2");
  // --- not inside a word, preceded by non-newline -> insert newlines
  s = s.replace(/(\S)---(?![-\|])/g, "$1\n\n---\n");
  // *** as HR only when it's the entire line (not bold-italic like ***text***)
  s = s.replace(/^\s*\*{3,}\s*$/gm, "\n\n---\n");
  // ###/##/# at line start followed by digit (e.g. "###3." -> "### 3.")
  s = s.replace(/^###(\d)/gm, "### $1");
  s = s.replace(/^##(\d)/gm, "## $1");
  s = s.replace(/^#(\d)/gm, "# $1");
  // Newline before heading when preceded by text on same line
  s = s.replace(/(\S)\n(###|##|#)\s/g, "$1\n\n$2 ");

  // Concatenated table repair: insert newline between rows
  // pipe + dashes + pipe = start of separator row (no preceding -,\n,|)
  s = s.replace(/(?<![-\n|])\|(?=[-:]+\|)/g, "\n|");
  // separator row end -> data row start: "|----| Type" -> "|----|\n| Type"
  // only matches lines that are purely pipes/dashes/colons (safe: rejects cell content)
  s = s.replace(/^(\|[-|:]+\|) (?=[A-Za-z])/gm, "$1\n|");
  // pipe, space, pipe, space = row boundary between data rows
  s = s.replace(/\| \| (?=\S)/g, "|\n| ");
  // space, pipe, space, ** = row starts with bold after pipe (no opening pipe on next row)
  s = s.replace(/ \| \*\*/g, "\n|**");

  // Tab-separated lines -> pipe table rows
  s = s.replace(/^([A-Za-z][^\|\n]*)\t([^\|\n]+)$/gm, "| $1 | $2 |");
  // Insert separator row after header in tab-converted pipe tables
  // only when the second row is NOT already a separator (purely dashes/pipes/colons)
  s = s.replace(
    /^(\|.+\|[ \t]*)\n(\|.+\|)/m,
    (_m, header: string, data: string) => {
      if (/^\|[-|:]+\|\s*$/.test(data)) return _m;
      const cols = (header.match(/\|/g) || []).length - 1;
      return `${header}\n|${Array(cols).fill("---").join("|")}|\n${data}`;
    }
  );
  // Collapse double pipes
  s = s.replace(/\|\|/g, "|");

  return s;
}
