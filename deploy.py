import paramiko
import os
import tarfile
import io
import sys
import time

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

HOST     = os.environ['DEPLOY_HOST']
PORT_SSH = int(os.getenv('DEPLOY_PORT_SSH', '22'))
USER     = os.environ['DEPLOY_USER']
PASSWORD = os.environ['DEPLOY_PASSWORD']
APP_DIR  = os.getenv('DEPLOY_APP_DIR', '/var/www/levelfit')
DOMAIN   = os.getenv('DEPLOY_DOMAIN', 'levelfit.life')
BASE     = r'C:\Users\Guilhermy Damasceno\Documents\gym-couple'

INCLUDE       = ['server', 'dist', 'package.json', 'package-lock.json']
EXCLUDE_DIRS  = {'node_modules', '.git', '__pycache__', 'uploads'}
EXCLUDE_FILES = {'deploy.py', '.env'}

def make_tarball():
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:gz') as tar:
        for item in INCLUDE:
            full = os.path.join(BASE, item)
            if not os.path.exists(full):
                print(f'  [skip] {item}')
                continue
            if os.path.isdir(full):
                for root, dirs, files in os.walk(full):
                    dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
                    for f in files:
                        if f in EXCLUDE_FILES:
                            continue
                        fpath = os.path.join(root, f)
                        arcname = os.path.relpath(fpath, BASE).replace('\\', '/')
                        tar.add(fpath, arcname=arcname)
            else:
                arcname = os.path.relpath(full, BASE).replace('\\', '/')
                tar.add(full, arcname=arcname)
    buf.seek(0)
    return buf

def run(ssh, cmd, show=True):
    if show:
        print(f'$ {cmd}')
    _, stdout, stderr = ssh.exec_command(cmd, get_pty=True)
    out = ''
    for line in iter(stdout.readline, ''):
        out += line
        if show:
            try:
                sys.stdout.write(line)
                sys.stdout.flush()
            except Exception:
                pass
    return out.strip()

def runq(ssh, cmd):
    return run(ssh, cmd, show=False)

# ─── Connect ──────────────────────────────────────────────────────────────────
print('=== LevelFit Deploy ===')
print(f'Connecting to {HOST}...')
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, port=PORT_SSH, username=USER, password=PASSWORD, timeout=30)
print('Connected!\n')

# ─── 1. Node.js + npm ─────────────────────────────────────────────────────────
print('[1/7] Node.js + npm...')
node_ok = runq(ssh, 'node --version 2>/dev/null')
npm_ok  = runq(ssh, 'npm --version 2>/dev/null')

if not node_ok.startswith('v') or not npm_ok:
    print('  Installing from NodeSource...')
    runq(ssh, 'apt-get install -y curl ca-certificates 2>&1 | tail -2')
    runq(ssh, 'curl -fsSL https://deb.nodesource.com/setup_20.x | bash - 2>&1 | tail -3')
    runq(ssh, 'apt-get install -y nodejs 2>&1 | tail -3')
    # fallback: install npm from debian if still missing
    npm_ok = runq(ssh, 'npm --version 2>/dev/null')
    if not npm_ok:
        runq(ssh, 'apt-get install -y npm 2>&1 | tail -3')

print(f'  node: {runq(ssh, "node --version")}')
print(f'  npm:  {runq(ssh, "npm --version")}')

# ─── 2. PM2 ───────────────────────────────────────────────────────────────────
print('\n[2/7] PM2...')
if not runq(ssh, 'pm2 --version 2>/dev/null'):
    print('  Installing PM2...')
    run(ssh, 'npm install -g pm2 2>&1 | tail -3')
print(f'  pm2: {runq(ssh, "pm2 --version")}')

# ─── 3. Nginx ─────────────────────────────────────────────────────────────────
print('\n[3/7] Nginx...')
if not runq(ssh, 'which nginx'):
    runq(ssh, 'apt-get install -y nginx 2>&1 | tail -3')

nginx_conf = f"""server {{
    listen 80;
    server_name {DOMAIN} www.{DOMAIN};

    client_max_body_size 20M;

    location /.well-known/acme-challenge/ {{
        root /var/www/certbot;
    }}

    location /uploads/ {{
        alias {APP_DIR}/server/uploads/;
        expires 30d;
    }}

    # SSE endpoint — desabilita buffering para streaming funcionar
    location /api/coach/ {{
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
        chunked_transfer_encoding on;
    }}

    location / {{
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }}
}}
"""
runq(ssh, f"cat > /etc/nginx/sites-available/levelfit << 'NGINXEOF'\n{nginx_conf}\nNGINXEOF")
runq(ssh, 'ln -sf /etc/nginx/sites-available/levelfit /etc/nginx/sites-enabled/levelfit')
runq(ssh, 'rm -f /etc/nginx/sites-enabled/default 2>/dev/null; true')

