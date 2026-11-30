#!/bin/bash
# Stamp version into index.html, sw.js. Usage: ./build.sh  (from chats/)
set -e; cd "$(dirname "$0")"
V=$(date -u +%Y%m%d%H%M%S)
python3 - "$V" <<'P'
import sys,re
v=sys.argv[1]
s=open('index.html').read(); s=re.sub(r'(\?v=)[0-9A-Z_]+', r'\g<1>'+v, s); s=re.sub(r'(build )[0-9A-Z_]+', r'\g<1>'+v, s); open('index.html','w').write(s)
open('sw.js','w').write(open('sw.template.js').read().replace('__V__',v))
P
echo "built $V"
