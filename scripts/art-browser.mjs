import {execFileSync, spawn} from 'node:child_process';
import {homedir} from 'node:os';
import {setTimeout as pause} from 'node:timers/promises';

// Isolate the audit in a short-lived gstack browser with its own state file.
export async function withBrowser(folder,action){
  const stack=process.env.GSTACK_HOME_BROWSE || homedir()+'/.agents/skills/gstack/browse/src';
  const env={...process.env,PATH:homedir()+'/.bun/bin:'+process.env.PATH,
    BROWSE_STATE_FILE:folder+'/browser-'+process.pid+'/browse.json', BROWSE_PARENT_PID:String(process.pid)};
  const browse=(...args)=>execFileSync('bun',[stack+'/cli.ts',...args],{env,encoding:'utf8',maxBuffer:8e6,timeout:35000,stdio:['ignore','pipe','pipe']});
  const server=spawn('bun',['run',stack+'/server.ts'],{env,stdio:'ignore'});
  try {
    await pause(1200);
    await action(browse);
  } finally {
    server.kill();
  }
}
