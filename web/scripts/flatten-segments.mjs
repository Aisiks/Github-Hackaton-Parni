// postbuild: Next 16.5 при output:'export' пишет сегменты предзагрузки как
//   out/rep/R01/__next.rep/$d$id/__PAGE__.txt
// а браузер запрашивает
//   out/rep/R01/__next.rep.$d$id.__PAGE__.txt
// → 404 на каждую предзагрузку (переход всё равно работает через index.txt, но медленнее).
// Скрипт кладёт копии под «плоскими» именами. Ничего не удаляет.
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "out");
let copied = 0;

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesUnder(p) : [p];
  });
}

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (e.name.startsWith("__next.")) {
      for (const f of filesUnder(p)) {
        const rel = path.relative(p, f).split(path.sep);
        const flat = path.join(dir, [e.name, ...rel].join("."));
        if (!fs.existsSync(flat)) {
          fs.copyFileSync(f, flat);
          copied++;
        }
      }
    } else if (e.name !== "_next" && e.name !== "data") {
      walk(p);
    }
  }
}

if (fs.existsSync(OUT)) {
  walk(OUT);
  console.log(`flatten-segments: ${copied} файлов сегментов скопировано`);
}
