"""Verify live ClamAV scanning and encrypted attachment round-trips on local Docker.

Requires DEMO_TRACKING_NUMBER and DEMO_SECRET_CODE; writes synthetic data only.
The rejected payload contains the harmless, standard EICAR antivirus test signature.
"""
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlparse

base = os.environ.get('DEMO_BASE_URL', 'http://127.0.0.1:8081')
assert urlparse(base).hostname in ('localhost', '127.0.0.1', '::1'), 'Use a local test stack'

def send(method, path, body=None, token=None, content_type='application/json', status=200):
    if body is not None and content_type == 'application/json':
        body = json.dumps(body).encode()
    headers = {'Content-Type': content_type}
    if token: headers['Authorization'] = 'Bearer ' + token
    request = Request(base + path, data=body, headers=headers, method=method)
    try:
        with urlopen(request, timeout=60) as response:
            result, raw = response.status, response.read()
    except HTTPError as error:
        result, raw = error.code, error.read()
    assert result == status, f'{method} {path}: HTTP {result}, expected {status}'
    return json.loads(raw) if raw and content_type == 'application/json' else raw

def pdf():
    stream = b'BT /F1 16 Tf 50 740 Td (Synthetic Tawassol attachment - local test only) Tj ET'
    objects = [b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream']
    result = b'%PDF-1.4\n'
    offsets = [0]
    for index, obj in enumerate(objects, 1):
        offsets.append(len(result))
        result += f'{index} 0 obj\n'.encode() + obj + b'\nendobj\n'
    xref = len(result)
    result += b'xref\n0 6\n0000000000 65535 f \n'
    result += b''.join(f'{offset:010d} 00000 n \n'.encode() for offset in offsets[1:])
    return result + f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode()

session = send('POST', '/api/student/sessions', {
    'trackingNumber': os.environ['DEMO_TRACKING_NUMBER'], 'secretCode': os.environ['DEMO_SECRET_CODE']})
token = session['token']
original = pdf()
Path('tmp').mkdir(exist_ok=True)
Path('tmp/demo-attachment.pdf').write_bytes(original)
raw = send('POST', '/api/student/attachments', original, token, 'application/pdf', 201)
attachment = json.loads(raw)
downloaded = send('GET', '/api/student/attachments/' + attachment['id'], token=token, content_type='application/pdf')
assert downloaded == original, 'Downloaded bytes differ from uploaded PDF'
before = send('GET', '/api/student/attachments', token=token)
test_signature = br'X5O!P%@AP[4\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
rejected = send('POST', '/api/student/attachments', b'%PDF-1.4\n' + test_signature + b'\n%%EOF',
    token, 'application/pdf', 400)
assert 'الأمان' in json.loads(rejected)['title'], 'Rejection did not come from the malware scanner'
after = send('GET', '/api/student/attachments', token=token)
assert len(before) == len(after), 'Rejected attachment was persisted'
send('POST', '/api/sessions/logout', token=token, status=204)
print('Live ClamAV passed: clean PDF accepted, downloaded bytes match, EICAR signature blocked.')
