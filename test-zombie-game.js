const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  console.log('🚀 브라우저를 시작합니다...');
  
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  
  const consoleMessages = [];
  const errors = [];
  const failedRequests = [];
  
  page.on('console', msg => {
    const text = msg.text();
    consoleMessages.push({ type: msg.type(), text });
    console.log(`[CONSOLE ${msg.type()}]:`, text);
  });
  
  page.on('pageerror', error => {
    errors.push(error.message);
    console.error('[PAGE ERROR]:', error.message);
  });
  
  page.on('requestfailed', request => {
    const url = request.url();
    const failure = request.failure();
    failedRequests.push({ url, failure });
    console.error('[REQUEST FAILED]:', url, failure ? failure.errorText : '');
  });
  
  page.on('response', response => {
    if (response.status() === 404) {
      console.error('[404 NOT FOUND]:', response.url());
      failedRequests.push({ url: response.url(), status: 404 });
    }
  });

  try {
    console.log('\n📍 Step 1: http://localhost:8080으로 이동합니다...');
    await page.goto('http://localhost:8080', { waitUntil: 'networkidle2', timeout: 10000 });
    
    console.log('\n📸 Step 2: 시작 화면 스크린샷을 찍습니다...');
    await page.screenshot({ path: 'screenshot-1-start-screen.png', fullPage: false });
    console.log('✅ 스크린샷 저장: screenshot-1-start-screen.png');
    
    await wait(1000);
    
    console.log('\n✍️  Step 3: 플레이어 이름을 입력하고 시작 버튼을 클릭합니다...');
    
    const startBtnExists = await page.$('#start-btn');
    if (!startBtnExists) {
      console.log('⚠️  시작 버튼을 찾을 수 없습니다. 페이지 구조를 확인합니다...');
      const bodyHTML = await page.evaluate(() => document.body.innerHTML.substring(0, 500));
      console.log('Body HTML:', bodyHTML);
    }
    
    await page.type('#player-name-input', 'TestPlayer');
    await wait(500);
    
    await page.click('#start-btn');
    console.log('✅ 시작 버튼 클릭 완료');
    
    console.log('⏳ 게임 로딩을 기다립니다 (8초)...');
    await wait(8000);
    
    console.log('\n🖱️  Step 4: 포인터 락을 시뮬레이션합니다 (자동 테스트 환경에서는 실제 락 불가)...');
    console.log('   게임이 로드되었는지 확인합니다...');
    
    const gameInfo = await page.evaluate(() => {
      return {
        gameExists: window.game !== undefined,
        gameKeys: window.game ? Object.keys(window.game) : [],
        canvasExists: !!document.querySelector('canvas'),
        startScreenVisible: !!document.querySelector('#start-screen') && 
                           window.getComputedStyle(document.querySelector('#start-screen')).display !== 'none'
      };
    });
    
    console.log('게임 정보:', JSON.stringify(gameInfo, null, 2));
    
    if (gameInfo.gameExists) {
      console.log('✅ 게임 객체가 로드되었습니다');
    } else {
      console.log('⚠️  게임 객체를 찾을 수 없습니다');
      console.log('   캔버스 존재:', gameInfo.canvasExists);
      console.log('   시작 화면 표시:', gameInfo.startScreenVisible);
    }
    
    if (gameInfo.canvasExists) {
      console.log('🖱️  캔버스를 클릭하여 포인터 락을 시도합니다...');
      await page.click('canvas');
      await wait(2000);
    } else {
      await wait(2000);
    }
    
    console.log('\n⚔️  Step 5: 콘솔 치트를 사용하여 모든 좀비를 제거합니다...');
    
    let attempts = 0;
    let zombiesKilled = 0;
    
    while (attempts < 10) {
      const result = await page.evaluate(() => {
        if (window.game && window.game.zombieMgr && window.game.zombieMgr.zombies) {
          const zombieCount = window.game.zombieMgr.zombies.length;
          if (zombieCount > 0) {
            window.game.zombieMgr.zombies.forEach(z => z.takeDamage(9999));
            return { killed: zombieCount, success: true };
          }
          return { killed: 0, success: true, noZombies: true };
        }
        return { killed: 0, success: false };
      });
      
      if (result.success) {
        zombiesKilled = result.killed;
        if (result.noZombies) {
          console.log(`✅ ${zombiesKilled}마리의 좀비를 제거했습니다 (현재 좀비 없음)`);
        } else {
          console.log(`✅ ${zombiesKilled}마리의 좀비를 제거했습니다`);
        }
        break;
      }
      
      attempts++;
      console.log(`⏳ 게임 로딩 대기 중... (시도 ${attempts}/10)`);
      await wait(2000);
    }
    
    if (attempts === 10) {
      console.log('⚠️  게임이 완전히 로드되지 않았습니다');
    }
    
    console.log('\n⏳ 좀비 사망 처리 대기 (3초)...');
    await wait(3000);
    
    console.log('\n⏳ Wave 1 종료를 기다립니다...');
    
    let waveCheckCount = 0;
    let waveCleared = false;
    
    while (waveCheckCount < 20 && !waveCleared) {
      await wait(2000);
      waveCheckCount++;
      
      const waveStatus = await page.evaluate(() => {
        if (!window.game || !window.game.waveMgr) return null;
        return {
          currentWave: window.game.waveMgr.currentWave,
          waveState: window.game.waveMgr.state,
          zombieCount: window.game.zombieMgr ? window.game.zombieMgr.zombies.length : 0,
          zombieMgrCount: window.game.zombieMgr ? window.game.zombieMgr.count : 0,
          skyColor: window.game.scene.background ? '#' + window.game.scene.background.getHexString() : null,
          skyT: window.game._skyT
        };
      });
      
      if (waveStatus) {
        console.log(`  체크 ${waveCheckCount}: Wave ${waveStatus.currentWave}, Active: ${waveStatus.waveActive}, Zombies: ${waveStatus.zombieCount}, Sky: ${waveStatus.skyColor}`);
        
        if (waveStatus.currentWave >= 2 || (!waveStatus.waveActive && waveStatus.currentWave === 1)) {
          waveCleared = true;
          console.log('✅ Wave 1 클리어 확인!');
        }
      }
    }
    
    console.log('\n⏳ 하늘 색상 전환 대기 (5초)...');
    await wait(5000);
    
    console.log('\n🌅 Step 6-7: Wave 1 종료 후 하늘 색상을 확인합니다...');
    
    const skyInfo = await page.evaluate(() => {
      const result = {
        skyExists: false,
        skyColor: null,
        skyColorHex: null,
        currentWave: null,
        gameState: null
      };
      
      if (window.game) {
        result.gameState = 'game object exists';
        
        if (window.game.currentWave !== undefined) {
          result.currentWave = window.game.currentWave;
        }
        
        if (window.game.scene && window.game.scene.background) {
          result.skyExists = true;
          const bg = window.game.scene.background;
          
          if (bg.isColor) {
            result.skyColor = `rgb(${Math.round(bg.r * 255)}, ${Math.round(bg.g * 255)}, ${Math.round(bg.b * 255)})`;
            result.skyColorHex = '#' + bg.getHexString();
          }
        }
      }
      
      return result;
    });
    
    console.log('\n📊 하늘 정보:');
    console.log('  - 하늘 존재:', skyInfo.skyExists);
    console.log('  - 하늘 색상 (RGB):', skyInfo.skyColor);
    console.log('  - 하늘 색상 (HEX):', skyInfo.skyColorHex);
    console.log('  - 현재 웨이브:', skyInfo.currentWave);
    console.log('  - 게임 상태:', skyInfo.gameState);
    
    await page.screenshot({ path: 'screenshot-2-after-wave1.png', fullPage: false });
    console.log('\n✅ Wave 1 후 스크린샷 저장: screenshot-2-after-wave1.png');
    
    console.log('\n📋 실패한 요청:');
    if (failedRequests.length > 0) {
      failedRequests.forEach((req, i) => {
        console.log(`  ${i + 1}. ${req.url}`);
        if (req.failure) console.log(`     오류: ${req.failure.errorText}`);
        if (req.status) console.log(`     상태: ${req.status}`);
      });
    } else {
      console.log('  ✅ 모든 요청 성공');
    }
    
    console.log('\n📋 JavaScript 오류 요약:');
    if (errors.length > 0) {
      errors.forEach((err, i) => {
        console.log(`  ${i + 1}. ${err}`);
      });
    } else {
      console.log('  ✅ JavaScript 오류 없음');
    }
    
    console.log('\n📋 주요 콘솔 메시지:');
    const importantMessages = consoleMessages.filter(m => 
      m.text.includes('wave') || 
      m.text.includes('Wave') || 
      m.text.includes('sky') ||
      m.text.includes('color') ||
      m.text.includes('error') ||
      m.text.includes('Error')
    );
    
    if (importantMessages.length > 0) {
      importantMessages.forEach((msg, i) => {
        console.log(`  ${i + 1}. [${msg.type}] ${msg.text}`);
      });
    } else {
      console.log('  (wave/sky 관련 메시지 없음)');
    }
    
    const report = {
      skyInfo,
      errors,
      failedRequests,
      timestamp: new Date().toISOString(),
      consoleMessages: importantMessages
    };
    
    fs.writeFileSync('test-report.json', JSON.stringify(report, null, 2));
    console.log('\n✅ 상세 리포트 저장: test-report.json');
    
    console.log('\n⏳ 10초 후 브라우저를 닫습니다...');
    await wait(10000);
    
  } catch (error) {
    console.error('\n❌ 테스트 중 오류 발생:', error.message);
    try {
      if (page && !page.isClosed()) {
        await page.screenshot({ path: 'screenshot-error.png', fullPage: false });
      }
    } catch (screenshotError) {
      console.error('스크린샷 저장 실패:', screenshotError.message);
    }
  } finally {
    try {
      await browser.close();
    } catch (closeError) {
      console.error('브라우저 종료 실패:', closeError.message);
    }
    console.log('\n✅ 테스트 완료');
  }
})();
