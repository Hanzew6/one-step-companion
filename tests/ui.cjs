// Exercise the real HTTP allowlist, not file:// pages or intercepted responses.
const {spawn} = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const cwd = path.resolve(__dirname, '..');
const suites = ['browser','pet-browser','first-visit','task-journey','kitten-language','wardrobe','navigation','add-task'];

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve);});
  const port = probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  return port;
}

(async () => {
  const requested = process.argv.slice(2);
  if (requested.some(name=>!suites.includes(name))) throw Error('Unknown UI suite');
  const port = await freePort();
  const server = spawn(process.execPath, ['server.cjs'], {cwd,env:{...process.env,PORT:String(port)},windowsHide:true});
  try {
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Server startup timed out')),10000);
      const done=error=>{clearTimeout(timeout);error?reject(error):resolve();};
      server.once('error',done);
      server.once('exit',code=>done(Error(`Server exited before tests (${code})`)));
      server.stderr.on('data',data=>process.stderr.write(data));
      server.stdout.once('data',()=>done());
    });
    const base = `http://127.0.0.1:${port}/`;
    const failed = [];
    for (const suite of requested.length ? requested : suites) {
      const code = await new Promise((resolve,reject)=>{
        const child=spawn(process.execPath,[`tests/${suite}.cjs`],{
          cwd,env:{...process.env,PET_DEMO_URL:base,DEMO_URL:base+'tasks.html'},stdio:'inherit',windowsHide:true
        });
        child.once('error',reject);child.once('exit',resolve);
      });
      if (code!==0) failed.push(suite);
    }
    if (failed.length) {console.error('Failed UI suites: '+failed.join(', '));process.exitCode=1;}
    else console.log('All requested UI suites passed against '+base);
  } finally { server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