# api.levelfit.life — SSE proxy_buffering off para coach funcionar
api_conf_check = runq(ssh, 'test -f /etc/nginx/sites-available/api.levelfit.life && echo exists || echo missing')
if 'missing' not in api_conf_check:
    # Atualiza só a parte que não tem SSL (certbot gerencia o bloco 443)
    # Garante proxy_buffering off no bloco /api/coach/ sem sobrescrever certbot
    runq(ssh, r"""python3 -c "
import re, sys
with open('/etc/nginx/sites-available/api.levelfit.life') as f:
    txt = f.read()
coach_block = '''
    # SSE endpoint - sem buffering
    location /api/coach/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
        chunked_transfer_encoding on;
    }
'''
if '/api/coach/' not in txt:
    txt = txt.replace('    location / {', coach_block + '    location / {', 1)
    with open('/etc/nginx/sites-available/api.levelfit.life', 'w') as f:
        f.write(txt)
    print('coach block added')
else:
    print('coach block already present')
" 2>&1""")

runq(ssh, 'nginx -t && systemctl reload nginx || systemctl restart nginx')
print('  Nginx configured for levelfit.life')

# ─── 4. Upload app ────────────────────────────────────────────────────────────
print('\n[4/7] Uploading app...')
runq(ssh, f'mkdir -p {APP_DIR}/server/uploads')
tarball = make_tarball()
sz = tarball.seek(0, 2); tarball.seek(0)
print(f'  Tarball: {sz/1024:.1f} KB')
sftp = ssh.open_sftp()
sftp.putfo(tarball, f'{APP_DIR}/deploy.tar.gz')
sftp.close()
print('  Upload done!')

# ─── 5. Extract + install deps ────────────────────────────────────────────────
print('\n[5/7] Extracting & installing dependencies...')
run(ssh, f'cd {APP_DIR} && tar -xzf deploy.tar.gz && rm deploy.tar.gz')
run(ssh, f'cd {APP_DIR} && npm install --omit=dev 2>&1 | tail -5')

# Preserve existing DB and uploads
runq(ssh, f'mkdir -p {APP_DIR}/server/uploads')

# Write .env — values pulled from local env at deploy time
NODE_ENV = os.getenv('DEPLOY_NODE_ENV', 'production')
PORT = os.getenv('DEPLOY_PORT', '3001')
JWT_SECRET = os.environ['DEPLOY_JWT_SECRET']
ANTHROPIC_API_KEY = os.environ['ANTHROPIC_API_KEY']
runq(ssh, f"""cat > {APP_DIR}/.env << 'ENVEOF'
NODE_ENV={NODE_ENV}
PORT={PORT}
JWT_SECRET={JWT_SECRET}
ANTHROPIC_API_KEY={ANTHROPIC_API_KEY}
ENVEOF
""")

# ─── 6. Start/restart PM2 ─────────────────────────────────────────────────────
print('\n[6/7] Starting app with PM2...')
runq(ssh, 'pm2 stop levelfit 2>/dev/null; pm2 delete levelfit 2>/dev/null; true')
run(ssh, f'cd {APP_DIR} && NODE_ENV=production pm2 start server/index.js --name levelfit --restart-delay=3000 --max-memory-restart 300M')
run(ssh, 'pm2 save')

# Auto-start on reboot
startup_cmd = runq(ssh, 'pm2 startup systemd -u root --hp /root 2>/dev/null | grep "sudo env"')
if startup_cmd.strip():
    runq(ssh, startup_cmd.strip())

time.sleep(3)
health = runq(ssh, 'curl -s http://localhost:3001/api/health')
print(f'  Health check: {health}')

# ─── 7. SSL with Certbot ──────────────────────────────────────────────────────
print('\n[7/7] SSL (Let\'s Encrypt)...')
# Check if domain resolves to this server
dns_ip = runq(ssh, f'dig +short {DOMAIN} 2>/dev/null || host {DOMAIN} 2>/dev/null | grep "has address" | awk \'{{print $NF}}\'')
print(f'  {DOMAIN} resolves to: {dns_ip.strip() or "unknown"}')

cert_exists = runq(ssh, f'test -f /etc/letsencrypt/live/{DOMAIN}/fullchain.pem && echo yes || echo no')
if cert_exists.strip() == 'yes':
    print('  Certificate already exists, renewing if needed...')
    runq(ssh, 'certbot renew --quiet')
else:
    # Install certbot
    if not runq(ssh, 'which certbot'):
        runq(ssh, 'apt-get install -y certbot python3-certbot-nginx 2>&1 | tail -3')

    print('  Requesting certificate...')
    cert_result = run(ssh, f'certbot --nginx -d {DOMAIN} -d www.{DOMAIN} --non-interactive --agree-tos --email admin@{DOMAIN} --redirect 2>&1')

    if 'Congratulations' in cert_result or 'Successfully' in cert_result:
        print('  SSL certificate installed!')
    else:
        print('  SSL not set up (DNS may not point to this server yet)')
        print(f'  Run manually later: certbot --nginx -d {DOMAIN} -d www.{DOMAIN}')

# Final status
print('\n' + '='*40)
run(ssh, 'pm2 status')
print('='*40)
print(f'\nDeploy concluido!')
print(f'  HTTP:  http://{HOST}:3001')
print(f'  Site:  https://{DOMAIN}')
print(f'\nPara redeploy rapido, basta rodar: python deploy.py')

ssh.close()
