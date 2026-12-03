const fs=require('node:fs');
const path=require('node:path');
const dir=path.resolve(__dirname,'..','dist');
for(const name of ['manifest.webmanifest','icon-192.png','icon-512.png','favicon.png','sw.js','install.js'])fs.copyFileSync(path.resolve(__dirname,'..','public',name),path.join(dir,name));
const file=path.join(dir,'index.html');
let html=fs.readFileSync(file,'utf8');
if(!html.includes('manifest.webmanifest'))html=html.replace('</head>','<link rel="icon" type="image/png" href="/favicon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#63263D"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><script defer src="/install.js"></script></head>');
fs.writeFileSync(file,html);
