import { readFileSync, writeFileSync } from "node:fs"
const build = readFileSync(".next/BUILD_ID", "utf8").trim()
const html = readFileSync(".next/server/app/index.html", "utf8")
const assets = [
  ...new Set(
    [...html.matchAll(/(?:src|href)="((?:\/_next\/static\/|\/icon\.svg)[^"]+)"/g)].map((m) =>
      m[1].replaceAll("&amp;", "&"),
    ),
  ),
]
if (!assets.length) throw Error("No app shell assets found")
writeFileSync(
  "public/sw.js",
  readFileSync("scripts/sw.template.js", "utf8")
    .replace("BUILD_ID", build)
    .replace("/* ASSETS */", assets.map((a) => JSON.stringify(a)).join(",")),
)
console.log("Offline app shell:", assets.length, "assets")
