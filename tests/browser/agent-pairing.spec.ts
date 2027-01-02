import {execFileSync,spawn,type ChildProcess} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test,expect} from '@playwright/test';
import {lessonSchema} from '../../src/shared/content';
import {focusQuestion,playMaterial,fillQuestion,submitWorkspace} from './workspace';
import {openWritingPanels,replaceWritingText} from './writing-workspace';

const settings='/settings/assistant';
test.use({serviceWorkers:'block'});
test('the CLI accepts both MCP copies of a valid escape-heavy task',()=>{
  execFileSync('python3',['-I','-c',String.raw`
import io, json, runpy
from unittest.mock import Mock
Connection = runpy.run_path('scripts/lingfern-agent.py')['Connection']
client = Connection.__new__(Connection)
client.site, client.network = 'http://127.0.0.1:8787', Mock()
task = dict(agent='codex', model='example', prompt='\\' * 1_900_000,
            images=[dict(mime='image/png', data='A' * 2_000_000)])
assert len(json.dumps(dict(action='send', task=task)).encode()) < 6_000_000
task['job'] = '00000000-0000-4000-8000-000000000001'
result = dict(structuredContent=task, content=[dict(type='text', text=json.dumps(task))])
wire = json.dumps(dict(jsonrpc='2.0', id=1, result=result)).encode()
response = io.BytesIO(wire)
response.headers = Mock()
response.headers.get_content_type.return_value = 'application/json'
client.network.open.return_value = response
assert client.post('/mcp', {})['result']['structuredContent'] == task
`]);
});

test('the CLI stops its own POSIX children after a launcher exits with stdout still open',()=>{
  test.skip(process.platform==='win32');
  execFileSync('python3',['-I','-c',String.raw`
import fcntl, os, runpy, sys, tempfile, time
from pathlib import Path
from unittest.mock import Mock
runner = runpy.run_path('scripts/lingfern-agent.py')
generate = runner['generate']
task = dict(job='job', agent='claude_code', model='example', prompt='test', images=[])
link = Mock()
link.active.return_value = False
with tempfile.TemporaryDirectory() as directory:
    lock = Path(directory) / 'child'
    child = f"""
import fcntl, os, sys, time
assert os.getpgrp() == int(sys.argv[1])
handle = open({str(lock)!r}, 'w')
fcntl.flock(handle, fcntl.LOCK_EX)
print('ready', flush=True)
time.sleep(6)
print('leaked', flush=True)
"""
    launcher = f"""import os, subprocess, sys
subprocess.Popen([sys.executable, '-I', '-c', {child!r}, str(os.getpid())])
"""
    args = [sys.executable, '-I', '-c', launcher]
    def check_stopped():
        with lock.open() as handle:
            until = time.monotonic() + 1
            while True:
                try:
                    fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    if time.monotonic() > until:
                        raise AssertionError('child still running')
                    time.sleep(0.01)
        lock.unlink()
    with runner['metadata_process'](args, directory, 1) as cli:
        assert cli.stdout.readline().strip() == 'ready'
        assert cli.stdout.readline() == ''
    assert cli.returncode == 0
    check_stopped()
    generate.__globals__['invocation'] = lambda *_: (args, b'')
    for seconds in (1, 30):
        assert generate(link, task, [task], time.monotonic() + seconds) == ''
        check_stopped()
    link.active.assert_called_once_with('job')
    args = [sys.executable, '-I', '-c', """print('{"type":"result","is_error":false,"result":"done"}')"""]
    assert generate(link, task, [task], time.monotonic() + 10) == 'done'
`],{timeout:20000});
});

test('the CLI uses only its process handle on non-POSIX platforms',()=>{
  execFileSync('python3',['-I','-c',String.raw`
import runpy
from types import SimpleNamespace
from unittest.mock import patch
runner = runpy.run_path('scripts/lingfern-agent.py')
runner['stop_client'].__globals__['os'] = SimpleNamespace(name='nt')
for status in (None, 0):
    with patch('subprocess.Popen') as spawn:
        cli = spawn.return_value.__enter__.return_value
        cli.returncode = status
        with runner['client_process'](['synthetic'], '.'):
            assert spawn.call_args.kwargs['start_new_session'] is False
        assert cli.kill.call_count == int(status is None)
`]);
});

