#!/bin/bash
# 같은 Wi-Fi의 아이폰/아이패드에서 접속할 수 있게 Mac에서 앱을 띄웁니다. 종료: Ctrl+C
cd "$(dirname "$0")"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
echo "Mac:        http://localhost:8000"
[ -n "$IP" ] && echo "iPhone/iPad: http://$IP:8000   (같은 Wi-Fi에서 Safari로 열기)"
python3 -m http.server 8000 --bind 0.0.0.0
