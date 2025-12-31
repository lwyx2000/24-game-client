<template>
  <n-config-provider>
    <n-message-provider>
      <n-dialog-provider>
        <div class="main-container" :class="{
          'shake-screen': isShaking,
          'victory-glow': isMatchSettled && isRankFirst,
          'defeat-gray': isMatchSettled && !isRankFirst
        }">

          <!-- === 1. 顶部导航栏 === -->
          <n-card size="small" class="nav-bar">
            <n-space justify="space-between" align="center">
              <n-space align="center">
                <!-- 双击图标进入管理后台 -->
                <span class="poker-icon" @dblclick="showAdmin = !showAdmin" style="cursor: help;">♠️</span>
                <span class="game-title">24点精英竞技</span>

                <n-button v-if="!isOfflineMode" size="tiny" quaternary circle
                  @click="showAdmin = !showAdmin">⚙️</n-button>
                <n-divider vertical />

                <!-- 顶部显示当前昵称 -->
                <n-tag quaternary round type="primary" size="small" v-if="playerName && !isOfflineMode">👤 {{ playerName
                  }}</n-tag>

                <!-- 服务器地址 -->
                <n-text depth="3" v-if="!isOfflineMode" class="server-info">
                  <n-badge dot :type="connectionStatus === 'connected' ? 'success' : 'error'" /> {{ serverUrl }}
                </n-text>
              </n-space>

              <n-space align="center">
                <n-tag round :type="isFinished ? 'success' : 'info'" size="small">
                  {{ isFinished ? '挑战达成' : '进度: ' + currentRound + ' / ' + maxRounds }}
                </n-tag>
                <n-switch :value="isOfflineMode" size="small" @update:value="onModeSwitchRequest">
                  <template #checked>单机</template>
                  <template #unchecked>联机</template>
                </n-switch>
              </n-space>
            </n-space>
          </n-card>

          <!-- === 2. 联机设置/登录弹窗 === -->
          <n-modal v-model:show="showLoginModal" :mask-closable="false">
            <n-card style="width: 350px" :title="isFirstUser ? '发起竞技赛项' : '加入竞技场'" :bordered="false" size="huge"
              role="dialog">
              <n-space vertical size="large">
                <n-space vertical size="small">
                  <n-text depth="3">设置您的竞技昵称：</n-text>
                  <n-input-group>
                    <n-input v-model:value="playerName" placeholder="昵称" maxlength="10"
                      @keydown.enter="handleJoinManual" />
                    <n-button ghost @click="refreshName">🎲</n-button>
                  </n-input-group>
                </n-space>
                <n-space vertical size="small" v-if="isFirstUser">
                  <n-text depth="3">设置本场总局数 (1-50)：</n-text>
                  <n-input-number v-model:value="totalRoundsSetting" :min="1" :max="50" style="width: 100%" />
                </n-space>
                <n-button type="primary" block size="large" @click="handleJoinManual"
                  :loading="connectionStatus === 'connecting'">🚀 进入竞技</n-button>
                <n-button quaternary block @click="cancelJoin">返回单机模式</n-button>
              </n-space>
            </n-card>
          </n-modal>

          <!-- === 3. 管理员后台面板 === -->
          <n-modal v-model:show="showAdmin">
            <n-card style="width: 90%; max-width: 800px" title="🛠️ 后台实时监控" :bordered="false" size="huge">
              <template #header-extra><n-button type="error" ghost @click="adminResetGame">全局重置</n-button></template>
              <n-tabs type="line" animated>
                <n-tab-pane name="u" tab="玩家列表">
                  <n-table size="small" :single-line="false">
                    <thead>
                      <tr>
                        <th>昵称</th>
                        <th>进度</th>
                        <th>胜场</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="p in Object.values(players)" :key="p.userId">
                        <td>{{ p.name }}</td>
                        <td>{{ p.completedRounds }}/{{ maxRounds }}</td>
                        <td>{{ p.correctCount }}</td>
                        <td><n-button type="error" size="tiny" @click="adminKickUser(p.userId)">踢出</n-button></td>
                      </tr>
                    </tbody>
                  </n-table>
                </n-tab-pane>
                <n-tab-pane name="p" tab="赛项题目">
                  <n-list small bordered><n-list-item v-for="(item, idx) in adminPuzzles" :key="idx">第 {{ idx + 1 }} 题:
                      {{
                        item.cards.join(', ') }} | 解: {{ item.solution }}</n-list-item></n-list>
                </n-tab-pane>
              </n-tabs>
            </n-card>
          </n-modal>

          <!-- === 4. 主内容布局 === -->
          <n-grid :cols="24" :x-gap="16" :y-gap="16" item-responsive responsive="screen">
            <n-gi :span="24" :m="17" :l="18">
              <n-card class="game-board" :bordered="false" content-style="padding: 0;">
                <div class="game-header">
                  <n-tag v-if="isPlaying" type="success" size="large" round ghost>⏱️ 本题计时: {{ timerValue }}s</n-tag>
                  <n-text v-else-if="isMatchSettled" :type="isRankFirst ? 'success' : 'default'" strong>
                    {{ isRankFirst ? '🏆 冠军！你是全场第一名！' : '🏁 比赛已结束' }}
                  </n-text>
                  <n-text v-else-if="isFinished" depth="3">🏁 已完赛，等待其他选手中...</n-text>
                  <n-text v-else depth="3">
                    <span v-if="!isOfflineMode && onlinePlayerCount < 2">等待其他玩家加入 ({{ onlinePlayerCount }}/2)</span>
                    <span v-else-if="!isOfflineMode">{{ myPlayer?.isReady ? '等待他人准备...' : '点击 [准备比赛] 以同步开始' }}</span>
                    <span v-else>单机练习模式</span>
                  </n-text>
                </div>

                <!-- 真实扑克牌展示区 -->
                <div class="table-area">
                  <div class="cards-container" v-if="currentCards.length > 0 && !isFinished">
                    <div v-for="(num, index) in currentCards" :key="index" class="poker-card"
                      :class="[getCardClass(num), isRed(index) ? 'red' : 'black']" @click="appendCard(num)">
                      <div class="card-corner top-left">
                        <div class="val">{{ displayCard(num) }}</div>
                        <div class="suit-mini">{{ displaySuit(index) }}</div>
                      </div>
                      <div class="card-center-zone">
                        <div v-if="num <= 10" class="main-suit-big">{{ displaySuit(index) }}</div>
                        <div v-else class="face-emoji-big">{{ getFaceEmoji(num) }}</div>
                      </div>
                      <div class="card-corner bottom-right">
                        <div class="val">{{ displayCard(num) }}</div>
                        <div class="suit-mini">{{ displaySuit(index) }}</div>
                      </div>
                    </div>
                  </div>
                  <!-- 结算面板 -->
                  <div v-else-if="isFinished || isMatchSettled" class="finished-summary-box">
                    <n-result :status="isRankFirst && isMatchSettled ? 'success' : 'info'"
                      :title="isMatchSettled ? '本场赛项结算完成' : '个人冲刺达成'"
                      :description="'我的胜场: ' + (myPlayer?.correctCount || 0) + ' | 累计耗时: ' + (myPlayer?.totalTime || 0).toFixed(1) + 's'">
                      <template #footer><n-button v-if="isMatchSettled" type="warning"
                          @click="resetGame">重新开始</n-button></template>
                    </n-result>
                  </div>
                  <n-empty v-else description="题目均确保必有解且中间值非负" />
                </div>

                <div class="control-area">
                  <div class="input-wrapper"><n-input v-model:value="inputExpression" placeholder="利用卡片计算得到24" readonly
                      size="large" class="large-text-input" /></div>

                  <!-- 键盘区 -->
                  <div class="keypad-area" v-if="isPlaying && !isSubmitting && !isFinished">
                    <n-grid :x-gap="10" :y-gap="10" :cols="4">
                      <n-gi v-for="op in ['+', '-', '*', '/']" :key="op"><n-button block strong type="primary"
                          size="large" @click="appendOp(op)" class="rect-btn">{{ op === '*' ? '×' : (op === '/' ? '÷' :
                            op)
                          }}</n-button></n-gi>
                      <n-gi><n-button block secondary size="large" @click="appendOp('(')"
                          class="rect-btn">(</n-button></n-gi>
                      <n-gi><n-button block secondary size="large" @click="appendOp(')')"
                          class="rect-btn">)</n-button></n-gi>
                      <n-gi><n-button block type="warning" ghost size="large" @click="backspace"
                          class="rect-btn">⌫</n-button></n-gi>
                      <n-gi><n-button block type="error" ghost size="large" @click="clearInput"
                          class="rect-btn">C</n-button></n-gi>
                    </n-grid>
                  </div>

                  <!-- 操作按钮栏 (间距优化 + 逻辑优化) -->
                  <div class="action-btn-container">
                    <div class="btn-group">
                      <!-- 仅在未开始且未结束时显示准备/练习按钮 -->
                      <template v-if="!isFinished && !isMatchSettled">
                        <n-button v-if="!isOfflineMode && !isPlaying && (!gameHasStarted || allPlayersFinished)" :type="myPlayer?.isReady ? 'success' : 'primary'"
                          size="large" @click="toggleReady" class="adaptive-btn">
                          {{ myPlayer?.isReady ? '取消准备' : '准备比赛' }}
                        </n-button>
                        <n-button v-if="isOfflineMode && !isPlaying" type="primary" size="large"
                          @click="handleStartAction" class="adaptive-btn">开始练习</n-button>
                      </template>

                      <!-- 游戏中显示的按钮 -->
                      <template v-if="isPlaying && !isFinished">
                        <n-button quaternary type="error" @click="handleGiveUp" class="side-btn">弃权</n-button>
                        <n-button type="primary" size="large" @click="handleSubmit" :loading="isSubmitting"
                          class="adaptive-btn">提交</n-button>
                        <n-button v-if="isOfflineMode" quaternary type="warning" @click="handleHint"
                          class="side-btn">提示</n-button>
                      </template>

                      <!-- 结束后显示的按钮 -->
                      <n-button v-if="isMatchSettled || (isFinished && isOfflineMode)" type="warning" @click="resetGame"
                        class="adaptive-btn">重新开始</n-button>
                    </div>
                  </div>

                  <div class="feedback-box" v-if="resultMessage || hintText">
                    <n-alert :type="resultType" show-icon><template #header>{{ resultMessage }}</template>
                      <div v-if="hintText" class="hint-text">参考解答：{{ hintText }}</div>
                    </n-alert>
                  </div>
                </div>
              </n-card>

              <!-- 答题历史 -->
              <n-card title="📜 本局答题历史" size="small" style="margin-top: 16px; border-radius: 12px;">
                <n-scrollbar style="max-height: 250px">
                  <n-list hoverable bordered>
                    <n-list-item v-for="(item, idx) in puzzleHistory" :key="idx">
                      <div class="rank-row">
                        <n-space align="center"><n-tag :type="item.isCorrect ? 'success' : 'error'" size="tiny">{{
                          item.isCorrect
                            ? '胜' : '负' }}</n-tag><n-text depth="3">#{{ item.round }}:</n-text><n-text strong>{{
                              item.cards.map(displayCard).join(' ') }}</n-text></n-space>
                        <n-tag size="small" quaternary round>⏱️ {{ item.time }}s</n-tag>
                      </div>
                      <div style="margin-top: 6px; font-size: 13px;"><n-text depth="3">答: </n-text><span>{{
                        item.expression ||
                        '弃权' }}</span><n-divider vertical /><n-text depth="3">参考: </n-text><n-text type="primary">{{
                            item.solution }}</n-text></div>
                    </n-list-item>
                    <n-empty v-if="puzzleHistory.length === 0" description="暂无历史记录" />
                  </n-list>
                </n-scrollbar>
              </n-card>
            </n-gi>

            <!-- 右侧排行榜 (第一名浅红，自己高亮) -->
            <n-gi :span="24" :m="7" :l="6" v-if="!isOfflineMode">
              <n-card title="🏆 赛场实时排行" size="small" class="side-panel">
                <n-scrollbar style="max-height: 600px">
                  <n-list small bordered hoverable>
                    <n-list-item v-for="(p, idx) in sortedPlayers" :key="p.userId"
                      :class="{ 'rank-first-bg': idx === 0 }">
                      <div class="rank-row">
                        <div class="rank-user">
                          <div class="name-container">
                            <span :class="{ 'me-tag': p.userId === myUserId }">{{ idx + 1 }}. {{ p.name }}</span>
                            <n-text v-if="p.userId === myUserId" type="primary" strong class="me-label"> (你)</n-text>
                          </div>
                          <div class="status-tags">
                            <n-tag v-if="p.socketStatus !== 'online'" size="tiny"
                              :type="p.socketStatus === 'timeout' ? 'error' : 'default'">{{ p.socketStatus }}</n-tag>
                            <span class="progress-sub"> 进度: {{ p.completedRounds }}/{{ maxRounds }}</span>
                          </div>
                        </div>
                        <div class="rank-stat">
                          <div class="stat-win"><span class="win-tag">胜</span> {{ p.correctCount }}</div>
                          <div class="stat-time">{{ p.totalTime ? p.totalTime.toFixed(1) : '0.0' }}s</div>
                        </div>
                      </div>
                    </n-list-item>
                  </n-list>
                </n-scrollbar>
              </n-card>
            </n-gi>
          </n-grid>

          <!-- 完赛全屏特效 (延迟判定) -->
          <transition name="fade">
            <div v-if="showResultOverlay" class="result-overlay">
              <div v-if="isRankFirst" class="victory-box">
                <div class="icon">🏆</div>
                <div class="text">冠军诞生</div>
                <div class="sub">太强了，你是本场第一名！</div>
                <n-button type="warning" ghost style="margin-top:20px"
                  @click="showResultOverlay = false">查看赛场详情</n-button>
              </div>
              <div v-else class="defeat-box">
                <div class="icon">🏁</div>
                <div class="text">挑战结束</div>
                <div class="sub">你获得了第 {{ myRank }} 名</div>
                <n-button type="info" ghost class="strong-btn" style="margin-top:20px"
                  @click="showResultOverlay = false">查看赛场详情</n-button>
                <div style="margin-top: 30px;">
                  <n-button type="error" size="large" @click="exitGame">退出游戏</n-button>
                </div>
              </div>
            </div>
          </transition>

          <!-- 5秒倒计时遮罩 -->
          <transition name="fade">
            <div v-if="countdownValue !== null" class="countdown-overlay">
              <div class="countdown-content">
                <div class="countdown-title">全员就绪</div>
                <div class="countdown-num">{{ countdownValue > 0 ? countdownValue : 'GO!' }}</div>
              </div>
            </div>
          </transition>
        </div>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useMessage, useDialog, NTable, NTabs, NTabPane, NPopconfirm, NInputNumber, NBadge, NSpin, NResult } from 'naive-ui';
