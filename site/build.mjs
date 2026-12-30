// Builds the frame and the documentation pages of this site from site/site.json, README.md and docs/. Copyright (c) 2026 Mohammed Aflah.
//   node site/build.mjs            writes them
//   node site/build.mjs --check    fails when they are out of date
// The pages come from the same files that GitHub shows, so the two cannot say different things.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), at = (...p) => path.join(root, ...p);
const site = JSON.parse(fs.readFileSync(at("site/site.json"), "utf8")), icons = JSON.parse(fs.readFileSync(at("site/icons.json"), "utf8"));
const load = async () => { for (const p of ["node_modules", `${site.packages ?? "."}/node_modules`]) { const f = at(p, "marked/lib/marked.esm.js"); if (fs.existsSync(f)) return import(new URL(`file:///${f.replaceAll("\\", "/")}`)); } throw new Error("Run npm install first: the pages need the package marked"); };
const { Marked } = await load();
const check = process.argv.includes("--check"), stale = [];
const write = (file, text) => {
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n") : null;
  if (old === text) return;
  if (check) return void stale.push(path.relative(root, file));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const views = site.nav.flatMap((g) => g.items).map((i) => i.view).filter(Boolean);

/** The sidebar. `up` leads from the page to the top of the site. */
function frame(up, docs) {
  const link = (i) => `<a href="${i.view ? `${up}${i.view === views[0] ? (up === "./" ? "#" + i.view : "") : "#" + i.view}` : i.href.startsWith("http") ? i.href : up + i.href}"${i.view ? ` data-for="${i.view}"` : ""}${docs && i.href === "documentation/" ? ' aria-current="page"' : ""}><svg viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[i.icon]}"/></svg> ${esc(i.label)}</a>`;
  const brand = `<a class="brand" href="${up}"><img src="${up}kit/icon.svg" alt="" width="30" height="30"> ${esc(site.name)}</a>`;
  return `<a class="skip" href="#main">Skip to the page</a>
<div class="topbar">${brand}<button class="btn" type="button" data-menu aria-expanded="false" aria-controls="menu">Menu</button></div>
<div class="side" id="menu">
  ${brand}
  <nav aria-label="Main">
${[...site.nav, { name: "Read", items: [{ label: "Documentation", icon: "book", href: "documentation/" }, { label: "Code on GitHub", icon: "code", href: site.repo }] }].map((g) => `    <div><p>${esc(g.name)}</p>${g.items.map(link).join("")}</div>`).join("\n")}
  </nav>
  <footer>
    <button class="btn small" type="button" data-theme-switch>Dark theme</button>
    ${site.note ? `<span>${esc(site.note)}</span>` : ""}
    <span>© 2026 <a href="https://aflah.xyz">Mohammed Aflah</a><br><a href="mailto:support@aflah.xyz">support@aflah.xyz</a></span>
  </footer>
</div>`;
}

/** One "## " chapter of a file, or the text before the first one. */
function chapter(file, name) {
  const text = fs.readFileSync(at(file), "utf8").replaceAll("\r\n", "\n"), parts = text.split(/^(?=## )/m);
  if (name === null) return parts[0].replace(/^# .*\n/, "").replace(/^!\[.*\n/gm, "").replace(/^\*\*Live demo.*\n/gm, "").trim();
  const found = parts.find((p) => p.startsWith(`## ${name}\n`));
  if (!found) throw new Error(`${file} has no chapter "${name}"`);
  return found.trim();
}

const pages = site.docs, out = at(site.out);
const pageOf = (file, name) => pages.find((p) => p.parts.some(([f, n]) => f === file && n === name));
function html(md, from) {
  const m = new Marked({ gfm: true });
  m.use({ renderer: {
    heading({ tokens, depth }) { const t = this.parser.parseInline(tokens); return `<h${depth} id="${slug(t)}">${t}</h${depth}>\n`; },
    table(token) { const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}${c.align ? ` style="text-align:${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</${tag}>`).join("")}</tr>`; return `<div class="scroll"><table><thead>${row(token.header, "th")}</thead><tbody>${token.rows.map((r) => row(r, "td")).join("")}</tbody></table></div>\n`; },
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (!/^(https?:|mailto:|#)/.test(href)) {
        const file = path.posix.normalize(path.posix.join(path.posix.dirname(from), href.split("#")[0])), page = pages.find((p) => p.parts.some(([f]) => f === file && f !== "README.md"));
        href = page ? `../${page.slug}/` : `${site.repo}/blob/main/${file}`;
      }
      return `<a href="${esc(href)}">${text}</a>`;
    },
    image({ href, text }) {
      const file = path.posix.normalize(path.posix.join(path.posix.dirname(from), href)), name = path.posix.basename(file);
      if (/^https?:/.test(href)) return `<img src="${esc(href)}" alt="${esc(text)}">`;
      if (!check) { fs.mkdirSync(path.join(out, "documentation/img"), { recursive: true }); fs.copyFileSync(at(file), path.join(out, "documentation/img", name)); }
      return `<span class="${name.endsWith(".svg") ? "wide" : ""}" style="display:block"><img src="../img/${name}" alt="${esc(text)}" loading="lazy"></span>`;
    },
  } });
  return m.parse(md);
}
const look = fs.existsSync(path.join(out, "kit/look.css")), own = (up) => look ? `\n<link rel="stylesheet" href="${up}kit/look.css">` : "", first = site.theme ? ` data-first="${site.theme}"` : "";
const shell = ({ title, description, up, address, body }) => `<!doctype html>
<html lang="en" style="--h:${site.hue}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="Mohammed Aflah">
<link rel="canonical" href="${site.url}${address}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${site.url}kit/preview.png">
<link rel="icon" href="${up}kit/icon.svg">
<link rel="stylesheet" href="${up}kit/kit.css">${own(up)}
<script src="${up}kit/kit.js"${first}></script>
</head>
<body class="frame">
${frame(up, true)}
<main id="main" tabindex="-1">
${body}
</main>
</body>
</html>
`;
pages.forEach((p, i) => {
  const text = p.parts.map(([file, name]) => html(chapter(file, name), file)).join("\n");
  // A page of one chapter would show its title twice.
  const same = new RegExp(`^<h2 id="[^"]*">${p.title}</h2>\\n`);
  const body = `<div class="docs">
<aside aria-label="Documentation">${pages.map((q) => `<a href="../${q.slug}/"${q === p ? ' aria-current="page"' : ""}>${esc(q.title)}</a>`).join("")}</aside>
<article class="prose">
<h1>${esc(p.title)}</h1>
<p class="lead">${esc(p.lead)}</p>
${text.replace(same, "")}
<p class="next">${i ? `<a href="../${pages[i - 1].slug}/">Back: ${esc(pages[i - 1].title)}</a>` : "<span></span>"}${pages[i + 1] ? `<a href="../${pages[i + 1].slug}/">Next: ${esc(pages[i + 1].title)}</a>` : ""}</p>
</article>
</div>`;
  write(path.join(out, "documentation", p.slug, "index.html"), shell({ title: `${p.title} | ${site.name}`, description: p.lead, up: "../../", address: `documentation/${p.slug}/`, body }));
});
write(path.join(out, "documentation/index.html"), `<!doctype html>\n<html lang="en"><meta charset="utf-8"><title>${esc(site.name)}: documentation</title><link rel="canonical" href="${site.url}documentation/${pages[0].slug}/"><meta http-equiv="refresh" content="0; url=${pages[0].slug}/"><a href="${pages[0].slug}/">Documentation</a></html>\n`);
write(path.join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...pages.map((p) => `documentation/${p.slug}/`)].map((a) => `  <url><loc>${site.url}${a}</loc></url>`).join("\n")}\n</urlset>\n`);
write(path.join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${site.url}sitemap.xml\n`);

const clash = views.filter((v) => fs.readFileSync(at(site.index), "utf8").includes(`id="${v}"`));
if (clash.length) throw new Error(`${site.index} uses the view name "${clash[0]}" as an id too, so the browser would scroll to it`);

// The start page keeps its own content. Only what stands between the marks is written here.
const file = at(site.index), start = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const put = (text, name, value) => { const marks = new RegExp(`<!-- ${name} -->[^]*?<!-- end of ${name} -->`); if (!marks.test(text)) throw new Error(`${site.index} has no place for "${name}"`); return text.replace(marks, () => `<!-- ${name} -->\n${value}\n<!-- end of ${name} -->`); };
write(file, put(put(start, "kit", `<title>${esc(site.name)}</title>
<meta name="description" content="${esc(site.description)}">
<meta name="author" content="Mohammed Aflah">
<link rel="canonical" href="${site.url}">
<meta property="og:title" content="${esc(site.name)}"><meta property="og:description" content="${esc(site.description)}"><meta property="og:image" content="${site.url}kit/preview.png"><meta name="twitter:card" content="summary_large_image">
<style>html{--h:${site.hue}}</style>
<link rel="icon" href="./kit/icon.svg">
<link rel="stylesheet" href="./kit/kit.css">${own("./")}
<script src="./kit/kit.js"${first} data-views="${views.join(" ")}"></script>`), "frame", frame("./", false)));
if (stale.length) { console.error(`Out of date: ${stale.join(", ")}. Run node site/build.mjs.`); process.exit(1); }
console.log(`${pages.length} documentation pages ${check ? "are up to date" : "written"}.`);
