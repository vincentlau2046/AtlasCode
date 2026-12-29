import os,json,subprocess,tempfile,threading,uuid,sys
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
class Mock(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  self.rfile.read(int(self.headers['content-length']))
  self.server.count+=1
  ask=self.server.count<=self.server.n
  msg=dict(role='assistant',content='done')
  if ask:
   q=dict(question='privateQuestion',header='Choose',options=[dict(label=l,description=l) for l in ['One','Two']],multiSelect=False)
   msg.update(content=None,tool_calls=[dict(id='call-'+str(self.server.count),type='function',function=dict(name='AskUserQuestion',arguments=json.dumps(dict(questions=[q]))))])
  data=dict(id='abc',model='fake-model',object='chat.completion',created=1700000000,choices=[dict(index=0,message=msg,finish_reason='tool_calls' if ask else 'stop')],usage=dict(prompt_tokens=10,completion_tokens=5,total_tokens=15))
  self.send_response(200);self.send_header('Content-type','application/json');self.end_headers();self.wfile.write(json.dumps(data).encode())
server=ThreadingHTTPServer(('127.0.0.1',0),Mock)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
cli=['node',str(Path(sys.argv[1]).resolve())]
uid=lambda:str(uuid.uuid4())
for mode in sys.argv[2:]:
 with tempfile.TemporaryDirectory() as root:
  env=dict(PATH=os.environ['PATH'],HOME=root,ATLAS_CONFIG_DIR=root,CI='1',ATLAS_DISABLE_CRON='1',ATLAS_ENABLE_TASKS='0',ATLAS_MOCK_ON_NONINTERACTIVE='1',TEST_ENABLE_SESSION_PERSISTENCE='1')
  for k in ['OFFICIAL','ASCEND','ATLAS']:env['ATLAS_DISABLE_'+k+'_MARKETPLACE_AUTOINSTALL']='1'
  roles=['premium','fast','small']
  for r in roles:
   for k,v in dict(BASE_URL=url,API_KEY='fake',MODEL='fake-model').items():env['ATLAS_'+r.upper()+'_'+k]=v
  Path(root,'settings.json').write_text(json.dumps(dict(modelRoles={r:dict(models=[dict(model='fake/fake-model')],provider='fake') for r in roles},defaultRole='small',providers=dict(fake=dict(baseURL=url,apiKey='fake',api='openai-completions',defaultContextWindow=128000,defaultMaxTokens=8192,models=[dict(id='fake-model',name='fake-model')])))))
  server.count=0;server.n=2 if mode=='eof' else 1
  t,r=uid(),uid()
  flags=['--web-turn-id',t,'--web-run-id',r,'--ask-diagnostic-version','1','--ask-end-version','1','--ask-consumed-version','1','--turn-record-version','1']
  if mode=='old':flags=[]
  p=subprocess.Popen(cli+['-p','ask','--output-format','stream-json','--verbose','--approval-channel','stream-json','--ask-channel','stream-json']+flags,cwd=root,env=env,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  timer=threading.Timer(40,p.kill);timer.start()
  events=[]; asks=[];result={}
  for line in p.stdout:
   e=json.loads(line)
   if e.get('type')=='ask_user_request':
    asks.append(e['ask_id'])
    if mode=='eof':p.stdin.close()
    else:
     for a in [{},{'privateQuestion':'privateAnswer'}]:
      p.stdin.write(json.dumps(dict(type='ask_user_response',ask_id=e['ask_id'],session_id=e['session_id'],answers=a))+'\n')
     p.stdin.flush()
   if e.get('subtype') in ('ask_user_settled','ask_channel_diagnostic'):events.append(e)
   if e['type']=='result':
    result=e;p.stdin.close()
  p.wait();timer.cancel()
  print(mode,p.returncode,server.count,result.get('subtype'),[e.get('event',e.get('reason')) for e in events],p.stderr.read()[-350:],flush=True)
  assert p.returncode==0 and result['subtype']=='success' and len(asks)==server.n
  if mode=='old':
   assert not events and not Path(root,'turns-v1').exists()
   continue
  sid=result['session_id']
  assert 'private' not in json.dumps(events)
  assert all(e['session_id']==sid and e['turn_id']==t and e['run_id']==r and e['ask_id'] in asks for e in events)
  assert [e['reason'] for e in events if 'reason' in e]==(['stdin_eof']*2 if mode=='eof' else ['answer_consumed'])
  if mode=='eof':assert events[-2]['source_already_closed']
  for run,status in [(r,'completed'),(uid(),'unknown')]:
   a=cli+['turns','get','--session-id',sid,'--turn-id',t,'--run-id',run,'--json','--version-contract','1']
   assert json.loads(subprocess.check_output(a,env=env,cwd=root))['status']==status