import { io } from 'socket.io-client';
import confetti from 'canvas-confetti';
import { generateCards, solve24 } from '../utils/gameLogic';

const message = useMessage();
const dialog = useDialog();
const serverUrl = 'http://192.168.3.53:3000';

const myUserId = ref(localStorage.getItem('point24_user_id') || 'u_' + Math.random().toString(36).substr(2, 9));
localStorage.setItem('point24_user_id', myUserId.value);
const playerName = ref(localStorage.getItem('point24_user_name') || '');
const isOfflineMode = ref(localStorage.getItem('point24_last_mode') !== 'online');

const socket = ref(null);
const connectionStatus = ref('disconnected');
const showLoginModal = ref(false);
const isFirstUser = ref(false);
const totalRoundsSetting = ref(10);
const players = ref({});
const countdownValue = ref(null);

const offlineCurrentRound = ref(0); // 单机模式当前进度
const maxRounds = ref(10);
const currentCards = ref([]);
const isPlaying = ref(false);
const isOfflineFinished = ref(false); // 单机模式完成状态
const isMatchSettled = ref(false);
const showResultOverlay = ref(false);
const inputExpression = ref('');
const isSubmitting = ref(false);
const timerValue = ref(0);
const isShaking = ref(false);
const resultMessage = ref('');
const resultType = ref('info');
const hintText = ref('');
const puzzleHistory = ref([]);
const showAdmin = ref(false);
const adminData = ref({});
let timerInterval = null;
let heartbeatInterval = null;
let adminInterval = null;

