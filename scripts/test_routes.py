import urllib.request
import urllib.error

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener = urllib.request.build_opener(NoRedirect)

routes_200 = ['/', '/download', '/features', '/guide', '/about']
for r in routes_200:
    resp = urllib.request.urlopen(f'http://localhost:3000{r}')
    print(f'{r:15} -> {resp.status} OK ({len(resp.read())} bytes)')

redirects_301 = ['/guide.html', '/download.html', '/features.html', '/about.html', '/index.html']
for r in redirects_301:
    try:
        opener.open(f'http://localhost:3000{r}')
        print(f'{r:15} -> Error: did not redirect!')
    except urllib.error.HTTPError as e:
        loc = e.headers.get('Location')
        print(f'{r:15} -> {e.code} Redirected to: {loc}')

