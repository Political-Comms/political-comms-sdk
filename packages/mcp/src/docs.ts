import type { Tool } from '@modelcontextprotocol/sdk/types.js';

/**
 * Docs tools: search and read the public documentation without an API key.
 *
 * Always the platform docs host, whatever POLITICAL_COMMS_BASE_URL says: a
 * white-labelled app domain serves its docs pages to browsers but publishes no
 * llms-full.txt or page markdown, so a tenant origin has nothing to read.
 */
const DOCS_ORIGIN = 'https://docs.politicalcomms.com';

const SEARCH_LIMIT = 5;
const SNIPPET_CHARS = 300;
/** A page longer than this is cut, so one call cannot fill the model's context. */
const PAGE_MAX_CHARS = 60_000;

export const DOCS_TOOLS: Tool[] = [
  {
    name: 'search_docs',
    description:
      'Search the Political Comms documentation (help center, compliance guides, and API reference) ' +
      'for a question or keywords. Returns up to 5 matching pages with their slug and a snippet; ' +
      'read a whole page with get_doc. Needs no API key.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Question or keywords, e.g. "10DLC campaign rejected"',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Search Docs',
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'get_doc',
    description:
      'Read one documentation page as markdown by its slug, e.g. "help/sending-speed" or ' +
      '"api-reference/authentication" (slugs come from search_docs). Needs no API key.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description: 'Page slug, without a leading slash or .md',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { title: 'Get Doc', readOnlyHint: true, openWorldHint: true },
  },
];

export const DOCS_TOOL_NAMES = new Set(DOCS_TOOLS.map((tool) => tool.name));

interface DocSection {
  title: string;
  slug: string | null;
  text: string;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: 'text/markdown, text/plain' },
  });
  if (!response.ok) {
    throw new Error(`Docs request failed: HTTP ${response.status} for ${url}`);
  }
  return response.text();
}

function slugFromSource(source: string): string | null {
  if (!URL.canParse(source)) return null;
  return new URL(source).pathname.replace(/^\/+/, '').replace(/\.md$/, '') || null;
}

/**
 * llms-full.txt is every page in nav order, each opening with a `Source: <url>`
 * line and then its `# Title`, pages separated by `---`. Pages are split on the
 * Source lines because code samples inside a page can start a line with `# `.
 */
export function parseLlmsFull(text: string): DocSection[] {
  return text
    .split(/^(?=Source: )/m)
    .filter((chunk) => chunk.startsWith('Source: '))
    .map((chunk) => {
      const source = /^Source:\s*(\S+)/.exec(chunk)?.[1] ?? '';
      const title = /^# (.+)$/m.exec(chunk)?.[1]?.trim() ?? source;
      const body = chunk.replace(/\n---\s*$/, '');
      return { title, slug: slugFromSource(source), text: body };
    });
}

function score(section: DocSection, terms: string[]): number {
  const title = section.title.toLowerCase();
  const body = section.text.toLowerCase();
  return terms.reduce(
    (sum, term) => sum + (title.includes(term) ? 5 : 0) + Math.min(body.split(term).length - 1, 10),
    0,
  );
}

function snippet(text: string, terms: string[]): string {
  const lower = text.toLowerCase();
  const hits = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
  const start = hits.length ? Math.max(0, Math.min(...hits) - 80) : 0;
  return text
    .slice(start, start + SNIPPET_CHARS)
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchSections(sections: DocSection[], query: string) {
  const terms = query
    .toLowerCase()
    .split(/\W+/)
    .filter((term) => term.length > 2);
  if (terms.length === 0) return [];
  return sections
    .map((section) => ({ section, score: score(section, terms) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, SEARCH_LIMIT)
    .map(({ section }) => ({
      title: section.title,
      slug: section.slug,
      snippet: snippet(section.text, terms),
    }));
}

/** One docs client per server process; llms-full.txt is fetched on first search and kept. */
export function createDocsClient() {
  let sections: Promise<DocSection[]> | null = null;
  return {
    async search(query: string) {
      sections ??= fetchText(`${DOCS_ORIGIN}/llms-full.txt`).then(parseLlmsFull);
      try {
        return { results: searchSections(await sections, query) };
      } catch (cause) {
        sections = null;
        throw cause;
      }
    },
    async get(slug: string) {
      const clean = slug.trim().replace(/^\/+/, '').replace(/\.md$/, '');
      if (!/^[a-z0-9][a-z0-9/_-]*$/i.test(clean) || clean.includes('..')) {
        throw new Error(`Not a docs slug: ${slug}. Use a slug from search_docs, e.g. help/sending-speed.`);
      }
      const page = await fetchText(`${DOCS_ORIGIN}/${clean}.md`);
      return page.length > PAGE_MAX_CHARS ? `${page.slice(0, PAGE_MAX_CHARS)}\n\n[Page truncated]` : page;
    },
  };
}