test('the copied invitation runs the CLI adapters with isolated models for Writing, Reading and Listening',async({page})=>{
  test.setTimeout(150000);
  const directory=await mkdtemp(join(tmpdir(),'lingfern-session-'));
  const clients:ChildProcess[]=[];
  const events:string[]=[],errors:string[]=[];
  const python=execFileSync('python3',['-I','-c','import sys;print(sys.executable)'],{encoding:'utf8'}).trim();
  const script=await readFile('scripts/lingfern-agent.py');
  const shim=await readFile('tests/fixtures/agent-client.py','utf8');
  const runner=join(directory,'lingfern-agent.py');
  await Promise.all([writeFile(runner,script),...['codex','claude'].map(command=>
    writeFile(join(directory,command),'#!'+python+' -I\n'+shim,{mode:0o700}))]);
  page.on('pageerror',e=>errors.push(new URL(page.url()).pathname+' '+e.message));
  await page.route(/\/api\/(writing\/generate|ai\/(tree|growth|grade))$/,route=>{errors.push('API generation');return route.abort();});
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{Reflect.set(window,'copiedSetup',text);},
  }}));
  const card=page.locator('.agent-settings');
  async function connect(agent:string) {
    await card.getByRole('button',{name:'复制接入提示词'}).click();
    await card.getByText('已复制',{exact:true}).waitFor();
    const copied:string=await page.evaluate(()=>Reflect.get(window,'copiedSetup'));
    const invite=JSON.parse(copied.match(/const invite = (.+)/)![1]);
    expect(invite.site).toBe('http://127.0.0.1:8787');
    expect(invite.endpoint).toBe(invite.site+'/mcp');
    expect(new URL(invite.runner).origin).toBe(new URL(page.url()).origin);
    expect(copied).not.toContain('lingfern.com');
    const fetched=await page.request.get(invite.runner,{maxRedirects:0});
    expect(fetched.status()).toBe(200);
    expect((await fetched.body()).equals(script)).toBe(true);
    expect(createHash('sha256').update(script).digest('hex')).toBe(invite.sha256);
    // No real CLI or home directory is reachable via PATH. Only synthetic tasks.
    const cli=spawn(python,['-I',runner,agent,'--preview'],{cwd:directory,
      env:{HOME:directory,TMPDIR:directory,PATH:directory,PYTHONUTF8:'1',HOLD_METADATA_STREAM:'1'}});
    clients.push(cli);
    cli.stdout.on('data',chunk=>events.push(chunk.toString()));
    cli.stderr.on('data',chunk=>events.push(chunk.toString()));
    cli.stdin.end(invite.ticket+'\n');
    const client=agent==='codex'?'Codex':'Claude Code';
    await expect.poll(()=>events.join(''),{timeout:18000}).toContain('Ready: '+client+' · ');
    expect(events.join('')).not.toContain(invite.ticket);
    return cli;
  }
  async function grade(listening:boolean,model='codex-fixture') {
    const raw=await readFile('tests/fixtures/content/'+(listening?'a1-listening':'b1-summary-reading')+'.json','utf8');
    const original=lessonSchema.parse(JSON.parse(raw));
    const material=original.materials[0],question=material.questions[0];
    if(listening && 'explanations' in question) {
      material.questions=[{kind:'response',id:question.id,blockId:question.blockId,prompt:'Name the object you heard.',
        modelAnswer:'A book',criteria:[question.explanations[0],original.goal],explanation:question.explanations[0],evidence:question.evidence,hints:question.hints}];
    }
    const lesson=lessonSchema.parse({...original,materials:[material,original.materials[1]]});
    // The active page has already opened this profile and its local database.
    const id=await page.evaluate(async lesson=>(await (await import('/src/data/db.ts' as string)).createSession(lesson)).id,lesson);
    await page.goto('/learn/'+id);
    await (await focusQuestion(page,lesson,0)).getByRole('textbox').fill(listening?'a book':'Wait for the Friday email.');
    if(listening) {
      await playMaterial(page);
      await fillQuestion(await focusQuestion(page,lesson,1),lesson.materials[1].questions[0]);
      await playMaterial(page);
    } else await (await focusQuestion(page,lesson,1)).getByRole('button',{name:'跳过此题'}).click();
    await submitWorkspace(page);
    const grading=page.getByRole('region',{name:'AI 批改'});
    await expect(grading).toContainText(model);
    await grading.getByRole('button',{name:'批改尚未批改的答案'}).click();
    await expect(grading).toContainText(listening?'2/2':'3/3',{timeout:18000});
    await expect(page.locator('.api-grade-result').first()).toContainText('Verified by isolated client.');
    await page.reload();
    await expect(page.locator('.api-grade-result').first()).toContainText('Verified by isolated client.');
    await expect(grading.getByRole('button',{name:/^选择模型:/})).toContainText(model);
    const handoff=page.locator('.ai-handoff').first();
    await handoff.locator(':scope > summary').click();
    await handoff.getByRole('radio',{name:'点评我的回答'}).check();
    await handoff.getByRole('checkbox',{name:'材料',exact:true}).uncheck();
    await handoff.getByRole('button',{name:new RegExp('发送预览内容并提问.*'+model)}).click();
    const reply='Practice note for '+lesson.skill;
    await expect(handoff.locator('.ai-import .ai-preview')).toContainText(reply,{timeout:14000});
    await handoff.getByRole('button',{name:'保存为笔记',exact:true}).click();
    await expect(handoff).toContainText('反馈已保存为笔记');
    await expect(grading).toContainText(listening?'2/2':'3/3');
    await expect(handoff.getByText(reply,{exact:true})).toHaveCount(1);
  }
  try {
    await page.goto('/writing');
    await page.locator('.writing-empty-create').click();
    await replaceWritingText(page,'SOURCE-ONLY');
    await openWritingPanels(page,'assistant');
    const panel=page.locator('#writing-assistant'),input=panel.locator('.writing-chat-compose textarea');
    await input.fill('Inspect my text');
    await panel.getByRole('button',{name:'助手设置'}).click();
    await panel.getByRole('menuitem',{name:'MCP 服务'}).click();
    const mcpSettings=panel.getByRole('region',{name:'MCP 服务'});
    await expect(mcpSettings.locator('.agent-settings')).toBeVisible();
    await expect(page.locator('dialog.assistant-mcp')).toHaveCount(0);
    await expect(mcpSettings.locator('summary')).toHaveCount(0);
    await expect(card.locator('.sharing-endpoint')).toHaveText('http://127.0.0.1:8787/mcp');
    const codex=await connect('codex');
    // Registering a catalogue must return to the draft with a usable model.
    await expect(mcpSettings).toHaveCount(0,{timeout:11000});
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('Inspect my text');
    await expect(page.locator('dialog.assistant-mcp')).not.toBeVisible();
    const ask=async(text:string)=>{await input.fill(text);await input.press('Enter');};
    const picker=panel.locator('.writing-compose-options .setting-trigger');
    const effort=panel.getByRole('slider',{name:'思考强度'});
    const fast=panel.getByRole('button',{name:'快速模式'});
    await expect(picker).toContainText('codex-fixture');
    await expect(picker).toContainText('Codex · ');
    await expect(panel.getByRole('log')).not.toContainText('Codex read the document.');
    await picker.click();
    await expect(panel.getByRole('option',{name:/not-visible/})).toHaveCount(0);
    await expect(fast).toHaveAttribute('aria-pressed','false');
    await expect(effort).toHaveAttribute('max','5');
    await expect(panel.locator('.writing-effort-stops span')).toHaveCount(6);
    await expect(effort).toHaveAttribute('title','低 · 中 · 高 · 很高 · 最高 · 极致');
    await effort.press('End');
    await expect(effort).toHaveAttribute('aria-valuetext','极致');
    await fast.click();
    await expect(fast).toHaveAttribute('aria-pressed','true');
    await page.keyboard.press('Escape');
    await input.press('Enter');
    await expect(panel.getByRole('log')).toContainText('Codex read the document.',{timeout:16000});
    await picker.click();
    await fast.click();
    await expect(fast).toHaveAttribute('aria-pressed','false');
    await panel.locator('.writing-effort-reset').click();
    await expect(effort).toHaveAttribute('aria-valuetext',/默认/);
    await page.keyboard.press('Escape');
    const png=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      canvas.getContext('2d')!.fillRect(0,0,20,20);
      return canvas.toDataURL().split(',')[1];
    }),'base64');
    await panel.locator('.writing-attach input').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:png});
    await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
    await ask('Read this image');
    await expect(panel.getByRole('log')).toContainText('Received PNG.',{timeout:16000});
    await ask('Test cancellation');
    await expect.poll(()=>readFile(join(directory,'running'),'utf8').catch(()=>''),{timeout:15000}).toBe('started');
    await panel.getByRole('button',{name:'停止',exact:true}).click();
    await expect.poll(()=>events.join(''),{timeout:10000}).toContain('Cancelled.');
    await ask('Test access failure');
    await expect(panel.getByRole('alert')).toContainText('Agent 未返回结果',{timeout:16000});
    await expect(panel.getByRole('log')).not.toContainText('Late completion.');
    expect(events.join('')).not.toMatch(/SOURCE-|modelAnswer|Watch|Inspect my text/);
    // The same connection and exact model must work across all three surfaces,
    // without opening settings, adding a key, or making another invitation.
    await grade(false);
    await grade(true);
    await page.goto(settings);
    await page.getByRole('button',{name:/^全局默认模型: codex-fixture/}).waitFor();
    if (!await card.evaluate(el=>(el as HTMLDetailsElement).open)) await card.locator('summary').click();
    await expect(card).toContainText('Codex · ');
    await expect(card).toContainText('助手侧栏、阅读和听力批改均已选用此模型');
    await page.getByRole('button',{name:/^阅读:/}).click();
    await page.getByRole('option',{name:/codex-fixture/}).click();
    const claude=await connect('claude_code');
    const select=card.getByRole('button',{name:/^外部 Agent(?::|$)/});
    await expect(select).toBeVisible({timeout:12000});
    await expect(select).toContainText('Claude Code · ');
    await expect(card.getByRole('button',{name:/^选择模型(?::|$)/})).toContainText('claude-fixture');
    await page.getByRole('button',{name:/^全局默认模型: claude-fixture/}).waitFor();
    await expect(page.getByRole('button',{name:/^阅读: codex-fixture/})).toBeVisible();
    await card.getByRole('button',{name:'同时用于助手侧栏和阅读、听力批改'}).click();
    await expect(card).toContainText('助手侧栏、阅读和听力批改均已选用此模型');
    await expect(page.getByRole('button',{name:/^阅读: 使用全局默认模型/})).toBeVisible();
    await page.goto('/writing');
    await openWritingPanels(page,'assistant');
    await expect(picker).toContainText('claude-fixture');
    await picker.click();
    await expect(effort).toBeVisible();
    await expect(effort).toHaveAttribute('max','1');
    await expect(panel.locator('.writing-effort-stops span')).toHaveCount(2);
    await expect(effort).toHaveAttribute('aria-valuetext','默认');
    await expect(fast).toHaveCount(0);
    await effort.press('End');
    await expect(effort).toHaveAttribute('aria-valuetext','中');
    await page.keyboard.press('Escape');
    const failures=()=>events.join('').split('Model failed.').length-1;
    for (const prompt of ['Test malformed event','Test invalid text']) {
      const before=failures();
      await ask(prompt);
      await expect.poll(failures,{timeout:16000}).toBe(before+1);
      await expect(panel.getByRole('alert')).toContainText('Agent 未返回结果');
      expect(claude.exitCode).toBeNull();
    }
    await ask('Check current options');
    await expect(panel.getByRole('log')).toContainText('Claude received medium effort.',{timeout:16000});
    await page.setViewportSize({width:390,height:844});
    await grade(true,'claude-fixture');
    await page.goto(settings);
    if (!await card.evaluate(el=>(el as HTMLDetailsElement).open)) await card.locator('summary').click();
    await card.getByRole('button',{name:'断开连接'}).click();
    await expect(card.getByRole('button',{name:'连接',exact:true})).toBeVisible();
    await card.getByRole('button',{name:'连接',exact:true}).click();
    await expect(card).toContainText('Codex · ');
    await expect(select).toHaveCount(0);
    await expect(page.getByRole('button',{name:/^全局默认模型: codex-fixture/})).toBeVisible();
    await card.getByRole('button',{name:'断开连接'}).click();
    await expect(card.getByRole('button',{name:'连接',exact:true})).toBeVisible();
    await expect.poll(()=>[codex.exitCode,claude.exitCode].every(code=>code!==null),{timeout:24000}).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    for(const child of clients) if(child.exitCode===null) child.kill('SIGINT');
    await Promise.all(clients.filter(c=>c.exitCode===null && c.signalCode===null).map(child=>new Promise<void>(resolve=>{
      const timer=setTimeout(()=>child.kill('SIGKILL'),5000);
      child.once('exit',()=>{clearTimeout(timer);resolve();});
    })));
    await rm(directory,{recursive:true,force:true});
  }
});