const myPlayer = computed(() => players.value[myUserId.value]);
const onlinePlayerCount = computed(() => Object.values(players.value).filter(p => p.socketStatus === 'online').length);
const isFinished = computed(() => isOfflineMode.value ? isOfflineFinished.value : (myPlayer.value?.isFinished || false));

// 进度计算：有题目时显示 completedRounds+1，否则显示 completedRounds
const currentRound = computed(() => {
  const base = isOfflineMode.value ? offlineCurrentRound.value : (myPlayer.value?.completedRounds || 0);
  // 有题目且不在比赛结束时显示 +1
  if (currentCards.value.length > 0 && !isMatchSettled.value) {
    return base + 1;
  }
  return base;
});

// 所有在线玩家是否都已完成比赛
const allPlayersFinished = computed(() => {
  const onlinePlayers = Object.values(players.value).filter(p => p.socketStatus === 'online');
  return onlinePlayers.length > 0 && onlinePlayers.every(p => p.isFinished);
});

// 游戏是否已经开始了（有任何玩家有进度）
const gameHasStarted = computed(() => {
  return Object.values(players.value).some(p => p.completedRounds > 0);
});

// 排位逻辑：优先比胜场，全部答对才比耗时
const sortedPlayers = computed(() => {
  return Object.values(players.value).sort((a, b) => {
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (a.correctCount === maxRounds.value && a.correctCount > 0) return a.totalTime - b.totalTime;
    return 0;
  });
});
const isRankFirst = computed(() => sortedPlayers.value[0]?.userId === myUserId.value);
const myRank = computed(() => sortedPlayers.value.findIndex(p => p.userId === myUserId.value) + 1);
const adminPuzzles = computed(() => adminData.value.gameStatus?.sessionPuzzles || []);

