from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading, pathlib, os, tempfile
os.chdir(pathlib.Path(__file__).resolve().parents[1])
shots=pathlib.Path(tempfile.mkdtemp(prefix='cj24-guia-shots-'))
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0]=='/instrucoes-medicos':
            tail=self.path.partition('?')[2];self.path='/instrucoes-medicos.html'+('?' + tail if tail else '')
        return super().do_GET()
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0), Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    chrome=os.environ.get('CJ24_TEST_CHROME')
    browser=p.chromium.launch(**({'executable_path':chrome} if chrome else {}),args=['--no-sandbox'])
    checks=0
    for width,height in [(320,568),(390,844),(1280,900)]:
        ctx=browser.new_context(viewport={'width':width,'height':height}, reduced_motion='reduce')
        ctx.add_init_script("localStorage.setItem('esp_token','fixture-only');localStorage.setItem('token','fixture-only')")
        api_calls=[]; errors=[]
        def route(r):
            u=r.request.url
            if u.startswith(base): return r.continue_()
            if u.startswith('https://triagem-api.onrender.com/'):
                path=u.split('onrender.com',1)[1].split('?')[0];api_calls.append((r.request.method,path))
                if r.request.method=='OPTIONS': return r.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,OPTIONS'})
                assert r.request.method=='GET'
                data={
                    '/api/especialista/me':{'especialista':{'v4_credenciado':True,'nome_exibicao':'Dra. Exemplo','crm':'00000','uf':'MA','rqe':'0000','especialidade':'psiquiatria','disponibilidade':[]}},
                    '/api/especialista/consultas':{'consultas':[]},
                    '/api/especialista/v4/solicitacoes':{'solicitacoes':[],'slots':[],'ofertas':[]},
                    '/api/especialista/v4/ganhos':{'ganhos':[]},
                    '/api/especialista/v4/agenda':{'disponibilidade':[],'dias_bloqueados':[]},
                    '/api/especialista/v4/notificacoes':{'preferencias':{'email':True,'whatsapp':False,'push':False},'disponiveis':{'email':True,'whatsapp':False,'push':False}},
                    '/api/admin/especialistas/v4-onboarding':{'liberado':True},
                    '/api/admin/especialistas':{'especialistas':[]},
                    '/api/admin/especialistas/solicitacoes':{'solicitacoes':[]},
                    '/api/admin/especialistas/v4/ofertas':{'ofertas':[]},
                    '/api/admin/especialistas/agendamentos':{'agendamentos':[]},
                }.get(path,{})
                return r.fulfill(json=data,headers={'access-control-allow-origin':'*'})
            return r.abort()
        ctx.route('**/*',route)
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/instrucoes-medicos')
        assert page.locator('#guide-general').is_visible() and not page.locator('#guide-specialist').is_visible()
        assert page.locator('#atendimento').inner_text().find('Entrar em plantão')>=0
        page.locator('[data-guide-role=especialista]').click()
        assert page.locator('#guide-specialist').is_visible() and not page.locator('#guide-general').is_visible()
        for label in ['Continuar para agenda','Revisar horários','Aplicar exemplo','Oferecer 14:00','Simular pagamento','Iniciar consulta fictícia','Encerrar exemplo']:
            page.get_by_role('button',name=label,exact=True).click()
        assert page.get_by_text('Tudo pronto!',exact=True).is_visible()
        page.get_by_role('button',name='Recomeçar',exact=True).click()
        assert page.get_by_text('Perfil profissional',exact=True).is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert len(api_calls)==0
        page.screenshot(path=str(shots / f'guide-{width}.png'),full_page=True)
        page.go_back()
        assert page.locator('#guide-general').is_visible()
        page.goto(base+'/panel-v4-real.html')
        trigger=page.get_by_role('button',name='Guia rápido do especialista')
        trigger.wait_for()
        trigger.click()
        drawer=page.locator('#v4-guide-drawer')
        assert drawer.is_visible() and drawer.evaluate('(e)=>e.open')
        iframe=page.frame_locator('.v4-guide-frame')
        assert iframe.locator('#guide-specialist').is_visible()
        assert not iframe.locator('.guide-role').is_visible()
        assert iframe.locator('html').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
        iframe.get_by_role('button',name='Continuar para agenda').click()
        iframe.get_by_role('button',name='Revisar horários').click()
        assert iframe.get_by_text('14:30',exact=True).is_visible()
        page.screenshot(path=str(shots / f'drawer-{width}.png'))
        iframe.locator('#demo-next').press('Escape')
        drawer.wait_for(state='hidden')
        assert trigger.evaluate('(e)=>e===document.activeElement')
        page.locator('.nav [data-v=agenda]').click()
        trigger.wait_for()
        trigger.click()
        assert page.locator('#v4-guide-drawer').is_visible()
        page.get_by_role('button',name='Fechar guia').click()
        assert page.locator('.nav [data-v=agenda]').evaluate('(e)=>e.classList.contains("on")')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert all(method in ['GET','OPTIONS'] for method,_ in api_calls)
        page.goto(base+'/panel-v4-real.html?admin=1')
        page.get_by_role('heading',name='Administração').wait_for()
        assert page.locator('[data-guide-trigger]').count()==0
        assert not errors,errors
        checks+=1
        print(f'{width}x{height}: guia, navegação, demo, painel, gaveta, escape, retorno, admin, 0 mutações: OK')
        ctx.close()
    browser.close()
    print(f'{checks}/3 resoluções passaram; capturas: {shots}')
server.shutdown()
