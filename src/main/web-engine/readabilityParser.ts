export type ReadabilityResult = {
  title: string;
  content: string;
  textContent: string;
  excerpt: string;
  byline?: string;
  siteName?: string;
};

export function parseReadability(html: string, sourceUrl: string): ReadabilityResult {
  const title = extractTitle(html);
  const siteName = extractSiteName(html, sourceUrl);
  const byline = extractByline(html);
  const body = extractBody(html);

  return {
    title,
    content: body,
    textContent: stripHtml(body),
    excerpt: body.slice(0, 300).replace(/<[^>]*>/g, "").trim(),
    byline,
    siteName,
  };
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? match[1].trim() : "";
}

function extractSiteName(html: string, url: string): string | undefined {
  const og = html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']*)["']/i);
  if (og) return og[1];
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function extractByline(html: string): string | undefined {
  const authorMeta = html.match(/<meta[^>]+name=["']author["'][^>]+content=["']([^"']*)["']/i);
  if (authorMeta) return authorMeta[1];
  const relAuthor = html.match(/<[^>]+rel=["']author["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
  if (relAuthor) return relAuthor[1].trim();
  return undefined;
}

function extractBody(html: string): string {
  let content = html;

  const article = content.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  if (article) content = article[1];

  const main = content.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (main) content = main[1];

  const body = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (body) content = body[1];

  content = removeElements(content, [
    "script", "style", "nav", "header", "footer",
    "aside", "noscript", "iframe", "form",
    "[role=nav]", "[role=navigation]", "[role=complementary]",
    "[aria-hidden=true]", ".sidebar", ".menu", ".nav",
    ".footer", ".header", ".cookie", ".advertisement",
    ".ad-", ".social-", ".share-", ".comment",
    "#sidebar", "#nav", "#footer", "#menu",
  ]);

  content = content.trim();

  return content || html;
}

function removeElements(html: string, selectors: string[]): string {
  let result = html;
  for (const sel of selectors) {
    if (sel.startsWith("[") || sel.startsWith(".") || sel.startsWith("#")) {
      const attr = sel.replace(/^[.#]/, "");
      if (sel.startsWith("[")) {
        const parts = sel.slice(1, -1).split("=");
        if (parts.length === 2) {
          const [attrName, attrVal] = parts.map((s) => s.replace(/['"]/g, ""));
          const regex = new RegExp(
            `<[^>]*${attrName}=['"]?${attrVal}['"]?[^>]*>[\\s\\S]*?<\\/[^>]+>`,
            "gi",
          );
          result = result.replace(regex, "");
        }
      } else {
        const regex = new RegExp(
          `<[^>]+class=["'][^"']*\\b${attr}\\b[^"']*["'][^>]*>[\\s\\S]*?<\\/[^>]+>`,
          "gi",
        );
        result = result.replace(regex, "");
      }
    } else {
      const regex = new RegExp(
        `<${sel}[^>]*>[\\s\\S]*?<\\/${sel}>`,
        "gi",
      );
      result = result.replace(regex, "");
      const selfClosing = new RegExp(`<${sel}[^>]*\\/?>`, "gi");
      result = result.replace(selfClosing, "");
    }
  }
  return result;
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
