import { scanBusinessWords, scanReferenceImports } from "@/lib/launchpad/kits/business-word-check";
const r = scanBusinessWords(process.cwd());
console.log(JSON.stringify({ files: r.filesScanned, kits: r.kits, hits: r.hits, imports: scanReferenceImports(process.cwd()) }));