const setupSocketListeners = (s) => {
  s.on('connect', () => {
    connectionStatus.value = 'connected';
    if (playerName.value && !isOfflineMode.value && !showLoginModal.value) joinGame(true);
  });
  s.on('room_info', (data) => {
    isFirstUser.value = data.playerCount === 0;
    // 进入联机模式且没起名时弹窗
    if (!isOfflineMode.value && !playerName.value) showLoginModal.value = true;
  });
  s.on('update_players', (data) => { players.value = data; });
  s.on('countdown', (val) => {
    countdownValue.value = val;
    if (val === 0) setTimeout(() => { countdownValue.value = null; }, 1000);
    if (val === null) countdownValue.value = null;
  });
  s.on('race_start', (data) => {
    isOfflineFinished.value = false; isMatchSettled.value = false; showResultOverlay.value = false;
    puzzleHistory.value = []; currentCards.value = data.cards;
    maxRounds.value = data.totalGoal || 10; initRoundState();
  });
  s.on('next_question', (data) => { currentCards.value = data.cards; initRoundState(); });
  s.on('answer_result', ({ isCorrect, msg, solution, questionTime }) => {
    isSubmitting.value = false; resultMessage.value = msg; resultType.value = isCorrect ? 'success' : 'error';
    const sol = solution ? solution.replace(/\*/g, '×').replace(/\//g, '÷') : inputExpression.value;
    puzzleHistory.value.unshift({ round: currentRound.value, cards: [...currentCards.value], isCorrect, expression: inputExpression.value || '弃权', solution: sol, time: questionTime });
    isPlaying.value = false; // 无论对错，都停止当前回合
    currentCards.value = []; // 清空题目，进度会显示为 completedRounds
    if (isCorrect) { confetti({ particleCount: 100 }); }
    else { triggerShake(); if (solution) hintText.value = sol; }
  });
  s.on('game_finished', () => { isPlaying.value = false; currentCards.value = []; clearInterval(timerInterval); });
  // 【核心监听】全局终点线
  s.on('race_over', () => {
    isMatchSettled.value = true; showResultOverlay.value = true;
    if (isRankFirst.value) confetti({ particleCount: 500, spread: 150, origin: { y: 0.6 } });
    else {
      // 非第一名用户默认设置为已准备好
      if (!myPlayer.value?.isReady) {
        socket.value.emit('toggle_ready', myUserId.value);
      }
    }
  });
  s.on('init_sync', (data) => {
    maxRounds.value = data.totalGoal || 10;
    if (data.isStarted) {
      if (data.isFinished) { /* 联机模式下，isFinished 由 myPlayer 决定 */ }
      else if (data.currentCards) { currentCards.value = data.currentCards; initRoundState(); }
    }
  });
  s.on('admin_status_update', (data) => adminData.value = data);
  s.on('kicked_offline', (msg) => { dialog.error({ title: '通知', content: msg, positiveText: '确认', onPositiveClick: () => location.reload() }); });
};

const handleModeChange = (off) => {
  isOfflineMode.value = off; localStorage.setItem('point24_last_mode', off ? 'offline' : 'online');
  if (!off) {
    if (!socket.value) { socket.value = io(serverUrl); setupSocketListeners(socket.value); }
    else socket.value.connect();
    if (!heartbeatInterval) heartbeatInterval = setInterval(() => { if (socket.value?.connected) socket.value.emit('heartbeat', myUserId.value); }, 5000);
    showLoginModal.value = true;
    if (!playerName.value) refreshName();
  } else {
    socket.value?.disconnect(); clearInterval(heartbeatInterval); heartbeatInterval = null; resetLocalState();
  }
};

const onModeSwitchRequest = (off) => {
  if (off === false) handleModeChange(false);
  else dialog.warning({ title: '退出联机', content: '确定退出并切回单机练习吗？进度将被舍弃。', positiveText: '退出', onPositiveClick: () => handleModeChange(true) });
};

const handleJoinManual = () => joinGame(false);
const joinGame = (silent = false) => {
  if (!playerName.value) { if (!silent) message.warning("请输入昵称"); return; }
  localStorage.setItem('point24_user_name', playerName.value);
  socket.value.emit('join', { name: playerName.value, userId: myUserId.value, setTotalRounds: isFirstUser.value ? totalRoundsSetting.value : null });
  if (!silent) showLoginModal.value = false;
};

const cancelJoin = () => { if (socket.value) socket.value.disconnect(); showLoginModal.value = false; isOfflineMode.value = true; resetLocalState(); };
const toggleReady = () => { if (socket.value) socket.value.emit('toggle_ready', myUserId.value); };
const resetLocalState = () => { currentCards.value = []; isPlaying.value = false; offlineCurrentRound.value = 0; isOfflineFinished.value = false; isMatchSettled.value = false; showResultOverlay.value = false; puzzleHistory.value = []; };

const handleSubmit = () => {
  if (!inputExpression.value || isSubmitting.value) return;
  const processed = inputExpression.value.replace(/×/g, '*').replace(/÷/g, '/');
  const left = (processed.match(/\(/g) || []).length; const right = (processed.match(/\)/g) || []).length;
  if (left !== right) return message.warning("括号不匹配");
  isSubmitting.value = true;
  if (isOfflineMode.value) {
    try {
      const res = eval(processed);
      const nums = (processed.match(/\d+/g) || []).map(Number).sort((a, b) => a - b);
      if (JSON.stringify(nums) !== JSON.stringify([...currentCards.value].sort((a, b) => a - b))) { isSubmitting.value = false; return message.error("数字不匹配"); }
      if (Math.abs(res - 24) < 1e-6) {
        resultMessage.value = "正确！"; resultType.value = "success"; confetti({ particleCount: 100 });
        puzzleHistory.value.unshift({ round: currentRound.value, cards: [...currentCards.value], isCorrect: true, expression: inputExpression.value, solution: inputExpression.value, time: timerValue.value });
        isPlaying.value = false; clearInterval(timerInterval);
        if (currentRound.value < 10) setTimeout(handleStartAction, 1500); else { isOfflineFinished.value = true; isMatchSettled.value = true; showResultOverlay.value = true; }
      } else { isSubmitting.value = false; triggerShake(); resultMessage.value = `计算结果: ${res.toFixed(1)}`; resultType.value = "error"; handleHint(); }
    } catch (e) { isSubmitting.value = false; message.error("语法错误"); }
  } else socket.value.emit('submit_answer', { userId: myUserId.value, expression: processed });
};

const handleGiveUp = () => {
  const sol = solve24(currentCards.value);
  if (isOfflineMode.value) {
    puzzleHistory.value.unshift({ round: currentRound.value, cards: [...currentCards.value], isCorrect: false, expression: '弃权', solution: sol, time: timerValue.value });
    handleHint(); isPlaying.value = false; clearInterval(timerInterval);
    if (currentRound.value < 10) setTimeout(handleStartAction, 1500); else { isOfflineFinished.value = true; isMatchSettled.value = true; showResultOverlay.value = true; }
  } else socket.value.emit('give_up', myUserId.value);
};

const handleStartAction = () => { offlineCurrentRound.value++; let cards, sol; do { cards = generateCards(); sol = solve24(cards); } while (!sol || sol === '本局无解'); currentCards.value = cards; initRoundState(); };
const initRoundState = () => { isPlaying.value = true; isSubmitting.value = false; inputExpression.value = ''; resultMessage.value = ''; hintText.value = ''; startTimer(); };
const startTimer = () => { clearInterval(timerInterval); const startTime = Date.now(); timerInterval = setInterval(() => { timerValue.value = ((Date.now() - startTime) / 1000).toFixed(1); }, 100); };
const resetGame = () => {
  if (isOfflineMode.value) {
    resetLocalState();
    handleStartAction();
  } else if (socket.value) {
    if (isRankFirst.value) {
      // 第一名用户：检查玩家数量
      if (onlinePlayerCount.value > 1) {
        // 多于1个用户，立即开始游戏
        resetLocalState();
        socket.value.emit('toggle_ready', myUserId.value);
      } else {
        // 只有1个用户（包括自己），等待其他用户进来并点准备好
        // 自动设置为准备状态，等待其他玩家
        socket.value.emit('toggle_ready', myUserId.value);
      }
    } else {
      // 非第一名用户应该点击"退出游戏"，不应该调用 resetGame
      // 但为保持兼容性，这里不做处理
    }
  }
};
const exitGame = () => {
  window.close();
  window.location.href = 'about:blank';
};
const handleHint = () => { hintText.value = solve24(currentCards.value); };
const refreshName = () => {
  const adjs = ['闪电', '天才', '冷静', '无敌', '王牌'];
  const nouns = ['黑桃', '红桃', '神算', '大师'];
  playerName.value = `${adjs[Math.floor(Math.random() * 5)]}${nouns[Math.floor(Math.random() * 4)]}_${Math.floor(Math.random() * 99)}`;
};
const adminResetGame = () => socket.value?.emit('admin_reset_game');
const adminKickUser = (uid) => socket.value?.emit('admin_kick_user', uid);
const displayCard = (n) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[n] || n);
const displaySuit = (i) => ['♠', '♥', '♣', '♦'][i % 4];
const isRed = (i) => i % 4 === 1 || i % 4 === 3;
const getCardClass = (n) => n >= 11 ? `card-${{ 11: 'j', 12: 'q', 13: 'k' }[n]}` : '';
const getFaceEmoji = (n) => ({ 11: '🤴', 12: '👸', 13: '👑' }[n]);
const appendCard = (n) => isPlaying.value && (inputExpression.value += n);
const appendOp = (o) => isPlaying.value && (inputExpression.value += o);
const backspace = () => (inputExpression.value = inputExpression.value.slice(0, -1));
const clearInput = () => (inputExpression.value = '');
const triggerShake = () => { isShaking.value = true; setTimeout(() => isShaking.value = false, 500); };

