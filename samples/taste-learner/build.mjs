import fs from 'fs'; const [src, charts, data, out] = process.argv.slice(2);
let h = fs.readFileSync(src, 'utf8');
h = h.replace('/*CHARTS_JS*/', () => fs.readFileSync(charts, 'utf8')).replace('/*ECHO_DATA*/', () => fs.readFileSync(data, 'utf8'));
fs.writeFileSync(out, h); console.log('built', out, h.length);
