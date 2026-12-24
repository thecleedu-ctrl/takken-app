# 아이폰 / 아이패드에서 쓰기

## 방법 1. 완전 오프라인 (Mac도 인터넷도 필요 없음) - 권장
앱이 `file://` 로도 돌아가도록 만들어 두었습니다(데이터를 `data/*.js` 로도 넣어 둠). Safari는 로컬 HTML 폴더를 열지 못하므로, 무료 앱 **Documents by Readdle** 를 씁니다.
1. App Store에서 Documents by Readdle 설치.
2. `takken_app.zip` 을 AirDrop 또는 iCloud Drive로 아이폰에 옮깁니다(약 110MB).
3. 파일 앱에서 zip을 탭하면 `takken_app` 폴더로 풀립니다.
4. Documents 앱에서 `takken_app` 폴더를 가져오기(파일 앱 > 공유 > Documents 로 복사)한 뒤 `index.html` 을 탭합니다.
5. 학습 기록은 그 앱 안의 브라우저 저장소에 저장됩니다. 앱을 삭제하면 사라지니, 가끔 "기록" 탭의 JSON 백업을 받아 두세요.
※ 이 경로는 제 쪽에서 실제 아이폰으로는 테스트하지 못했습니다(브라우저에서 `file://` 방식과 같은 읽기 경로만 확인).

## 방법 2. Mac에서 서버 켜고 접속 (같은 Wi-Fi)
1. Mac에서 `serve.command` 더블클릭(처음엔 우클릭 > 열기).
2. 터미널에 나온 `http://<Mac IP>:8000` 을 아이폰 Safari에서 엽니다.
3. 공유 버튼 > "홈 화면에 추가"로 앱처럼 쓸 수 있지만, 서버가 켜져 있어야 합니다. (http 라서 오프라인 캐시는 동작하지 않습니다.)

## 방법 3. HTTPS 호스팅 + 홈 화면에 추가 (가장 편함)
GitHub Pages, Netlify, Cloudflare Pages 같은 곳에 `takken_app` 폴더를 올리면 HTTPS 주소가 생기고, 아이폰에서 홈 화면에 추가하면 처음 한 번 받은 뒤 오프라인으로 동작합니다(서비스 워커). 공개 URL이 되므로 올리기 전에 정해 주세요.