watch(showAdmin, (val) => { if (val && socket.value?.connected) { socket.value.emit('admin_get_status'); adminInterval = setInterval(() => socket.value.emit('admin_get_status'), 2000); } else clearInterval(adminInterval); });
onMounted(() => { if (!isOfflineMode.value) handleModeChange(false); });
onUnmounted(() => { socket.value?.disconnect(); clearInterval(timerInterval); if (heartbeatInterval) clearInterval(heartbeatInterval); });
</script>

<style scoped>
.main-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 10px;
  background: #f4f7f9;
  min-height: 100vh;
  transition: filter 0.5s;
}

.defeat-gray {
  filter: grayscale(1) contrast(0.8);
  background: #e5e7eb;
}

/* 胜利与失败全局特效 */
.result-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 4000;
  color: white;
  text-align: center;
  backdrop-filter: blur(8px);
  /* 阻止事件穿透到下面的元素 */
  pointer-events: auto;
}

.result-overlay * {
  pointer-events: auto;
}

.victory-box .icon {
  font-size: 100px;
  animation: bounce 1s infinite;
}

.victory-box .text {
  font-size: 50px;
  font-weight: 900;
  color: #fcd34d;
  text-shadow: 0 0 30px rgba(251, 191, 36, 0.6);
}

.defeat-box .icon {
  font-size: 80px;
  opacity: 0.8;
}

