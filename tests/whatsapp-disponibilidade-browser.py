from playwright.sync_api import sync_playwright, expect
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading, pathlib, os, json

os.chdir(pathlib.Path(__file__).resolve().parents[1])
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'

with sync_playwright() as p:
    chrome = os.environ.get('CJ24_TEST_CHROME')
    browser = p.chromium.launch(**({'executable_path': chrome} if chrome else {}), args=['--no-sandbox'])
    for width,height in [(320,568),(390,844),(1280,900)]:
        ctx = browser.new_context(viewport={'width':width,'height':height})
        ctx.add_init_script("localStorage.setItem('esp_token','fixture-only');localStorage.setItem('token','fixture-only')")
        prefs = {'email':True,'whatsapp':True,'push':False}
        sandbox_prefs = {'email':True,'whatsapp':True,'push':False}
        available = {'email':True,'whatsapp':False,'push':False}
        writes=[]; unexpected=[]
        def route(r):
            u=r.request.url
            if u.startswith(base): return r.continue_()
            if not u.startswith('https://triagem-api.onrender.com/'): return r.abort()
            path=u.split('onrender.com',1)[1].split('?')[0]
            if r.request.method=='OPTIONS': return r.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,PATCH,OPTIONS'})
            if r.request.method=='PATCH':
                payload=json.loads(r.request.post_data)
                writes.append((path,payload))
                if path=='/api/especialista/v4/notificacoes':
                    prefs.update(payload); data={'preferencias':prefs,'disponiveis':available}
                elif path=='/api/admin/especialistas/v4/sandbox/notificacoes':
                    sandbox_prefs.update(payload);data={'preferencias':sandbox_prefs,'disponiveis':{'email':False,'whatsapp':False,'push':False}}
                else:
                    unexpected.append(path);return r.abort()
            elif r.request.method=='GET':
                data={
                    '/api/especialista/me':{'especialista':{'v4_credenciado':True,'nome_exibicao':'Dra. Exemplo','crm':'00000','uf':'MA','rqe':'0000','especialidade':'psiquiatria','disponibilidade':[]}},
                    '/api/especialista/consultas':{'consultas':[]},
                    '/api/especialista/v4/solicitacoes':{'solicitacoes':[],'slots':[],'ofertas':[]},
                    '/api/especialista/v4/ganhos':{'ganhos':[]},
                    '/api/especialista/v4/agenda':{'disponibilidade':[],'dias_bloqueados':[]},
                    '/api/especialista/v4/agenda/completa':{'horarios':[]},
                    '/api/especialista/v4/notificacoes':{'preferencias':prefs,'disponiveis':available},
                    '/api/admin/especialistas/v4-onboarding':{'liberado':True},
                    '/api/admin/especialistas':{'especialistas':[]},
                    '/api/admin/especialistas/solicitacoes':{'solicitacoes':[]},
                    '/api/admin/especialistas/v4/ofertas':{'ofertas':[]},
                    '/api/admin/especialistas/agendamentos':{'agendamentos':[]},
                    '/api/admin/especialistas/v4/sandbox/agenda':{'disponibilidade':[],'disponibilidade_video':[],'dias_bloqueados':[]},
                    '/api/admin/especialistas/v4/sandbox/notificacoes':{'preferencias':sandbox_prefs,'disponiveis':{'email':False,'whatsapp':False,'push':False}},
                    '/api/especialista/v4/onboarding':{'mostrar':False},
                }.get(path,{})
            else:
                unexpected.append(path);return r.abort()
            return r.fulfill(json=data,headers={'access-control-allow-origin':'*'})
        ctx.route('**/*',route)
        page=ctx.new_page()
        def profile():
            page.locator('[data-a=tab][data-v=perfil]').first.click()
            expect(page.locator('#v4-notification-card')).to_be_visible()
            expect(page.locator('[data-notice-pref=email]')).to_have_count(1)
            expect(page.locator('[data-notice-pref=push]')).to_have_count(1)
        page.goto(base+'/panel-v4-real.html')
        profile()
        expect(page.locator('[data-notice-pref=whatsapp]')).to_have_count(0)
        page.evaluate("document.querySelector('[data-notice-pref=email]').click();document.querySelector('[data-a=save-notices]').click()")
        page.get_by_text('Preferências salvas.',exact=True).wait_for()
        assert writes[-1][0]=='/api/especialista/v4/notificacoes' and writes[-1][1]=={"email":False,"push":False}, writes
        assert prefs['whatsapp'] is True
        available['whatsapp']=True
        page.reload()
        profile()
        expect(page.locator('[data-notice-pref=whatsapp]')).to_be_checked()
        page.evaluate("document.querySelector('[data-notice-pref=whatsapp]').click();document.querySelector('[data-a=save-notices]').click()")
        page.get_by_text('Preferências salvas.',exact=True).wait_for()
        assert writes[-1][1]['whatsapp'] is False
        page.goto(base+'/panel-v4-real.html?admin=1')
        page.get_by_role('button',name='Visão do especialista').click()
        profile()
        expect(page.locator('[data-notice-pref=whatsapp]')).to_be_checked()
        expect(page.get_by_text('Apenas simulação · sem envio').first).to_be_visible()
        page.evaluate("document.querySelector('[data-notice-pref=whatsapp]').click();document.querySelector('[data-a=save-notices]').click()")
        page.get_by_text('Preferências de teste salvas. Nenhum aviso enviado.',exact=True).wait_for()
        assert writes[-1][0]=='/api/admin/especialistas/v4/sandbox/notificacoes'
        assert writes[-1][1]['whatsapp'] is False and not unexpected
        assert len(writes)==3
        print(f'{width}x{height}: indisponível oculto, preferência preservada, disponível reaparece, preview mantém simulação, 0 requisições reais: OK')
        ctx.close()
    browser.close()
server.shutdown()