.defeat-box .text {
  font-size: 36px;
  font-weight: bold;
}

.strong-btn {
  background-color: #1e293b !important;
  color: #fff !important;
  border-color: #334155 !important;
  font-weight: bold;
  padding: 0 30px;
}

/* 排行榜样式修正 */
.rank-first-bg {
  background-color: rgba(214, 48, 49, 0.08) !important;
  border-left: 4px solid #d63031;
}

.me-tag {
  background-color: #18a058;
  color: white;
  padding: 2px 12px;
  border-radius: 20px;
  display: inline-block;
  font-weight: bold;
}

.me-label {
  margin-left: 4px;
  font-size: 12px;
  color: #18a058;
}

.nav-bar {
  border-radius: 10px;
  margin-bottom: 15px;
}

.table-area {
  background: radial-gradient(circle at center, #f9fafb 0%, #e5e7eb 100%);
  min-height: 280px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border-bottom: 1px solid #f0f0f0;
  border-radius: 12px;
}

.cards-container {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
  justify-content: center;
}

.poker-card {
  width: 120px;
  height: 168px;
  background: white;
  border-radius: 10px;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid #ddd;
  position: relative;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  user-select: none;
  transition: transform 0.2s;
}

.poker-card:hover {
  transform: translateY(-8px);
}

.card-corner {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
  font-weight: 900;
  width: 30px;
  padding: 5px;
}

.card-corner .val {
  font-size: 20px;
  font-family: 'Georgia', serif;
}

.top-left {
  top: 0;
  left: 0;
}

.bottom-right {
  bottom: 0;
  right: 0;
  transform: rotate(180deg);
}

.card-center-zone {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.main-suit-big {
  font-size: 56px;
}

.face-emoji-big {
  font-size: 64px;
}

.poker-card.red {
  color: #d63031;
}

.poker-card.black {
  color: #2d3436;
}

.control-area {
  padding: 25px 15px;
  max-width: 650px;
  margin: 0 auto;
}

.input-wrapper {
  margin-bottom: 30px;
}

.large-text-input :deep(input) {
  font-size: 26px;
  font-weight: bold;
  text-align: center;
  height: 60px;
}

.rect-btn {
  height: 55px;
  font-size: 20px;
  border-radius: 10px;
}

.action-btn-container {
  display: flex;
  justify-content: center;
  margin-top: 40px;
  margin-bottom: 20px;
}

.btn-group {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  max-width: 420px;
}

.adaptive-btn {
  flex: 2;
  height: 52px;
  font-weight: bold;
}

.side-btn {
  flex: 1;
  height: 52px;
}

.rank-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.win-tag {
  background: #18a058;
  color: white;
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 10px;
  margin-right: 4px;
}

.stat-time {
  font-family: monospace;
  font-weight: bold;
  font-size: 13px;
}

.countdown-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 3000;
  color: white;
  text-align: center;
}

.countdown-num {
  font-size: 140px;
  font-weight: 900;
  animation: pulse 1s infinite;
  margin: 20px 0;
}

@keyframes pulse {

  0%,
  100% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.1);
  }
}

@keyframes bounce {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-20px);
  }
}

.shake-screen {
  animation: shake 0.5s;
}

@keyframes shake {

  0%,
  100% {
    transform: translateX(0);
  }

  25% {
    transform: translateX(-5px);
  }

  75% {
    transform: translateX(5px);
  }
}
</style>
